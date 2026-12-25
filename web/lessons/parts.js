import { softmax } from './softmax.js'

// 第 2–5 课从第一次约会讲到合照，第 6–13 课跟夜猫队复盘一局游戏。
const activities = ['看电影', '散步', '逛展']
const menu = [[4, 0], [0, 4], [3, 3]]
const sentence = ['阿焰', '标记', '风龙']
const sum = xs => xs.reduce((total, x) => total + x, 0)
const dot = (a, b) => sum(a.map((x, i) => x * b[i]))

function normalize(row, method) {
  if (method === 0) return row
  const mean = sum(row) / row.length
  const centered = row.map(x => x - mean)
  if (method === 1) return centered
  const variance = dot(centered, centered) / row.length
  return centered.map(x => x / Math.sqrt(variance + 1e-5))
}

// 三个候选词的顺序在第 11、12 课保持不变。下标 0 是训练文本给出的答案。
const candidates = ['风龙', '箭塔', '石怪']
const loss = scores => -Math.log(softmax(scores)[0])

function train(rate, adam) {
  let w = 5, m = 0, v = 0
  const history = [(w - 3) ** 2]
  for (let t = 1; t <= 8; t++) {
    const g = 2 * (w - 3)
    if (adam) {
      m = 0.9 * m + 0.1 * g
      v = 0.999 * v + 0.001 * g * g
      const direction = m / (1 - 0.9 ** t)
      const scale = Math.sqrt(v / (1 - 0.999 ** t))
      w -= rate * direction / (scale + 1e-8)
    } else {
      w -= rate * g
    }
    history.push((w - 3) ** 2)
  }
  return history
}

