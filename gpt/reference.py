"""一层因果 Transformer，只用 NumPy。用 gpt/train.py 调用这份实现。

与第 20、23 课对照：用可学习的位置向量代替 RoPE，在两条支路前都做 RMSNorm，
前馈层用 tanh。反向传播也要跟着变。T 是本次输入长度，D 是每个字的特征数。
"""
import numpy as np


# %% 1
def vocab(text):
    # 字典按插入顺序保留键。换行用来分隔句子，不参与预测。
    return "".join(dict.fromkeys(text.replace("\n", "")))


def samples(text, chars, context):
    if context < 1:
        raise ValueError("窗口至少要能放一个字")
    index = {c: i for i, c in enumerate(chars)}
    examples = []
    for line in text.split("\n"):
        try:
            ids = np.array([index[c] for c in line], dtype=int)
        except KeyError as err:
            raise ValueError(f"训练词表里没有字 {err.args[0]!r}") from None
        # 一段最多拿 context + 1 个字。最后的目标又是下一段的开头。
        for start in range(0, len(ids) - 1, context):
            window = ids[start:start + context + 1]
            examples.append((window[:-1], window[1:]))
    return examples


# %% 2
def init(vocab_size, context, d, seed):
    rng = np.random.default_rng(seed)

    def weight(rows, cols):
        return rng.normal(0.0, 0.1, (rows, cols))

    return {
        "tok": weight(vocab_size, d),
        "pos": weight(context, d),
        "q": weight(d, d),
        "k": weight(d, d),
        "v": weight(d, d),
        "o": weight(d, d),
        "up": weight(d, 2 * d),
        "down": weight(2 * d, d),
        "head": weight(d, vocab_size),
    }


def rms(x):
    scale = np.sqrt(np.mean(x * x, axis=-1, keepdims=True) + 1e-5)
    return x / scale


def softmax(x):
    weights = np.exp(x - x.max(axis=-1, keepdims=True))
    return weights / weights.sum(axis=-1, keepdims=True)


# %% 3
def attention(q, k, v, heads):
    # 这里每次相乘的都是二维矩阵，A.dot(B) 与讲义的 A @ B 相同。
    t, d = q.shape
    if heads < 1 or d % heads:
        raise ValueError("头数应为正整数，且每个头分到的列数必须相同")
    width = d // heads
    future = np.triu(np.ones((t, t), dtype=bool), k=1)
    weights = np.empty((heads, t, t))
    joined = np.empty((t, d))
    for h in range(heads):
        cols = slice(h * width, (h + 1) * width)
        scores = q[:, cols].dot(k[:, cols].T) / np.sqrt(width)
        # 先遮住未来再分配概率。当前位置在对角线上，仍然可见。
        weights[h] = softmax(np.where(future, -np.inf, scores))
        joined[:, cols] = weights[h].dot(v[:, cols])
    return joined, weights


# %% 4
def forward(p, ids, heads):
    t = len(ids)
    if not 1 <= t <= len(p["pos"]):
        raise ValueError("输入至少一个字，且不能超过位置表的长度")
    x = p["tok"][ids] + p["pos"][:t]
    n = rms(x)
    q, k, v = n.dot(p["q"]), n.dot(p["k"]), n.dot(p["v"])
    joined, weights = attention(q, k, v, heads)
    a = x + joined.dot(p["o"])                  # 第一条残差，混合不同位置
    f = np.tanh(rms(a).dot(p["up"]))
    z = a + f.dot(p["down"])                    # 第二条残差，处理每个位置的特征
    logits = rms(z).dot(p["head"])              # (T, D) @ (D, V) -> (T, V)
    cache = dict(x=x, n=n, q=q, k=k, v=v, joined=joined, weights=weights, a=a, f=f, z=z)
    return logits, cache


def loss_grad(logits, targets):
    t = len(targets)
    rows = np.arange(t)
    # 直接算对数概率，避免先得到接近 0 的概率，再对 0 取对数。
    shifted = logits - logits.max(axis=1, keepdims=True)
    logp = shifted - np.log(np.exp(shifted).sum(axis=1, keepdims=True))
    loss = -logp[rows, targets].mean()
    dlogits = np.exp(logp)
    dlogits[rows, targets] -= 1
    return float(loss), dlogits / t


# %% 5
def rms_backward(dy, x):
    # 第 23 课：分母也依赖 x。每一行独立求导。
    r = np.sqrt(np.mean(x * x, axis=-1, keepdims=True) + 1e-5)
    y = x / r
    return (dy - y * np.mean(dy * y, axis=-1, keepdims=True)) / r


