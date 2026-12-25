"""在仓库根目录运行 python3 mini_lm/verify.py 路径/my_model.py。

此脚本会直接执行指定文件，请只检查你自己写的或已经核实的代码。
"""
import argparse
import math
import os
import runpy
import sys
from contextlib import redirect_stdout
from pathlib import Path


# 固定对照值，便于复查。每组依次给出名称、model 的六个参数、预期返回值、排错线索。
# 前六组对应网页第 8 步。后面换词表、学习率和验证句，检查能否举一反三。
CASES = [
    (
        "起跑 · 接一句应援",
        ("冲啊冲", "冲啊冲啊", "冲", 3, 4, 0.5),
        ["冲啊冲啊", 0.2188672003, [0.1965715939, 0.8034284061]],
        "训练四轮，每轮都用「冲→啊」「啊→冲」各更新一次。",
    ),
    (
        "验证 · 只换验证句",
        ("冲啊冲", "冲冲冲冲", "冲", 3, 4, 0.5),
        ["冲啊冲啊", 1.6267285686, [0.1965715939, 0.8034284061]],
        "这次只换了考题。验证时用原文查表，别让考题改变模型。",
    ),
    (
        "边界 · 零轮训练",
        ("夜猫赢", "猫赢", "猫", 4, 0, 0.3),
        ["猫夜夜夜夜", math.log(3), [1 / 3, 1 / 3, 1 / 3]],
        "三列的初始分数一样，遇到平局选训练文本中最早出现的字。",
    ),
    (
        "更新 · 同一行连续改两次",
        ("约约走约", "约走约", "约", 2, 2, 0.2),
        ["约走约", 0.5981623044, [0.4909769414, 0.5090230586]],
        "先学「约→约」，再用改过的那行学「约→走」。要按原顺序，逐对更新。",
    ),
    (
        "边界 · 只有一个候选字",
        ("哈哈", "哈哈哈", "哈", 0, 3, 0.5),
        ["哈", 0, [1]],
        "只有一个候选字，它的概率是 1，每次损失为 0。",
    ),
    (
        "迁移 · 五个字的词表",
        ("夜猫冲啊夜猫赢", "夜猫赢夜", "猫", 7, 3, 0.7),
        ["猫赢夜猫赢夜猫赢", 0.9037029578,
         [0.0847880828, 0.0847880828, 0.3169898359, 0.0847880828, 0.4286459158]],
        "「赢」只出现在训练句末尾，没有当过输入。这一行始终同分。",
    ),
    (
        "迁移 · 变更词表和起始字",
        ("雨海雨星雨海", "星海雨星", "海", 5, 2, 0.35),
        ["海雨海雨海雨", 1.0856458894, [0.4909894990, 0.2545052505, 0.2545052505]],
        "词表按雨、海、星排。验证句从星开始，也沿用这份编号。",
    ),
    (
        "边界 · 学习率为零，标点也是字",
        ("可！可？", "可？？！", "！", 3, 3, 0),
        ["！可可可", math.log(3), [1 / 3, 1 / 3, 1 / 3]],
        "每次都从零表开始。学习率为零，即使读了三轮也应保持同分。",
    ),
    (
        "边界 · 不续写也要交成绩和概率",
        ("冲啊冲", "啊啊冲", "啊", 0, 1, 0.5),
        ["啊", 0.7240769842, [0.6224593312, 0.3775406688]],
        "第一题「啊→啊」猜错后，第二题仍然查原文「啊」那一行。",
    ),
    (
        "迁移 · 模型没选中的那个字",
        ("夜猫冲啊夜猫赢", "猫冲", "猫", 4, 3, 0.7),
        ["猫赢夜猫赢", 1.1488855691,
         [0.0847880828, 0.0847880828, 0.3169898359, 0.0847880828, 0.4286459158]],
        "生成选择「赢」，验证考的却是「冲」。取「冲」那一列的概率来扣分。",
    ),
    (
        "迁移 · 同一行换个正确答案",
        ("夜猫冲啊夜猫赢", "猫赢", "猫", 4, 3, 0.7),
        ["猫赢夜猫赢", 0.8471240720,
         [0.0847880828, 0.0847880828, 0.3169898359, 0.0847880828, 0.4286459158]],
        "这次用「赢」那一列算损失。对比上一组，概率和生成结果应相同。",
    ),
    (
        "边界 · 极大分差",
        ("冲啊", "冲啊", "冲", 1, 1, 1600),
        ["冲啊", 0, [0, 1]],
        "故意用很大的学习率把两列拉到 −800 和 800。算指数前先减掉这一行的最大值。",
    ),
]


