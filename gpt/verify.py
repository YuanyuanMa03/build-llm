"""逐关检查学生自己写的 GPT。只运行你信任的文件，验收会直接执行其中的 Python。"""
from itertools import combinations

import numpy as np


def _require(ok, message):
    if not ok:
        raise AssertionError(message)


def _close(actual, wanted, hint, tol=1e-8):
    a, b = np.asarray(actual), np.asarray(wanted)
    _require(a.shape == b.shape, f"{hint}  应为 {b.shape}，实际为 {a.shape}。")
    _require(a.dtype.kind in "iuf" and np.isfinite(a).all(), hint + " 结果中有非数值或无穷大。")
    if not np.allclose(a, b, rtol=tol, atol=tol):
        idx = np.unravel_index(np.argmax(np.abs(a - b)), a.shape)
        where = f"下标 {tuple(map(int, idx))} " if idx else ""
        raise AssertionError(f"{hint}  {where}应为 {b[idx]:.7g}，实际为 {a[idx]:.7g}。")


def _invalid(fn, args, hint):
    try:
        fn(*args)
    except ValueError:
        return
    raise AssertionError(hint + " 这里应抛出 ValueError。")


def _shapes(vocab_size=5, context=5, d=4):
    return dict(tok=(vocab_size, d), pos=(context, d), q=(d, d), k=(d, d),
                v=(d, d), o=(d, d), up=(d, 2*d), down=(2*d, d), head=(d, vocab_size))


def _weights():
    # 固定一份和学生初始化无关的小参数，便于重现错题。
    rng = np.random.default_rng(19)
    return {k: rng.normal(0, 0.2, shape) for k, shape in _shapes().items()}


def _copy(p):
    return {k: v.copy() for k, v in p.items()}


def _data(m):
    text = "夜猫赢了！猫\n\n夜\n橘猫跑"
    _require(m.vocab(text) == "夜猫赢了！橘跑", "词表按首次出现顺序去重，保留标点，去掉换行。")
    _require(m.vocab(" 猫 猫") == " 猫" and m.vocab("") == "", "保留空格，空语料应返回空字符串。")
    chars = "猫橘夜赢跑了！"
    rows = m.samples(text, chars, 2)
    wanted = [([2, 0], [0, 3]), ([3, 5], [5, 6]), ([6], [0]), ([1, 0], [0, 4])]
    _require(isinstance(rows, list) and len(rows) == len(wanted),
             "第一句有 5 个目标，窗口长 2 应拆成 2、2、1。跳过空行和单字，最后一句再出 1 题。")
    for i, ((x, y), expected) in enumerate(zip(rows, wanted)):
        for name, ids, correct in zip("xy", (x, y), expected):
            _require(isinstance(ids, np.ndarray) and ids.dtype.kind in "iu", name + " 要用一维整数数组。")
            _close(ids, correct, f"第 {i+1} 个窗口的 {name} 有误。沿用传入的词表，y 比 x 向右错一格。")
    wide = m.samples("夜猫赢了", chars, 3)
    _require(len(wide) == 1, "窗口长 3 时，四个字正好构成一整块。")
    _close(wide[0], [[2, 0, 3], [0, 3, 5]], "窗口长度改为 3，最后一个字仍是目标。")
    _invalid(m.samples, ("夜猫冲", chars, 2), "验证句里的「冲」不在训练词表。")


def _setup(m):
    for args in [(5, 3, 4), (7, 4, 6)]:
        sizes = _shapes(*args)
        p = m.init(*args, 7)
        _require(isinstance(p, dict) and p.keys() == sizes.keys(),
                 "init 应返回九张参数表，键为 " + "、".join(sizes) + "。")
        same, other = m.init(*args, 7), m.init(*args, 8)
        for name, shape in sizes.items():
            w = p[name]
            _require(isinstance(w, np.ndarray) and w.shape == shape and w.dtype == np.float64,
                     f"{name} 应为 float64 数组，形状 {shape}。")
            _require(np.isfinite(w).all() and np.std(w) > 0 and not np.array_equal(w, other[name]),
                     f"{name} 要随机初始化，换种子后数值应改变。")
            _close(w, same[name], f"{name} 在相同的随机种子下应相同。")
        for a, b in combinations(sizes, 2):
            _require(not np.shares_memory(p[a], p[b]),
                     f"{a} 和 {b} 共享了内存，更新一张表会改到另一张。请分别初始化九张表。")
    x = np.array([[3., 4.], [0., 0.], [-0.002, 0.]])
    expected = x / np.sqrt([[12.5 + 1e-5], [1e-5], [1.2e-5]])
    _close(m.rms(x), expected, "RMS 按行计算，不减均值，1e-5 放进根号。")
    s = np.array([[1000., 1001.], [-1000., -1000.]])
    _close(m.softmax(s), [[0.2689414214, 0.7310585786], [.5, .5]],
           "Softmax 每行先减最大值，分母也要按行求。")