export default [
  {
    id: 2, name: '向量与矩阵',
    title: '两个编号，怎么变成约会行程？',
    intro: '阿梨想看故事，也想有时间聊天。你们约好每站用两个数记录这两项体验。0 号看电影，1 号散步，2 号逛剧情展。点两站，看看整天的分数。',
    lab: '给周末约会排两站',
    goal: '选两个活动，让剧情和聊天的总分刚好各为 4。',
    controls: [
      { key: 'first', label: '第一站', options: activities, value: 0 },
      { key: 'second', label: '第二站', options: activities, value: 2 },
    ],
    compute({ first, second }) {
      const [plot, chat] = menu[first].map((x, i) => x + menu[second][i])
      const solved = plot === 4 && chat === 4
      return {
        matrix: { rows: [...activities, '两站合计'], cols: ['剧情', '聊天'], values: [...menu, [plot, chat]] },
        caption: `按编号 ${first}、${second} 查表，两行相加 → [${plot}, ${chat}]`,
        feedback: solved ? '安排好了！电影里看故事，散步时聊结局。每项总分都来自对应的那一列。'
          : plot > 4 ? `剧情多了 ${plot - 4} 分。换成哪项活动，能留点时间聊聊天？`
          : `聊天多了 ${chat - 4} 分。试着把其中一站换成剧情满分的活动。`,
        solved,
      }
    },
    takeaway: '每一行是一个向量，按固定顺序记录不同特征。把等长的行叠起来就是矩阵。词嵌入也靠编号查行，区别在于词向量的数字从训练中学来，每一列未必都有能叫出名字的含义。',
    code: `import numpy as np
E = np.array([[4, 0], [0, 4], [3, 3]])
order = E[[0, 1]]         # 编号从 0 开始
print(order.sum(axis=0))  # 每一列分别求和`,
    quiz: {
      question: '阿梨回了「好 好 好」。输入法的词表有 500 行，每行 8 个数。按三个位置查表，结果多大？',
      choices: ['1 行 8 列', '3 行 8 列', '3 行 500 列'], answer: 1,
      explain: ['三个「好」都查同一行。查表结果里三个位置都要保留。', '每个位置取一行，行里仍有 8 个数。重复查同一行也没问题。', '500 是可选行数。每次查到的向量只有 8 个数。'],
    },
  },
  {
    id: 3, name: '点积',
    title: '怎样让约会助手听懂「想边逛边聊」？',
    intro: '电影散场，阿梨想去逛展。你们既想接着看故事，也想聊聊刚才的结局。助手沿用开场前的偏好，还在推荐电影。看看改哪一项会让榜首易主。',
    lab: '让逛展排到第一',
    goal: '调整你们的共同偏好，让逛展得分超过看电影和散步，不能并列。',
    controls: [
      { key: 'spicy', label: '想看剧情', min: -3, max: 3, step: 1, value: 2 },
      { key: 'sweet', label: '想聊天', min: -3, max: 3, step: 1, value: -1 },
    ],
    compute({ spicy, sweet }) {
      const scores = menu.map(row => dot(row, [spicy, sweet]))
      const [movie, walk, exhibit] = scores
      const solved = exhibit > Math.max(movie, walk)
      return {
        bars: scores.map((value, i) => ({ label: activities[i], value })),
        caption: `逛展得分 = 3 × (${spicy}) + 3 × (${sweet}) = ${exhibit}`,
        feedback: solved ? '逛展的两项体验都在加分。电影不能出声聊，散步又没有现成的故事，这回逛展赢了。'
          : spicy <= 0 || sweet <= 0 ? '逛展的剧情和聊天各有 3 分。偏好为负会扣分，偏好为零时不加分。先把两项都调成正数。'
          : '单项满分的活动还在前面或并列。拉高较低的那项偏好，让逛展两边都拿到分。',
        solved,
      }
    },
    takeaway: '把每一项体验分乘上你对它的偏好，把乘积加起来，就是两个向量的点积。让活动表的每一行和偏好向量做点积，一次矩阵乘法就能算出所有分数。后面给词和词打分也会用到它。',
    code: `import numpy as np
menu = np.array([[4, 0], [0, 4], [3, 3]])
taste = np.array([2, 2])
print(menu @ taste)`,
    quiz: {
      question: '下次约会要选片。你爱悬疑、怕惊吓，偏好为 [2, −1]。一部电影的两项强度是 [3, 4]，得几分？',
      choices: ['10 分', '8 分', '2 分'], answer: 2,
      explain: ['惊吓这一项的权重是负的，不能把 4 分也加进去。', '先让同一维度配对，最后只加两个乘积。', '悬疑贡献 6 分，惊吓扣 4 分，合计 2 分。'],
    },
  },
  {
    id: 4, name: '余弦相似度',
    title: '室友刷屏，怎么找回合照攻略？',
    intro: '你在班群搜「看展 合照」，查询向量是 [1, 1]。攻略两个词各提两次，室友的消息却只会重复「看展」。看看哪种算法会把室友刷屏当成好消息。',
    lab: '把约会攻略捞回来',
    goal: '先重复「看展」，让刷屏消息的点积超过攻略。保持重复次数，换个算法让攻略回到第一。',
    controls: [
      { key: 'copies', label: '重复看展', min: 1, max: 10, step: 1, value: 2, unit: '次' },
      { key: 'mode', label: '排名依据', options: ['点积', '余弦相似度'], value: 0 },
    ],
    compute({ copies, mode }) {
      const q = [1, 1], reviews = [[2, 2], [copies, 0]]
      const raw = reviews.map(r => dot(q, r))
      const bars = reviews.map((r, i) => {
        const value = mode ? raw[i] / (Math.hypot(...q) * Math.hypot(...r)) : raw[i]
        return { label: ['攻略', '刷屏'][i], value, text: value.toFixed(2) }
      })
      const solved = mode === 1 && raw[1] > raw[0]
      return {
        vectorLimit: 10,
        vectors: reviews.map(([x, y], i) => ({ label: bars[i].label, x, y })),
        bars,
        caption: `横轴看展，纵轴合照 · 原始点积 ${raw[0]} 对 ${raw[1]}`,
        feedback: solved ? '攻略和查询同向，得到了满分 1。让室友再刷几遍，看看余弦分还涨不涨。'
          : raw[1] <= raw[0] ? '攻略的点积是 4。继续重复「看展」，让刷屏消息的原始点积超过 4。'
          : '室友一次也没提合照，居然赢了！复制只把箭头拉长了，试试只比方向。',
        solved,
      }
    },
    takeaway: '点积既看方向也看长度。用它除以两个向量各自的长度，就得到余弦相似度。把非零向量乘一个正数，长度的变化会被约掉。真正要比的是主题比例时，这样更合适。',
    code: `import numpy as np
q = np.array([1, 1])
reviews = np.array([[2, 2], [7, 0]])
lengths = np.linalg.norm(reviews, axis=1)
print((reviews @ q) / (lengths * np.linalg.norm(q)))`,
    quiz: {
      question: '阿梨的电影偏好是非零向量 v。室友的偏好处处相反，是 −3v。两人的余弦相似度是多少？',
      choices: ['−1', '1', '−3'], answer: 0,
      explain: ['长度变成三倍，箭头反向。两个向量正好相差 180°。', '乘正数才保留原方向。这里的负号把箭头翻转了。', '余弦只在 −1 到 1 之间，三倍的长度已经被约掉。'],
    },
  },
  {
    id: 5, name: 'Attention',
    title: '第一张合照，能不能再暖一点？',
    intro: '「月光」滤镜暖度 10，「落日」暖度 90。阿梨说「像傍晚，但别像着火」。只选得分最高的滤镜会怎样？试试让两款各出一份力。',
    lab: '调出傍晚的合照',
    goal: '把合照暖度调到 68–70。成片暖度是两款滤镜暖度的加权平均。',
    controls: [
      { key: 'mode', label: '调色方式', options: ['只选最高分', '按 Softmax 混合'], value: 0 },
      { key: 'hot', label: '落日得分', min: -3, max: 3, step: 0.1, value: 2 },
    ],
    compute({ mode, hot }) {
      const scores = [0, hot]
      const weights = mode ? softmax(scores) : hot > 0 ? [0, 1] : [1, 0]
      const warmth = dot(weights, [10, 90])
      const solved = warmth >= 68 && warmth <= 70
      return {
        bars: weights.map((value, i) => ({ label: ['月光', '落日'][i], value, text: (value * 100).toFixed(1) + '%' })),
        max: 1,
        caption: `月光固定 0 分 · 成片暖度 ${warmth.toFixed(2)}`,
        feedback: solved ? '落日占了大约七成。你调的是匹配分，两款滤镜各自的暖度始终没变。'
          : !mode ? '只选一款，暖度只能是 10 或 90。同分时先选月光。试试混合两款滤镜。'
          : warmth < 68 ? '色调还有点冷。提高落日的得分，它在合照里的占比就会上升。'
          : '落日占比太高。把分数往月光的 0 分靠近一点。',
        solved,
      }
    },
    takeaway: '这就是一次简单的注意力计算。用你的喜好 Q 和滤镜的标签 K 算匹配分，Softmax 把分数变成权重，再按权重混合实际内容 V。这里的 V 是暖度，在模型里它往往是一整排数字。',
    code: `import numpy as np
q = np.array([0., 1.])
K = np.eye(2)  # 冷、暖两种标签
V = np.array([10., 90.])
scores = K @ q
e = np.exp(scores - scores.max())
print((e / e.sum()) @ V)`,
    quiz: {
      question: '合照里两款滤镜的权重固定为 0.25 和 0.75。第一款的暖度提高 8，成片暖度怎么变？',
      choices: ['提高 8', '提高 2', '两款的权重重新分配'], answer: 1,
      explain: ['第一款只占四分之一，暖度增量也要按比例计入。', '第一款的暖度变了，贡献增加 0.25 × 8 = 2。', '这里改动的是 V。只要匹配分数不变，权重就不变。'],
    },
  },
  {
    id: 6, name: 'Self-Attention',
    title: '看回放全猜中，上场怎么就不灵了？',
    intro: '刚才的格子都同分。这次用点积打分。向量越长，相加的项越多，分差可能过大，Softmax 就会把份额几乎全给一格。这里每个向量有两项，按常用做法把点积除以 √2。试着用两个滑块调好所有行。',
    lab: '封住队聊里的未来消息',
    goal: '让「风龙」能看到「阿焰」，同时任何位置都看不到自己的后文。',
    controls: [
      { key: 'past', label: '往前能看', min: 0, max: 2, step: 1, value: 1, unit: '格' },
      { key: 'future', label: '往后能看', min: 0, max: 2, step: 1, value: 2, unit: '格' },
    ],
    compute({ past, future }) {
      const x = [[2, 0], [1, 1], [0, 2]]
      const values = x.map((q, i) => {
        const scores = x.map((k, j) => j < i - past || j > i + future ? -Infinity : dot(q, k) / Math.sqrt(q.length))
        const w = softmax(scores)
        return w.map((p, j) => scores[j] === -Infinity ? null : p)
      })
      const solved = values[2][0] !== null && values[1][2] === null
      return {
        matrix: { rows: sentence, cols: sentence, values },
        caption: `行看列 · 「标记」分给「风龙」的权重 ${((values[1][2] ?? 0) * 100).toFixed(1)}%`,
        feedback: solved ? '右上角刚好全被挡住！每个词能看自己和前文，最后一行能回看整句。'
          : future ? '第二行第三列还露着。「标记」拿到了答案的一部分。把向后的视野收窄。'
          : '后文藏好了。看看左下角，最后一个词要向前跨几格才能读到第一个词？',
        solved,
      }
    },
    takeaway: '同一句话提供查询、标签和内容，这叫自注意力。预测下一个词时，在每行做 Softmax 之前把未来位置的分数设成负无穷，权重就会归零，其余位置重新分配整行的权重。这道挡板叫因果掩码。',
    code: `import numpy as np
X = np.array([[2., 0.], [1., 1.], [0., 2.]])
S = X @ X.T / np.sqrt(X.shape[1])
S[np.triu_indices(len(X), k=1)] = -np.inf
e = np.exp(S - S.max(axis=1, keepdims=True))
W = e / e.sum(axis=1, keepdims=True)
print(W)      # 对照实验中的权重
print(W @ X)`,
    quiz: {
      question: '读到「标记」时，三格原有权重 [0.2, 0.3, 0.5]。屏蔽最后的「风龙」后，这一行变成什么？',
      choices: ['[0.2, 0.3, 0]', '[0.5, 0.5, 0]', '[0.4, 0.6, 0]'], answer: 2,
      explain: ['直接抹掉最后一格后总和只剩 0.5。还得把留下的权重重新归一化。', '前两格的相对分数没变，它们仍应保持 2 比 3。', '保留 2 比 3 的比例，又让权重和回到 1。'],
    },
  },
  {
    id: 7, name: '多头注意力',
    title: '谁标记了谁，小 T 能同时看清吗？',
    intro: '锅盖要复盘信号「阿焰 标记 风龙」。刚才手动分过份额，这次让 Softmax 来分。要同时抓住发信号的队友和信号指向的目标，靠一排权重够吗？',
    lab: '复盘抢龙信号',
    goal: '让一排权重对「阿焰」超过 80%，另一排对「风龙」也超过 80%。',
    controls: [
      { key: 'split', label: '怎么打分', options: ['合在一头', '分成两头'], value: 0 },
      { key: 'strength', label: '匹配强度', min: 0, max: 5, step: 1, value: 1 },
    ],
    compute({ split, strength }) {
      const q = [strength, strength]
      const keys = [[1, 0], [0, 0], [0, 1]]
      const values = split
        ? q.map((v, h) => softmax(keys.map(k => v * k[h])))
        : [softmax(keys.map(k => dot(q, k) / Math.sqrt(q.length)))]
      const solved = split === 1 && values[0][0] > 0.8 && values[1][2] > 0.8
      return {
        matrix: { rows: split ? ['找队友', '找目标'] : ['一起看'], cols: sentence, values },
        caption: `总共 2 维 · 每头 ${2 / values.length} 维 · 每行权重和为 1`,
        feedback: solved ? '两边都超过八成！每个头都有自己的一整份权重预算，总维度仍然是 2。'
          : !split ? '就算把强度拉满，两个线索也只能平分这一排。试试拆成两排，各自分配权重。'
          : `每头给关键线索分了 ${(values[0][0] * 100).toFixed(1)}%。提高强度，让最匹配的词更突出。`,
        solved,
      }
    },
    takeaway: '模型先用矩阵乘法把输入变成查询、标签和内容，这一步叫投影。把每排数分成几组，每组交给一个头，各自打分、算 Softmax、取内容。最后把结果拼起来再做一次变换。这里特意分开两条线索，真实分工由训练决定。',
    code: `import numpy as np
q = np.array([3., 3.])
K = np.array([[1, 0], [0, 0], [0, 1]])
scores = q[:, None] * K.T  # 两个头，每头一维
e = np.exp(scores - scores.max(axis=1, keepdims=True))
print(e / e.sum(axis=1, keepdims=True))`,
    quiz: {
      question: '夜猫队的复盘助手把投影后的 96 维平分给 8 个注意力头。每头多少维？把 8 个头的结果拼回去呢？',
      choices: ['每头 12，拼回 96', '每头 96，拼回 768', '每头 12，拼回 12'], answer: 0,
      explain: ['96 ÷ 8 = 12，拼接后恢复总宽度。', '这样做相当于复制了 8 份原宽度。题目要求平均切开。', '每头 12 维没错。拼接时要把 8 个头的通道排在一起。'],
    },
  },
  {
    id: 8, name: 'LayerNorm',
    title: '伤害分翻了几倍，发挥也变强了吗？',
    intro: '对比四波团战。阿焰的伤害分是 1、2、3、4，锅盖的分数每波都放大同样的倍数，再加 10。能不能让他俩只比每一波发挥的起伏？',
    lab: '还原两人的团战曲线',
    goal: '把锅盖的放大倍数调到至少 5，再让两人每一波的处理结果相差不到 0.01。',
    controls: [
      { key: 'gain', label: '锅盖得分放大', min: 1, max: 10, step: 1, value: 2, unit: '倍' },
      { key: 'method', label: '逐行处理', options: ['原样', '减均值', '减均值再除标准差'], value: 1 },
    ],
    compute({ gain, method }) {
      const x = [1, 2, 3, 4]
      const values = [x, x.map(v => v * gain + 10)].map(row => normalize(row, method))
      const gap = Math.max(...values[0].map((v, i) => Math.abs(v - values[1][i])))
      const solved = gain >= 5 && gap < 0.01
      return {
        matrix: { rows: ['阿焰', '锅盖'], cols: ['一', '二', '三', '四'], values },
        caption: `最大差值${gap < 0.001 ? '小于 0.001' : ' ' + gap.toFixed(2)}`,
        feedback: solved ? '两行对齐了。试着改变锅盖的放大倍数，阿焰的结果会受影响吗？'
          : gain < 5 ? '先把锅盖的系数调到 5 倍或更高。两人的伤害分能差多少？'
          : method === 0 ? '第二行整体偏大，先各自减掉自己的均值，把中心移回零。'
          : '两行都以零为中心了，第二行摆幅仍然更大。还需要把波动幅度也校准。',
        solved,
      }
    },
    takeaway: 'LayerNorm 对每个词的特征单独做这次校准。先减掉该行均值，再除以这一行方差加上小量 ε 后的平方根。即使整行都相同，分母也能避开零。这里暂时省略了可学习的缩放和平移。',
    code: `import numpy as np
x = np.array([1., 2., 3., 4.])
X = np.stack([x, 5 * x + 10])
mean = X.mean(axis=-1, keepdims=True)
var = X.var(axis=-1, keepdims=True)
print((X - mean) / np.sqrt(var + 1e-5))`,
    quiz: {
      question: '锅盖三波得分都是 7。忽略可学习的缩放和平移，给 LayerNorm 输入 [7, 7, 7]，保留 ε > 0。会得到什么？',
      choices: ['[1, 1, 1]', '除零报错', '[0, 0, 0]'], answer: 2,
      explain: ['除以标准差之前，每项都减去了 7。', '方差是零，但分母里还有 ε，开方后仍为正数。', '每个分子都是零，分母是正数，输出也就全为零。'],
    },
  },
  {
    id: 9, name: 'Transformer Block',
    title: '龙坑里扛六箭，护盾还能剩多少？',
    intro: '锅盖带着 100 点护盾守龙坑，每波挨两箭。每箭扣掉当前护盾的 10%。面板拿到的是每箭造成的变化量，要怎么把它换成剩余护盾？',
    lab: '帮锅盖扛过三波',
    goal: '扛住至少 3 波箭雨，最后还保留至少 50 点护盾。',
    controls: [
      { key: 'blocks', label: '箭雨波数', min: 1, max: 6, step: 1, value: 1 },
      { key: 'add', label: '护盾结算', options: ['只传变化量', '当前护盾加变化量'], value: 0 },
    ],
    compute({ blocks, add }) {
      const series = [100]
      for (let i = 0; i < 2 * blocks; i++) {
        const x = series.at(-1)
        const delta = -0.1 * x
        series.push(add ? x + delta : delta)
      }
      const shield = series.at(-1)
      const solved = blocks >= 3 && shield >= 50
      return {
        series,
        caption: `100 点 → 挨 ${2 * blocks} 箭 → 剩 ${shield < 0.01 ? '不足 0.01' : shield.toFixed(2)} 点`,
        feedback: solved ? '扛过六箭还剩一半多！每次都从上次剩下的护盾出发，再加上这一箭的变化量。'
          : !add ? '第一箭就从 100 变成了 −10。那是变化量！要算剩下的护盾，还差一个数。'
          : blocks < 3 ? '每箭过后都剩下九成。增加箭雨波数，看看能撑过几波。'
          : '护盾越来越薄了。调低一波，找出能保留一半护盾的边界。',
        solved,
      }
    },
    takeaway: '让原值 x 直接加上网络算出的改动 f(x)，得到 x + f(x)，这就是残差连接。常见做法是先把 x 归一化，再交给注意力或前馈网络计算改动。拿来相加的原值仍然是未经归一化的 x。',
    code: `def edit(x):
    return -0.1 * x

x = 100
for _ in range(3):
    x = x + edit(x)  # 模拟注意力子层
    x = x + edit(x)  # 模拟前馈子层
print(x)`,
    quiz: {
      question: '两名队友的护盾为 x = [2, 5]。按 y = x + f(x) 更新，若这波变化量 f(x) 全为零，y 是多少？',
      choices: ['[0, 0]', '[2, 5]', '[4, 10]'], answer: 1,
      explain: ['只看修改量会漏掉输入直通的那条路。', '没有改动时，原输入完整地传给下一层。', '要翻倍，修改量得恰好等于输入。这里修改量为零。'],
    },
  },
  {
    id: 10, name: 'MLP / FFN',
    title: '箭射偏了，回放怎么还说正中？',
    intro: '阿焰想复盘射偏了多少格。向右为正，向左为负。把落点与目标的横坐标差 x 展开成 x 和 −x 两路，怎么才能让它们不互相抵消？',
    lab: '修好射箭回放',
    goal: '让箭落在目标左侧 5 格，回放要显示偏差大小为 5 格。',
    controls: [
      { key: 'x', label: '落点偏移', min: -8, max: 8, step: 1, value: 3, unit: '格' },
      { key: 'activate', label: '中间开关', options: ['直接通过', '负值归零'], value: 0 },
    ],
    compute({ x, activate }) {
      const [a, b] = [x, -x].map(v => activate ? Math.max(0, v) : v)
      const output = a + b
      const solved = x === -5 && output === 5
      return {
        bars: [{ label: '偏右', value: a }, { label: '偏左', value: b }, { label: '偏差', value: output }],
        max: 8,
        caption: `输入 ${x} → 展开为 [${x}, ${-x}] → 开关后相加得 ${output}`,
        feedback: solved ? '偏左这路保留了 5，偏右这路被置零。再把偏移改成 +5，哪一路会亮起来？'
          : x !== -5 ? '向右为正。落点在目标左侧 5 格，对应哪个带符号的数？'
          : '偏左这路已经有 5 了，可偏右这路的 −5 恰好把它抵消。想办法让负的那一路停下来。',
        solved,
      }
    },
    takeaway: '这个小型前馈网络先把一维变成两维，用 ReLU 把负数截成零，再压回一维，算出了绝对值。去掉中间的非线性，两次矩阵乘法就能合成一次。Transformer 的 FFN 会对每个位置分别做这类加工。',
    code: `import numpy as np
x = np.array([-5])
W1 = np.array([[1, -1]])
W2 = np.array([[1], [1]])
hidden = np.maximum(x @ W1, 0)
print(hidden @ W2)`,
    quiz: {
      question: '把射箭回放的隐藏层扩到 1000 维，只做两次矩阵乘法，中间没有激活函数。能对任意左右偏移算出绝对值吗？',
      choices: ['能，维度足够高', '能，训练时间够长就行', '不能，需要非线性'], answer: 2,
      explain: ['矩阵再宽，两次连乘仍可以合成一个矩阵。', '训练会改变矩阵里的数，却不会改变线性映射的性质。', '线性映射在输入变号时输出也变号，绝对值却要求两次都输出正数或零。'],
    },
  },
  {
    id: 11, name: '交叉熵',
    title: '都猜中风龙，为什么还扣分？',
    intro: '「阿焰 标记 ___」，回放里写的是风龙。小 T 把风龙排到了箭塔和石怪前面。锅盖说第一就够了，你想让它再多几分把握。',
    lab: '给队聊助手打分',
    goal: '只改风龙的原始分数，让这次预测的交叉熵小于 0.1。',
    controls: [
      { key: 'fish', label: '风龙得分', min: -3, max: 6, step: 0.1, value: 2 },
    ],
    compute({ fish }) {
      const scores = [fish, 1, 0.1]
      const p = softmax(scores)
      const penalty = loss(scores)
      const solved = penalty < 0.1
      return {
        bars: p.map((value, i) => ({ label: candidates[i], value, text: (value * 100).toFixed(1) + '%' })),
        max: 1,
        caption: `交叉熵 = −ln(${p[0].toFixed(4)}) ≈ ${penalty.toFixed(4)}`,
        feedback: solved ? '风龙的概率已经超过九成。反过来把它的得分拉到最低，看看一次自信的错误有多贵。'
          : fish <= 1 ? '风龙没能单独排第一。它分到的概率越小，扣分就越多。试着往右拉。'
          : '已经猜对了，可训练还没结束。让风龙的概率达到 90.5%，看看扣分还会降多少。',
        solved,
      }
    },
    takeaway: '训练文本给出一个目标词时，这一步的交叉熵就是它的概率取自然对数再加负号。目标词越接近零概率，惩罚越重。代码里先减最大分，再直接在对数域计算，能避开极小概率被舍入成零的麻烦。',
    code: `import numpy as np
scores = np.array([4., 1., 0.1])
z = scores - scores.max()
loss = np.log(np.exp(z).sum()) - z[0]
print(loss)`,
    quiz: {
      question: '两版助手都给风龙 60% 的概率，剩下的 40% 在箭塔、石怪之间分法不同。实际标记的是风龙，哪版交叉熵更低？',
      choices: ['两次一样', '其他词分得更平均的那次', '其他词更集中的那次'], answer: 0,
      explain: ['两次都等于 −ln(0.6)。目标词得到的概率相同，损失也相同。', '这里的标准答案只有一个词，其他词的均匀程度不直接计入损失。', '只要目标词的概率没变，剩余概率集中给谁都不影响这一次扣分。'],
    },
  },
  {
    id: 12, name: '反向传播',
    title: '训练一晚，怎么连风龙都猜错了？',
    intro: '固定同一条标记记录。试着把风龙、箭塔、石怪的分数分别向两边挪一点，用实测的损失变化，检查锅盖到底有没有把公式写反。',
    lab: '给夜猫队查错',
    goal: '选择正确的公式和试探步长，让三个候选目标的斜率最大误差小于 0.000001。',
    controls: [
      { key: 'rule', label: '手推公式', options: ['目标 − 概率', '概率 − 目标'], value: 0 },
      { key: 'step', label: '试探步长', options: ['1', '0.1', '0.0001'], value: 0 },
    ],
    compute({ rule, step }) {
      const scores = [2, 1, 0.1], h = [1, 0.1, 0.0001][step]
      const target = [1, 0, 0]
      const analytic = softmax(scores).map((p, i) => rule ? p - target[i] : target[i] - p)
      const numeric = scores.map((_, i) => {
        const plus = [...scores], minus = [...scores]
        plus[i] += h
        minus[i] -= h
        return (loss(plus) - loss(minus)) / (2 * h)
      })
      const error = Math.max(...numeric.map((n, i) => Math.abs(n - analytic[i])))
      const solved = error < 1e-6
      return {
        matrix: { cols: candidates, rows: ['手推', '实测'], values: [analytic, numeric] },
        caption: `目标 [1, 0, 0] · 最大误差${solved ? '小于 0.000001' : ' ' + error.toFixed(6)}`,
        feedback: solved ? '方向和大小都对上了。风龙这格的梯度为负，沿反方向走就会提高它的得分。'
          : !rule ? '实测中，风龙得分增加会让损失下降，所以第一格斜率该是负的。再看看减法的顺序。'
          : '符号对了，末位仍有误差。步子迈得太大，量到的是一段路的平均坡度。再靠近一点。',
        solved,
      }
    },
    takeaway: '如果某个参数变动一点会让分数变动两倍，损失对该参数的斜率也要乘 2。沿着计算过程倒着乘回去，多条路径的贡献相加，就能把梯度传到前面。这里先算最后一步，得到每个候选字的分数对损失的影响。',
    code: `import numpy as np
z = np.array([2., 1., 0.1])
e = np.exp(z - z.max())
p = e / e.sum()
gradient = p - np.array([1, 0, 0])
print(gradient)`,
    quiz: {
      question: '助手给 [风龙, 箭塔, 石怪] 的概率是 [0.2, 0.7, 0.1]，队友实际标记了箭塔。交叉熵对箭塔原始分数的梯度是多少？',
      choices: ['0.7', '0.3', '−0.3'], answer: 2,
      explain: ['箭塔是实际目标，要从预测概率中减去 1。', '大小对了，方向反了。提高箭塔的得分会降低损失。', '0.7 − 1 = −0.3。更新时减去这个负数，就会把箭塔的得分推高。'],
    },
  },
  {
    id: 13, name: 'SGD 与 Adam',
    title: '准星来回跳，怎么抢到风龙？',
    intro: '抢龙训练场里，准星从 5 出发，风龙在 3。两套瞄准程序用同一个学习率调整位置。切换观察 SGD 和 Adam，看看谁先靠近风龙，谁又冲过头。',
    lab: '八步瞄准风龙',
    goal: '找到一个共用的学习率，让两套程序各调整 8 次后的损失都小于 0.03。',
    controls: [
      { key: 'rate', label: '学习率', min: 0.05, max: 1.2, step: 0.05, value: 1 },
      { key: 'track', label: '查看损失曲线', options: ['SGD', 'Adam'], value: 0 },
    ],
    compute({ rate, track }) {
      const paths = [train(rate, false), train(rate, true)]
      const [sgd, adam] = paths.map(path => path.at(-1))
      const solved = sgd < 0.03 && adam < 0.03
      return {
        series: paths[track],
        caption: `第 8 步损失 · SGD ${sgd.toFixed(4)} · Adam ${adam.toFixed(4)}`,
        feedback: solved ? '两个准星都盯住风龙了！切换曲线看看，同样的学习率，它们走过的路却不同。'
          : rate >= 1 ? 'SGD 一步跨过风龙，距离没有缩短。把步幅调小些，看看损失能否落下来。'
          : rate < 0.25 ? '步子有点小。Adam 前八步还没瞄准风龙，稍微调高学习率。'
          : 'Adam 带着前几步的惯性冲过了头。往 0.3 附近试，两条曲线都要留意。',
        solved,
      }
    },
    takeaway: '学习率相同，实际走的距离也可能不同。第一步的梯度是 4。学习率取 0.25，普通 SGD 走 1 格。Adam 用过去的梯度估计方向，再用梯度平方的平均值开方来调整步幅。第一步校正后约走 0.25 × 4 ÷ √16 = 0.25 格。',
    code: `w, lr = 5., 0.25
for _ in range(8):
    gradient = 2 * (w - 3)
    w -= lr * gradient  # SGD
print((w - 3) ** 2)`,
    quiz: {
      question: '风龙飞到 7，损失变成 (w − 7)²，准星从 w = 5 出发。SGD 的学习率是 0.5，一步后准星在哪里？',
      choices: ['7', '3', '6'], answer: 0,
      explain: ['梯度是 2 × (5 − 7) = −4，更新后 w = 5 − 0.5 × (−4) = 7。', '下降要减去梯度乘学习率。这里梯度为负，参数应增加。', '求平方的导数时记得乘 2，梯度是 −4，实际前进 2 个单位。'],
    },
  },
]