def close(value, target):
    # 和网页一样，数字允许 0.00001 的绝对误差。布尔值不能冒充概率。
    return type(value) in (int, float) and abs(value - target) <= 1e-5


def differences(result, expected, args):
    # 网页的 JSON 传输会把 Python 元组和列表都读成数组。
    if not isinstance(result, (list, tuple)) or len(result) != 3:
        return ["返回格式 · 用 return 交出 [生成字符串, 验证平均损失, 起始字概率列表]。"]

    text, valid, seed, n, _, _ = args
    output, loss, probabilities = result
    errors = []
    if output != expected[0]:
        errors.append(f"生成 · 得到 {output!r}，应为 {expected[0]!r}。保留开头「{seed}」，再逐字续写 {n} 次。")
    if not close(loss, expected[1]):
        errors.append(f"验证平均损失 · 得到 {loss!r}，应约为 {expected[1]:.8f}。"
                      f"「{valid}」有 {len(valid) - 1} 对相邻字，按真实目标取负自然对数再求平均。")
    chars = list(dict.fromkeys(text))
    if not isinstance(probabilities, (list, tuple)) or len(probabilities) != len(chars):
        errors.append(f"概率 · 需要按 {chars} 的顺序返回 {len(chars)} 个数。")
    else:
        for char, actual, target in zip(chars, probabilities, expected[2]):
            if not close(actual, target) or not 0 <= actual <= 1:
                errors.append(f"概率 · 起始字「{seed}」后接「{char}」得到 {actual!r}，"
                              f"应约为 {target:.8f}。检查用的是起始行还是最后一行，列顺序为 {chars}。")
                break
        else:
            if not close(sum(probabilities), 1):
                errors.append("概率 · 所有列之和应为 1，先保留原精度，显示时再四舍五入。")
    return errors


def report_error(error, path):
    line = getattr(error, "lineno", None)
    trace = error.__traceback__
    while trace:
        if trace.tb_frame.f_code.co_filename == str(path):
            line = trace.tb_lineno
        trace = trace.tb_next
    location = f"{path.name} 第 {line} 行" if line else path.name
    return f"{location} · {type(error).__name__} · {error}"


def verify(path):
    # 网页下载文件末尾有一次演示 print。只检查函数返回值，不解析屏幕输出。
    with open(os.devnull, "w", encoding="utf-8") as quiet:
        try:
            with redirect_stdout(quiet):
                model = runpy.run_path(str(path)).get("model")
        except (Exception, SystemExit) as error:
            print("加载失败 ·", report_error(error, path))
            return 1
        if not callable(model):
            print("找不到函数。请在文件顶层定义 model(text, valid, seed, n, epochs, rate)。")
            return 1

        passed = 0
        for label, args, expected, hint in CASES:
            try:
                with redirect_stdout(quiet):
                    result = model(*args)
                errors = differences(result, expected, args)
            except (Exception, SystemExit) as error:
                errors = [report_error(error, path)]
            if not errors:
                print("通过 ·", label)
                passed += 1
                continue
            print(f"未通过 · {label}\n  复测调用  model{args!r}")
            for message in errors:
                print(" ", message)
            print("  线索 ·", hint)
    print(f"通过 {passed}/{len(CASES)} 组。")
    return 0 if passed == len(CASES) else 1


def main():
    parser = argparse.ArgumentParser(description="运行自己的 Python 文件，检查一字上下文语言模型。")
    parser.add_argument("file", type=Path, help="自己编写或从课堂下载的 my_model.py")
    path = parser.parse_args().file.expanduser().resolve()
    if not path.is_file():
        parser.error(f"找不到文件 {path}，请检查路径。")
    return verify(path)


if __name__ == "__main__":
    sys.exit(main())