def _attention(m):
    rng = np.random.default_rng(21)
    for t, d, heads in [(4, 6, 3), (3, 4, 1), (1, 4, 2)]:
        q, k, v = rng.normal(size=(3, t, d))
        # 裁判只截取可见的前缀，逐行、逐头算，不依赖学生的掩码或 softmax。
        width = d // heads
        target = np.zeros((heads, t, t))
        out = np.zeros_like(v)
        for h in range(heads):
            cols = slice(h * width, (h + 1) * width)
            for i in range(t):
                scores = k[:i+1, cols] @ q[i, cols] / np.sqrt(width)
                prob = np.exp(scores - np.logaddexp.reduce(scores))
                target[h, i, :i+1] = prob
                out[i, cols] = prob @ v[:i+1, cols]
        joined, weights = m.attention(q, k, v, heads)
        _require(np.shape(weights) == target.shape, f"每个头保留一张位置表，权重形状应为 {target.shape}。")
        _require(not np.any(np.triu(weights, 1)), "注意力偷看了未来。第 i 行只能看到 0 到 i 列。")
        _close(weights, target, "逐头计算 Q 与 K 的点积，除以单头宽度的平方根。第一行只能看自己。")
        _close(joined, out, "每个头用自己的概率加权对应的 V，拼回原顺序。输出投影留给 forward。")
    _invalid(m.attention, (q, k, v, 3), "4 个通道不能均分给 3 个头。")


def _forward(m):
    p = _weights()
    original = _copy(p)
    ids = np.array([3, 0, 3, 1])
    logits, _ = m.forward(p, ids, 2)
    changed, _ = m.forward(p, np.array([3, 0, 3, 4]), 2)
    _close(changed[:3], logits[:3], "改了最后一个字，前面三行的预测不该变。检查因果掩码和归一化方向。")
    # 用已过关的局部函数复核连线。仅检查因果性会放过完全不看上下文的模型。
    x = original["tok"][ids] + original["pos"][:len(ids)]
    n = m.rms(x)
    mix, _ = m.attention(n @ original["q"], n @ original["k"], n @ original["v"], 2)
    a = x + mix @ original["o"]
    z = a + np.tanh(m.rms(a) @ original["up"]) @ original["down"]
    _close(logits, m.rms(z) @ original["head"],
           "整机分数不符。依次核对位置向量、两次先归一化再加回原值、最后的 RMS 和输出投影。")
    for name in p:
        _close(p[name], original[name], "forward 不能修改参数 " + name)
    scores = np.array([[1000., -1000., 0.], [3., 2., 1.]])
    truth = np.array([1, 0])
    loss, grad = m.loss_grad(scores.copy(), truth)
    logp = scores - np.logaddexp.reduce(scores, axis=1, keepdims=True)
    _close(loss, -(logp[0, 1] + logp[1, 0]) / 2, "正确字概率可能下溢。先算对数概率，再按位置求平均。")
    _close(grad, (np.exp(logp) - np.eye(3)[truth]) / 2, "梯度是概率减正确字标记，再除以位置数。")


