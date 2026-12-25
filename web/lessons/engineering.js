// 第二卷。每个实验都可以用控件值独立重放，不依赖模型下载或上一次操作。
const sum = xs => xs.reduce((a, b) => a + b, 0)
const numbered = n => Array.from({ length: n }, (_, i) => String(i + 1))

// 字级演示。每轮重新计数，同频按第一次出现的先后，合并不跨短句。
function mergePairs(rounds, mostFrequent) {
  let words = ['再来呀', '再来呀', '再来嘛', '安可', '安可'].map(s => [...s])
  let last, count
  for (let n = 0; n < rounds; n++) {
    const pairs = new Map()
    for (const word of words) {
      for (let i = 1; i < word.length; i++) {
        const key = word[i - 1] + ' ' + word[i]
        pairs.set(key, (pairs.get(key) ?? 0) + 1)
      }
    }
    const [key, frequency] = [...pairs].sort((a, b) =>
      mostFrequent ? b[1] - a[1] : a[1] - b[1])[0]
    const [a, b] = key.split(' ')
    last = a + b
    count = frequency
    words = words.map(word => {
      const merged = []
      for (let i = 0; i < word.length; i++) {
        if (word[i] === a && word[i + 1] === b) {
          merged.push(last)
          i++
        } else merged.push(word[i])
      }
      return merged
    })
  }
  return { tokens: words.flat(), last, count }
}

// data/xiyouji.txt 按字符切成前 99% 和后 1%，分别数「行」后面是「者」的比例。
// tests/engineering.test.js 从原文复算，以免把整本小说打进网页。
const trainRate = 4318 / 5601
const validRate = 17 / 26
function trainNextChar(steps) {
  const probability = w => 1 / (1 + Math.exp(-w))
  const loss = (rate, p) => -rate * Math.log(p) - (1 - rate) * Math.log(1 - p)
  let weight = 0
  const series = [loss(validRate, probability(weight))]
  for (let i = 0; i < steps; i++) {
    weight -= probability(weight) - trainRate
    series.push(loss(validRate, probability(weight)))
  }
  const p = probability(weight)
  return { p, train: loss(trainRate, p), valid: series.at(-1), series }
}

// 两个槽，每步每个活跃请求解码一个字。同一轮加入的请求并行读题。
function schedule(continuous, prefill) {
  const queue = [6, 2, 2, 2].map((length, i) => ({ id: i + 1, left: length }))
  const seats = [null, null]
  const rows = [[], []]
  let admissions = 0
  while (queue.length || seats.some(Boolean)) {
    if (queue.length && (continuous ? seats.includes(null) : seats.every(x => !x))) {
      admissions++
      for (let i = 0; i < seats.length; i++) {
        if (!seats[i]) seats[i] = queue.shift() ?? null
      }
    }
    seats.forEach((job, i) => {
      rows[i].push(job?.id ?? null)
      if (job && --job.left === 0) seats[i] = null
    })
  }
  return { rows, admissions, time: rows[0].length + admissions * prefill }
}

// 相同的完整前缀块共用物理编号。每个请求没写满的最后一块仍按整块计费。
function pageTable(size, share) {
  const prefix = 8
  const lengths = [1, 4, 6].map(n => n + prefix)
  const shared = share ? Math.floor(prefix / size) : 0
  let blocks = shared
  const width = Math.ceil(Math.max(...lengths) / size)
  const rows = lengths.map(length => Array.from({ length: width }, (_, i) => {
    if (i * size >= length) return null
    return i < shared ? i + 1 : ++blocks
  }))
  const used = sum(lengths) - (lengths.length - 1) * shared * size
  return { rows, blocks, waste: blocks * size - used, shared }
}

function quantize(bits, group) {
  const weights = [0.09, 0.02, -0.04, 0.06, 1, -0.57, 0.85, -0.29]
  const qmax = 2 ** (bits - 1) - 1
  const restored = []
  for (let i = 0; i < weights.length; i += group) {
    const xs = weights.slice(i, i + group)
    const scale = Math.max(...xs.map(Math.abs)) / qmax
    restored.push(...xs.map(x => Math.round(x / scale) * scale))
  }
  const small = weights.slice(0, 4)
  const errors = small.map((x, i) => Math.abs(x - restored[i]))
  const cost = weights.length * bits + (weights.length / group) * 16
  return { small, restored: restored.slice(0, 4), error: Math.max(...errors), cost }
}

// 两个 4 维头。展平旋转时第一维会和另一个头的第一维配成一对。
function rotateQuery(position, width, theta) {
  const x = [1, 2, 3, 4, 2, 1, 0, 1]
  const out = []
  for (let offset = 0; offset < x.length; offset += width) {
    for (let i = 0; i < width / 2; i++) {
      const angle = position / theta ** (2 * i / width)
      const a = offset + i, b = a + width / 2
      out[a] = x[a] * Math.cos(angle) - x[b] * Math.sin(angle)
      out[b] = x[a] * Math.sin(angle) + x[b] * Math.cos(angle)
    }
  }
  return out
}

