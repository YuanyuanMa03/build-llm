# 结课项目 · 从空文件写出能训练的小型 GPT

[打开互动项目](https://yuanyuanma03.github.io/build-llm/#/gpt)　·　[独立验收](https://yuanyuanma03.github.io/build-llm/#/gpt/exam)　·　[回到 33 课](../README.md)

电竞社赢了决赛，门口的橘猫被欢呼声吓跑了。直播间有两条消息。

```text
夜猫赢了！
橘猫跑了！
```

只给程序一个「猫」，它没法知道你说的是战队还是小猫。上次的[两字模型](../mini_lm/从一个字到两个字.md)能区分「夜猫」和「橘猫」。现在把两句拉长成「夜猫在桥上赢了！」和「橘猫在桥上跑了！」。预测动作时，连最后四个字都一样了。怎样让「上」这个位置读到开头的线索？

你将用 NumPy 写一个单层、只看当前位置和过去的 Transformer。让它读一段文字，在**每个位置**猜下一个字。猜错后沿计算过程往回算，更新模型里的每一张参数表。生成时再把刚选出的字送回去。这就是本次要做的小型 GPT。

**交付物**为 `my_gpt.py`、训练得到的权重、能复现训练的命令，以及一份记录着训练前后续写和失败例子的短报告。先用两句话检查程序能不能学，再换一批自己的语料。

## 先让第一个测试通过

**在网页上写。** 进入[第 1 关](https://yuanyuanma03.github.io/build-llm/#/gpt/1)，按要求补上函数体。网页用 Pyodide 在浏览器里运行 Python 和 NumPy，验收时会把前几关的代码和当前关接在一起。改动前面一关后，需要重新验收它和后续各关。在编辑器下方展开「改个数字，单独跑自测」，里面已经接好了前面几关和当前关的自测。改一行输入或加一句 `print`，点「运行自测」。它只帮你排错，不计入正式验收。自测草稿不会保存。

**在本机写。** 准备 Python 3.9 或更高版本和 NumPy。下载本仓库，在能看到 `gpt` 目录的地方打开终端。已有课程环境的话，用它执行最后一行即可。

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install "numpy>=1.24"
```

Windows PowerShell 下先运行 `py -3 -m venv .venv`，再用 `.\.venv\Scripts\python.exe` 代替本页命令里的 `python`，无需激活环境。

在仓库根目录新建 `my_gpt.py`，第一行写 `import numpy as np`。下文每一关都会给出函数名、输入和返回值。想少打几个函数头，可以把 [starter.py](starter.py) **另存为** `my_gpt.py`。把测试用的打印、读文件和训练命令留在另一个文件里，导入模型时只需定义函数。

```bash
python gpt/verify.py my_gpt.py --stage 1
```

第一次会失败。先读报错里缺少的函数名。做完一关，把 `--stage` 后面的数字改成关号，前面写的函数也会复测。验收器和训练脚本都会在本机执行指定的程序，只运行自己的代码或已核实的文件。

| 你要做到 | 函数 | 忘了就回看 |
| --- | --- | --- |
| [1 · 切出训练题](https://yuanyuanma03.github.io/build-llm/#/gpt/1) | `vocab`、`samples` | [第 22 课](../22-bpe.md)、[第 24 课](../24-train-loop.md) |
| [2 · 建好参数表](https://yuanyuanma03.github.io/build-llm/#/gpt/2) | `init`、`rms`、`softmax` | [第 02 课](../02-vectors.md)、[第 08 课](../08-layernorm.md) |
| [3 · 让每个字回看前文](https://yuanyuanma03.github.io/build-llm/#/gpt/3) | `attention` | [第 05 课](../05-attention.md)、[第 06 课](../06-self-attention.md)、[第 07 课](../07-multi-head.md) |
| [4 · 给候选字打分](https://yuanyuanma03.github.io/build-llm/#/gpt/4) | `forward`、`loss_grad` | [第 09 课](../09-transformer-block.md)、[第 10 课](../10-ffn.md)、[第 11 课](../11-cross-entropy.md)、[第 20 课](../20-mini-gpt.md) |
| [5 · 从错误追到每个参数](https://yuanyuanma03.github.io/build-llm/#/gpt/5) | `backward` | [第 12 课](../12-backprop.md)、[第 23 课](../23-backward.md) |
| [6 · 训练并独立评分](https://yuanyuanma03.github.io/build-llm/#/gpt/6) | `adam_step`、`evaluate`、`fit` | [第 13 课](../13-optimizer.md)、[第 24 课](../24-train-loop.md) |
| [7 · 逐字生成](https://yuanyuanma03.github.io/build-llm/#/gpt/7) | `generate` | [第 14 课](../14-sampling.md)、[第 15 课](../15-temperature.md) |

`assert` 会检查条件是否成立，失败时就停在那一行。若一个测试没有任何输出，且程序正常结束，说明它通过了。遇到异常，可以打印输入和中间结果，找出**第一个**与手算不符的值。

**先看一眼训练结果。** 回到[项目首页](https://yuanyuanma03.github.io/build-llm/#/gpt)，点击「从零训练并生成」，用示范版分别试「夜猫集合去」和「橘猫集合去」。记下两句起初都续了什么，训练后又变成了什么。完成七关后，用自己的实现重复这次实验。网页会在当前浏览器保存代码，训练结果只临时保留。点「下载完整项目 .zip」即可带走本次程序、训练和验证文本、末步权重、实验记录和报告提纲。示范版和自己的版本分开标记。解压后在该目录运行 `python3 replay.py` 重载两句续写，用 `python3 replay.py --retrain` 按原设置重新训练。

## 1　给每个位置出一道题

**`vocab(text) → str`**　按第一次出现的顺序保留训练文本里的字，每个字只记一次。只忽略换行符 `\n`，保留空格和标点。「夜猫赢了！」「橘猫跑了！」共用一套编号。

```text
字   夜  猫  赢  了  ！  橘  跑
号    0   1   2   3   4   5   6
```

**`samples(text, chars, context) → [(x, y), …]`**　`chars` 是上一步的字符串。可以用 `enumerate(chars)` 建一个字到编号的字典。遇到词表之外的字要报 `ValueError`。训练和验证共用这本字典，别给验证句重新编号。

**只学过列表和循环？** 先让 `seen = {}` 记下出现过的字。循环中遇到新字时，用 `seen[c] = len(seen)` 给它编号。按插入顺序遍历字典的键，`"".join(seen)` 就是词表。`samples` 要用传进来的 `chars` 编号，试着用 `for i, c in enumerate(chars)` 重建对应关系。把每一行的编号存进列表 `numbers`，用 `ids = np.array(numbers, dtype=int)` 变成能切片的整数数组。用 `print(ids, ids.shape)` 看看它装了几个数。

先逐行切开，再对每一行做题。`context` 是一次最多能读的字数，至少为 1。假设它是 3，第一句恰好拆成两块。

| 输入 `x` | 正确答案 `y` | 其中的预测 |
| --- | --- | --- |
| 夜 猫 赢 | 猫 赢 了 | 夜→猫，夜猫→赢，夜猫赢→了 |
| 了 | ！ | 了→！ |

长度为 `L` 的一句话只有 `L - 1` 道题。用 `range(0, L - 1, context)` 找各块起点 `i`，终点 `j` 取 `i + context` 和 `L - 1` 中较小者。切 `ids[i:j]` 得输入，切 `ids[i+1:j+1]` 得答案。两者都是一维整数数组。尾块短也要保留，空行和单字行没有题可出。每块开始时模型都重新读，上一块的上下文不会带过来。

**自测 1**　网页里直接点「运行自测」。如果在本机，把这段保存到与 `my_gpt.py` 同目录的 `check.py`，执行 `python check.py`。以后每关的自测都接在它末尾。通过后试试把窗口从 3 改成 4，先猜一共剩几块，再相应调整断言。尝试完后恢复原值。

```python
import numpy as np
import my_gpt as g

text = "夜猫赢了！\n橘猫跑了！"
chars = g.vocab(text)
assert chars == "夜猫赢了！橘跑"
chunks = g.samples(text, chars, 3)
assert len(chunks) == 4
assert chunks[0][0].tolist() == [0, 1, 2]
assert chunks[1][1].tolist() == [4]
assert sum(len(y) for x, y in chunks) == 8
```

如果出现「！→橘」，说明两条互不相干的消息被接成了一条。实际训练前先把完整消息分到训练集和验证集，再各自切块。

## 2　从两张表取出一行向量

「猫」的编号是 1。让它带着 16 个可以学习的数，再加上「我在第几个位置」对应的 16 个数。这样两处相同的字也可以带着不同的位置信息。

**先试两行数。** 设 `tok = np.array([[1., 2.], [3., 4.]])`，编号 0 是「夜」，1 是「猫」。`tok[[1, 0, 1]]` 会按顺序取出三行，第一行和第三行相同。如果再把位置向量 `[0, 0]`、`[0, 1]`、`[0, 2]` 分别加上去，两处「猫」就变成了 `[3, 4]` 和 `[3, 6]`。这一步还不用知道前文，跨位置传信息要等下一关。

**`init(vocab_size, context, d, seed) → p`**　用 `np.random.default_rng(seed)` 建一个随机数生成器，按下表顺序为每张表调用一次 `rng.normal(0, 0.1, size=形状)`。用默认的 `float64`，方便后面验算梯度。返回以表名为键的字典。无偏置项。`V` 是不同字数，`C` 是上下文上限，`D` 是每个位置的特征数，`T` 是本次实际输入长度。

| 表名 | 形状 | 用途 |
| --- | --- | --- |
| `tok` | `(V, D)` | 按字的编号查一行 |
| `pos` | `(C, D)` | 按位置查一行，从 0 开始 |
| `q`、`k`、`v`、`o` | 各 `(D, D)` | 生成查询、键、值，把各头读到的内容重新组合 |
| `up`、`down` | `(D, 2*D)`、`(2*D, D)` | 在每个位置把特征展开，再压回原宽度 |
| `head` | `(D, V)` | 把一个位置的特征变成全词表的分数 |

**三个 NumPy 动作**足够你写出大部分前向计算。`X.shape` 显示每个方向有多少个数。`X @ W` 是矩阵乘法，`(T,D) @ (D,V)` 得 `(T,V)`。对这里的二维数组，也可以写成 `X.dot(W)`。`X * W` 是对应位置相乘，行列数对不上时要特别留意 NumPy 有没有自动扩展。比如 `(T,D) / (T,1)` 会让每行各除以一个数。

**`rms(x) → 数组`**　每行独立算平方的平均值，加 `1e-5` 后开平方，再用原行除以它。用 `np.mean(x*x, axis=-1, keepdims=True)` 保留末尾的单列。这里不用减均值。`[3,4]` 对应的除数约为 `√12.5`，两项分别变成约 `0.849`、`1.131`。

**`softmax(x) → 数组`**　同样只沿最后一维处理。每行先减自己的最大值，再用 `np.exp` 取指数，最后除以本行指数之和。写成能处理多行的版本，稍后既会给前文位置分配注意力，也会给词表中的字分配概率。

**自测 2**　算一下 2400 个参数是怎样分到九张表里的。

```python
p = g.init(len(chars), 8, 16, 7)
assert sum(a.size for a in p.values()) == 2400
np.testing.assert_allclose(g.rms(np.array([[3., 4.]])), [[0.848528, 1.131370]], atol=1e-6)
s = g.softmax(np.array([[1000., 1000.], [1., 0.]]))
np.testing.assert_allclose(s, [[.5, .5], [.731059, .268941]], atol=1e-6)
```

## 3　把「猫」的注意力分给前文

**`attention(q, k, v, heads) → (joined, weights)`**　输入已经是三张投影后的 `(T,D)` 数组。第 `i` 行查询 `q[i]` 提出「我想找什么」，第 `j` 行键 `k[j]` 供它匹配，值 `v[j]` 是匹配后能读到的内容。每个头只用连续的几列，自己算一次匹配。先用循环逐头写，便于打印检查。

1. `H = heads`，每头宽度 `B = D // H`。头数必须为正且能整除 `D`，否则抛出 `ValueError`。第 `h` 头取 `h*B:(h+1)*B` 这些列，分别得到 `Q、K、U`，都为 `(T,B)`。这里用 `U` 表示这个头的值。
2. 算 `S = Q @ K.T / np.sqrt(B)`。`S[i,j]` 表示位置 `i` 对位置 `j` 的匹配分。`.T` 把行列对调。
3. 用 `np.triu(np.ones((T,T), dtype=bool), k=1)` 标出主对角线上方，把这些分数填成 `-np.inf`。第 0 行仍能看第 0 列。填成 0 会让未来的字也抢到概率。
4. 得到 `A = softmax(S)`，这个头读到 `A @ U`。用 `np.concatenate(各头输出, axis=1)` 拼回 `(T,D)` 的 `joined`。用 `np.stack(各头的A)` 得到 `(H,T,T)` 的 `weights`。`p["o"]` 留到下一关再乘。

**手算双头。** 让每个头只有一列。下面第一个头的第二行分数是 `[ln 3, 0]`。取指数得 `[3,1]`，分配成 `[0.75,0.25]`，读到 `0.75×4 + 0.25×0 = 3`。第二个头只看到两个 0 分，平分后读到 `(8+2)/2 = 5`。第一行无论哪个头都只能看自己。

**自测 3**　第二个字的内容突然变成 999，第一行的结果会变吗？

```python
q = np.array([[0., 0.], [1., 1.]])
k = np.array([[np.log(3), 0.], [0., 0.]])
v = np.array([[4., 8.], [0., 2.]])
joined, w = g.attention(q, k, v, 2)
np.testing.assert_allclose(joined, [[4., 8.], [3., 5.]])
assert w.shape == (2, 2, 2)
np.testing.assert_allclose(w[0], [[1., 0.], [.75, .25]])
v[1] = 999
np.testing.assert_allclose(g.attention(q, k, v, 2)[0][0], [4., 8.])
```

## 4　从整段输入算到一个损失

**`forward(p, ids, heads) → (logits, cache)`**　`ids` 是 `T` 个整数，长度在 1 到 `C` 之间。把下面每行翻译成 NumPy。表名如 `up` 代表 `p["up"]`。`cache` 是你自己设计的字典，留好每一行的中间结果，第 5 关要按相反顺序用到。这里缓存的是求导所需的数值，与第 18 课生成时复用的 KV 缓存用途不同。

```text
x = tok[ids] + pos[:T]                       每个位置取两行相加
n = rms(x)
q = n @ q表，k = n @ k表，v = n @ v表
joined, weights = attention(q, k, v, heads)   各位置交换信息
a = x + joined @ o                           第一条残差
b = rms(a)
f = tanh(b @ up)                             每个位置独立变换，宽度变成 2D
z = a + f @ down                             第二条残差，宽度回到 D
u = rms(z)
logits = u @ head                            T 行，每行 V 个分数
```

残差就是把修改量加回原值。检查两次加法的左右两边都是 `(T,D)`。`np.tanh` 把数弯到 −1 和 1 之间，让两次矩阵乘法中间有一个非线性变化。

**`loss_grad(logits, targets) → (loss, dlogits)`**　现在每行有 `V` 个字可选。和刚才在 `T` 个位置间分配注意力一样，先按行减最大值，称新矩阵为 `s`。每行的对数概率是 `s - np.log(np.exp(s).sum(axis=-1, keepdims=True))`。用 `[np.arange(T), targets]` 取每行正确字那一项，取负再求平均。直接取对数概率能避免极小概率先变成 0。

`dlogits` 记录每个分数稍微增大时，损失会怎样变。从 `softmax(logits)` 得到一个新数组，每行在正确字那一列减 1，最后整张表除以 `T`。同分的两个候选猜第一个，梯度为 `[-0.5, 0.5]`。沿梯度反方向走，会给第一个加分。

**自测 4**　先改第三个字。能看到「夜猫」的前两行分数必须完全不受影响。再把两道题都设成平局，注意平均后每项梯度只剩一半。

```python
ids = np.array([0, 1, 2])
scores, _ = g.forward(p, ids, 2)
changed, _ = g.forward(p, np.array([0, 1, 6]), 2)
assert scores.shape == (3, len(chars))
np.testing.assert_allclose(scores[:2], changed[:2], atol=1e-10)
loss, dl = g.loss_grad(np.zeros((2, 2)), np.array([0, 1]))
np.testing.assert_allclose(loss, np.log(2))
np.testing.assert_allclose(dl, [[-.25, .25], [.25, -.25]])
```

## 5　把梯度送回九张参数表

**`backward(p, ids, heads, cache, dlogits) → grads`**　新建与 `p` 键和形状完全相同的全零字典，例如用 `np.zeros_like` 创建每张表。只计算梯度，原参数、输入编号和 `dlogits` 保持不动。下面的 `dX` 都指损失对 `X` 的梯度，形状与 `X` 一样。建议分四段写，每段结束时检查形状。

### 5.1　先搞懂两个动作

**乘法要反过来。** 若 `Y = X @ W`，已知 `dY`，就有 `dW = X.T @ dY`、`dX = dY @ W.T`。拿 `X = [[2,3]]`、`W = [[4],[5]]` 试试，输出是 23。假设损失对输出的斜率是 2，第一项权重多 0.01，输出多 0.02，损失约多 0.04。于是该权重的梯度是 4。按上式算得 `dW = [[4],[6]]`、`dX = [[8,10]]`。

**分叉后要相加。** 若 `z = a + F(a)`，`a` 直接参与一次加法，又通过 `F` 影响结果。直接这条路贡献 `dz`，沿 `F` 内部的计算倒推回来还会有一份。用 `F(a) = 2a` 试算，合起来应是 `3 * dz`。漏掉直连的那一份，代码仍能跑，数值却不对。

### 5.2　输出头、归一化和前馈层

先写一个辅助函数 `rms_backward(dy, x)`，下文简写为 `R(dy, x)`。给定 `y = rms(x)` 和来自下一步的 `dy`，它返回 `dx`。令 `r` 为第 2 关那个每行一个数的除数，`y = x / r`。若只写 `dy / r`，就漏算了改变 `x` 也会改变除数的影响。把第二项也算进去，得到下面的公式。

```text
R(dy, x) = (dy - y * np.mean(dy * y, axis=-1, keepdims=True)) / r
```

从最后一行往回写。左侧带「表」的量存入 `grads`。`*` 逐项乘，`@` 做矩阵乘法。

```text
dhead表 = u.T @ dlogits
dz      = R(dlogits @ head.T, z)
ddown表 = f.T @ dz
df      = dz @ down.T
dt      = df * (1 - f*f)          t 是 b @ up，tanh(t) 的导数是 1 - tanh(t)²
dup表   = b.T @ dt
da      = dz + R(dt @ up.T, a)    记得加上第二条残差的直达分量
do表    = joined.T @ da
djoined = da @ o.T
```

`df` 和 `dt` 都有 `2D` 列，`da` 和 `djoined` 都有 `D` 列。现在你已经算出了九张表里的四张。

### 5.3　每个头怎样往回传

按第 3 关相同的列范围，取出各头的 `Q、K、U`，以及 `G = djoined[:, 该头列]`，取 `A = weights[h]`。前向的最后一步是 `A @ U`，可以直接套乘法规则。

```text
dU = A.T @ G
dA = G @ U.T
dS = A * (dA - np.sum(dA * A, axis=-1, keepdims=True))
dQ = dS @ K / √B
dK = dS.T @ Q / √B
```

为什么 `dS` 要减掉这一项？某个位置的概率上升，别人的概率就得让出一部分。`sum(dA * A)` 是这一行按当前概率加权的平均影响。高于平均的部分和低于平均的部分会抵消，所以每行 `dS` 之和应接近 0。被遮住的位置 `A=0`，对应梯度也为 0。

**回到第 3 关的手算。** 用修改 `v` 之前的数，只对第一头第二行的输出 3 求导。上游给这行 1，其他位置给 0。`dA` 这一行是 `[4,0]`，加权平均为 3，因此 `dS = [0.75×(4−3), 0.25×(0−3)] = [0.75, −0.75]`。再乘键，得到这一行的 `dQ = 0.75 ln 3 ≈ 0.824`。若得到的只有正数，先检查是否漏减了平均值。

按列把所有头的 `dQ、dK、dU` 分别拼回 `dq、dk、dv`。三者都是 `(T,D)`。三个投影共享同一个输入 `n`，因此有三条路要汇合。

```text
dq表 = n.T @ dq，dk表 = n.T @ dk，dv表 = n.T @ dv
dn   = dq @ q表.T + dk @ k表.T + dv @ v表.T
dx   = da + R(dn, x)              加上第一条残差的直达分量
```

### 5.4　同一个字出现两次怎么办

`x` 是两张表查出来的行相加，`dx` 要各交给它们一份。`pos` 只给前 `T` 行累加，未用行保持零。`tok` 用 `np.add.at(grads["tok"], ids, dx)`。例如编号 `[1,0,1]` 收到单列梯度 `[2,3,5]`，编号 1 应当收到 `2+5=7`。写成 `grads["tok"][ids] += dx` 时，重复编号可能只加到一次。

**自测 5**　给「猫」的一个参数分别加、减十万分之一，直接观察损失变化。每次都重跑前向，最后还原。下面故意让「猫」出现两次。

```python
x = np.array([1, 0, 1])
y = np.array([0, 1, 2])
logits, cache = g.forward(p, x, 2)
loss, dl = g.loss_grad(logits, y)
grads = g.backward(p, x, 2, cache, dl)
assert grads.keys() == p.keys()
for name in p:
    assert grads[name].shape == p[name].shape

def cost():
    return g.loss_grad(g.forward(p, x, 2)[0], y)[0]

eps = 1e-5
old = p["tok"][1, 0]
p["tok"][1, 0] = old + eps
plus = cost()
p["tok"][1, 0] = old - eps
minus = cost()
p["tok"][1, 0] = old
estimate = (plus - minus) / (2 * eps)
np.testing.assert_allclose(grads["tok"][1, 0], estimate, rtol=1e-4, atol=1e-6)
```

这一格通过后，在网页点击「验收到第 5 关」或在本机运行 `python gpt/verify.py my_gpt.py --stage 5`。验收器还会传入另一组上游梯度，逐个扰动小矩阵里的每个参数。若输出头就错了，检查有没有直接使用传入的 `dlogits`，这里不用再除一次 `T`。若只有查询和键出错，先查每头的缩放与 `dS`。若最后只剩词嵌入出错，回来看重复编号。

## 6　先让它记住两句话，再谈泛化

**`adam_step(p, grads, state, lr) → None`**　`state` 第一次传空字典。给每张表准备两张同形状的零表 `m` 和 `v`。每调用一次，整台模型共用的步号 `t` 加 1。下面的 `g` 是某一张表的梯度，`v` 是梯度平方的滑动平均，与注意力的值表无关。

```text
m = 0.9*m   + 0.1*g
v = 0.999*v + 0.001*g*g
m_hat = m / (1 - 0.9**t)
v_hat = v / (1 - 0.999**t)
参数 -= lr * m_hat / (sqrt(v_hat) + 1e-8)
```

每次把新的 `m、v、t` 留在 `state` 里，原地改 `p`。第一步若 `g=2`、`lr=0.01`，校正后 `m_hat=2`、`v_hat=4`，参数应减少约 0.01。不要在每步训练时清空状态，也不要在更新每张表时各加一次步号。

**`evaluate(p, examples, heads) → float`**　每块都用原句的输入和正确答案计算损失。训练过的参数保持不变。第 4 关返回的是块内平均损失，先乘回该块的目标数再累加，最后除以总目标数。整组没有一道题时抛出 `ValueError`。若两块分别有 3 题和 1 题，平均损失分别为 1 和 5，整体就是 `(3×1+1×5)/4 = 2`。

**`fit(p, train, valid, heads, steps, lr, seed) → 记录列表`**

1. 在循环外创建一次 `state = {}` 和 `rng = np.random.default_rng(seed)`。还没更新时先评估两组数据，记下 `[0, 训练损失, 验证损失]`。
2. 每步用 `rng.integers(len(train))` 从训练列表里选一块，依次调用 `forward → loss_grad → backward → adam_step`。下一步必须用更新后的参数重新前向。
3. 每隔 `max(1, steps // 10)` 步评估一次，最后一步也要记，别重复。每行依次放步号、完整训练集损失、完整验证集损失。返回所有行，`p` 留在最后一次更新后的状态。验证集只参与 `evaluate`。

**自测 6**　先用两条训练消息，另拿两条故意把动作对调的消息给模型打分。固定种子，打印第 0、20、100 步。对调后的句子专门测它有没有记住原搭配，并不能代表新弹幕上的实际表现。

```python
train = g.samples(text, chars, 8)
swapped = g.samples("夜猫跑了！\n橘猫赢了！", chars, 8)
history = g.fit(p, train, swapped, 2, 100, .02, 7)
print(history[0], history[2], history[-1])
assert [row[0] for row in history] == list(range(0, 101, 10))
assert history[-1][1] < history[0][1]
```

**为什么前 20 步两组损失会一起下降？** 参考实现中，对调句子的平均损失从 2.1744 降到 0.2647，第 100 步又升到 1.4667。这时训练损失已经低到约 0.0043。每句有四个目标，只有「赢」和「跑」互换了，另外三个目标「猫」「了」「！」都没换。模型把这三个字猜得更准，也可能拉低整体平均损失。要查它会不会把动作接反，下一关就把两句各截到「猫」，直接检查它猜的下一个字。

若两句话都学不会，先查训练前后的参数是否真的变过，再看第 5 关的差分检查。以后用真实留出数据挑选模型时，把验证损失最低时的权重另存一份，保留最后一批没参与挑选的文本做最终评估。

## 7　从「猫」写到感叹号

**`generate(p, chars, prompt, heads, count, temperature, seed) → str`**　保留完整输出，先放进 `prompt`，然后重复 `count` 次。

- 从 `p["pos"].shape[0]` 读出窗口上限 `C`。只取当前输出的最后 `C` 个字转成编号，重新从位置 0 开始前向计算。只裁模型输入，别把要返回的全文也裁掉。
- 取 `logits[-1]`。前面的行各自在猜它右边的字，只有最后一行在猜还没写出的字。
- 温度为 0 时取 `np.argmax`，并列选第一个。温度大于 0 时把分数先减去本行最大值，再除以温度，最后求 Softmax，用 `rng.choice(len(chars), p=概率数组)` 采样。在循环外用 `rng = np.random.default_rng(seed)` 创建一次随机数生成器，循环内每次采样都接着用它。
- 把所选编号对应的字追加到原文，下一轮会读到它。空提示、词表外的字、负温度或负生成长度均抛出 `ValueError`。长度为 0 时交还原提示。

**自测 7**　沿用上一步训好的 `p`。对两个不同开头分别生成，并把句子裁到只剩共同的最后一个字，再看丢掉了什么信息。

```python
for prefix, answer in [("夜猫", "赢"), ("橘猫", "跑")]:
    result = g.generate(p, chars, prefix, 2, 3, 0., 7)
    print(result)
    assert result.startswith(prefix + answer)
print("只给最后一个字", g.generate(p, chars, "猫", 2, 3, 0., 7))
sample = g.generate(p, chars, "猫", 2, 10, .8, 7)
assert sample == g.generate(p, chars, "猫", 2, 10, .8, 7)
assert len(sample) == 11
```

最后两行还检查了同一随机种子能否复现采样，以及总长度超过窗口后会不会漏字。换种子可能改变结果，最高概率特别大时也可能连续抽中同一个字。

## 合上讲义，交一份自己的模型

打开[空白验收](https://yuanyuanma03.github.io/build-llm/#/gpt/exam)或另建一个空文件。只看函数签名和要求重写七关，再用自己的文件跑完整个流程。网页通过验收后会出现「训练我写的 GPT」。先试默认语料，再改开头，点击「用当前权重重新生成」。要在本机复现，把下载的程序放到仓库根目录，使用下面的命令。保存前请确认 `my_gpt.npz` 是新文件名。

```bash
python gpt/verify.py my_gpt.py
python gpt/train.py my_gpt.py --prompt 夜猫集合去 --steps 300 --save my_gpt.npz
python gpt/train.py my_gpt.py --load my_gpt.npz --prompt 橘猫集合去 --count 3 --temperature 0
python gpt/train.py my_gpt.py --load my_gpt.npz --prompt 夜猫快守 --count 3 --temperature 0
```

### 先读懂第一份训练记录

打开[训练语料](train.txt)和[验证语料](valid.txt)。这次让两支战队喊口号，夜猫去北桥，橘猫去风龙。每个训练开头都有对应的另一队版本。训练文本里有「夜猫快去」和「夜猫全队守」，验证题里才出现「夜猫快守」。如果只给模型「猫快守」，它还能知道是哪队吗？

下面是一次参考实现的实测。窗口 12，每个位置有 16 个特征，2 个头，词表 19 个字，共 2848 个参数。学习率 0.01，随机种子 7，生成用温度 0。第 0 步的续写是在训练前调用同一个 `generate` 得到的。

| 输入开头 | 训练前续写的 3 个字 | 训练 300 步后续写的 3 个字 |
| --- | --- | --- |
| 夜猫集合去 | 向集向 | 北桥！ |
| 橘猫集合去 | 向集向 | 风龙！ |
| 夜猫快守 | 发集发 | 北桥！ |
| 橘猫快守 | 发集发 | 风龙！ |

| 步号 | 训练损失 | 验证损失 |
| --- | --- | --- |
| 0 | 3.1155 | 3.0552 |
| 270 | 0.3472 | 0.8845 |
| 300 | 0.3709 | 1.0735 |

随机初始化顺序、采样顺序和数值环境都可能改变结果。要判断模型到底学了什么，先比较两队只差第一个字时的输出，再比较训练句与新组合的表现。哪怕四条续写都猜对了，也不等于原句中每个位置都把高概率分给了正确字。

**第 270 步和第 300 步，你会留哪一份？** 这次记录中，第 270 步验证损失最低。[训练脚本](train.py)保存最后一步的权重、词表和头数。要比较两版，可以用相同设置从头训练 270 步，另存为 `step270.npz`，再让两个文件续写同一个开头。`--load` 用于直接生成，文件里没有 Adam 的状态。每次保存请用新的文件名。

### 换成自己的训练集

用自己的 UTF-8 文本，一行一条完整消息。先分出 `mine_train.txt`、`mine_valid.txt`。验证集留整句，字要在训练词表内，至少有一道预测题。提示词也换成你训练文本里出现过的字。训练日志要和权重一起留好。

```bash
python gpt/train.py my_gpt.py --train mine_train.txt --valid mine_valid.txt --prompt 夜猫 --steps 300 --save mine.npz
```

想先试一份现成的对照实验？打开[项目实践](../docs/项目实践.md)，把聊天记录中「听歌」和「滑板」的搭配交换，观察模型有没有跟着改口。

### 现场答辩

下面三个实验选一个给同学现场演示，再让对方临时换输入。回到自测的两句话，使用 `check.py` 里的模型配置，确保每次只改一个条件。

| 实验 | 只改这一处 | 事先写下的判断 |
| --- | --- | --- |
| 偷看未来 | 保留「夜猫」，只换后半句 | 前两行分数应保持不变，否则先查掩码 |
| 改写剧情 | 固定词表和初始参数，训练句里的「赢」和「跑」互换 | 两个开头预测的动作也应互换，排除程序写死答案 |
| 拉远线索 | 训练句换成开头那两条带「在桥上」的长句，重新建词表，保持窗口 8。生成时分别输入「夜猫在桥上」「橘猫在桥上」 | 完整输入能提供区别线索。两次都只给「猫在桥上」且贪心生成时，结果必然相同 |

报告请写清训练与验证如何划分、随机种子、窗口长度、头数、参数量、首尾两次损失、生成样例和一个失败例。**能背出两条消息证明训练流程能工作**。要讨论泛化，还需更丰富的语料与独立测试。若模型一直复读，保留这段输出，比较同一权重在温度 0 和 0.8 时的结果，分析哪部分来自采样、哪部分可能来自数据。

## 接回第 20、23、24 课

| 课堂 | 这次的取舍 | 通过后可以继续写什么 |
| --- | --- | --- |
| [20 · 组装](../20-mini-gpt.md) | 一层网络，位置表直接相加，注意力和前馈前都做 RMS 归一化，前馈用 `tanh`，每次生成重算窗口 | 对照[第 33 课](../33-numpy-llm.md)，先分头再在头内做 RoPE。移除位置表，并修改相应反向计算 |
| [23 · 求导](../23-backward.md) | 两处归一化的梯度都要传回去，另有输出前的归一化。可学习的位置表也有梯度 | 换成讲义里的 SwiGLU，重新对新增参数做差分检查 |
| [24 · 训练](../24-train-loop.md) | 每步抽一个窗口，固定学习率，使用 Adam。暂不加权重衰减、梯度裁剪和学习率调度 | 每步抽多块，先合并梯度再更新。固定总预测字数，比较验证损失和耗时 |

需要对照时，打开[参考实现](reference.py)只看卡住的一段。关掉文件，换一组数字，把那一步重新手算和实现一次。