def _gradients(m):
    p = _weights()
    x = np.array([2, 0, 2])
    logits, cache = m.forward(p, x, 2)
    # 任意上游梯度可以防止 backward 忽略 dlogits，改用猜测的标签。
    upstream = np.random.default_rng(6).normal(size=logits.shape)
    before = _copy(p)
    ids, delta = x.copy(), upstream.copy()
    grads = m.backward(p, ids, 2, cache, delta)
    _close(ids, x, "反向时不要修改输入编号。")
    _close(delta, upstream, "反向时不要原地改写传入的 dlogits。")
    _require(isinstance(grads, dict) and grads.keys() == p.keys(), "反向结果要给全部九张表各一份梯度。")
    for name in p:
        _close(p[name], before[name], "backward 只能算梯度，不能更新 " + name)

    def objective():
        return float(np.sum(m.forward(p, x, 2)[0] * upstream))

    hints = dict(tok="重复的编号 2 要累加两次贡献，可用 np.add.at。",
                 pos="只在用到的位置累加，窗口以外的梯度为零。",
                 head="用最后一次 RMS 的输出转置，乘 dlogits。",
                 up="tanh 导数是 1 减输出的平方。", down="用 tanh 的输出转置乘上游梯度。",
                 v="用注意力权重的转置把梯度分回每个位置。",
                 o="用各头拼接结果的转置乘第一条残差支路收到的梯度。")
    eps = 1e-5
    for name in ("head", "down", "up", "o", "v", "k", "q", "pos", "tok"):
        table = p[name]
        numerical = np.empty_like(table)
        for index in np.ndindex(table.shape):
            old = table[index]
            table[index] = old + eps
            plus = objective()
            table[index] = old - eps
            minus = objective()
            table[index] = old
            numerical[index] = (plus - minus) / (2 * eps)
        hint = hints.get(name, "检查 Softmax 行内梯度、缩放和 Q 与 K 反向时的转置。")
        _close(grads[name], numerical, f"{name} 的梯度与中心差分不符。{hint}", tol=1e-6)


def _training(m):
    start = _weights()
    p, state = _copy(start), {}
    lr = .01
    # 两步不同梯度，区别 Adam 和仅看当前符号的更新。小梯度可检查 epsilon 的位置。
    for step, (g, moment, square) in enumerate([(2., 2., 4.), (-1., .8 / 1.9, 4.996 / 1.999)], 1):
        scales = {k: np.ones_like(w) for k, w in p.items()}
        for scale in scales.values():
            scale[0, 0] = 1e-8
        grads = {k: g * scale for k, scale in scales.items()}
        before = _copy(p)
        _require(m.adam_step(p, grads, state, lr) is None, "adam_step 原地改参数，返回 None。")
        for k, scale in scales.items():
            expected = before[k] - lr * (moment * scale) / (np.sqrt(square) * scale + 1e-8)
            _close(p[k], expected, f"Adam 第 {step} 步的 {k} 更新错误。检查偏差修正和根号外的 1e-8。")
    train = [(np.array([0, 1, 0, 3]), np.array([1, 0, 3, 2]))]
    valid = [(np.array([2]), np.array([4])), (np.array([1, 0, 2]), np.array([0, 2, 4]))]
    other = [(np.array([4, 4]), np.array([4, 4]))]

    def average(weights, rows):
        total = 0.
        for x, y in rows:
            scores = m.forward(weights, x, 2)[0]
            total += m.loss_grad(scores, y)[0] * len(y)
        return total / sum(len(y) for _, y in rows)

    before = _copy(p)
    _close(m.evaluate(p, valid, 2), average(before, valid), "验证有一段长、一段短。按目标字总数平均，不能等权平均两段。")
    for name in p:
        _close(p[name], before[name], "evaluate 不应修改参数 " + name)
    expected, state, log = _copy(start), {}, []
    x, y = train[0]
    for step in range(22):
        if step % 2 == 0 or step == 21:
            log.append([step, average(expected, train), average(expected, valid)])
        if step < 21:
            scores, cache = m.forward(expected, x, 2)
            grad = m.backward(expected, x, 2, cache, m.loss_grad(scores, y)[1])
            m.adam_step(expected, grad, state, lr)

    p, changed = _copy(start), _copy(start)
    history = m.fit(p, train, valid, 2, 21, lr, 7)
    m.fit(changed, train, other, 2, 21, lr, 7)
    for name in p:
        _close(p[name], changed[name], "只换了验证句，参数却变了。训练时不能拿验证样本做更新。")
        _close(p[name], expected[name], f"fit 后 {name} 不符。所有参数都要更新，Adam 的状态要跨步保留。")
    _close(history, log, "21 步时从第 0 步起每 2 步记录一次，别漏最后的 21。每行交步号、训练损失、验证损失。")
    # 每次只学一道题。两题的输入字互不重叠，查词嵌入就能看出抽中了谁。
    choices = []
    for seed in [7, 7, *range(24)]:
        p = _copy(start)
        m.fit(p, train + other, valid, 2, 1, lr, seed)
        changed_rows = np.any(p["tok"] != start["tok"], axis=1)
        first, second = changed_rows[0], changed_rows[4]
        _require(first != second, "每次只抽一个训练窗口做一次更新，检查哪些字的嵌入发生了变化。")
        choices.append(first)
    _require(choices[0] == choices[1] and len(set(choices)) == 2, "相同种子应抽中同一窗口。换多组种子，不能总选第一条。")

    # 只试一步发现不了每步重置种子的错误。两个窗口各占一半概率，允许抽取顺序不同。
    p = _copy(start)
    m.fit(p, train + other, valid, 2, 32, lr, 7)
    changed_rows = np.any(p["tok"] != start["tok"], axis=1)
    _require(changed_rows[0] and changed_rows[4],
             "两个窗口连续抽 32 次，只有一个窗口的字得到更新。请在循环外创建随机数生成器，循环内每步重新抽一次。")


