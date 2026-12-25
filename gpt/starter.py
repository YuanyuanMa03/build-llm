"""复制成 my_gpt.py。每完成一段就运行 python3 gpt/verify.py my_gpt.py --stage 1，
把末尾的 1 换成当前步骤。允许自己添加辅助函数。

尺寸约定：V 种字，C 个位置，D 个特征，H 个头，当前输入长 T，1 ≤ T ≤ C。
学习参数和中间计算使用 float64，字编号使用整数。
"""
import numpy as np


# %% 1
def vocab(text):
    """按第一次出现的顺序保留每种字，略过换行，返回字符串。"""
    raise NotImplementedError("先给每个字一个编号")


def samples(text, chars, context):
    """按换行分句。每句切成若干 (x, y)，放入列表。两者都是一维整数数组。
    x 长度最多 context，y 比它右移一字。最后一题的目标是下一段开头。
    例如「夜猫赢了！」的编号为 01234，窗口 3 得到 012→123 和 3→4。
    每个相邻字对恰好出现一次。句子不足两字就跳过，词表外的字抛 ValueError。
    """
    raise NotImplementedError("把预测题和答案错开一格")


# %% 2
def init(vocab_size, context, d, seed):
    """使用 np.random.default_rng(seed)，建议从均值 0、标准差 0.1 的正态分布取值。
    返回九张独立权重表组成的字典。键和形状如下：
    tok (V,D)，pos (C,D)，q、k、v、o 各 (D,D)，up (D,2D)，down (2D,D)，head (D,V)。
    """
    raise NotImplementedError("先画出每张表的行和列")


def rms(x):
    """沿最后一维做 RMSNorm。均方值加 1e-5，再开方。"""
    raise NotImplementedError("保留被求平均的维度，让除法逐行进行")


def softmax(x):
    """沿最后一维做稳定的 Softmax。"""
    raise NotImplementedError("每一行都先减去自己的最高分")


# %% 3
def attention(q, k, v, heads):
    """三份输入均为 (T,D)。把列连续均分给 H 个头，不能平分则抛 ValueError。
    每头缩放点积、遮住未来、归一化、取值。返回 (joined, weights)，
    形状分别为 (T,D)、(H,T,T)。这一步还不乘 o。
    """
    raise NotImplementedError("先想清第一行能看哪些位置，再推广到每一行")


# %% 4
def forward(p, ids, heads):
    """输入 1 到 C 个字编号。查字表加位置表得到 x。
    x → RMS → 投影 Q/K/V → 多头注意力 → 乘 o → 加回 x 得 a
    a → RMS → 乘 up → tanh → 乘 down → 加回 a 得 z
    z → RMS → 乘 head 得 logits。返回 (logits, cache)，cache 自行设计。
    """
    raise NotImplementedError("给每个位置的下一个字打分，留下反传所需的量")


def loss_grad(logits, targets):
    """(T,V) 原始分数和 (T,) 正确编号 → (平均交叉熵, 对 logits 的梯度)。
    直接算稳定的对数概率，让分差很大的错题也能得到有限损失。
    """
    raise NotImplementedError("注意平均损失的梯度也要除以 T")


# %% 5
def backward(p, ids, heads, cache, dlogits):
    """根据 forward 的中间量返回九张梯度表，键与尺寸同 p。不得就地改输入。
    可拆出 RMSNorm 和单头注意力的反传，逐条检查两次残差和重复字的累加。
    """
    raise NotImplementedError("先从输出头回到 z，再依次求 a 和 x 的梯度")


# %% 6
def adam_step(p, grads, state, lr):
    """原地更新参数及状态，返回 None。state 初始为空字典。
    Adam 的系数为 0.9 和 0.999，校正偏差，开方后加 1e-8。不裁剪、不加权重衰减。
    """
    raise NotImplementedError("同一步的所有权重共用一个步号")


def evaluate(p, examples, heads):
    """冻结模型，按目标字数计算整个样本集的平均交叉熵。"""
    raise NotImplementedError("最后一个窗口可能短一些")


def fit(p, train, valid, heads, steps, lr, seed):
    """原地训练 steps 步。循环外按 seed 创建一个随机数生成器，每步等概率抽一个训练样本。
    在第 0 步、每隔 max(1, steps // 10) 步和最后一步各记录一次。
    返回列表，每条为 [步号, 训练平均损失, 验证平均损失]。保留最后一步参数。
    """
    raise NotImplementedError("只在训练样本上反传，验证时不更新")


# %% 7
def generate(p, chars, prompt, heads, count, temperature, seed):
    """保留 prompt，逐个追加 count 个字。每次只读末尾 C 个字，位置从 0 起。
    用最后一行分数。温度为 0 取第一个最高分，否则按温度分布随机抽样。
    循环外按 seed 创建一个随机数生成器，各步共用。空开头、未知字、负字数或负温度均抛 ValueError。
    """
    raise NotImplementedError("下一轮把新字当输入")