export default [
  {
    id: 22,
    name: 'BPE 分词',
    title: '全场都在刷「再来一首」',
    intro: '乐队刚鞠躬，阿梨带头刷起「安可」，请他们返场。五条弹幕挤进来，助手一次只能读六块。怎样把常挨在一起的字打包？',
    lab: '返场弹幕墙',
    goal: '选好合并规则，三轮之内把 13 个字压到 6 个 token，原文一个字也不能少。',
    controls: [
      { key: 'rule', label: '优先合并', options: ['最少见', '最常见'], value: 0 },
      { key: 'rounds', label: '再合并一轮', action: true, max: 3, value: 0 },
    ],
    compute({ rule, rounds }) {
      const { tokens, last, count } = mergePairs(rounds, rule === 1)
      const solved = tokens.length <= 6
      return {
        tokens: tokens.map(text => ({ text, active: text === last })),
        caption: `第 ${rounds} 轮 · ${tokens.length} 个 token` +
          (rounds ? ` · 「${last}」合并了 ${count} 次` : ' · 暂时每字一块'),
        feedback: solved ? '「安可」也合上了！五条弹幕刚好装进六块。切回「最少见」看看还差多少。'
          : !rounds ? '五条弹幕是「再来呀、再来呀、再来嘛、安可、安可」。同频选先出现的。哪一对能一次省三块？'
          : !rule ? `现在只省了 ${13 - tokens.length} 块。切到「最常见」，看看同一轮能省几块。`
          : rounds === 1 ? '「再来」现在占一块。它和哪个字又连续出现了两次？'
          : '「再来呀」和「安可」同频，先出现的「再来呀」合好了。最后一轮还能省几块？',
        solved,
      }
    },
    takeaway: '每轮选最常见的相邻符号对，合成一个新符号，记下次序。这就是 BPE。这里从汉字起步，讲义从 256 种字节起步，生僻字也能拆开。训练时统计频次，编码时按学到的次序合并。',
    code: `from collections import Counter
words = [list(s) for s in ["再来呀", "再来呀", "再来嘛", "安可", "安可"]]
pairs = Counter(pair for w in words for pair in zip(w, w[1:]))
(a, b), count = pairs.most_common(1)[0]
print(a + b, count)  # 第一轮：再来 3`,
    quiz: {
      question: '下一场大家都在刷「绝了」，但旧词表从没合并过这两个字。沿用旧的字节级 BPE 会怎样？',
      choices: ['自动新增一个词', '用现有符号拼起来', '丢掉这两个字'],
      answer: 1,
      explain: ['编码时规则已经固定，新增词还需要模型认识新编号。', '合不成整词时，已有子词和单字节仍能拼回原文。', '只要保留完整字节表，就能编码这两个字的 UTF-8 字节。'],
    },
  },
  {
    id: 23,
    name: '反向传播验算',
    title: '贴纸盖住了牵手的瞬间，怎么调？',
    intro: '阿梨要把合照做成拍立得，右下角的方形爱心贴纸却盖住了两个人的手。边长 w 同时管宽和高，目标面积是 1。程序在 w = 2 时算出梯度 12，你来查查。',
    lab: '合照贴纸修复台',
    goal: '调整反向传回的支路和拨动幅度，让手算梯度与中心差分的绝对误差小于 0.000001。',
    controls: [
      { key: 'paths', label: '边长影响哪里', options: ['只算宽度', '宽高都算'], value: 0 },
      { key: 'size', label: '拨动幅度 h', options: ['1', '0.01', '10⁻⁵', '10⁻¹⁶'], value: 0 },
    ],
    compute({ paths, size }) {
      const h = [1, 0.01, 1e-5, 1e-16][size]
      const loss = w => (w * w - 1) ** 2
      const w = 2
      const numeric = (loss(w + h) - loss(w - h)) / (2 * h)
      const hand = 2 * (w * w - 1) * w * (paths + 1)
      const error = Math.abs(numeric - hand)
      const solved = error < 1e-6
      return {
        bars: [{ label: '反向传播', value: hand }, { label: '中心差分', value: numeric, text: numeric.toFixed(5) }],
        caption: `绝对误差 ${error.toExponential(2)}`,
        feedback: solved ? '宽和高各贡献 12，合计 24。贴纸调小的方向找对了！换最小的 h 看看验算还准吗？'
          : !numeric ? '拨得太轻了！浮点数把 2 + h 和 2 − h 都记成了 2，差分只能得到零。'
          : !paths ? '你动一次边长 w，贴纸的宽、高一起变。高度那份也算进去了吗？'
          : '两边都算进去了，但拨动得太远。缩小 h，让两点之间的斜率靠近这一点的切线斜率。',
        solved,
      }
    },
    takeaway: '同一个参数走了多条路径，反向时就要把各路梯度加起来。中心差分只依赖前向计算，适合做独立检查。h 太大会偏离局部斜率，太小又会丢掉差值。讲义里用它逐个检查 Mini-GPT 的权重。',
    code: `def loss(w):
    return (w * w - 1) ** 2

w, h = 2.0, 1e-5
numeric = (loss(w + h) - loss(w - h)) / (2 * h)
backward = 2 * (w * w - 1) * (w + w)
print(abs(numeric - backward))`,
    quiz: {
      question: '合照配文「想你想你」中，「想」出现两次，对它那行词向量分别传回梯度 3 和 −1。合起来是多少？',
      choices: ['−1', '1', '2'],
      answer: 2,
      explain: ['只留后一次就覆盖了第一次的贡献。', '按位置取平均会多除一次，题里给的是已传回的梯度。', '共享同一行参数，两个位置的贡献相加，3 − 1 = 2。'],
    },
  },
  {
    id: 24,
    name: '训练循环',
    title: '决赛前一晚，还要再练一把吗？',
    intro: '猜完早八队抢不抢桥，再换一份真数据。把《西游记》按字切成前 99% 和后 1%，用前段训练小 T 猜「行」后接不接「者」，用书尾挑存档。',
    lab: '行字接龙',
    goal: '把进度往回拖，在第 0 到 15 步中挑出验证损失最低的存档。',
    controls: [{ key: 'steps', label: '训练步数', min: 0, max: 15, step: 1, value: 15 }],
    compute({ steps }) {
      const { p, train, valid, series } = trainNextChar(steps)
      const best = Math.min(...trainNextChar(15).series)
      const solved = valid === best
      return {
        series,
        bars: [{ label: '训练损失', value: train, text: train.toFixed(4) }, { label: '验证损失', value: valid, text: valid.toFixed(4) }],
        caption: `折线为验证损失 · 猜「者」的概率 ${(p * 100).toFixed(1)}%`,
        feedback: solved ? '停！训练段有 77.1% 接「者」，验证段只有 65.4%。再练下去会更贴合训练段，却越来越偏离验证段。'
          : p > validRate ? '训练损失还在降，验证曲线却拐头了。往回拖到谷底，看看这时猜「者」的概率。'
          : '还可以再练一步。每一步只看训练段的答案，留出的 26 道题只用来检查。',
        solved,
      }
    },
    takeaway: '训练只改参数，验证帮你选存档，测试留到最后。星桥杯用模拟战绩。选做实验把同一流程用在仓库的《西游记》原文，只猜「行」后接不接「者」。训练段接「者」的有 4318/5601 次，验证段为 17/26，样本很少。讲义再把候选范围扩大到整个词表。',
    code: `import math
w = 0.0
for step in range(16):
    p = 1 / (1 + math.exp(-w))
    q = 17 / 26
    val = -q * math.log(p) - (1-q) * math.log(1-p)
    print(step, val)
    w -= p - 4318 / 5601`,
    quiz: {
      question: '小 T 用练习赛录像更新参数，用另一批录像挑了存档。想知道它碰到陌生战队的表现，该怎么测？',
      choices: ['找没参与训练和选版的新队录像', '展示最低训练损失', '把挑版本的录像也拿来训练'],
      answer: 0,
      explain: ['新队的录像没有参与选版，能独立检查这次选择。', '训练损失只反映它练过的对局，背熟套路也能得高分。', '拿验证录像再练一遍，还是不知道它能否看懂新战队。'],
    },
  },
  {
    id: 25,
    name: 'SFT 指令微调',
    title: '让小 T 报北桥，怎么连队长的话也抢了？',
    intro: '队长喊「复读北桥」。小 T 要看全指令，轮到自己时只说「北桥」就闭麦。点亮你要给分的字，看看它会不会漏掉第一声。',
    lab: '开黑频道 · 谁在说话',
    goal: '只给小 T 回答的「北」「桥」和结束符计分。别让队长的台词占掉分数。',
    controls: [
      { key: 'start', label: '从第几个目标起批', min: 1, max: 6, step: 1, value: 1 },
      { key: 'end', label: '结束符', options: ['不批', '计分'], value: 0 },
    ],
    compute({ start, end }) {
      const labels = ['复读', '北', '桥', '助手', '北', '桥', '结束']
      const tokens = labels.map((text, i) => ({ text, active: i + 1 >= start && (i < 6 || end === 1) }))
      const count = tokens.filter(t => t.active).length
      const solved = start === 5 && end === 1
      return {
        tokens,
        caption: `计分 ${count} 项 · 把这 ${count} 项的损失相加，再除以 ${count}`,
        feedback: solved ? '「助手」后第一个要预测的是「北」。读到「桥」时预测结束，报点、闭麦都练到了。'
          : start < 5 ? '开头的「复读北桥」是队长的指令，「助手」也是模板预先给的。把起点往后挪。'
          : start > 5 ? '少批了回答的第一个字。预测它时模型刚读到「助手」，监督目标得包含后面的「北」。'
          : '桥名报对了，可谁教小 T 及时闭麦？给结束符也留一份分数。',
        solved,
      }
    },
    takeaway: '监督微调可以让整段对话都参与前向计算，只对回答和结束符计算损失。掩码按预测目标对齐。输入用 ids 的前 n−1 项，目标和它的掩码都从第二项开始取，避免偏一位。',
    code: `ids = ["用户", "复读", "北", "桥", "助手", "北", "桥", "结束"]
mask = [0, 0, 0, 0, 0, 1, 1, 1]
x, y = ids[:-1], ids[1:]
for src, target, keep in zip(x, y, mask[1:]):
    if keep:
        print(src, "→", target)`,
    quiz: {
      question: '队长指令「报告星核位置」，小 T 答「北桥」。不给指令计分后，它还能看到「星核」吗？',
      choices: ['看不到，已删掉', '看得到，仍是上下文', '只能看到最后一个字'],
      answer: 1,
      explain: ['损失权重变成零，输入序列还在。', '模型可以依据题干回答，只对指定的预测目标计分。', '能看哪些位置由注意力掩码决定，损失掩码只管批改。'],
    },
  },
  {
    id: 26,
    name: 'LoRA 低秩微调',
    title: '小 T 能用一张小补丁学会新战术吗？',
    intro: '小 T 有一张 16 × 16 的权重表，只改对角线上前四格，分别加 4、3、2、1。这里已知四种改法互相独立。窄表宽度每加 1，就能多完成一种，先做最大的。',
    lab: '夜猫队 · 战术补丁',
    goal: '调节补丁的秩 r，最多训练 100 个数，让剩余误差的平方和不超过 1。',
    controls: [{ key: 'rank', label: '窄表宽度 r', min: 1, max: 8, step: 1, value: 1 }],
    compute({ rank }) {
      const target = [4, 3, 2, 1]
      const remaining = target.map((v, i) => i < rank ? 0 : v)
      const error = sum(remaining.map(x => x * x))
      const cost = 2 * 16 * rank
      const solved = cost <= 100 && error <= 1
      return {
        matrix: { rows: ['目标改动', '补丁做到', '还差多少'], cols: numbered(4),
          values: [target, target.map((v, i) => v - remaining[i]), remaining] },
        caption: `训练 ${cost} 个数 · 剩余误差平方和 ${error}`,
        feedback: solved ? '96 个数刚好保住三个大方向，第四个方向只差 1。为了补上这最后一点，你愿意再付 32 个数吗？'
          : cost > 100 ? `超支 ${cost - 100} 个数。误差允许留一点，试着把窄表再缩小。`
          : '两张窄表每加一档就多花 32 个数。看最后一行，哪个没补上的方向贡献了最多误差？',
        solved,
      }
    },
    takeaway: 'LoRA 冻结原矩阵 W，训练两个小矩阵 A 和 B，更新量 BA 的秩至多为 r。这里用对角矩阵演示已知最佳方向、缩放为 1 的情形。真正微调时方向要靠训练找，选多大的 r 还得看验证结果。',
    code: `import numpy as np
r = 3
target = np.diag([4, 3, 2, 1] + [0] * 12)
B, A = target[:, :r], np.eye(16)[:r]
print(B.size + A.size)                # 96
print(np.sum((target - B @ A) ** 2))  # 1`,
    quiz: {
      question: '早八队也要给开黑助手打补丁。给 32 × 64 的权重矩阵加秩 2 的 LoRA，忽略偏置，两张小表共训练多少个数？',
      choices: ['64', '192', '2048'],
      answer: 1,
      explain: ['只算了 32 × 2 的 B，还有一张 2 × 64 的表。', '两张表合计 32 × 2 + 2 × 64 = 192。', '32 × 64 是冻结的底座，这些数不用更新。'],
    },
  },
  {
    id: 27,
    name: 'DPO 偏好优化',
    title: '队长喊守桥，小 T 怎么还想追人？',
    intro: '追着对手跑，星核就没人护了。教练希望小 T 多选「守桥」，少选「追人」。这次只给这两个选项。小 T 有七成概率守桥，教练却说它退步了。',
    lab: '守桥还是追人',
    goal: '把新模型守桥与追人的概率之比调到旧版的至少两倍。本局取 β = 1。',
    controls: [{ key: 'chosen', label: '新版选守桥', min: 5, max: 95, step: 5, value: 70, unit: '%' }],
    compute({ chosen }) {
      const odds = chosen / (100 - chosen)
      const ratio = odds / (80 / 20)
      const loss = Math.log1p(1 / ratio)
      const solved = ratio >= 2
      return {
        bars: [
          { label: '参考模型', value: 4, text: '4∶1' },
          { label: '新模型', value: odds, text: `${odds.toFixed(2)}∶1` },
        ],
        caption: `概率比变为原来的 ${ratio.toFixed(2)} 倍 · DPO 损失 ${loss.toFixed(3)}`,
        feedback: solved ? '从 4∶1 到至少 8∶1，「守桥」获得了更大的相对优势。留意损失还在降，第一名却一直没换。'
          : ratio < 1 ? '旧模型有八成选守桥，守桥和追人的概率比是 4∶1。只看新模型把谁排第一，会漏掉它的偏好比以前弱了。'
          : '试着让守桥的概率达到追人的 8 倍，留意损失随概率比怎么动。',
        solved,
      }
    },
    takeaway: '教练先选好喜欢的答案。DPO 再看模型有多偏向它。把新版的优选与落选概率比除以旧版的比值，超过 1 表示偏好增强，损失就小于打平时的 ln 2。哪怕两版都把「守桥」排第一，偏好的强弱也能不同。',
    code: `import math
def dpo(p, ref=0.8, beta=1):
    odds = p / (1 - p)
    delta = math.log(odds / (ref / (1 - ref)))
    return math.log1p(math.exp(-beta * delta))

print(dpo(0.7), dpo(0.9))`,
    quiz: {
      question: '把「抢星」也加回来。若新版里守桥和追人的概率都比旧版少了一半，只比较守桥和追人，这对建议的 DPO 损失怎么变？',
      choices: ['变大', '变小', '保持起点的值'],
      answer: 2,
      explain: ['优选概率降了，但落选概率也按同一比例下降。', '光压低落选概率不够，两者同时减半会抵消。', '概率比保持不变，两个对数比相减为零，损失仍是 ln 2。'],
    },
  },
  {
    id: 28,
    name: 'GRPO 组内优势',
    title: '把全队带错桥，怎么还加分了？',
    intro: '星核在北桥。小 T 对同一局面试了四次报点。现在报对得 1 分，刚好两个字还有额外奖励。你来调这笔奖励，别让它靠喊「南桥」拿到正优势。',
    lab: '开黑助手 · 报点纠错',
    goal: '只让「北桥」的组内优势为正，其余三个错误报点都严格小于零。',
    controls: [
      { key: 'bonus', label: '字数相同加分', min: 0, max: 2, step: 0.25, value: 2 },
      { key: 'group', label: '报点', options: ['有对有错', '四次全对'], value: 0 },
    ],
    compute({ bonus, group }) {
      const answers = group ? Array(4).fill('北桥') : ['北桥', '南桥', '撤', '快跑啊']
      const rewards = answers.map(x => Number(x === '北桥') + (x.length === 2 ? bonus : 0))
      const mean = sum(rewards) / rewards.length
      const std = Math.sqrt(sum(rewards.map(r => (r - mean) ** 2)) / rewards.length)
      const adv = rewards.map(r => (r - mean) / (std + 1e-8))
      const solved = adv[0] > 0 && adv.slice(1).every(x => x < 0)
      return {
        bars: answers.map((x, i) => ({ label: x, value: adv[i], text: adv[i].toFixed(2) })),
        max: 2,
        caption: `得分 ${rewards.join(' / ')} · 均分 ${mean.toFixed(2)} · 图为优势`,
        feedback: solved ? '这次只有「北桥」超过平均线。再试试四次都报对，看看还分得出谁更好吗？'
          : !std ? '四次满分，每次得分减掉均值都剩零。这一组的相对奖励给不出方向，换回有对有错的一组。'
          : adv[1] === 0 ? '「南桥」正好压在平均线上。再少奖一点格式，让它落到线下。'
          : '「南桥」只是字数对，格式分却让它超过了均值。把这项加分往下调，别让模型学会只凑字数。',
        solved,
      }
    },
    takeaway: 'GRPO 用同一道题的多份回答算相对优势。同分时，这组奖励分不出高下。这里先练习算优势，完整训练还会比较更新前后选词的概率，限制一次更新把模型改得太多。',
    code: `import numpy as np
bonus = 0.25
r = np.array([1 + bonus, bonus, 0, 0])
adv = (r - r.mean()) / (r.std() + 1e-8)
print(adv.round(2))`,
    quiz: {
      question: '连胜奖励给小 T 这组里的每次报点都加 10 分。组内标准化后的优势会怎样？',
      choices: ['都保持原值', '都多 10', '都变成正数'],
      answer: 0,
      explain: ['均值也加 10，减完抵消，标准差不变。', '每次报点多了 10 分，组均分也多了 10 分。两者相减会怎样？', '原始分全为正也可能低于均值。'],
    },
  },
  {
    id: 29,
    name: '连续批处理',
    title: '直播间都在催，开黑车怎么发？',
    intro: '刚才手动发车能赢过自动调度吗？小 T 同时回复两个人，四条弹幕分别要回 6、2、2、2 字。每步两个窗口各写一个字。新弹幕同批一起读，读时全车暂停。',
    lab: '弹幕开黑车 · 自动调度',
    goal: '打开空位即补，再调整读弹幕的成本，让总耗时严格短于相同成本下的整批轮换。',
    controls: [
      { key: 'mode', label: '调度', options: ['整批轮换', '空位即补'], value: 0 },
      { key: 'prefill', label: '每批读弹幕耗时', min: 0, max: 4, step: 1, value: 3, unit: ' 步' },
    ],
    compute({ mode, prefill }) {
      const { rows, time, admissions } = schedule(mode, prefill)
      const baseline = schedule(false, prefill).time
      const solved = time < baseline
      return {
        matrix: { rows: ['座位 A', '座位 B'], cols: numbered(rows[0].length), values: rows },
        caption: `格内为观众编号 · 写 ${rows[0].length} + 读 ${admissions}×${prefill} = ${time} 步 · 整批 ${baseline} 步`,
        feedback: solved ? '回复从 8 步缩到 6 步。虽然多读了一批弹幕，但新开销小于省下的两步，提前收工！'
          : !mode ? '看座位 B 的空格。第 2 条回复写完了，要等第 1 条写完才换人。试试空位即补。'
          : '空格消失了！可现在要分三批读弹幕，多读一批就花掉了省下的两步甚至更多。试试更短的弹幕。',
        solved,
      }
    },
    takeaway: '连续批处理允许每写一步就补空位。模拟里读新消息时所有回复都暂停，所以多接一批的成本会改变输赢。上线后还要分别测两件事，观众等多久才看见第一个字，以及整台机器每秒一共写多少字。',
    code: `for prefill in range(5):
    # 两个座位，整批轮换写 6+2 步，空位即补写 6 步
    static = 8 + 2 * prefill
    continuous = 6 + 3 * prefill
    print(prefill, static, continuous)`,
    quiz: {
      question: '直播间有人贴了一段超长攻略。小 T 读它的时候，其他人的回复频繁卡住。你会先试哪种改动？',
      choices: ['等攻略读完再回复所有人', '把长攻略分成小段穿插处理', '让所有人收到一样长的回复'],
      answer: 1,
      explain: ['其他人依旧得等整篇攻略读完。', '把预填充分成小块，让正在生成的回复有机会继续，再实测首字延迟。', '强行补齐回复会多耗计算，长消息依然挡路。'],
    },
  },
  {
    id: 30,
    name: 'PagedAttention',
    title: '三个高光视角，开场白要算三遍吗？',
    intro: '抢星、守桥、全景，三个视角都要小 T 写解说。输入前 8 个 token 完全一样，随后各接 1、4、6 个。缓存按块分配，开头相同的完整块可以共用。',
    lab: '赛后回放 · 共享开场',
    goal: '把三条请求装进最多 6 个物理块，同时把已分配块内的空位控制在 5 个以内。',
    controls: [
      { key: 'page', label: '每块容纳的 token', options: ['2', '4', '8', '16'], value: 2 },
      { key: 'share', label: '相同前缀', options: ['各存一份', '共享整块'], value: 0 },
    ],
    compute({ page, share }) {
      const size = [2, 4, 8, 16][page]
      const { rows, blocks, waste, shared } = pageTable(size, share)
      const solved = blocks <= 6 && waste <= 5
      return {
        matrix: { rows: ['抢星', '守桥', '全景'], cols: numbered(rows[0].length), values: rows },
        caption: `格内为物理块号 · 共 ${blocks} 块 · 共享 ${shared} 块 · 空 ${waste} 位`,
        feedback: solved ? '前三行都指向 1、2 号块。相同前缀只存一份，各自的后半段可以分开长大。'
          : !share ? '读一读每行的前几个块号。明明前 8 个 token 相同，现在还存了三份，能共用吗？'
          : !shared ? '前缀连一整块都没填满，三条请求很快就分道扬镳。试试缩小缓存块。'
          : blocks > 6 ? '空位很少，可块表太长了。每块多装一点，看看能省几块。'
          : '共享成功，尾部却有许多空位。把块容量调小一档试试。',
        solved,
      }
    },
    takeaway: '表格每行列出一条请求依次要读的缓存块编号，这叫块表。编号可以不连续，两行用同一块时，内存只存一份。PagedAttention 按这张表找回各位置的键和值。每块装得越少，末尾通常越省，管理的块号也就越多。',
    code: `from math import ceil
size = 4
prefix, tails = 8, [1, 4, 6]
whole, rest = divmod(prefix, size)
blocks = whole + sum(ceil((rest + t) / size) for t in tails)
used = whole * size + sum(rest + t for t in tails)
print(blocks, blocks * size - used)`,
    quiz: {
      question: '抢星和守桥两个视角共用 1 号块。抢星版的解说已写完，守桥版仍在继续，能直接让新请求覆盖 1 号块吗？',
      choices: ['能，抢星版结束了', '能，守桥版记得块号', '不能，守桥版还在读'],
      answer: 2,
      explain: ['抢星版用完只释放自己那份引用。', '块号指向实际数据，覆盖后守桥版会读到别人的内容。', '最后一个视角也用完后才能回收这块缓存。'],
    },
  },
  {
    id: 31,
    name: '权重量化',
    title: '室友一声吼，脚步声怎么消失了？',
    intro: '把回放里给声音定刻度的办法用到小 T 的权重上。前四个权重的绝对值都小于 0.1，后面有个 1。全用同一把尺，小数会怎样？',
    lab: '压缩解说助手',
    goal: '调节整数位宽和分组大小，总存储不超过 64 位，前四个权重还原后的最大绝对误差小于 0.01。',
    controls: [
      { key: 'width', label: '整数位宽', options: ['4 位', '8 位'], value: 0 },
      { key: 'group', label: '每组权重数', options: ['2', '4', '8'], value: 2 },
    ],
    compute({ width, group }) {
      const { small, restored, error, cost } = quantize([4, 8][width], [2, 4, 8][group])
      const solved = cost <= 64 && error < 0.01
      return {
        matrix: { rows: ['原权重', '还原值'], cols: numbered(4), values: [small, restored] },
        caption: `总计 ${cost} 位 · 前四个的最大误差 ${error.toFixed(4)}`,
        feedback: solved ? '小数单独用一把尺，8 个整数花了 32 位，两把尺也花了 32 位。精度和空间都过关了。'
          : width ? '8 个 8 位整数已经用满预算，还没算每组的换算刻度。试试用更少的位数。'
          : cost > 64 ? '小数保护得很好，可每组一个刻度太费空间。能让相近的数共用吗？'
          : '好几个小数都被抹成了零！把绝对值最大的数隔到另一组，看看这些小数能不能回来。',
        solved,
      }
    },
    takeaway: '对称量化用每组绝对值最大的数定刻度，除以刻度取整，乘回来时就有了误差。这里按每组 16 位估算刻度存储，计算时保留浮点精度。权重误差只是一项指标，模型效果还要单独测。',
    code: `import numpy as np
x = np.array([.09, .02, -.04, .06, 1, -.57, .85, -.29])
groups = x.reshape(-1, 4)
scale = np.abs(groups).max(axis=1, keepdims=True) / 7
q = np.round(groups / scale)
restored = (q * scale).ravel()
print(np.abs(x - restored)[:4].max())`,
    quiz: {
      question: '给解说助手打包 64 个权重，每个存成 4 位整数，每 16 个共用一个 16 位刻度。忽略对齐，合计多大？',
      choices: ['256 位', '320 位', '1024 位'],
      answer: 1,
      explain: ['256 位只算了整数，还要存四个刻度。', '64 × 4 + 4 × 16 = 320 位，平均每个权重 5 位。', '这是把每个权重都存成 16 位时的体积。'],
    },
  },
  {
    id: 32,
    name: '投机解码',
    title: '小 T 抢写解说词，怎么反而慢了？',
    intro: '小模型抢写「夜猫抢桥扑了空」，大模型开头却是「夜猫抢星」。小模型每字花 0.4 步，大模型一趟检查并补一字，花 1 步。还剩几秒，草稿写多长最划算？',
    lab: '决赛直播 · 抢写字幕',
    goal: '调节一轮草稿长度，让这一轮确认的文字正好是「夜猫抢星」，加速比超过 1.7 倍。',
    controls: [{ key: 'length', label: '草稿长度', min: 1, max: 7, step: 1, value: 7, unit: ' 字' }],
    compute({ length }) {
      const draft = '夜猫抢桥扑了空'.slice(0, length)
      const target = '夜猫抢星'
      let accepted = 0
      while (accepted < draft.length && draft[accepted] === target[accepted]) accepted++
      const output = draft.slice(0, accepted) + target[accepted]
      const time = 1 + 0.4 * length
      const speed = output.length / time
      const solved = output === target && speed > 1.7
      return {
        tokens: [...draft].map((text, i) => ({ text, active: i < accepted })),
        caption: `确认「${output}」 · ${output.length} ÷ ${time.toFixed(1)} = ${speed.toFixed(2)} 倍`,
        feedback: solved ? '小模型的三个字全过，大模型顺手补上「星」。如果再多写一个错字，大模型的产出不变，小模型却多花了时间。'
          : accepted < length ? '「桥」是第一个错字。大模型改成「星」就得停，后文依据旧前缀写成，不能直接沿用。把草稿缩短看看。'
          : '高亮的草稿全过了，大模型还白送一个字。再把草稿加长一点，能不能一轮写满四字？',
        solved,
      }
    },
    takeaway: '贪心投机解码只接收从头连续匹配的部分，随后由目标模型纠正一字或补一字。这里固定了两份示例和每趟成本。真实加速还取决于草稿质量和硬件，讲义里甚至测到了调用次数下降、总耗时上升。',
    code: `draft, target = "夜猫抢桥扑了空", "夜猫抢星"
for k in range(1, len(draft) + 1):
    n = 0
    while n < k and draft[n] == target[n]:
        n += 1
    text = draft[:n] + target[n]
    print(k, text, len(text) / (1 + 0.4 * k))`,
    quiz: {
      question: '另一轮草稿是「早八守桥」，大模型自己贪心续写的开头是「早八抢桥」。这一趟能确认哪些字？',
      choices: ['早八抢', '早八抢桥', '早八'],
      answer: 0,
      explain: ['接受「早八」，第三个字改为「抢」，下一轮从新前缀开始。', '草稿里的「桥」跟在「守」后面，前缀变了，得重新验证。', '大模型还能在第一个分歧处给出「抢」。'],
    },
  },
  {
    id: 33,
    name: 'NumPy 跑真模型',
    title: '回放里队长飞进河，谁把坐标接错了？',
    intro: '小地图把两队的坐标串在了一起。真实语言模型也会遇到类似错误。用两个四维的注意力头做一次缩小版对照，看小 T 的位置旋转能不能通过检查。',
    lab: '赛后复盘 · 旋转坐标',
    goal: '把位置移到 8，调整配对方式和频率底数 θ，让两个头的旋转结果与参考值最大绝对误差小于 0.000001。',
    controls: [
      { key: 'position', label: '位置', min: 0, max: 8, step: 1, value: 0 },
      { key: 'split', label: '旋转配对', options: ['整行对半', '逐头对半'], value: 0 },
      { key: 'base', label: '频率底数 θ', options: ['1 万', '10 万'], value: 0 },
    ],
    compute({ position, split, base }) {
      const reference = rotateQuery(position, 4, 100000)
      const actual = rotateQuery(position, split ? 4 : 8, base ? 100000 : 10000)
      const error = Math.max(...actual.map((x, i) => Math.abs(x - reference[i])))
      const solved = position === 8 && error < 1e-6
      return {
        matrix: {
          rows: ['头 A 参考', '头 A 实算', '头 B 参考', '头 B 实算'], cols: numbered(4),
          values: [reference.slice(0, 4), actual.slice(0, 4), reference.slice(4), actual.slice(4)],
        },
        caption: `位置 ${position} · 最大绝对误差 ${error.toExponential(2)}`,
        feedback: solved ? '两组数都对上了！这只验证了缩小版的旋转。打开 Notebook，带上真实权重，继续逐位置核对模型输出。'
          : !position ? '第 0 个位置的旋转角就是零，错误实现也能过关。把位置往右拖，看看哪一头先露馅。'
          : !split ? '整行对半会把头 A 的第一个数和头 B 的第一个数配在一起。让两个头各自旋转试试。'
          : !base ? '大误差消失了，小误差还在。Mini-GPT 和 SmolLM2 的旋转频率设定一样吗？'
          : '当前位置通过。再把位置调到 8，确认走远一点也能对上。',
        solved,
      }
    },
    takeaway: 'SmolLM2-135M-Instruct 的查询有 9 个头，每头 64 个数，前 32 个和后 32 个配对，θ 取 10 万。网页只检验旋转。Notebook 还要读入真实权重、把文字变成编号、逐层计算，最后得到每个候选词的原始分数，也叫 logits。选出下一个词，接回输入，才会继续生成。',
    code: `import numpy as np
q = np.array([1, 2, 3, 4, 2, 1, 0, 1]).reshape(2, 4)
a, b = np.split(q, 2, axis=-1)
angle = 8 / (100000 ** (np.arange(2) * 2 / 4))
c, s = np.cos(angle), np.sin(angle)
print(np.concatenate([a*c - b*s, a*s + b*c], axis=-1))`,
    quiz: {
      question: '同一段决赛解说词送进两套模型实现，第一个生成词相同。下一步怎么查，最容易发现细微偏差？',
      choices: ['看回答读起来是否流畅', '只检查输出矩阵形状', '统一输入，逐位置比较 logits'],
      answer: 2,
      explain: ['通顺的句子也可能来自接错线的实现。', '配对方式变了，形状仍然可以完全相同。', '用同一组 token、位置和权重，设置数值容差，找到第一个不一致的位置再逐层排查。'],
    },
  },
]
