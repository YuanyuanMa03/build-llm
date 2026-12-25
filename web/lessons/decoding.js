import { sample, softmax, percent } from './softmax.js'

// 14–17 课共用天气例句。候选按分数从高到低排列，便于看清截断位置。
const words = ['好', '妙', '差', '香蕉']
const scores = [4, 2, 1, 0]

const probabilities = (values, labels = words) =>
  values.map((value, i) => ({ label: labels[i], value, text: percent(value) }))

// 使用可重放的伪随机数流，改变样本数时保留已有样本的前缀。
// 与 NumPy 示例应用相同的抽取规则，两者的随机数流不同。
function drawBatch(p, count, seed) {
  const draws = []
  for (let i = 0; i < count; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    draws.push(sample(p, seed / 2 ** 32))
  }
  return draws
}

function nucleus(sortedScores, threshold) {
  const p = softmax(sortedScores)
  let mass = 0
  let count = 0
  while (mass < threshold && count < p.length) mass += p[count++]
  return { count, mass, p }
}

const batchSizes = [10, 100, 1000]
const kvOptions = [32, 16, 8, 4]

export default [
  {
    id: 14, name: 'Token 采样',
    title: '为什么问十次，答案都一样？',
    intro: '给十位播音员同一个开头「今天的天气真……」。模型给「好」打了最高分，可它只有约 83% 的概率。怎么十个人都念了「好」？',
    lab: '天气预报抽签箱',
    goal: '换一种选词方法，独立续写 1000 次，看看「好」之外还有哪些词会被选中。',
    controls: [
      { key: 'mode', label: '选词方法', options: ['只选第一名', '按概率抽签'], value: 0 },
      { key: 'size', label: '续写次数', options: batchSizes.map(n => `${n} 次`), value: 0 },
      { key: 'round', label: '换一批签', action: true, value: 0 }
    ],
    compute({ mode, size, round }) {
      const p = softmax(scores)
      const n = batchSizes[size]
      const seed = 42 + round
      const draws = mode ? drawBatch(p, n, seed) : Array(n).fill(0)
      const counts = words.map((_, i) => draws.filter(x => x === i).length)
      const solved = mode === 1 && n === 1000
      return {
        tokens: draws.slice(0, 10).map(i => ({ text: words[i], active: i !== 0 })),
        bars: counts.map((value, i) => ({ label: words[i], value, text: `${value} 次` })),
        max: n,
        caption: `前 10 次选词 · 共 ${n} 次 · 种子 ${seed}`,
        feedback: !mode
          ? '播音员每次都念第一名，换几批签也没用。让他们真的抽一次呢？'
          : solved
            ? `「好」占 ${percent(counts[0] / n)}，理论值 ${percent(p[0])}。连「香蕉」也抽到了 ${counts[3]} 次。换一批签，频率还会完全一样吗？`
            : `「好」这批占 ${percent(counts[0] / n)}。小样本的频率可能偏离理论概率，试试加到 1000 次。`,
        solved
      }
    },
    takeaway: '贪心解码每次选第一名。采样按概率分配机会。这里每次都从同一句开头重来，真正写长句时要把选中的词接回去，重新打分。网页与 NumPy 的随机数算法不同，同一个种子也可能抽到不同的词。',
    code: `import numpy as np

words = ["好", "妙", "差", "香蕉"]
logits = np.array([4., 2., 1., 0.])
weights = np.exp(logits - logits.max())
p = weights / weights.sum()
rng = np.random.default_rng(42)
draws = rng.choice(len(p), size=1000, p=p)
for word, n in zip(words, np.bincount(draws, minlength=len(p))):
    print(word, n, "次")`,
    quiz: {
      question: '同一个开头，「雨」的概率是 20%。独立抽 5 次，一次「雨」也没见到，正常吗？',
      choices: ['不正常，5 次刚好该中 1 次', '正常，约三成机会一次都抽不到', '只有种子出错才会这样'],
      answer: 1,
      explain: [
        '1 次是期望次数。抽签箱不会记账，最后一抽也不会替你补齐。',
        '每次都避开「雨」的概率是 0.8，连避五次就是 0.8⁵ ≈ 32.8%。',
        '固定种子有助于重放抽签过程，无法保证短短 5 次就按比例出现。'
      ]
    }
  },
  {
    id: 15, name: 'Temperature',
    title: '能让第一名只赢一半吗？',
    intro: '这次天气播报只剩「好、妙、差」三个词，得分依次是 3、2、1。「好」占了将近三分之二。想让别的词多露面，又不想改掉排名，怎么办？',
    lab: '给概率调温',
    goal: '保持原来的名次，把「好」的概率调进 49% 到 51% 之间。',
    controls: [
      { key: 't', label: '温度 T', min: 0, max: 4, step: 0.1, value: 1 }
    ],
    compute({ t }) {
      const p = t === 0 ? [1, 0, 0] : softmax([3, 2, 1].map(x => x / t))
      const solved = p[0] >= 0.49 && p[0] <= 0.51
      return {
        bars: probabilities(p), max: 1,
        caption: t === 0 ? 'T = 0，直接选最高分' : `前两名分差 1 ÷ ${t.toFixed(1)} ≈ ${(1 / t).toFixed(2)}`,
        feedback: t === 0 ? '除以零会出错。这里单独走贪心分支，「好」包揽了所有机会。'
          : solved ? `「好」仍排第一，可它的 ${percent(p[0])} 已经和另外两个词加起来差不多了。`
            : p[0] > 0.51 ? '「好」领先太多。把分差除以更大的数，看看领先优势会怎样变化。'
              : '三根柱子越来越接近了。降一点温，让第一名拉开一点距离。',
        solved
      }
    },
    takeaway: '温度 T 在 Softmax 前生效。两个词原本差 1 分，调温后相差 1/T 分，概率之比变成 exp(1/T)。正温度保留原来名次。即使把温度调得很低，低分词在数学上依然有机会。',
    code: `import numpy as np

scores = np.array([3., 2., 1.])  # 好、妙、差
for T in [0, 1, 2.1]:
    if T == 0:
        p = np.zeros_like(scores)
        p[scores.argmax()] = 1
    else:
        w = np.exp((scores - scores.max()) / T)
        p = w / w.sum()
    print("温度", T, "概率", p.round(4))`,
    quiz: {
      question: '有人把全部分数乘了 3。原先 T = 1，现在怎样恢复原来的概率？',
      choices: ['调到 1/3', '保持 1', '调到 3'],
      answer: 2,
      explain: [
        '分数乘 3 后再除以 1/3，相当于放大了 9 倍。',
        '乘 3 会扩大分差。只有每个分数加上同一个数才不改变 Softmax。',
        '新分数 3x 再除以 3，恰好恢复成原来的 x。'
      ]
    }
  },
  {
    id: 16, name: 'Top-K',
    title: '怎么让「天气真香蕉」彻底消失？',
    intro: '四个候选又回来了。即便把温度调低，「香蕉」偶尔还会混进播报。现在导演同意先删掉几个词，再让播音员抽签。',
    lab: '播报员选拔赛',
    goal: '保留「妙」的上场机会，同时让「好」的概率尽可能高。',
    controls: [
      { key: 'k', label: '入围名额 K', min: 1, max: 4, step: 1, value: 4 }
    ],
    compute({ k }) {
      const p = softmax(scores.map((score, i) => i < k ? score : -Infinity))
      return {
        tokens: words.map((text, i) => ({ text: `${text} · ${scores[i]} 分`, active: i < k })),
        bars: probabilities(p), max: 1,
        caption: `${k} 个词瓜分 100% 的机会`,
        feedback: [
          '只剩「好」，这就回到了贪心解码。「妙」也想上台！',
          `「妙」保住了 ${percent(p[1])} 的机会。再少一个名额，就得把它也删掉。`,
          '「香蕉」出局了。还有哪个词在分走「好」的机会，却不在导演的要求里？',
          '所有词都能上台，连「香蕉」也有机会。试着从最后一名开始淘汰。'
        ][k - 1],
        solved: k === 2
      }
    },
    takeaway: 'Top-K 只留分数最高的 K 个词。把其他分数改成负无穷，取指数后它们的权重就是零。留下来的词重新分配概率，相互之间的概率之比保持不变。可是每句话都要留同样多的词吗？',
    code: `import numpy as np

x = np.array([4., 2., 1., 0.])  # 好、妙、差、香蕉
k = 2
keep = np.argsort(-x)[:k]
masked = np.full_like(x, -np.inf)
masked[keep] = x[keep]
w = np.exp(masked - masked.max())
p = w / w.sum()
print(p.round(4))`,
    quiz: {
      question: '某句的三个候选原来各占 60%、30%、10%。只保留前两名后，第二名占多少？',
      choices: ['约 33.3%', '30%', '35%'],
      answer: 0,
      explain: [
        '原来的前两名合计 90%。第二名重新分到 30/90，也就是三分之一。',
        '删掉第三名后，保留下来的两项还要重新凑满 100%。',
        '平均分剩下的 10% 会改变前两名的比值。按原来的 2 比 1 分配才对。'
      ]
    }
  },
  {
    id: 17, name: 'Top-P',
    title: '同一条规则，能选出不同人数吗？',
    intro: '一位播音员对前两个词很有把握，另一位却觉得四个词都差不多。统一只留两个会让第二位丢掉不少好词。试试按累计概率划线。',
    lab: '两场同步选拔',
    goal: '用同一条及格线，让有把握的一组留下两个词，犹豫的一组留下四个。',
    controls: [
      { key: 'p', label: '累计概率门槛', min: 50, max: 100, step: 1, value: 70, unit: '%' }
    ],
    compute({ p }) {
      const sharp = nucleus(scores, p / 100)
      const flat = nucleus([1, 0.9, 0.8, 0.7], p / 100)
      return {
        matrix: {
          rows: ['有把握', '犹豫'], cols: ['第 1 名', '第 2 名', '第 3 名', '第 4 名'],
          values: [sharp, flat].map(({ count, p }) => p.map((v, i) => i < count ? +(100 * v).toFixed(1) : null))
        },
        caption: `入围词的原概率（%）· 两组各留下 ${sharp.count} 个和 ${flat.count} 个`,
        feedback: sharp.count === 1 ? `第一组的头名就有 ${percent(sharp.p[0])}，一个词就够了。门槛要再高一点。`
          : sharp.count > 2 ? '第一组的前两名合起来都没过线，第三名也被叫上台了。把门槛往回调一点。'
            : `第一组两名凑到 ${percent(sharp.mass)} 就可以停手。第二组前三名只有 ${percent(1 - flat.p[3])}，还得再叫一位。`,
        solved: sharp.count === 2 && flat.count === 4
      }
    },
    takeaway: 'Top-P 从概率最高的词开始累加，第一次达到或超过门槛就停，跨线那个词也要留下。入围词的原概率之和通常略高于门槛。最后和 Top-K 一样，把入围词的概率重新归一化，才开始抽签。',
    code: `import numpy as np

threshold = 0.85
for scores in [[4, 2, 1, 0], [1, 0.9, 0.8, 0.7]]:
    x = np.array(scores)
    w = np.exp(x - x.max())
    probs = w / w.sum()
    order = np.argsort(-probs)
    cum = np.cumsum(probs[order])
    keep = order[:np.searchsorted(cum, threshold) + 1]
    p = np.zeros_like(probs)
    p[keep] = probs[keep] / probs[keep].sum()
    print("保留", len(keep), "个词，概率", p.round(4))`,
    quiz: {
      question: '四个词的概率是 50%、25%、15%、10%。门槛正好是 75%，按这课的规则留几个？',
      choices: ['只留 1 个', '留 2 个', '留 3 个'],
      answer: 1,
      explain: [
        '第一名只有 50%，离 75% 还差 25 个百分点。',
        '前两名相加正好 75%，已经达标。第二个词也在名单里。',
        '达到门槛即可停下，不必严格超过。'
      ]
    }
  },
  {
    id: 18, name: 'KV Cache',
    title: '写一个字，得重读整篇故事吗？',
    intro: '提示词「从、前、有」占三个位置。算完三对 K、V 就能预测下一个字。再猜第二个字时，难道又要从「从」开始算一遍？',
    lab: '十张计算券',
    goal: '每个位置新算一对 K、V 花一张券。用十张券尽可能多地预测新字。',
    controls: [
      { key: 'cache', label: '旧位置', options: ['每轮重算', '缓存复用'], value: 0 },
      { key: 'n', label: '预测轮数', min: 1, max: 12, step: 1, value: 3, unit: ' 轮' }
    ],
    compute({ cache, n }) {
      const fresh = 3 * n + n * (n - 1) / 2
      const cached = 3 + n - 1
      const cost = cache ? cached : fresh
      return {
        bars: [
          { label: '每轮重算', value: fresh, text: `${fresh} 张` },
          { label: '缓存复用', value: cached, text: `${cached} 张` },
          { label: '预算', value: 10, text: '10 张' }
        ],
        caption: `当前用券 ${cost} 张 · 最后一轮新算 ${cache && n > 1 ? 1 : n + 2} 对 K、V`,
        feedback: !cache ? `每轮重算，前 ${n} 轮一共要 ${cost} 张。旧字看不到未来，算过的 K、V 还会变吗？`
          : cost > 10 ? `超支 ${cost - 10} 张。首轮处理三个提示词，此后每轮只加一个位置。`
            : cost < 10 ? `还有 ${10 - cost} 张券。首轮已经预测了一个新字，接下来每张券还能多预测一个。`
              : `第一轮花 3 张，之后 7 轮各花 1 张。和逐轮重算相比，省了 ${fresh - cached} 张。`,
        solved: cache === 1 && cost === 10
      }
    },
    takeaway: '因果注意力下，追加一个新词不会改变旧位置的 K、V。用显存存下它们，首轮读完整段提示，之后只投影新位置。这里数的是每层计算 K、V 的位置数。新查询仍要访问历史缓存，注意力的开销也会随上下文变长。',
    code: `prompt = len("从前有")  # 这里按字分词
budget = 10
rounds = 8
fresh = sum(prompt + i for i in range(rounds))
cached = prompt + (rounds - 1)  # 首轮已预测一个字
print("每轮重算", fresh, "张券")
print("缓存复用", cached, "张券")
print("剩余", budget - cached, "张券")`,
    quiz: {
      question: '用户把一段话里的第 3 个词改了，其余词保持原样。哪些位置的多层缓存可直接复用？',
      choices: ['只复用前两个位置', '除第 3 个外全都复用', '一个都不能复用'],
      answer: 0,
      explain: [
        '前两个位置的可见前缀没有变化，它们的 K、V 也保持不变。',
        '第 4 个词虽然没换，但它能看到修改后的第 3 个词，深层表示可能随之改变。',
        '因果掩码挡住了未来。修改第 3 个词不会影响前两个位置。'
      ]
    }
  },
  {
    id: 19, name: 'RoPE',
    title: '两根指针，怎么记住词的距离？',
    intro: '把两个词一起往后挪，位置变了，间隔没变。假设它们的 Q、K 起初都向右，在第几格就转几个 30°。两根指针还能记住原来的夹角吗？',
    lab: '旋转时钟',
    goal: '把 K 挪到第 4 格，Q 的位置编号仍比 K 大，让点积回到最初的 0.50。',
    controls: [
      { key: 'k', label: 'K 的位置', min: 0, max: 6, step: 1, value: 0 },
      { key: 'q', label: 'Q 的位置', min: 0, max: 8, step: 1, value: 2 }
    ],
    compute({ k, q }) {
      const clean = x => Math.abs(x) < 1e-9 ? 0 : x
      const vectors = [k, q].map((pos, i) => ({
        label: i ? 'Q' : 'K', x: clean(Math.cos(pos * Math.PI / 6)), y: clean(Math.sin(pos * Math.PI / 6))
      }))
      const [a, b] = vectors
      const dot = a.x * b.x + a.y * b.y
      const solved = k === 4 && q > k && Math.abs(dot - 0.5) < 1e-9
      return {
        vectorLimit: 1,
        vectors,
        caption: `位置差 Q − K = ${q - k} · 点积 ${clean(dot).toFixed(2)}`,
        feedback: k !== 4 ? '先单独移动 K 到第 4 格。即使点积碰巧一样，也要留意两根指针谁在前。'
          : q <= k ? 'Q 的位置编号得比 K 大。刚才 Q 比 K 多转了几格？'
            : solved ? '两根指针各转了 120°，彼此仍差 60°。把它们一起挪到别处试试。'
              : `现在 Q 比 K 多转了 ${(q - k) * 30}°。最初两根指针相差 60°。`,
        solved
      }
    },
    takeaway: 'RoPE 把 Q、K 的维度两两配对，按位置旋转。原向量固定时，两次旋转对点积的影响只取决于位置差。这里用一对同向单位向量，所以正负间隔可能得到相同点积。真实模型中，不同维度对还会用不同的旋转频率。',
    code: `import numpy as np

def rotate(pos):
    angle = pos * np.pi / 6
    return np.array([np.cos(angle), np.sin(angle)])

for k, q in [(0, 2), (4, 6)]:
    score = rotate(q) @ rotate(k)
    print("K", k, "Q", q, "点积", round(score, 2))
    assert np.isclose(score, np.cos((q - k) * np.pi / 6))`,
    quiz: {
      question: '缓存里已有位置 0 到 99。续写时若把新词的旋转位置重新设为 0，哪里会出错？',
      choices: ['旧词的 V 都变了', '没有影响，点积只看相对位置', '新词与旧词的位置差错了'],
      answer: 2,
      explain: [
        '标准 RoPE 转的是 Q 和 K，旧词的 V 仍保存在缓存中。',
        '只把新词挪回原点，旧词却留在原地，相对位置就改变了。',
        '新词该从位置 100 开始。只有新旧位置一起平移，位置差才不变。'
      ]
    }
  },
  {
    id: 20, name: 'Mini Transformer',
    title: '为什么猫和兔子都只会接「吃」？',
    intro: '「猫爱吃」和「兔爱吃」的最后一个字一样。直接把「吃」的向量交给输出头，它就只会复读。给这台手工设置权重的小模型接上两个零件试试。',
    lab: '小模型装配台',
    goal: '换兔子来吃饭，接上合适的模块，让「萝卜」排到第一。',
    controls: [
      { key: 'animal', label: '主角', options: ['猫', '兔'], value: 0 },
      { key: 'stage', label: '接入模块', options: ['只查词表', '加注意力', '再加前馈层'], value: 0 }
    ],
    compute({ animal, stage }) {
      // 简化单头最后一行。Q、K 取标量，V 只传递猫和兔两个坐标。
      const eye = Array.from({ length: 4 }, (_, row) => [0, 1, 2, 3].map(col => +(row === col)))
      const x = [eye[animal], eye[2], eye[3]]
      const h = [...x[2]]
      if (stage >= 1) {
        const q = 2 * h[3]
        const weights = softmax(x.map(v => q * (v[0] + v[1])))
        for (let i = 0; i < x.length; i++) {
          h[0] += weights[i] * x[i][0]
          h[1] += weights[i] * x[i][1]
        }
      }
      if (stage === 2) {
        h[0] += Math.max(0, h[0])
        h[1] += Math.max(0, h[1])
      }
      const p = softmax([2 * h[0], 2 * h[1], 2 * h[3]])
      const choices = ['鱼', '萝卜', '吃']
      const best = p.indexOf(Math.max(...p))
      return {
        tokens: [animal ? '兔' : '猫', '爱', '吃', { text: choices[best], active: true }],
        bars: probabilities(p, choices), max: 1,
        caption: `「吃」的四维表示 [${h.map(x => +x.toFixed(2)).join(', ')}]`,
        feedback: stage === 0 ? '只读最后一个位置，换主角也没用。先接一个能看见前文的模块。'
          : stage === 1 ? '主角的信息已经传进「吃」了，可它还压不过「吃」自己的信号。哪个模块能在这个位置上加工信息？'
            : animal ? '兔子的信号经前馈层放大，「萝卜」超过了「吃」。切回猫，换掉的是哪个坐标？'
              : '猫的信号把「鱼」推到了第一。保持两个模块都接通，试试另一位主角。',
        solved: animal === 1 && best === 1
      }
    },
    takeaway: '这个教学模型只算最后一行，词向量取四维，输出限于三个候选。注意力跨位置搬信息，前馈层在原位置加工，残差把结果加回去。这里的权重由人指定。讲义里的 MiniGPT 从随机权重起步，得靠训练学会哪种搭配更合理。',
    code: `import numpy as np

def softmax(x):
    w = np.exp(x - x.max())
    return w / w.sum()

choices = ["鱼", "萝卜", "吃"]
for i, animal in enumerate(["猫", "兔"]):
    x = np.eye(4)[[i, 2, 3]]  # 主角、爱、吃
    h = x[-1].copy()
    scores = 2 * h[3] * x[:, :2].sum(axis=1)
    h[:2] += softmax(scores) @ x[:, :2]  # 注意力
    h[:2] += np.maximum(h[:2], 0)       # 前馈层
    p = softmax(2 * h[[0, 1, 3]])
    print(animal + "爱吃" + choices[p.argmax()], p.round(4))`,
    quiz: {
      question: '换成「猫爱吃鱼」，想继续生成一个词。完整模型给出 4 行 logits，应当从哪一行采样？',
      choices: ['「猫」所在的第一行', '「鱼」所在的最后一行', '先把四行取平均'],
      answer: 1,
      explain: [
        '第一行预测的是「猫」后面的词，它还没看到「爱吃鱼」。',
        '因果掩码允许最后一行看到这四个词，它预测的是第 5 个位置。',
        '各行的预测目标不同。把它们平均会混合不同前缀下的概率线索。'
      ]
    }
  },
  {
    id: 21, name: '解剖 Qwen3',
    title: '模型名里的 40 亿，怎么算出来？',
    intro: '讲义从 Qwen3-4B 的权重文件数出 4,022,468,096 个参数。可按 32 个独立的键值头、输入输出各一张词表来算，账上多了一大截。',
    lab: '给模型对账',
    goal: '调整两处共享设置，把总数对到 4,022,468,096。其余尺寸沿用讲义。',
    controls: [
      { key: 'heads', label: 'KV 头数', options: kvOptions.map(String), value: 0 },
      { key: 'tie', label: '输入与输出', options: ['各用一张表', '共用一张表'], value: 0 }
    ],
    compute({ heads, tie }) {
      const kv = kvOptions[heads]
      const layers = 36
      const d = 2560
      const headDim = 128
      const counts = [
        (2 - tie) * 151936 * d,
        layers * 2 * (32 + kv) * headDim * d,
        layers * 3 * d * 9728,
        layers * (2 * d + 2 * headDim) + d
      ]
      const total = counts.reduce((a, b) => a + b, 0)
      const difference = total - 4022468096
      const labels = ['词表', '注意力', '前馈层', '归一化']
      return {
        bars: counts.map((value, i) => ({ label: labels[i], value, text: value.toLocaleString('en-US') })),
        caption: `共 ${total.toLocaleString('en-US')} 个参数 · bf16 约 ${(2 * total / 2 ** 30).toFixed(2)} GiB`,
        feedback: !tie ? '词表有 151936 行，每行 2560 个数。输出头的形状恰好也能用这张表，试试共享。'
          : difference > 0 ? '输入输出已共享，还多算了一些。讲义里 K 投影只有 1024 行，每个头占 128 行。'
            : difference < 0 ? '共享过头了！看看 1024 行的 K 投影能放下几个 128 维的头。'
              : `一项不差。每 ${32 / kv} 个查询头共用一组 K、V，输入输出共享还省下了整整一张词表。`,
        solved: difference === 0
      }
    },
    takeaway: '数参数时，把每个独立矩阵的行数乘列数，加上归一化权重。共享的参数只计一次。这里按第 21 课记录的配置推算，图中只计权重。真正推理时还需要空间存放缓存和中间结果。',
    code: `d, layers = 2560, 36
kv, tie = 8, True  # 8 个 KV 头，输入输出共享权重
embedding = 151936 * d * (1 if tie else 2)
attention = 2 * (32 + kv) * 128 * d
ffn = 3 * d * 9728
norms = layers * (2 * d + 2 * 128) + d
total = embedding + layers * (attention + ffn) + norms
print(f"{total:,} 个参数，bf16 约 {2 * total / 2**30:.2f} GiB")`,
    quiz: {
      question: '另一台模型有 24 个查询头、6 个 KV 头，每头 64 维。K 投影矩阵有多少个输出维度？',
      choices: ['384', '1536', '768'],
      answer: 0,
      explain: [
        'K 投影只需输出 6 份 64 维向量，6 × 64 = 384。',
        '24 × 64 算出的是 Q 的宽度。这里每 4 个查询头共用一组 K、V。',
        'K 和 V 各有一份 384 维的投影，这道题只问 K。'
      ]
    }
  }
]
