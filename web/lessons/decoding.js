import { sample, softmax, percent } from './softmax.js'

// 14–16 课共用邀请消息。候选按分数从高到低排列，便于看清截断位置。
const words = ['吗', '吧', '呀', '团建']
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
    title: '阿梨回消息了，两张票怎么开口？',
    intro: '「有！咱俩一起去……」最后一个词交给小 T。完整候选表里，「吗」占了约 83% 的机会。你能在发出去之前，找出那个最离谱的结尾吗？',
    lab: '聊天框 · 换一句',
    goal: '改成按概率抽签，独立预览 1000 条草稿。这里只模拟结尾，不会发消息。',
    controls: [
      { key: 'mode', label: '选词方法', options: ['只选第一名', '按概率抽签'], value: 0 },
      { key: 'size', label: '预览次数', options: batchSizes.map(n => `${n} 次`), value: 0 },
      { key: 'round', label: '再刷一批', action: true, value: 0 }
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
        caption: `「有！咱俩一起去……」前 10 个结尾 · 共 ${n} 条`,
        feedback: !mode
          ? '「吗」一直是第一名。再刷一批也全是问句。试试按概率抽签。'
          : solved
            ? `「吗」占 ${percent(counts[0] / n)}，理论值 ${percent(p[0])}。差点发成「咱俩一起去团建」的草稿有 ${counts[3]} 条！再刷一批看看。`
            : `这批有 ${counts[0]} 条用了「吗」。短短几次可能见不到最冷门的结尾，试试预览 1000 条。`,
        solved
      }
    },
    takeaway: '贪心解码每次选第一名。采样按概率分配机会。这里每次都从同一句开头重来，真正写长句时要把选中的词接回去，重新打分。网页与 NumPy 的随机数算法不同，同一个种子也可能抽到不同的词。',
    code: `import numpy as np

words = ["吗", "吧", "呀", "团建"]
logits = np.array([4., 2., 1., 0.])
weights = np.exp(logits - logits.max())
p = weights / weights.sum()
rng = np.random.default_rng(42)
draws = rng.choice(len(p), size=1000, p=p)
for word, n in zip(words, np.bincount(draws, minlength=len(p))):
    print(word, n, "次")`,
    quiz: {
      question: '阿梨回了张表情包。小 T 推荐的回礼里，爱心占 20%。独立刷了 5 次都没看到爱心，正常吗？',
      choices: ['不正常，5 次刚好该中 1 次', '正常，约三成机会一次都抽不到', '只有种子出错才会这样'],
      answer: 1,
      explain: [
        '1 次是期望次数。抽签箱不会记账，最后一抽也不会替你补齐。',
        '每次都避开爱心的概率是 0.8，连避五次就是 0.8⁵ ≈ 32.8%。',
        '固定种子有助于重放抽签过程，无法保证短短 5 次就按比例出现。'
      ]
    }
  },
  {
    id: 15, name: 'Temperature',
    title: '「一起去吗」和「一起去吧」，差在哪？',
    intro: '切到只补语气词的模式。「吗、吧、呀」分别得 3、2、1 分。你想让一半草稿是问句，另一半听起来更像邀请。',
    lab: '调一调邀约的语气',
    goal: '保留原来的名次，让「咱俩一起去吗」占 49% 到 51%。',
    controls: [
      { key: 't', label: '温度 T', min: 0, max: 4, step: 0.1, value: 1 }
    ],
    compute({ t }) {
      const p = t === 0 ? [1, 0, 0] : softmax([3, 2, 1].map(x => x / t))
      const solved = p[0] >= 0.49 && p[0] <= 0.51
      return {
        bars: probabilities(p), max: 1,
        caption: t === 0 ? 'T = 0，直接选最高分' : `前两名分差 1 ÷ ${t.toFixed(1)} ≈ ${(1 / t).toFixed(2)}`,
        feedback: t === 0 ? '除以零会出错。这里单独走贪心分支，「吗」包揽了所有机会。'
          : solved ? `问句占 ${percent(p[0])}，其余是「一起去吧」和「一起去呀」。想看更多后两种，再往哪边调？`
            : p[0] > 0.51 ? '「吗」领先太多。把分差除以更大的数，看看领先优势会怎样变化。'
              : '三根柱子越来越接近了。降一点温，让第一名拉开一点距离。',
        solved
      }
    },
    takeaway: '温度 T 在 Softmax 前生效。两个词原本差 1 分，调温后相差 1/T 分，概率之比变成 exp(1/T)。正温度保留原来名次。即使把温度调得很低，低分词在数学上依然有机会。',
    code: `import numpy as np

scores = np.array([3., 2., 1.])  # 吗、吧、呀
for T in [0, 1, 2.1]:
    if T == 0:
        p = np.zeros_like(scores)
        p[scores.argmax()] = 1
    else:
        w = np.exp((scores - scores.max()) / T)
        p = w / w.sum()
    print("温度", T, "概率", p.round(4))`,
    quiz: {
      question: '聊天助手更新后，给所有结尾的分数都乘了 3。原先 T = 1，现在怎样恢复原来的概率？',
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
    title: '差点发成「咱俩一起去团建」',
    intro: '回到完整词表，「团建」果然又在。让小 T 每次先划掉队尾的词，再从剩下的结尾里抽一个。',
    lab: '发送前的最后一关',
    goal: '给「吧」留个位置，同时让「吗」的概率尽可能高。',
    controls: [
      { key: 'k', label: '入围名额 K', min: 1, max: 4, step: 1, value: 4 }
    ],
    compute({ k }) {
      const p = softmax(scores.map((score, i) => i < k ? score : -Infinity))
      return {
        tokens: words.map((text, i) => ({ text: `${text} · ${scores[i]} 分`, active: i < k })),
        bars: probabilities(p), max: 1,
        caption: `聊天框预览 · 有！咱俩一起去${words.slice(0, k).join(" / ")}`,
        feedback: [
          '只剩问句了。多留一个名额，才能看到「一起去吧」。',
          `「吧」保住了 ${percent(p[1])} 的机会，「团建」清零。你挑了句「有！咱俩一起去吧」发给阿梨。`,
          '「团建」已经出局。「呀」还在分走问句的机会，能再少留一名吗？',
          '糟了，「咱俩一起去团建」还有机会出现。试着先划掉最后一名。'
        ][k - 1],
        solved: k === 2
      }
    },
    takeaway: 'Top-K 只留分数最高的 K 个词。把其他分数改成负无穷，取指数后它们的权重就是零。留下来的词重新分配概率，相互之间的概率之比保持不变。可是每句话都要留同样多的词吗？',
    code: `import numpy as np

x = np.array([4., 2., 1., 0.])  # 吗、吧、呀、团建
k = 2
keep = np.argsort(-x)[:k]
masked = np.full_like(x, -np.inf)
masked[keep] = x[keep]
w = np.exp(masked - masked.max())
p = w / w.sum()
print(p.round(4))`,
    quiz: {
      question: '散场时小 T 推荐「送你回去、再坐会儿、拜拜」，分别占 60%、30%、10%。只留前两名后，「再坐会儿」占多少？',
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
    title: '她点的歌能进返场名单吗？',
    intro: '阿梨点的歌还得再过一关。小 T 给两个群的返场曲重新打分，用 Softmax 把分数换成抽中概率。你这边有大热门，她那边四首势均力敌。',
    lab: '双群返场点歌台',
    goal: '用同一道门槛，让你的群留两首，阿梨的群四首都入围。',
    controls: [
      { key: 'p', label: '累计概率门槛', min: 50, max: 100, step: 1, value: 70, unit: '%' }
    ],
    compute({ p }) {
      const sharp = nucleus(scores, p / 100)
      const flat = nucleus([1, 0.9, 0.8, 0.7], p / 100)
      return {
        matrix: {
          rows: ['你的群', '阿梨的群'], cols: ['第 1 名', '第 2 名', '第 3 名', '第 4 名'],
          values: [sharp, flat].map(({ count, p }) => p.map((v, i) => i < count ? +(100 * v).toFixed(1) : null))
        },
        caption: `入围曲的原概率（%）· 你的群 ${sharp.count} 首，阿梨的群 ${flat.count} 首`,
        feedback: sharp.count === 1 ? `你的群头名独占 ${percent(sharp.p[0])}，一首就够。门槛要再高一点。`
          : sharp.count > 2 ? '你的群前两首加起来都不够。门槛往回调一点，让第二首先过线。'
            : `你的群前两首加到 ${percent(sharp.mass)} 就能停。阿梨那边前三首只有 ${percent(1 - flat.p[3])}，四首都入围了！`,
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
    print("保留", len(keep), "首，概率", p.round(4))`,
    quiz: {
      question: '四首歌各占 50%、25%、15%、10%。返场候选名单的门槛正好是 75%，留几首？',
      choices: ['只留 1 首', '留 2 首', '留 3 首'],
      answer: 1,
      explain: [
        '第一名只有 50%，离 75% 还差 25 个百分点。',
        '前两名相加正好 75%，已经达标。第二首歌也在名单里。',
        '达到门槛即可停下，不必严格超过。'
      ]
    }
  },
  {
    id: 18, name: 'KV Cache',
    title: '灯快灭了，大屏留言还没打完',
    intro: '你写下「阿梨我」，想接上「想和你再看一场呀」。这里按字计费，小 T 做好前三个字的记录，就能猜出第一个新字。',
    lab: '大屏留言倒计时',
    goal: '一张券够新算一对 K、V。用十张券让小 T 写完后面八个字。',
    controls: [
      { key: 'cache', label: '旧位置', options: ['每轮重算', '缓存复用'], value: 0 },
      { key: 'n', label: '预测轮数', min: 1, max: 12, step: 1, value: 3, unit: ' 轮' }
    ],
    compute({ cache, n }) {
      const budget = 10
      const fresh = 3 * n + n * (n - 1) / 2
      const cached = 3 + n - 1
      const cost = cache ? cached : fresh
      // 文案固定。按预算能付完的轮数显示前缀，和上面的计费公式对齐。
      const line = '想和你再看一场呀'
      let visible = 0, spent = 0
      while (visible < n) {
        spent += cache && visible ? 1 : 3 + visible
        if (spent > budget) break
        visible++
      }
      return {
        tokens: [
          '阿梨我',
          { text: line.slice(0, visible), active: true },
          ...(visible < line.length ? ['…'] : [])
        ],
        bars: [
          { label: '每轮重算', value: fresh, text: `${fresh} 张` },
          { label: '缓存复用', value: cached, text: `${cached} 张` },
          { label: '预算', value: budget, text: `${budget} 张` }
        ],
        caption: `留言预览 · 预算内写出 ${visible}/8 字 · 计划 ${n} 轮需 ${cost} 张券`,
        feedback: !cache ? `每轮重算，前 ${n} 轮一共要 ${cost} 张。旧字看不到未来，算过的 K、V 还会变吗？`
          : cost > budget ? `留言写完啦，再接着写会超支 ${cost - budget} 张。把轮数调到刚好够写完。`
            : cost < budget ? `还有 ${budget - cost} 张券。首轮已经预测了一个新字，接下来每张券还能多预测一个。`
              : `赶上了！「阿梨我想和你再看一场呀」。首轮花 3 张，之后 7 轮各花 1 张，比重算省 ${fresh - cached} 张。`,
        solved: cache === 1 && cost === budget
      }
    },
    takeaway: '因果注意力下，追加一个新词不会改变旧位置的 K、V。用显存存下它们，首轮读完整段提示，之后只投影新位置。这里数的是每层计算 K、V 的位置数。新查询仍要访问历史缓存，注意力的开销也会随上下文变长。',
    code: `prompt = len("阿梨我")  # 这里按字分词
budget = 10
rounds = 8
fresh = sum(prompt + i for i in range(rounds))
cached = prompt + (rounds - 1)  # 首轮已预测一个字
print("每轮重算", fresh, "张券")
print("缓存复用", cached, "张券")
print("剩余", budget - cached, "张券")`,
    quiz: {
      question: '留言按字切分，阿梨把第 3 个字改了，其他字保持原样。哪些位置的多层缓存可直接复用？',
      choices: ['只复用前两个位置', '除第 3 个外全都复用', '一个都不能复用'],
      answer: 0,
      explain: [
        '前两个位置的可见前缀没有变化，它们的 K、V 也保持不变。',
        '第 4 个字虽然没换，但它能看到修改后的第 3 个字，深层表示可能随之改变。',
        '因果掩码挡住了未来。修改第 3 个字不会影响前两个位置。'
      ]
    }
  },
  {
    id: 19, name: 'RoPE',
    title: '两束追光一起转，夹角会变吗？',
    intro: '舞台顶灯 Q 和 K 最初都朝右，每格逆时针转 30°。现在换成两束单位长度的光，试着在舞台另一侧复刻相同的开场角度。',
    lab: '追光灯控台',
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
        feedback: k !== 4 ? '先把 K 灯拨到第 4 格。点积一样时，两束灯的位置顺序也可能相反。'
          : q <= k ? 'Q 的位置编号得比 K 大。刚才 Q 比 K 多转了几格？'
            : solved ? '开场灯光复刻成功！两束光都多转了 120°，彼此仍差 60°。'
              : `现在 Q 比 K 多转了 ${(q - k) * 30}°。开场时两束光相差 60°。`,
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
      question: '大屏弹幕助手缓存了位置 0 到 99。续写时若把新词的旋转位置重设为 0，哪里会出错？',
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
    title: '鼓手上场，怎么还亮着主唱的灯？',
    intro: '应援规则写着「主唱点亮紫灯，鼓手点亮蓝灯」。小 T 只读最后的「亮」，结果把两条口令都补成了「点亮亮」。',
    lab: '应援灯口令调试',
    goal: '切到鼓手上场，给小模型接上合适的模块，让「蓝灯」排到第一。',
    controls: [
      { key: 'animal', label: '谁上场', options: ['主唱', '鼓手'], value: 0 },
      { key: 'stage', label: '接入模块', options: ['只查词表', '加注意力', '再加前馈层'], value: 0 }
    ],
    compute({ animal: member, stage }) {
      // 简化单头最后一行。Q、K 取标量，V 只传递主唱和鼓手两个坐标。
      const eye = Array.from({ length: 4 }, (_, row) => [0, 1, 2, 3].map(col => +(row === col)))
      const x = [eye[member], eye[2], eye[3]]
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
      const choices = ['紫灯', '蓝灯', '亮']
      const best = p.indexOf(Math.max(...p))
      return {
        tokens: [member ? '鼓手' : '主唱', '点', '亮', { text: choices[best], active: true }],
        bars: probabilities(p, choices), max: 1,
        caption: `「亮」的四维表示 [${h.map(x => +x.toFixed(2)).join(', ')}]`,
        feedback: stage === 0 ? '只读最后一个位置，换主角也没用。先接一个能看见前文的模块。'
          : stage === 1 ? '成员的信息已经传进「亮」了，可它还压不过「亮」自己的信号。哪个模块能在这个位置上加工信息？'
            : member ? '鼓手的信号被前馈层放大，「蓝灯」超过了「亮」。切回主唱，观察前两格怎么变。'
              : '主唱的紫灯亮了！保留两个模块，切换到鼓手试试。',
        solved: member === 1 && best === 1
      }
    },
    takeaway: '这个教学模型只算最后一行，词向量取四维，输出限于三个候选。注意力跨位置搬信息，前馈层在原位置加工，残差把结果加回去。这里的权重由人指定。讲义里的 MiniGPT 从随机权重起步，得靠训练学会哪种搭配更合理。',
    code: `import numpy as np

def softmax(x):
    w = np.exp(x - x.max())
    return w / w.sum()

choices = ["紫灯", "蓝灯", "亮"]
for i, member in enumerate(["主唱", "鼓手"]):
    x = np.eye(4)[[i, 2, 3]]  # 成员、点、亮
    h = x[-1].copy()
    scores = 2 * h[3] * x[:, :2].sum(axis=1)
    h[:2] += softmax(scores) @ x[:, :2]  # 注意力
    h[:2] += np.maximum(h[:2], 0)       # 前馈层
    p = softmax(2 * h[[0, 1, 3]])
    print(member + "点亮" + choices[p.argmax()], p.round(4))`,
    quiz: {
      question: '现在换用输入输出共用词表的完整模型。读完「主唱｜点｜亮｜紫灯」四个词，得到 4 行分数。要再接一个词，应从哪行采样？',
      choices: ['「主唱」所在的第一行', '「紫灯」所在的最后一行', '先把四行取平均'],
      answer: 1,
      explain: [
        '第一行预测的是「主唱」后面的词，它还没看到「点亮紫灯」。',
        '因果掩码允许最后一行看到这四个词，它预测的是第 5 个位置。',
        '各行的预测目标不同。把它们平均会混合不同前缀下的概率线索。'
      ]
    }
  },
  {
    id: 21, name: '解剖 Qwen3',
    title: '断网了，旧电脑能装下弹幕助手吗？',
    intro: '后台只剩一台旧电脑。你和阿梨先查能否放下 Qwen3-4B 的权重。按 32 个独立键值头、两张词表一算，居然比文件里多了一大截。',
    lab: '后台显存账单',
    goal: '按讲义中的文件记录，还原两处共享设置，让参数总数等于 4,022,468,096。',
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
              : `对上了！每 ${32 / kv} 个查询头共用一组 K、V。光权重就约 7.49 GiB，运行时还得给缓存和中间结果留空间。`,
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
      question: '换台轻量弹幕助手，有 24 个查询头、6 个 KV 头，每头 64 维。K 投影矩阵有多少个输出维度？',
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