def _generation(m):
    p = _weights()
    chars, prompt = "夜猫赢了！", "猫赢夜猫赢了"
    original = _copy(p)
    expected = prompt
    for _ in range(7):
        ids = np.array([chars.index(c) for c in expected[-5:]])
        scores = m.forward(p, ids, 2)[0][-1]
        expected += chars[np.argmax(scores)]
    _require(m.generate(p, chars, prompt, 2, 7, 0., 3) == expected,
             f"窗口只容 5 个字。每步截取最后 5 个字、查末行、接回完整字符串。应得到「{expected}」。")
    _require(m.generate(p, chars, prompt, 2, 0, .8, 3) == prompt, "续写 0 字时原样保留开头。")
    for word, count, temp in [("", 1, 0.), ("猫", -1, 0.), ("猫", 1, -.2), ("陌生", 1, 0.)]:
        _invalid(m.generate, (p, chars, word, 2, count, temp, 3), "检查开头非空、词表范围、步数和温度。")
    # 对固定提示，最高分比第二名高约 0.246。低温和高温下的分布差异应当明显。
    best = chars[np.argmax(m.forward(p, np.array([1]), 2)[0][-1])]
    for temp, cold in ((.005, True), (10., False)):
        draws = [m.generate(p, chars, "猫", 2, 1, temp, seed) for seed in range(12)]
        _require(all(len(out) == 2 and out[0] == "猫" and out[1] in chars for out in draws),
                 "采样时也要保留开头，追加指定数量的字。")
        _require(all(out[-1] == best for out in draws) == cold,
                 "温度要在 Softmax 前除到原始分数上。低温应集中在最高分，高温可以选到其他字。")
    for name in p:
        _close(p[name], original[name], "生成不应改变参数 " + name)
    # 所有候选同分，温度为零选首字，正温度用种子采样。
    p["head"].fill(0)
    _require(m.generate(p, chars, "猫", 2, 1, 0., 7) == "猫夜", "贪心遇到并列最高分应选编号最小的字。")
    draws = [m.generate(p, chars, "猫", 2, 12, .8, seed) for seed in (1, 1, 2)]
    _require(draws[0] == draws[1] and draws[1] != draws[2], "同一种子要可重现，正温度应按分布抽样。")
    _require(any(len(set(out[1:])) > 1 for out in draws),
             "五个字等概率，连续抽样却总在重复同一个字。请在循环外设一次种子，每步沿用同一个随机数生成器。")

    # 让每行的分数恰好是 [0, 0, ln4, 0, 0]。温度 0.5 时，「赢」占 16/(16+4)。
    # 只看频率，不要求特定随机序列。256 次中占比的标准差为 0.025，允许偏差 0.15。
    fixed = {k: np.zeros_like(w) for k, w in p.items()}
    fixed["tok"].fill(np.sqrt(1 - 1e-5))  # 经过 RMS 后每个分量都是 1
    fixed["head"][0, 2] = np.log(4.)
    out = m.generate(fixed, chars, "猫", 2, 256, .5, 7)
    _require(len(out) == 257 and out.startswith("猫"), "正温度时也要保留开头，连续追加指定数量的字。")
    rate = out[1:].count("赢") / 256
    _require(.65 <= rate <= .95,
             f"温度 0.5 时「赢」应有约 80% 的概率，256 次中实际占 {rate:.1%}。请用缩放分数的 Softmax 概率抽样。")

    # 固定词表，交换两队的动作后从头训练。只记最后一个字或写死答案的实现无法通过。
    chars = "夜猫赢了！橘跑"
    for a, b in (("赢", "跑"), ("跑", "赢")):
        train = m.samples(f"夜猫{a}了！\n橘猫{b}了！", chars, 8)
        valid = m.samples(f"夜猫{b}了！\n橘猫{a}了！", chars, 8)
        p = m.init(len(chars), 8, 16, 7)
        before = m.evaluate(p, train, 2)
        m.fit(p, train, valid, 2, 100, .02, 7)
        after = m.evaluate(p, train, 2)
        _require(after < before * .5, f"100 步后训练损失从 {before:.4f} 到 {after:.4f}，还没减半。检查样本抽取和更新。")
        for prefix, target in [("夜猫", a), ("橘猫", b)]:
            ids = np.array([chars.index(c) for c in prefix])
            scores = m.forward(p, ids, 2)[0][-1]
            output = m.generate(p, chars, prefix, 2, 1, 0., 7)
            _require(chars[np.argmax(scores)] == target and output == prefix + target,
                     f"「{prefix}」应接「{target}」，实际生成「{output}」。两个开头都以猫结尾，注意力还要读到前一个字。")


