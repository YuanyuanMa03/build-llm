"""对照用的一字上下文语言模型。只需 Python 3 标准库。"""
import math


def vocab(text):
    chars = []
    for char in text:
        if char not in chars:
            chars.append(char)
    return chars


def pairs(text, chars):
    ids = [chars.index(char) for char in text]
    return [[ids[i], ids[i + 1]] for i in range(len(ids) - 1)]


def probs(row):
    peak = max(row)
    weights = [math.exp(score - peak) for score in row]
    total = sum(weights)
    return [w / total for w in weights]


def update(row, target, rate):
    p = probs(row)
    p[target] -= 1
    return [row[i] - rate * p[i] for i in range(len(row))]


def fit(text, chars, epochs, rate):
    size = len(chars)
    table = [[0.0] * size for _ in range(size)]
    samples = pairs(text, chars)
    for _ in range(epochs):
        for previous, target in samples:
            table[previous] = update(table[previous], target, rate)
    return table


def loss(table, chars, valid):
    samples = pairs(valid, chars)
    total = 0
    for previous, target in samples:
        row = table[previous]
        # 直接求负对数概率，避免先把很小的概率舍入成 0。
        peak = max(row)
        total += peak - row[target] + math.log(sum(math.exp(v - peak) for v in row))
    return total / len(samples)


def write(table, chars, seed, n):
    text = seed
    for _ in range(n):
        row = table[chars.index(text[-1])]
        text += chars[row.index(max(row))]
    return text


def model(text, valid, seed, n, epochs, rate):
    chars = vocab(text)
    table = fit(text, chars, epochs, rate)
    first = probs(table[chars.index(seed)])
    score = loss(table, chars, valid)
    return [write(table, chars, seed, n), score, first]


if __name__ == "__main__":
    for rounds in (0, 1, 4):
        for check in ("冲啊冲啊", "冲冲冲冲"):
            print(rounds, check, model("冲啊冲", check, "冲", 3, rounds, 0.5))
