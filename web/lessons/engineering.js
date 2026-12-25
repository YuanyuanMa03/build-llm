// 第二卷。每个实验都可以用控件值独立重放，不依赖模型下载或上一次操作。
const sum = xs => xs.reduce((a, b) => a + b, 0)
const numbered = n => Array.from({ length: n }, (_, i) => String(i + 1))

// 字级演示。每轮重新计数，同频按第一次出现的先后，合并不跨短句。
function mergePairs(rounds, mostFrequent) {
  let words = ['行者来', '行者来', '行者走', '八戒', '八戒'].map(s => [...s])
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
    title: '能给「行者」铸一块专用字模吗？',
    intro: '印《西游记》时，每排一次「行者」都要取两块铅字。师傅只准再铸三块新字模。你会先合并稀罕的字对，还是常常挨在一起的字？',
    lab: '花果山活字铺',
    goal: '选好合并规则，三轮之内把 13 个字压到 6 个 token，原文一个字也不能少。',
    controls: [
      { key: 'rule', label: '优先合并', options: ['最少见', '最常见'], value: 0 },
      { key: 'rounds', label: '再铸一块字模', action: true, max: 3, value: 0 },
    ],
    compute({ rule, rounds }) {
      const { tokens, last, count } = mergePairs(rounds, rule === 1)
      const solved = tokens.length <= 6
      return {
        tokens: tokens.map(text => ({ text, active: text === last })),
        caption: `第 ${rounds} 轮 · ${tokens.length} 个 token` +
          (rounds ? ` · 新模「${last}」用了 ${count} 次` : ' · 暂时每字一块'),
        feedback: solved ? '「八戒」也合上了！三个新字模省了七次取字。切回「最少见」，看看同样三轮能省几次。'
          : !rounds ? '分开排「行者来、行者来、行者走、八戒、八戒」，同频挑先出现的。哪一对能省下三次取字？'
          : !rule ? `现在只省了 ${13 - tokens.length} 次取字。切到「最常见」，同样的轮数重新铸一遍。`
          : rounds === 1 ? '「行者」成了一块新字模。它跟哪个字出现了两次，能再合成一整块？'
          : '「行者来」和「八戒」同频，前者先出现，先铸它。最后一轮还能省几次取字？',
        solved,
      }
    },
    takeaway: '每轮选最常见的相邻符号对，合成一个新符号，记下次序。这就是 BPE。这里从汉字起步，讲义从 256 种字节起步，生僻字也能拆开。训练时统计频次，编码时按学到的次序合并。',
    code: `from collections import Counter
words = [list(s) for s in ["行者来", "行者来", "行者走", "八戒", "八戒"]]
pairs = Counter(pair for w in words for pair in zip(w, w[1:]))
(a, b), count = pairs.most_common(1)[0]
print(a + b, count)  # 第一轮：行者 3`,
    quiz: {
      question: '下一本书里「哪吒」很常见，但旧词表从没合并过它。沿用旧的字节级 BPE 会怎样？',
      choices: ['自动新增一个词', '用现有符号拼起来', '丢掉这两个字'],
      answer: 1,
      explain: ['编码时规则已经固定，新增词还需要模型认识新编号。', '合不成整词时，已有子词和单字节仍能拼回原文。', '只要保留完整字节表，就能编码这两个字的 UTF-8 字节。'],
    },
  },
  {
    id: 23,
    name: '反向传播验算',
    title: '梯度少算了一半，谁能抓到？',
    intro: '一个权重 w 同时接到乘法器的两端。损失是 (w × w − 1)²。师弟说 w = 2 时梯度为 12。把权重左右各拨一点，验证一下。',
    lab: '梯度质检台',
    goal: '调整反向传回的支路和拨动幅度，让手算梯度与中心差分的绝对误差小于 0.000001。',
    controls: [
      { key: 'paths', label: '累加梯度', options: ['只算左路', '左右都算'], value: 0 },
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
        feedback: solved ? '两条路各贡献 12，合起来正好是 24。现在换成最小的 h，看看数值裁判也会不会失手。'
          : !numeric ? '拨得太轻了！浮点数把 2 + h 和 2 − h 都记成了 2，差分只能得到零。'
          : !paths ? '乘号两边都是 w。你动一次权重，两个输入一起动，右边那份变化算进去了吗？'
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
      question: '同一个「猴」字出现两次，对它那行词向量分别传回梯度 3 和 −1。合起来是多少？',
      choices: ['−1', '1', '2'],
      answer: 2,
      explain: ['只留后一次就覆盖了第一次的贡献。', '按位置取平均会多除一次，题里给的是已传回的梯度。', '共享同一行参数，两个位置的贡献相加，3 − 1 = 2。'],
    },
  },
  {
    id: 24,
    name: '训练循环',
    title: '再练十遍，考试反而退步了？',
    intro: '翻开仓库里的《西游记》，看到「行」，下一字是「者」吗？用前 99% 的书训练一个只有一个参数的猜字器，最后 1% 留来考试。越练越准吗？',
    lab: '行字接龙',
    goal: '把训练进度往回拖，找到 0 到 15 步之间验证损失最低的那一步。',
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
    takeaway: '原文训练段里「行」后接「者」有 4318/5601 次，验证段为 17/26。这个二分类器用交叉熵训练，按验证损失挑选保存点。样本很小，换个切分结果会变。讲义再把同一流程用到完整词表。',
    code: `import math
w = 0.0
for step in range(16):
    p = 1 / (1 + math.exp(-w))
    q = 17 / 26
    val = -q * math.log(p) - (1-q) * math.log(1-p)
    print(step, val)
    w -= p - 4318 / 5601`,
    quiz: {
      question: '反复根据验证结果挑好了保存点。想知道它在新书上的表现，下一步做什么？',
      choices: ['用未参与调参的新书测试', '只报告最低训练损失', '把验证题也拿来更新权重'],
      answer: 0,
      explain: ['独立测试能检验这次选择能否迁移到新文本。', '训练损失只描述刷过的题，这次实验已经见过它会误导人。', '验证题一旦用来更新权重，就更需要另外留出独立测试集。'],
    },
  },
  {
    id: 25,
    name: 'SFT 指令微调',
    title: '让悟空复读，怎么连题目也背了？',
    intro: '你说「复读行者」，只想听到「行者」，然后停下。要是把整段对话都当作听写题，悟空连你的台词也得学。给阅卷笔划个范围吧。',
    lab: '只批该批的字',
    goal: '让高亮的监督目标恰好包含助手回答的「行」「者」和结束符。题目要能看，不能计分。',
    controls: [
      { key: 'start', label: '从第几个目标起批', min: 1, max: 6, step: 1, value: 1 },
      { key: 'end', label: '结束符', options: ['不批', '计分'], value: 0 },
    ],
    compute({ start, end }) {
      const labels = ['复读', '行', '者', '助手', '行', '者', '结束']
      const tokens = labels.map((text, i) => ({ text, active: i + 1 >= start && (i < 6 || end === 1) }))
      const count = tokens.filter(t => t.active).length
      const solved = start === 5 && end === 1
      return {
        tokens,
        caption: `计分 ${count} 项 · 每项目标的损失权重为 1/${count}`,
        feedback: solved ? '「助手」后第一个要预测的是「行」。读到「者」时预测结束，三个目标都照顾到了。'
          : start < 5 ? '开头的「复读行者」是用户的话，「助手」也是模板预先给的。把阅卷笔往后挪。'
          : start > 5 ? '少批了回答的第一个字。预测它时模型刚读到「助手」，监督目标得包含后面的「行」。'
          : '两个字都答对了，可谁教它收住话头？给结束符也留一份分数。',
        solved,
      }
    },
    takeaway: '监督微调可以让整段对话都参与前向计算，只对回答和结束符计算损失。掩码按预测目标对齐。输入用 ids 的前 n−1 项，目标和它的掩码都从第二项开始取，避免偏一位。',
    code: `ids = ["用户", "复读", "行", "者", "助手", "行", "者", "结束"]
mask = [0, 0, 0, 0, 0, 1, 1, 1]
x, y = ids[:-1], ids[1:]
for src, target, keep in zip(x, y, mask[1:]):
    if keep:
        print(src, "→", target)`,
    quiz: {
      question: '用户问「大的反义词」，助手答「小」。忽略题干的损失后，助手还能看到「大」吗？',
      choices: ['看不到，已删掉', '看得到，仍是上下文', '只能看到最后一个字'],
      answer: 1,
      explain: ['损失权重变成零，输入序列还在。', '模型可以依据题干回答，只对指定的预测目标计分。', '能看哪些位置由注意力掩码决定，损失掩码只管批改。'],
    },
  },
  {
    id: 26,
    name: 'LoRA 低秩微调',
    title: '一张小便签能改多少页书？',
    intro: '改写 16 × 16 的矩阵要调 256 个数。现在只准训练两张窄表，把乘积当补丁。沿四个独立方向分别改动 4、3、2、1，优先保留大项。',
    lab: '补丁预算挑战',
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
      question: '给 32 × 64 的权重矩阵加秩 2 的 LoRA，忽略偏置，A 和 B 共多少个参数？',
      choices: ['64', '192', '2048'],
      answer: 1,
      explain: ['只算了 32 × 2 的 B，还有一张 2 × 64 的表。', '两张表合计 32 × 2 + 2 × 64 = 192。', '32 × 64 是冻结的底座，这些数不用更新。'],
    },
  },
  {
    id: 27,
    name: 'DPO 偏好优化',
    title: '七成选对了，怎么还要扣分？',
    intro: '问「取经路上悟空叫谁师父」，答卷只给唐僧和八戒两个选项，评委偏爱唐僧。新模型给唐僧七成概率，偏好损失却比起点还高。翻翻参考模型的旧成绩。',
    lab: '两份答卷的赔率',
    goal: '把新模型选唐僧与选八戒的概率之比，调到参考模型的至少两倍。这里取 β = 1。',
    controls: [{ key: 'chosen', label: '新模型选唐僧', min: 5, max: 95, step: 5, value: 70, unit: '%' }],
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
        caption: `相对赔率 ${ratio.toFixed(2)} 倍 · DPO 损失 ${loss.toFixed(3)}`,
        feedback: solved ? '从 4∶1 到至少 8∶1，偏好的回答获得了更大的相对优势。留意损失还在降，第一名却一直没换。'
          : ratio < 1 ? '旧模型有八成选唐僧，赔率是 4∶1。只看新模型把谁排第一，会漏掉它的偏好比以前弱了。'
          : '试着让唐僧的概率达到八戒的 8 倍，留意损失随赔率怎么动。',
        solved,
      }
    },
    takeaway: '对同一道题，DPO 比较新旧模型给优选和落选回答的概率比。取对数后就是两组对数概率差再相减，乘 β 后送入逻辑损失。真实回答可能包含多个词，需要逐个累加回答部分的对数概率。',
    code: `import math
def dpo(p, ref=0.8, beta=1):
    odds = p / (1 - p)
    delta = math.log(odds / (ref / (1 - ref)))
    return math.log1p(math.exp(-beta * delta))

print(dpo(0.7), dpo(0.9))`,
    quiz: {
      question: '还有其他候选回答时，优选和落选的概率都比参考模型减半了。这一对的 DPO 损失怎么变？',
      choices: ['变大', '变小', '保持起点的值'],
      answer: 2,
      explain: ['优选概率降了，但落选概率也按同一比例下降。', '光压低落选概率不够，两者同时减半会抵消。', '概率比保持不变，两个对数比相减为零，损失仍是 ln 2。'],
    },
  },
  {
    id: 28,
    name: 'GRPO 组内优势',
    title: '答错的「金鱼」怎么还受表扬了？',
    intro: '考题是复读「金箍」。答对得 1 分，字数相同还加格式分。把四份答卷放在一起，发现「金鱼」也高于平均分。改改评分规则，让奖励指对方向。',
    lab: '给阅卷规则挑刺',
    goal: '让「金箍」的组内优势为正，另外三个错误答案的优势都严格小于零。',
    controls: [
      { key: 'bonus', label: '字数相同加分', min: 0, max: 2, step: 0.25, value: 2 },
      { key: 'group', label: '答卷', options: ['有对有错', '全员满分'], value: 0 },
    ],
    compute({ bonus, group }) {
      const answers = group ? Array(4).fill('金箍') : ['金箍', '金鱼', '金', '金箍棒']
      const rewards = answers.map(x => Number(x === '金箍') + (x.length === 2 ? bonus : 0))
      const mean = sum(rewards) / rewards.length
      const std = Math.sqrt(sum(rewards.map(r => (r - mean) ** 2)) / rewards.length)
      const adv = rewards.map(r => (r - mean) / (std + 1e-8))
      const solved = adv[0] > 0 && adv.slice(1).every(x => x < 0)
      return {
        bars: answers.map((x, i) => ({ label: x, value: adv[i], text: adv[i].toFixed(2) })),
        max: 2,
        caption: `得分 ${rewards.join(' / ')} · 均分 ${mean.toFixed(2)} · 图为优势`,
        feedback: solved ? '这次金鱼游到了平均线以下！只要能分清正确和错误，就能给这组回答各自一个学习方向。'
          : !std ? '人人满分，每份答卷减掉均值都剩零。这一组的相对奖励给不出方向，换回有对有错的一组。'
          : adv[1] === 0 ? '「金鱼」正好压在平均线上。再少奖一点格式，让它落到线下。'
          : '「金鱼」只是字数对，格式分却让它超过了均值。把这项加分往下调，别让模型学会只凑字数。',
        solved,
      }
    },
    takeaway: 'GRPO 把同一道题的多份回答放在一起算相对优势。奖励减去组均值，再除以标准差加一个小量。同分时这部分信号为零。这里单独看优势，完整训练还要考虑策略比率、裁剪和参考模型约束。',
    code: `import numpy as np
bonus = 0.25
r = np.array([1 + bonus, bonus, 0, 0])
adv = (r - r.mean()) / (r.std() + 1e-8)
print(adv.round(2))`,
    quiz: {
      question: '给同组所有回答都加 10 分，组内标准化后的优势会怎样？',
      choices: ['都保持原值', '都多 10', '都变成正数'],
      answer: 0,
      explain: ['均值也加 10，减完抵消，标准差不变。', '总分多了 10，但优势先减去组均值。', '原始分全为正也可能低于均值。'],
    },
  },
  {
    id: 29,
    name: '连续批处理',
    title: '有空位就上车，一定更快吗？',
    intro: '四道题排队，分别要答 6、2、2、2 个字。两个座位每步各答一个字，新来的还要读题，同批可以一起读。先看看短题答完，空座浪费了多少步。',
    lab: '双座推理班车',
    goal: '改成有空位就补人，再调整读题成本，让总耗时严格短于相同成本下的整批轮换。',
    controls: [
      { key: 'mode', label: '调度', options: ['整批轮换', '空位即补'], value: 0 },
      { key: 'prefill', label: '每批读题耗时', min: 0, max: 4, step: 1, value: 3, unit: ' 步' },
    ],
    compute({ mode, prefill }) {
      const { rows, time, admissions } = schedule(mode, prefill)
      const baseline = schedule(false, prefill).time
      const solved = time < baseline
      return {
        matrix: { rows: ['座位 A', '座位 B'], cols: numbered(rows[0].length), values: rows },
        caption: `格内为题号 · 答 ${rows[0].length} + 读 ${admissions}×${prefill} = ${time} 步 · 整批 ${baseline} 步`,
        feedback: solved ? '答题从 8 步缩到 6 步。虽然多读了一批题，但新开销小于省下的两步，提前收工！'
          : !mode ? '看座位 B 的空格。第 2 题已经写完了，等第 1 题写完才换人。试试空位即补。'
          : '空格消失了！可现在要分三批读题，多读一批就花掉了省下的两步甚至更多。试试短题。',
        solved,
      }
    },
    takeaway: '连续批处理可以在每个解码步重新安排请求，提高座位利用率。这里简化为读题和答题串行，提前接客会增加读题批次。真实推理还要测排队时间、首字延迟和总吞吐，不能只数空位。',
    code: `for prefill in range(5):
    # 两个座位，整批轮换答 6+2 步，空位即补答 6 步
    static = 8 + 2 * prefill
    continuous = 6 + 3 * prefill
    print(prefill, static, continuous)`,
    quiz: {
      question: '又来一批很长的提示词，读题时老用户的回复频繁卡住。哪种改动值得先试？',
      choices: ['等长题读完再答所有题', '把长题分块穿插处理', '强制所有回答写到同样长'],
      answer: 1,
      explain: ['这样仍让读题独占整段时间。', '把 prefill 拆成小块，让正在答题的用户有机会继续解码，再实测延迟。', '填充答案会占用更多计算，读题阻塞依旧存在。'],
    },
  },
  {
    id: 30,
    name: 'PagedAttention',
    title: '三位住客能共用一段走廊吗？',
    intro: '三条请求都以相同的 8 个 token 开头，随后各写 1、4、6 个。缓存按固定大小的房间分配。整间相同可以共享，没住满的房间却得整间付钱。',
    lab: '给 KV 缓存排房',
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
        matrix: { rows: ['请求甲', '请求乙', '请求丙'], cols: numbered(rows[0].length), values: rows },
        caption: `格内为物理块号 · 共 ${blocks} 块 · 共享 ${shared} 块 · 空 ${waste} 位`,
        feedback: solved ? '前三行都指向 1、2 号块。相同前缀只存一份，各自的后半段可以分开长大。'
          : !share ? '读一读每行的前几个块号。明明前 8 个 token 相同，现在还存了三份，能共用吗？'
          : !shared ? '前缀连一整块都没填满，三条请求很快就分道扬镳。试试缩小房间。'
          : blocks > 6 ? '空位很少，可块表太长了。房间大一点，看看能省几间。'
          : '共享成功，尾部却有许多空床。把房间调小一档试试。',
        solved,
      }
    },
    takeaway: 'PagedAttention 用块表把逻辑顺序映射到物理位置，按需分配 KV 缓存。相同前缀的完整块可供多条请求读取。块越小，尾部浪费通常越少，块表和管理工作也会增加。',
    code: `from math import ceil
size = 4
prefix, tails = 8, [1, 4, 6]
whole, rest = divmod(prefix, size)
blocks = whole + sum(ceil((rest + t) / size) for t in tails)
used = whole * size + sum(rest + t for t in tails)
print(blocks, blocks * size - used)`,
    quiz: {
      question: '甲乙共享 1 号块。甲结束了，乙还在继续生成，能直接把 1 号块分给新请求覆盖吗？',
      choices: ['可以，甲已结束', '可以，乙能看块号', '不行，乙还在引用'],
      answer: 2,
      explain: ['甲结束只释放它那一份引用。', '块号指向真实数据，覆盖后乙会读到别人的内容。', '最后一个引用释放后才能回收物理块。'],
    },
  },
  {
    id: 31,
    name: '权重量化',
    title: '大个子上秤，小数怎么消失了？',
    intro: '给 8 个权重共用一把整数秤。前四个都小于 0.1，后四个里偏有个 1，把刻度撑得很粗。单独给小数换把秤会更准，可每把秤也要存 16 位。',
    lab: '限重打包',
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
        feedback: solved ? '小数单独用一把秤，8 个整数花了 32 位，两把秤也花了 32 位。精度和空间都过关了。'
          : width ? '8 个 8 位整数已经用满预算，还没算每组的换算刻度。试试用更少的位数。'
          : cost > 64 ? '小数保护得很好，可每组一个刻度太费空间。能让相近的数共用吗？'
          : '好几个小数都被抹成了零！把大个子隔到另一组，看看这些小数能不能回来。',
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
      question: '把 64 个权重存成 4 位整数，每 16 个数共用一个 16 位刻度。忽略对齐，合计多大？',
      choices: ['256 位', '320 位', '1024 位'],
      answer: 1,
      explain: ['256 位只算了整数，还要存四个刻度。', '64 × 4 + 4 × 16 = 320 位，平均每个权重 5 位。', '这是把每个权重都存成 16 位时的体积。'],
    },
  },
  {
    id: 32,
    name: '投机解码',
    title: '小模型多写几个字，反而更慢？',
    intro: '小模型续写「大闹天庭去偷桃」，老师想写「大闹天宫」。学生写一字花 0.4 步，老师一趟能并行检查并补一字，花 1 步。让学生先写几字最划算？',
    lab: '天宫校对室',
    goal: '调节一轮草稿长度，让这一轮确认的文字正好是「大闹天宫」，加速比超过 1.7 倍。',
    controls: [{ key: 'length', label: '草稿长度', min: 1, max: 7, step: 1, value: 7, unit: ' 字' }],
    compute({ length }) {
      const draft = '大闹天庭去偷桃'.slice(0, length)
      const target = '大闹天宫'
      let accepted = 0
      while (accepted < draft.length && draft[accepted] === target[accepted]) accepted++
      const output = draft.slice(0, accepted) + target[accepted]
      const time = 1 + 0.4 * length
      const speed = output.length / time
      const solved = output === target && speed > 1.7
      return {
        tokens: [...draft].map((text, i) => ({ text, active: i < accepted })),
        caption: `确认「${output}」 · ${output.length} ÷ ${time.toFixed(1)} = ${speed.toFixed(2)} 倍`,
        feedback: solved ? '学生的三个字全过，老师顺手补上「宫」。如果再多写一个错字，老师的产出不变，学生却多花了时间。'
          : accepted < length ? '「庭」是第一个错字。老师改成「宫」就得停，后文依据旧前缀写成，不能直接沿用。把草稿缩短看看。'
          : '高亮的草稿全过了，老师还白送一个字。再把草稿加长一点，能不能一轮写满四字？',
        solved,
      }
    },
    takeaway: '贪心投机解码只接收从头连续匹配的部分，随后由目标模型纠正一字或补一字。这里固定了两份示例和每趟成本。真实加速还取决于草稿质量和硬件，讲义里甚至测到了调用次数下降、总耗时上升。',
    code: `draft, target = "大闹天庭去偷桃", "大闹天宫"
for k in range(1, len(draft) + 1):
    n = 0
    while n < k and draft[n] == target[n]:
        n += 1
    text = draft[:n] + target[n]
    print(k, text, len(text) / (1 + 0.4 * k))`,
    quiz: {
      question: '另一轮草稿是「东海龙王」，老师贪心续写的开头是「东海大王」。这一轮能确认哪些字？',
      choices: ['东海大', '东海大王', '东海'],
      answer: 0,
      explain: ['接受前两字，第三字由老师纠正，下一轮再从新前缀开始。', '草稿最后一个字跟在「龙」后面，前缀改变后必须重新验证。', '老师还能在第一个分歧处给出正确的「大」。'],
    },
  },
  {
    id: 33,
    name: 'NumPy 跑真模型',
    title: '模型能说话，怎么证明代码没接错？',
    intro: '真模型移植时，输出看着通顺，数值却和参考实现对不上。先用两个四维的小头重现 RoPE 配对问题。首个位置误差为零，后面的位置也能蒙混过关吗？',
    lab: '最后一次对账',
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
    takeaway: 'SmolLM2-135M-Instruct 的查询有 9 个头，每头 64 维。按配置先分头，再把每头的前 32 维和后 32 维配对，θ 取 10 万。网页只算小例子，真实权重的加载、分词和生成在本课 Notebook 中。',
    code: `import numpy as np
q = np.array([1, 2, 3, 4, 2, 1, 0, 1]).reshape(2, 4)
a, b = np.split(q, 2, axis=-1)
angle = 8 / (100000 ** (np.arange(2) * 2 / 4))
c, s = np.cos(angle), np.sin(angle)
print(np.concatenate([a*c - b*s, a*s + b*c], axis=-1))`,
    quiz: {
      question: '把同一个提示送给两套实现，第一个生成词相同。接下来哪项检查更容易发现细微偏差？',
      choices: ['看回答读起来是否流畅', '只检查输出矩阵形状', '统一输入，逐位置比较 logits'],
      answer: 2,
      explain: ['通顺的句子也可能来自接错线的实现。', '配对方式变了，形状仍然可以完全相同。', '用同一组 token、位置和权重，设置数值容差，找到第一个不一致的位置再逐层排查。'],
    },
  },
]