_STAGES = [
    ("词表与错位窗口", "vocab samples", _data),
    ("九张参数表与归一化", "init rms softmax", _setup),
    ("多头注意力与未来遮挡", "attention", _attention),
    ("残差、前馈与交叉熵", "forward loss_grad", _forward),
    ("全部参数的数值验梯度", "backward", _gradients),
    ("Adam 与独立验证", "adam_step evaluate fit", _training),
    ("滑窗生成与互换动作重训", "generate", _generation),
]


def check(module, stage=7):
    """从第 1 步检查到指定步骤。成功返回列表，错误指出首个未通过的步骤。"""
    _require(1 <= stage <= len(_STAGES), "步骤编号应为 1 到 7。")
    passed = []
    for i, (label, names, test) in enumerate(_STAGES[:stage], 1):
        try:
            for fn in names.split():
                _require(callable(getattr(module, fn, None)), f"请在文件顶层定义 {fn}。")
            test(module)
        except (AssertionError, NotImplementedError) as error:
            message = str(error) or f"请先完成 {names}。"
            if isinstance(error, NotImplementedError):
                message = f"请先完成 {names}。{error}"
            raise AssertionError(f"第 {i} 步 · {label}　{message}") from error
        passed.append(f"第 {i} 步 · {label}")
    return passed


def load_student(path):
    """只加载可信任的本机脚本。保留学生文件名，以便定位报错行。"""
    from types import ModuleType
    from pathlib import Path

    path = Path(path)
    module = ModuleType("my_gpt")
    module.__file__ = str(path)
    exec(compile(path.read_text(encoding="utf-8-sig"), str(path), "exec"), module.__dict__)
    return module


def main():
    import argparse
    from pathlib import Path

    parser = argparse.ArgumentParser(description="验收自己写的 GPT。只检查可信的 Python 文件。")
    parser.add_argument("file", type=Path)
    parser.add_argument("--stage", type=int, choices=range(1, 8), default=7)
    args = parser.parse_args()
    path = args.file.resolve()
    if not path.is_file():
        parser.error(f"找不到文件 {path}。")
    try:
        result = check(load_student(path), args.stage)
    except (Exception, SystemExit) as error:
        line = getattr(error, "lineno", None)
        cause = error.__cause__ if isinstance(error, AssertionError) else None
        trace = (cause or error).__traceback__
        while trace:
            if trace.tb_frame.f_code.co_filename == str(path):
                line = trace.tb_lineno
            trace = trace.tb_next
        where = f"{path.name} 第 {line} 行" if line else path.name
        print(f"未通过 · {where} · {type(error).__name__} · {error}")
        return 1
    for item in result:
        print("通过 ·", item)
    print(f"通过 {len(result)}/{args.stage} 步。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
