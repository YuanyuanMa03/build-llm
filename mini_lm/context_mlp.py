"""用前两个字猜下一个字。运行 python3 mini_lm/context_mlp.py。"""
import math
import random


TRAIN = ("夜猫赢了！", "橘猫跑了！")
SWAPPED = ("夜猫跑了！", "橘猫赢了！")


def examples(lines):
    samples = []
    for text in lines:
        for i in range(2, len(text)):
            samples.append((text[i - 2:i], text[i]))
    return samples


def make_model(lines, width=4, seed=7):
    chars = list(dict.fromkeys("".join(lines)))  # 保留第一次出现的顺序
    rng = random.Random(seed)

    def table():
        return {c: [rng.uniform(-0.2, 0.2) for _ in range(width)] for c in chars}

    return table(), table(), table()  # 前一个位置、后一个位置、输出


def forward(model, prefix):
    left, right, out = model
    if len(prefix) < 2:
        raise ValueError("请给出至少两个字作开头")
    a, b = prefix[-2:]
    if a not in left or b not in right:
        raise ValueError("最后两个字都要在训练词表里")
    h = [math.tanh(x + y) for x, y in zip(left[a], right[b])]
    scores = {}
    for c in out:
        scores[c] = sum(w * v for w, v in zip(out[c], h))

    # 直接返回对数概率，算损失时就不用对接近零的概率再取对数。
    peak = max(scores.values())
    shifted = {c: scores[c] - peak for c in scores}
    log_total = math.log(sum(math.exp(s) for s in shifted.values()))
    return h, {c: shifted[c] - log_total for c in shifted}


def update(model, prefix, target, rate):
    """用一条样本原地更新三张表。"""
    left, right, out = model
    h, log_p = forward(model, prefix)
    a, b = prefix[-2:]
    grad = {c: math.exp(log_p[c]) for c in out}
    grad[target] -= 1
    for k in range(len(h)):
        # 先用旧的第 k 列传回梯度，再修改这一列。
        dh = sum(grad[c] * out[c][k] for c in out)
        dz = dh * (1 - h[k] ** 2)
        left[a][k] -= rate * dz
        right[b][k] -= rate * dz
        for c in out:
            out[c][k] -= rate * grad[c] * h[k]


def fit(model, samples, epochs=80, rate=0.2):
    for _ in range(epochs):
        for prefix, target in samples:
            update(model, prefix, target, rate)


def loss(model, samples):
    if not samples:
        raise ValueError("至少需要一句含三个字的文本")
    total = 0.0
    for prefix, target in samples:
        _, log_p = forward(model, prefix)
        total -= log_p[target]
    return total / len(samples)


def write(model, seed, n):
    text = seed
    for _ in range(n):
        _, log_p = forward(model, text)
        text += max(log_p, key=log_p.get)
    return text


if __name__ == "__main__":
    model = make_model(TRAIN)
    samples = examples(TRAIN)
    print(f"训练前的平均损失 {loss(model, samples):.4f}")
    fit(model, samples)
    print(f"训练后的平均损失 {loss(model, samples):.4f}")
    print(f"互换动作后的平均损失 {loss(model, examples(SWAPPED)):.4f}")
    for seed in ("夜猫", "橘猫"):
        _, log_p = forward(model, seed)
        for c in ("赢", "跑"):
            print(f"{seed} → {c} 的概率 {math.exp(log_p[c]):.2%}")
        print(write(model, seed, 3))
