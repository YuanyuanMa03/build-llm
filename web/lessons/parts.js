import { softmax } from './softmax.js'

// 第 2–5 课共用一家小店，后续用一桩偷鱼案串起注意力和训练。
const dishes = ['麻辣面', '桂花糕', '甜辣鸡']
const menu = [[4, 0], [0, 4], [3, 3]]
const sentence = ['小猫', '偷吃', '鲜鱼']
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
const candidates = ['鲜鱼', '面包', '牛奶']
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
    title: '怎么让机器看懂一张菜单？',
    intro: '小店把麻辣面编成 0 号，桂花糕编成 1 号。光看编号，后厨怎么知道要备多少调料？试着给每道菜配一张卡，记下辣酱和糖各要几勺。',
    lab: '凑一份双人餐',
    goal: '点两份餐，让后厨刚好用掉 4 勺辣酱和 4 勺糖。',
    controls: [
      { key: 'first', label: '第一份', options: dishes, value: 0 },
      { key: 'second', label: '第二份', options: dishes, value: 2 },
    ],
    compute({ first, second }) {
      const [chili, sugar] = menu[first].map((x, i) => x + menu[second][i])
      const solved = chili === 4 && sugar === 4
      return {
        matrix: { rows: [...dishes, '两份合计'], cols: ['辣酱', '糖'], values: [...menu, [chili, sugar]] },
        caption: `取第 ${first + 1}、${second + 1} 行相加 → [${chili}, ${sugar}]`,
        feedback: solved ? '正好清空！你刚才按编号查了两行，再把同一列的数字相加。'
          : chili > 4 ? `辣酱超了 ${chili - 4} 勺。看看表里哪道菜完全不用辣酱？`
          : `糖超了 ${sugar - 4} 勺。换掉一份甜的，留意第一列也会跟着变。`,
        solved,
      }
    },
    takeaway: '每一行是一个向量，按固定顺序记录不同特征。把等长的行叠起来就是矩阵。词嵌入也靠编号查行，区别在于词向量的数字从训练中学来，每一列未必都有能叫出名字的含义。',
    code: `import numpy as np
E = np.array([[4, 0], [0, 4], [3, 3]])
order = E[[0, 1]]         # 编号从 0 开始
print(order.sum(axis=0))  # 每一列分别求和`,
    quiz: {
      question: '词表有 500 行，每行 8 个数。查出「我、爱、我」三个位置的向量，结果多大？',
      choices: ['2 行 8 列', '3 行 8 列', '3 行 500 列'], answer: 1,
      explain: ['两个「我」会查到相同的向量，但两个位置都要保留。', '每个位置取一行，行里仍有 8 个数。重复查同一行也没问题。', '500 是可选行数。每次查到的向量只有 8 个数。'],
    },
  },
  {
    id: 3, name: '点积',
    title: '怎样让甜辣鸡冲上推荐榜？',
    intro: '麻辣面只放 4 勺辣酱，桂花糕只放 4 勺糖，甜辣鸡两样各放 3 勺。直接比总勺数，推荐榜就永远不变。给每种口味加个权重，负数表示讨厌。',
    lab: '调整点单助手',
    goal: '调两项偏好，让甜辣鸡单独拿第一，不能并列。',
    controls: [
      { key: 'spicy', label: '爱辣程度', min: -3, max: 3, step: 1, value: 2 },
      { key: 'sweet', label: '爱甜程度', min: -3, max: 3, step: 1, value: -1 },
    ],
    compute({ spicy, sweet }) {
      const scores = menu.map(row => dot(row, [spicy, sweet]))
      const [noodles, cake, chicken] = scores
      const solved = chicken > Math.max(noodles, cake)
      return {
        bars: scores.map((value, i) => ({ label: dishes[i], value })),
        caption: `甜辣鸡得分 = 3 × (${spicy}) + 3 × (${sweet}) = ${chicken}`,
        feedback: solved ? '两项偏好都贡献了正分。面只有辣，糕只有甜，这回它俩都落后了。'
          : spicy <= 0 || sweet <= 0 ? '甜辣鸡的辣酱和糖各有 3 勺。只要讨厌其中一种，这道菜就会被扣分。先把两项都调成正数。'
          : '甜辣鸡还没甩开对手。试着拉高较低的那项，让两种口味都派上用场。',
        solved,
      }
    },
    takeaway: '每一项用量乘上你对它的偏好，把乘积加起来，就是两个向量的点积。让菜单的每一行和你做一次点积，一次矩阵乘法就能排好分数。后面给词和词打分也会用到它。',
    code: `import numpy as np
menu = np.array([[4, 0], [0, 4], [3, 3]])
taste = np.array([2, 2])
print(menu @ taste)`,
    quiz: {
      question: '现在给电影打分。你爱悬疑、怕惊吓，偏好为 [2, −1]。一部电影的两项强度是 [3, 4]，得几分？',
      choices: ['10 分', '8 分', '2 分'], answer: 2,
      explain: ['惊吓这一项的权重是负的，不能把 4 分也加进去。', '先让同一维度配对，最后只加两个乘积。', '悬疑贡献 6 分，惊吓扣 4 分，合计 2 分。'],
    },
  },
  {
    id: 4, name: '余弦相似度',
    title: '复制粘贴也能刷到榜首？',
    intro: '你想搜一篇兼谈口感和火候的食评，查询向量是 [1, 1]。短评两项各提两次，广告只写「口感好」。有人发现，把广告多贴几遍就能冲到前面。',
    lab: '拦住刷屏广告',
    goal: '先把广告重复到点积超过短评，再换一种算法让短评重回第一。',
    controls: [
      { key: 'copies', label: '广告重复', min: 1, max: 10, step: 1, value: 2, unit: '次' },
      { key: 'mode', label: '排名依据', options: ['点积', '余弦相似度'], value: 0 },
    ],
    compute({ copies, mode }) {
      const q = [1, 1], reviews = [[2, 2], [copies, 0]]
      const raw = reviews.map(r => dot(q, r))
      const bars = reviews.map((r, i) => {
        const value = mode ? raw[i] / (Math.hypot(...q) * Math.hypot(...r)) : raw[i]
        return { label: ['短评', '广告'][i], value, text: value.toFixed(2) }
      })
      const solved = mode === 1 && raw[1] > raw[0]
      return {
        vectorLimit: 10,
        vectors: reviews.map(([x, y], i) => ({ label: bars[i].label, x, y })),
        bars,
        caption: `横轴口感，纵轴火候 · 原始点积 ${raw[0]} 对 ${raw[1]}`,
        feedback: solved ? '短评和查询同向，得到了满分 1。再多贴几遍广告，看看它的余弦分还涨不涨。'
          : raw[1] <= raw[0] ? '短评的点积是 4。继续增加广告次数，直到广告的原始点积比 4 大。'
          : '广告没提过火候，居然赢了！复制只把箭头拉长了，试试只比方向。',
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
      question: '把非零向量 v 乘以 −3，新向量和 v 的余弦相似度是多少？',
      choices: ['−1', '1', '−3'], answer: 0,
      explain: ['长度变成三倍，箭头反向。两个向量正好相差 180°。', '乘正数才保留原方向。这里的负号把箭头翻转了。', '余弦只在 −1 到 1 之间，三倍的长度已经被约掉。'],
    },
  },
  {
    id: 5, name: 'Attention',
    title: '只有冰茶和热茶，怎么倒出温茶？',
    intro: '店里只剩 10°C 的冰茶和 90°C 的热茶。按喜好挑得分最高的那壶，端出去永远非冰即烫。能不能把分数变成两壶各倒多少的比例？',
    lab: '调一杯温茶',
    goal: '调出 68–70°C 的茶。两壶茶的比热相同，混合时忽略热量损失。',
    controls: [
      { key: 'mode', label: '倒茶方式', options: ['只选最高分', '按 Softmax 混合'], value: 0 },
      { key: 'hot', label: '热茶得分', min: -3, max: 3, step: 0.1, value: 2 },
    ],
    compute({ mode, hot }) {
      const scores = [0, hot]
      const weights = mode ? softmax(scores) : hot > 0 ? [0, 1] : [1, 0]
      const temp = dot(weights, [10, 90])
      const solved = temp >= 68 && temp <= 70
      return {
        bars: weights.map((value, i) => ({ label: ['冰茶', '热茶'][i], value, text: (value * 100).toFixed(1) + '%' })),
        max: 1,
        caption: `冰茶固定 0 分 · 混合后 ${temp.toFixed(2)}°C`,
        feedback: solved ? '热茶占了大约七成。刚才调整的是匹配分数，两壶茶本身的温度一直没变。'
          : !mode ? '分数再怎么调，整杯总来自一壶。同分时先选冰茶。试试让两壶都参与。'
          : temp < 68 ? '还有点凉。提高热茶的得分，它在杯子里的占比就会上升。'
          : '热茶占比太高了。把热茶分数往冰茶的 0 分靠近一点。',
        solved,
      }
    },
    takeaway: '这就是一次简单的注意力计算。用你的喜好 Q 和两壶的标签 K 算匹配分，Softmax 把分数变成权重，再按权重混合实际内容 V。这里的 V 是温度，在模型里它往往是一整排数字。',
    code: `import numpy as np
q = np.array([0., 1.])
K = np.eye(2)  # 冰、热两种标签
V = np.array([10., 90.])
scores = K @ q
e = np.exp(scores - scores.max())
print((e / e.sum()) @ V)`,
    quiz: {
      question: '两位评委的权重固定为 0.25 和 0.75。第一位把打分提高 8 分，最终加权分怎么变？',
      choices: ['提高 8 分', '提高 2 分', '两位的权重重新分配'], answer: 1,
      explain: ['第一位只占四分之一，他的加分也要按比例计入。', '第一位的内容变了，贡献增加 0.25 × 8 = 2 分。', '这里改动的是 V。只要匹配分数不变，权重就不变。'],
    },
  },
  {
    id: 6, name: 'Self-Attention',
    title: '预测下一个词，怎么防止偷看答案？',
    intro: '训练文本是「小猫 偷吃 鲜鱼」。让每个词向同一句话里的词借信息，算起来很方便。可轮到「偷吃」预测下一个词时，右边的「鲜鱼」已经把答案送上门了。',
    lab: '给词装上挡板',
    goal: '让「鲜鱼」能看到「小猫」，同时任何位置都看不到自己的后文。',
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
        caption: `行看列 · 「偷吃」分给「鲜鱼」的权重 ${((values[1][2] ?? 0) * 100).toFixed(1)}%`,
        feedback: solved ? '右上角刚好全被挡住！每个词能看自己和前文，最后一行能回看整句。'
          : future ? '第二行第三列还露着。「偷吃」拿到了答案的一部分。把向后的视野收窄。'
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
      question: '假设一行原有权重 [0.2, 0.3, 0.5]，要屏蔽最后一格。正确处理后这一行变成什么？',
      choices: ['[0.2, 0.3, 0]', '[0.5, 0.5, 0]', '[0.4, 0.6, 0]'], answer: 2,
      explain: ['直接抹掉最后一格后总和只剩 0.5。还得把留下的权重重新归一化。', '前两格的相对分数没变，它们仍应保持 2 比 3。', '保留 2 比 3 的比例，又让权重和回到 1。'],
    },
  },
  {
    id: 7, name: '多头注意力',
    title: '能把八成注意力同时给两边吗？',
    intro: '这回允许读完整句。我们想让「偷吃」看清谁干的，也想看清吃了什么。如果只用一排权重，分给小猫八成，留给鲜鱼的最多只有两成。',
    lab: '调查偷鱼案',
    goal: '让一排权重对「小猫」超过 80%，另一排对「鲜鱼」也超过 80%。',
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
        matrix: { rows: split ? ['谁干的', '吃什么'] : ['一起看'], cols: sentence, values },
        caption: `总共 2 维 · 每头 ${2 / values.length} 维 · 每行权重和为 1`,
        feedback: solved ? '两边都超过八成！每个头都有自己的一整份权重预算，总维度仍然是 2。'
          : !split ? '就算把强度拉满，两个线索也只能平分这一排。试试拆成两排，各自分配权重。'
          : `每头给关键线索分了 ${(values[0][0] * 100).toFixed(1)}%。提高强度，让最匹配的词更突出。`,
        solved,
      }
    },
    takeaway: '多头注意力把投影后的通道分组。每个头单独打分、做 Softmax、汇集内容，最后把结果拼起来再做一次变换。这里特意把两种线索分开了，真实模型的头学到什么分工由训练决定。',
    code: `import numpy as np
q = np.array([3., 3.])
K = np.array([[1, 0], [0, 0], [0, 1]])
scores = q[:, None] * K.T  # 两个头，每头一维
e = np.exp(scores - scores.max(axis=1, keepdims=True))
print(e / e.sum(axis=1, keepdims=True))`,
    quiz: {
      question: '把投影后的 96 维平均切给 8 个注意力头，每头多少维？把 8 个头的结果拼回去呢？',
      choices: ['每头 12，拼回 96', '每头 96，拼回 768', '每头 12，拼回 12'], answer: 0,
      explain: ['96 ÷ 8 = 12，拼接后恢复总宽度。', '这样做相当于复制了 8 份原宽度。题目要求平均切开。', '每头 12 维没错。拼接时要把 8 个头的通道排在一起。'],
    },
  },
  {
    id: 8, name: 'LayerNorm',
    title: '同一段信号，放大十倍后还认得出吗？',
    intro: '一支麦克风录下四个读数，另一支把它们放大后又各加了 10。两排数字相差悬殊，起伏的形状却一样。只把各自的平均值减掉，够吗？',
    lab: '校准两支麦克风',
    goal: '把第二支的放大倍数调到至少 5，再让两行对应读数相差不到 0.01。',
    controls: [
      { key: 'gain', label: '第二支放大', min: 1, max: 10, step: 1, value: 2, unit: '倍' },
      { key: 'method', label: '逐行处理', options: ['原样', '减均值', '减均值再除标准差'], value: 1 },
    ],
    compute({ gain, method }) {
      const x = [1, 2, 3, 4]
      const values = [x, x.map(v => v * gain + 10)].map(row => normalize(row, method))
      const gap = Math.max(...values[0].map((v, i) => Math.abs(v - values[1][i])))
      const solved = gain >= 5 && gap < 0.01
      return {
        matrix: { rows: ['第一支', '第二支'], cols: ['一', '二', '三', '四'], values },
        caption: `最大差值${gap < 0.001 ? '小于 0.001' : ' ' + gap.toFixed(2)}`,
        feedback: solved ? '两行对齐了。试着改变第二支的放大倍数，第一支的结果会受影响吗？'
          : gain < 5 ? '先把第二支放大到 5 倍以上。两支麦克风的数字能相差多少？'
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
      question: '忽略可学习的缩放和平移，给 LayerNorm 一行 [7, 7, 7]，分母里保留 ε > 0。会得到什么？',
      choices: ['[1, 1, 1]', '除零报错', '[0, 0, 0]'], answer: 2,
      explain: ['除以标准差之前，每项都减去了 7。', '方差是零，但分母里还有 ε，开方后仍为正数。', '每个分子都是零，分母是正数，输出也就全为零。'],
    },
  },
  {
    id: 9, name: 'Transformer Block',
    title: '改了六次稿，原文还剩多少？',
    intro: '每位编辑只交一张修改单，写着「删去当前篇幅的 10%」。如果下位编辑拿到的只有这张单子，会怎样？我们用一个数代表篇幅，负号表示删减。',
    lab: '把原稿传下去',
    goal: '让稿子经过至少 3 个模块，每个模块修改两次，最后还保留 50 页以上。',
    controls: [
      { key: 'blocks', label: '模块数量', min: 1, max: 6, step: 1, value: 1 },
      { key: 'add', label: '交接方式', options: ['只传修改量', '原稿加上修改量'], value: 0 },
    ],
    compute({ blocks, add }) {
      const series = [100]
      for (let i = 0; i < 2 * blocks; i++) {
        const x = series.at(-1)
        const delta = -0.1 * x
        series.push(add ? x + delta : delta)
      }
      const pages = series.at(-1)
      const solved = blocks >= 3 && pages >= 50
      return {
        series,
        caption: `100 页 → 修改 ${2 * blocks} 次 → ${pages < 0.01 ? '不足 0.01' : pages.toFixed(2)} 页`,
        feedback: solved ? '改了六遍还剩一半多。每位编辑沿用上次的稿子，只补上自己的修改量。'
          : !add ? '第一次交接就从 100 变成了 −10。那是删减量！要算剩下的篇幅，还差一个数。'
          : blocks < 3 ? '这次每一步都剩下九成。继续增加模块数，看看能撑过几层。'
          : '带上原稿也会逐渐变短。少用一个模块，找出能保留一半的边界。',
        solved,
      }
    },
    takeaway: '把输入 x 直接加到子层给出的修改量 f(x) 上，得到 x + f(x)，这条直路就是残差连接。常见的 Pre-LN 模块会先后在注意力和前馈网络处各加一次。这里用固定删减比例代替它们，实际修改量由网络计算。',
    code: `def edit(x):
    return -0.1 * x

x = 100
for _ in range(3):
    x = x + edit(x)  # 模拟注意力子层
    x = x + edit(x)  # 模拟前馈子层
print(x)`,
    quiz: {
      question: '一层写成 y = x + f(x)。输入 [2, 5]，如果这次 f(x) 输出全零，y 是多少？',
      choices: ['[0, 0]', '[2, 5]', '[4, 10]'], answer: 1,
      explain: ['只看修改量会漏掉输入直通的那条路。', '没有改动时，原输入完整地传给下一层。', '要翻倍，修改量得恰好等于输入。这里修改量为零。'],
    },
  },
  {
    id: 10, name: 'MLP / FFN',
    title: '两条相反的信号，怎么才不抵消？',
    intro: '后厨想知道烤箱偏离目标温度多少，偏冷偏热都得报警。把温差 x 展开成 x 和 −x 两路，再相加，结果永远是零。能在中间加一道开关吗？',
    lab: '修好温差报警器',
    goal: '把烤箱调到偏冷 5°C，让报警器给出正的 5°C 偏差。',
    controls: [
      { key: 'x', label: '实际温差', min: -8, max: 8, step: 1, value: 3, unit: '°C' },
      { key: 'activate', label: '中间开关', options: ['直接通过', '负值归零'], value: 0 },
    ],
    compute({ x, activate }) {
      const [a, b] = [x, -x].map(v => activate ? Math.max(0, v) : v)
      const output = a + b
      const solved = x === -5 && output === 5
      return {
        bars: [{ label: '热端', value: a }, { label: '冷端', value: b }, { label: '报警值', value: output }],
        max: 8,
        caption: `输入 ${x} → 展开为 [${x}, ${-x}] → 开关后相加得 ${output}`,
        feedback: solved ? '冷端保留了 5，热端被置零。再把温差改成 +5，哪一路会亮起来？'
          : x !== -5 ? '温差用实际温度减去目标温度。偏冷 5°C 对应哪个带符号的数？'
          : '冷端已经有 5 了，可热端的 −5 恰好把它抵消。想办法让负的那一路停下来。',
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
      question: '把隐藏层扩到 1000 维，只做两次矩阵乘法，中间没有激活函数。能学出对所有实数都成立的绝对值吗？',
      choices: ['能，维度足够高', '能，训练时间够长就行', '不能，需要非线性'], answer: 2,
      explain: ['矩阵再宽，两次连乘仍可以合成一个矩阵。', '训练会改变矩阵里的数，却不会改变线性映射的性质。', '线性映射在输入变号时输出也变号，绝对值却要求两次都输出正数或零。'],
    },
  },
  {
    id: 11, name: '交叉熵',
    title: '同样答对了，为什么还要扣分？',
    intro: '「小猫偷吃了___」，原文写的是鲜鱼。两个模型都把鲜鱼排第一，一个只给它五成把握，另一个给了九成。只数答对几题，分得出谁更有把握吗？',
    lab: '给填空题打分',
    goal: '只改鲜鱼的原始分数，让这次预测的交叉熵小于 0.1。',
    controls: [
      { key: 'fish', label: '鲜鱼得分', min: -3, max: 6, step: 0.1, value: 2 },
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
        feedback: solved ? '鲜鱼的概率已经超过九成。反过来把它的得分拉到最低，看看一次自信的错误有多贵。'
          : fish <= 1 ? '鲜鱼没能单独排第一。它分到的概率越小，扣分就越多。试着往右拉。'
          : '已经猜对了，可训练还没结束。让鲜鱼的概率达到 90.5%，看看扣分还会降多少。',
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
      question: '目标词在两次预测里都分到 60% 的概率，剩下的 40% 分给了不同的词。只看这一步的单目标交叉熵，哪次更低？',
      choices: ['两次一样', '其他词分得更平均的那次', '其他词更集中的那次'], answer: 0,
      explain: ['两次都等于 −ln(0.6)。目标词得到的概率相同，损失也相同。', '这里的标准答案只有一个词，其他词的均匀程度不直接计入损失。', '只要目标词的概率没变，剩余概率集中给谁都不影响这一次扣分。'],
    },
  },
  {
    id: 12, name: '反向传播',
    title: '鲜鱼少拿的分，该往哪边补？',
    intro: '上一题的损失告诉我们错了多少。想知道每个分数该增还是减，可以把它往两边各挪一点，量出损失的斜率。拿这把尺子，检查手推公式有没有写反。',
    lab: '给梯度验个算',
    goal: '选择正确的公式和试探步长，让三个词的斜率最大误差小于 0.000001。',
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
        feedback: solved ? '方向和大小都对上了。鲜鱼这格的梯度为负，沿反方向走就会提高它的得分。'
          : !rule ? '实测中，鲜鱼得分增加会让损失下降，所以第一格斜率该是负的。再看看减法的顺序。'
          : '符号对了，末位仍有误差。步子迈得太大，量到的是一段路的平均坡度。再靠近一点。',
        solved,
      }
    },
    takeaway: '从损失往回推，每经过一步就乘上那一步的局部导数，这就是反向传播。Softmax 接单目标交叉熵时，对原始分数的梯度恰好是预测概率减目标向量。数值试探能验算，但每个分数都要重算两次损失。',
    code: `import numpy as np
z = np.array([2., 1., 0.1])
e = np.exp(z - z.max())
p = e / e.sum()
gradient = p - np.array([1, 0, 0])
print(gradient)`,
    quiz: {
      question: '模型预测 [0.2, 0.7, 0.1]，标准答案是第二个词。交叉熵对第二个原始分数的梯度是多少？',
      choices: ['0.7', '0.3', '−0.3'], answer: 2,
      explain: ['第二个词是真词，要从预测概率中减去 1。', '大小对了，方向反了。提高真词的得分会降低损失。', '0.7 − 1 = −0.3。更新时减去这个负数，就会把真词的得分推高。'],
    },
  },
  {
    id: 13, name: 'SGD 与 Adam',
    title: '知道下坡方向，怎么还越走越高？',
    intro: '给模型一个任务，把参数 w 从 5 调到 3。离目标越远，损失就越大。两名选手 SGD 和 Adam 都知道下坡方向，却不一定适合同样的步幅。',
    lab: '八步下山赛',
    goal: '找到一个共用的学习率，让两位选手走完 8 步后的损失都小于 0.03。',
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
        feedback: solved ? '两位都进了目标区！切换曲线看看，同样的学习率，它们走过的路却不同。'
          : rate >= 1 ? 'SGD 一步跨过谷底，距离没有缩短。把步幅调小些，看看损失能否落下来。'
          : rate < 0.25 ? '步子有点小。Adam 的前八步还没走到谷底附近，稍微调高学习率。'
          : 'Adam 带着前几步的惯性冲过了头。往 0.3 附近试，两条曲线都要留意。',
        solved,
      }
    },
    takeaway: '这里的损失是 (w − 3)²，梯度是 2(w − 3)。SGD 每步减去学习率乘梯度，Adam 还会累计梯度及其平方的滑动平均，校正初始偏差后调整步幅。这个小山谷里合适的学习率，换个任务就要重新试。',
    code: `w, lr = 5., 0.25
for _ in range(8):
    gradient = 2 * (w - 3)
    w -= lr * gradient  # SGD
print((w - 3) ** 2)`,
    quiz: {
      question: '换成损失 (w − 7)²，从 w = 5 出发。SGD 的学习率是 0.5，一步后 w 在哪里？',
      choices: ['7', '3', '6'], answer: 0,
      explain: ['梯度是 2 × (5 − 7) = −4，更新后 w = 5 − 0.5 × (−4) = 7。', '下降要减去梯度乘学习率。这里梯度为负，参数应增加。', '求平方的导数时记得乘 2，梯度是 −4，实际前进 2 个单位。'],
    },
  },
]
