"""网页只负责提供输入和画图。验收、训练、续写都调用学生文件里的代码。"""
import base64
import io
import json
import zipfile
from types import ModuleType

import numpy as np


def archive(task, result, experiment):
    """只用固定的文件名。两句续写和权重必须来自同一次实验。"""
    files = task["scripts"]
    weights = task.get("weights") or result["weights"]
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, "w", zipfile.ZIP_DEFLATED) as bundle:
        for name in ("train.py", "verify.py", "replay.py"):
            bundle.writestr(name, files[name])
        bundle.writestr("my_gpt.py", task["source"])
        bundle.writestr("my_gpt.npz", base64.b64decode(weights))
        bundle.writestr("train.txt", task["train"])
        bundle.writestr("valid.txt", task["valid"])
        bundle.writestr("experiment.json", json.dumps(experiment, ensure_ascii=False, indent=2, allow_nan=False))
        bundle.writestr("README.txt", ("示范程序" if task["demo"] else "我的程序") + """
在此目录中打开终端。先阅读代码，只运行自己信任的文件。
准备 Python 3.9 或更高版本，安装 NumPy。Windows 可把 python3 换成 py。

python3 -m pip install "numpy>=1.24"
python3 verify.py my_gpt.py
python3 replay.py
python3 replay.py --retrain

第三条命令重载权重，最后一条命令为两个开头各从头训练一次，均不覆盖原文件。
experiment.json 记录训练设置、损失曲线、两句续写与注意力。不同环境可能有数值差异。

实验报告
1. 训练集和验证集有什么差别？我预测只改第一个字会怎样？
2. 训练前后发生了什么？哪一步验证损失最低？最后一步呢？
3. 只给共同的后缀，再找一个失败例。它能说明什么？下一次我打算只改哪个条件？
""")
    return base64.b64encode(stream.getvalue()).decode("ascii")


def experiment(m, task):
    context, d, heads, seed = 12, 16, 2, 7
    train, valid = task["train"], task["valid"]
    steps, count, temp = task["steps"], task["count"], task["temperature"]
    prompts = task["prompts"]
    if not (1 <= steps <= 600 and 1 <= count <= 32 and 0 <= temp <= 2):
        raise ValueError("请检查训练步数、续写长度和温度。")
    for name, text in [("训练", train), ("验证", valid)]:
        if not any(len(line) >= 2 for line in text.split("\n")):
            raise ValueError(f"{name}集至少需要一句含两个字的文本。")
        if len(text) > 1200:
            raise ValueError(f"{name}集请限制在 1200 字内。较大的语料可以用本机脚本训练。")
    if {s for s in train.split("\n") if len(s) > 1}.intersection(valid.split("\n")):
        raise ValueError("验证集中有训练原句。请留出几句新组合，看看模型能否举一反三。")
    chars = m.vocab(train)
    if not 2 <= len(chars) <= 128:
        raise ValueError("网页实验需要 2 到 128 种不同的字。")
    for prompt in prompts:
        if not 1 <= len(prompt) <= context:
            raise ValueError("两句开头各填 1 到 12 个字。")
    for text in [valid, *prompts]:
        for c in text.replace("\n", ""):
            if c not in chars:
                raise ValueError(f"训练集没见过 {c!r}。验证和续写都要用训练集里出现过的字。")

    def complete(prompt):
        return m.generate(p, chars, prompt, heads, count, temp, seed)[len(prompt):]

    p = m.init(len(chars), context, d, seed)
    before = [complete(s) for s in prompts]
    result = {}
    if task.get("weights"):
        # 更换开头时复用上次训练的权重。只接收本页内存中的数组。
        with np.load(io.BytesIO(base64.b64decode(task["weights"])), allow_pickle=False) as f:
            p = {k: f[k] for k in p}
    else:
        history = m.fit(p, m.samples(train, chars, context), m.samples(valid, chars, context),
                        heads, steps, 0.01, seed)
        if not np.isfinite(history).all():
            raise ValueError("损失出现无穷大或 NaN，检查 softmax 和 Adam 的分母。")
        result["history"] = [[int(i), float(t), float(v)] for i, t, v in history]
        stream = io.BytesIO()
        np.savez(stream, chars=np.array(chars), heads=np.array(heads), **p)
        result["weights"] = base64.b64encode(stream.getvalue()).decode("ascii")

    def inspect(prompt, old):
        ids = np.array([chars.index(c) for c in prompt])
        logits, _ = m.forward(p, ids, heads)
        probs = m.softmax(logits[-1:])[0]
        # cache 由学生自行设计。按 forward 的契约重放第一层，取出两张注意力图。
        n = m.rms(p["tok"][ids] + p["pos"][:len(ids)])
        _, weights = m.attention(n.dot(p["q"]), n.dot(p["k"]), n.dot(p["v"]), heads)
        top = [[chars[i], float(probs[i])] for i in np.argsort(-probs)[:3]]
        return dict(prompt=prompt, before=old, after=complete(prompt), top=top,
                    weights=np.asarray(weights).tolist())

    result["params"] = sum(w.size for w in p.values())
    result["predictions"] = [inspect(s, old) for s, old in zip(prompts, before)]
    if "scripts" in task:
        log = dict(seed=seed, context=context, d=d, heads=heads, lr=0.01, steps=steps, count=count,
                   temperature=temp, params=result["params"], history=result.get("history", task.get("history")),
                   predictions=result["predictions"], numpy=np.__version__)
        result["archive"] = archive(task, result, log)
    return result


def run(task):
    student = ModuleType("my_gpt")
    student.__file__ = "my_gpt.py"
    try:
        exec(compile(task["source"], student.__file__, "exec"), student.__dict__)
        if "probe" in task:
            import sys
            # 一次性 Worker 内的自测也能 import my_gpt
            sys.modules["my_gpt"] = student
            exec(compile(task["probe"], "check.py", "exec"), {"__name__": "__main__"})
            return {"tested": True}
        if "verify" in task:
            verifier = {"__name__": "gpt_verify"}
            exec(task["verify"], verifier)
            return {"checks": verifier["check"](student, task["stage"])}
        return experiment(student, task)
    except (Exception, SystemExit) as error:
        line = getattr(error, "lineno", None)
        filename = getattr(error, "filename", None) or student.__file__
        cause = error.__cause__ if isinstance(error, AssertionError) else None
        trace = (cause or error).__traceback__
        while trace:
            if trace.tb_frame.f_code.co_filename in (student.__file__, "check.py"):
                filename = trace.tb_frame.f_code.co_filename
                line = trace.tb_lineno
            trace = trace.tb_next
        where = f"{filename} 第 {line} 行 · " if line else ""
        return {"problem": f"{where}{type(error).__name__} · {str(error)[:1600]}"}


if "_task" in globals():
    _answer = json.dumps(run(json.loads(_task)), ensure_ascii=False, allow_nan=False)
_answer if "_task" in globals() else None