def attention_backward(djoined, q, k, v, weights, heads):
    dq, dk, dv = np.empty_like(q), np.empty_like(k), np.empty_like(v)
    width = q.shape[1] // heads
    for h in range(heads):
        cols = slice(h * width, (h + 1) * width)
        w = weights[h]
        dy = djoined[:, cols]
        # 本头输出是 w @ v。先求两个输入的梯度。
        dv[:, cols] = w.T.dot(dy)
        dw = dy.dot(v[:, cols].T)
        # 每一行的 Softmax 反传。被遮住的格子 w = 0，梯度也为 0。
        ds = w * (dw - (dw * w).sum(axis=1, keepdims=True))
        dq[:, cols] = ds.dot(k[:, cols]) / np.sqrt(width)
        dk[:, cols] = ds.T.dot(q[:, cols]) / np.sqrt(width)
    return dq, dk, dv


def backward(p, ids, heads, cache, dlogits):
    x, n, a, f, z = cache["x"], cache["n"], cache["a"], cache["f"], cache["z"]
    g = {}
    # 对照 forward 倒着走。线性层 Y = X @ W 有两条回路。
    g["head"] = rms(z).T.dot(dlogits)
    dz = rms_backward(dlogits.dot(p["head"].T), z)

    g["down"] = f.T.dot(dz)
    df = dz.dot(p["down"].T)
    du = df * (1 - f * f)                    # tanh 的导数
    g["up"] = rms(a).T.dot(du)
    da = dz + rms_backward(du.dot(p["up"].T), a)

    g["o"] = cache["joined"].T.dot(da)
    djoined = da.dot(p["o"].T)
    dq, dk, dv = attention_backward(
        djoined, cache["q"], cache["k"], cache["v"], cache["weights"], heads
    )
    g["q"] = n.T.dot(dq)
    g["k"] = n.T.dot(dk)
    g["v"] = n.T.dot(dv)
    dn = dq.dot(p["q"].T) + dk.dot(p["k"].T) + dv.dot(p["v"].T)
    dx = da + rms_backward(dn, x)

    g["pos"] = np.zeros_like(p["pos"])
    g["pos"][:len(ids)] = dx
    g["tok"] = np.zeros_like(p["tok"])
    np.add.at(g["tok"], ids, dx)             # 同一个字出现在多处，梯度要相加
    return g


# %% 6
def adam_step(p, grads, state, lr):
    if not state:
        state["step"] = 0
        state["m"] = {k: np.zeros_like(w) for k, w in p.items()}
        state["v"] = {k: np.zeros_like(w) for k, w in p.items()}
    state["step"] += 1                       # 所有参数共享这一个步号
    t = state["step"]
    for k, g in grads.items():
        state["m"][k] = 0.9 * state["m"][k] + 0.1 * g
        state["v"][k] = 0.999 * state["v"][k] + 0.001 * g * g
        m_hat = state["m"][k] / (1 - 0.9 ** t)
        v_hat = state["v"][k] / (1 - 0.999 ** t)
        p[k] -= lr * m_hat / (np.sqrt(v_hat) + 1e-8)


def evaluate(p, examples, heads):
    total, count = 0.0, 0
    for x, y in examples:
        logits, _ = forward(p, x, heads)
        loss, _ = loss_grad(logits, y)
        total += loss * len(y)               # 短窗口少算几题
        count += len(y)
    if not count:
        raise ValueError("至少需要一句含两个字的文本")
    return total / count


def fit(p, train, valid, heads, steps, lr, seed):
    rng = np.random.default_rng(seed)
    state = {}
    interval = max(1, steps // 10)
    history = [[0, evaluate(p, train, heads), evaluate(p, valid, heads)]]
    for step in range(1, steps + 1):
        x, y = train[rng.integers(len(train))]
        logits, cache = forward(p, x, heads)
        _, dlogits = loss_grad(logits, y)
        grads = backward(p, x, heads, cache, dlogits)
        adam_step(p, grads, state, lr)
        if step % interval == 0 or step == steps:
            history.append([step, evaluate(p, train, heads), evaluate(p, valid, heads)])
    return history


# %% 7
def generate(p, chars, prompt, heads, count, temperature, seed):
    if not prompt or count < 0 or temperature < 0:
        raise ValueError("开头不能为空，续写字数和温度都不能为负")
    if any(c not in chars for c in prompt):
        raise ValueError("开头包含训练词表以外的字")
    rng = np.random.default_rng(seed)
    context = len(p["pos"])
    ids = [chars.index(c) for c in prompt]
    for _ in range(count):
        logits, _ = forward(p, ids[-context:], heads)
        row = logits[-1]                     # 只有最后一行预测还没写出的字
        if temperature == 0:
            nxt = np.argmax(row)
        else:
            probs = softmax((row - row.max()) / temperature)
            nxt = rng.choice(len(chars), p=probs)
        ids.append(nxt)
    return "".join(chars[i] for i in ids)
