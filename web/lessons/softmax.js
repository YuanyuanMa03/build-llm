export const candidates = ['看电影', '逛展', '散步']

export function softmax(scores) {
  const max = Math.max(...scores)
  const weights = scores.map(x => Math.exp(x - max))
  const sum = weights.reduce((a, b) => a + b, 0)
  return weights.map(x => x / sum)
}

export function percent(p) {
  if (p > 0 && p < 0.001) return '<0.1%'
  if (p > 0.999 && p < 1) return '>99.9%'
  return `${(100 * p).toFixed(1)}%`
}

export function sample(probabilities, r) {
  for (const [i, p] of probabilities.entries()) {
    r -= p
    if (r < 0) return i
  }
  return probabilities.findLastIndex(p => p > 0)
}

export default {
  id: 1,
  name: 'Softmax',
  title: '分数怎么变成概率？',
  intro: '你正在写「一起去……」。它给三个候选词打了分，分数越高就越想选。可要按概率抽出下一个词，光有分数还不够。直接除以总分，行得通吗？',
  lab: '预测下一个词',
  goal: '把散步的分数拖到 −1，看看它的概率会怎样。',
  controls: [
    ...candidates.map((label, i) => ({
      label, key: 's' + i, min: -3, max: 6, step: 1, value: 3 - i
    })),
    { key: 'mode', label: '计算方式', options: ['直接相除', 'Softmax'], value: 0 }
  ],
  compute({s0, s1, s2, mode}) {
    const scores = [s0, s1, s2]
    const total = s0 + s1 + s2
    const probabilities = mode ? softmax(scores) : scores.map(x => total ? x / total : null)
    const valid = probabilities.every(p => p !== null && p >= 0 && p <= 1)
    let feedback
    if (mode) {
      feedback = s2 < 0
        ? '修好了！即使散步得了负分，它也有机会被选中。现在抽几次试试。'
        : '分数先取指数，再除以指数的总和。把散步调成负分，再和直接相除比一比。'
    } else if (total === 0) {
      feedback = '总分是 0，不能做除法。试试切到 Softmax，看它能不能处理这组分数。'
    } else if (!valid) {
      feedback = '出现了负概率！这样的抽签没法进行。保留这些分数，切到 Softmax 试试。'
    } else if (total < 0) {
      feedback = '除以负的总分，分数的高低顺序会翻转。试试 Softmax 能不能保留原来的顺序。'
    } else {
      feedback = '每个词的分数除以总分，正好加起来是 100%。如果一个词得了负分呢？'
    }
    return {probabilities, scores, valid, feedback, solved: mode === 1 && s2 < 0}
  },
  takeaway: '先把每个分数变成 e 的幂，负分也就有了正的权重。再用各自的权重除以总权重，就得到一组和为 1 的概率。这个操作叫 Softmax。两个词相差 1 分，高分词的概率就是低分词的约 2.72 倍。',
  code: `import numpy as np

def softmax(x):
    x = np.asarray(x, dtype=float)
    weights = np.exp(x - x.max(axis=-1, keepdims=True))
    return weights / weights.sum(axis=-1, keepdims=True)

print(softmax([3, 2, -1]).round(4))`,
  quiz: {
    question: '新版输入法给每个候选词都加了 10 分。经过 Softmax，看电影的概率会怎样？',
    choices: ['变大了', '保持不变', '更接近三分之一'],
    answer: 1,
    explain: [
      '看电影的权重确实变大了，但其他词的权重也都乘上了同一个数。想想做除法时会怎样。',
      '所有权重都乘上了 e¹⁰，分子和分母约掉了同一个因子。只要分差没变，概率就不变。',
      '直接除以总分时会有这种趋势。Softmax 先取指数，整体加分会让所有权重乘上同一个数。'
    ]
  }
}
