import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import engineering from '../web/lessons/engineering.js'

const run = (id, state) => engineering.find(lesson => lesson.id === id).compute(state)
const near = (actual, expected, eps = 1e-9) => assert.ok(Math.abs(actual - expected) < eps, `${actual} ≠ ${expected}`)

test('22 · 频次合并不丢字，能再次合并已经成词的符号', () => {
  for (const rule of [0, 1]) {
    for (let rounds = 0; rounds <= 3; rounds++) {
      const { tokens } = run(22, { rule, rounds })
      assert.equal(tokens.map(t => t.text).join(''), '再来呀再来呀再来嘛安可安可')
      if (rule) assert.equal(tokens.length, [13, 10, 8, 6][rounds])
    }
  }
  assert.deepEqual(run(22, { rule: 1, rounds: 3 }).tokens.map(t => t.text),
    ['再来呀', '再来呀', '再来', '嘛', '安可', '安可'])
})

test('23 · 两条梯度相加才通过差分检查，幅度太小会丢失精度', () => {
  const gradients = (paths, size) => run(23, { paths, size }).bars.map(b => b.value)
  const [hand, numeric] = gradients(1, 2)
  assert.equal(hand, 24)
  near(numeric, 24, 1e-7)
  assert.equal(gradients(0, 2)[0], 12)
  assert.equal(gradients(1, 3)[1], 0)
})

test('24 · 按全书字符重算频次，验证集损失先降后升', () => {
  const book = [...readFileSync(new URL('../data/xiyouji.txt', import.meta.url), 'utf8')]
  const cut = Math.floor(book.length * 0.99)
  function counts(chars) {
    let yes = 0, total = 0
    for (let i = 1; i < chars.length; i++) {
      if (chars[i - 1] !== '行') continue
      total++
      if (chars[i] === '者') yes++
    }
    return [yes, total]
  }
  const train = counts(book.slice(0, cut))
  const valid = counts(book.slice(cut))
  assert.deepEqual([train, valid], [[4318, 5601], [17, 26]])
  const initial = run(24, { steps: 0 }), first = run(24, { steps: 1 })
  near(initial.series[0], Math.log(2))
  const w = train[0] / train[1] - 0.5
  near(first.series[1], Math.log1p(Math.exp(w)) - w * valid[0] / valid[1])
  const best = run(24, { steps: 3 }), last = run(24, { steps: 15 })
  assert.equal(best.series.at(-1), Math.min(...last.series))
  assert.ok(last.bars[0].value < best.bars[0].value && last.bars[1].value > best.bars[1].value)
})

test('25 · 只给助手喊出的北桥和结束符计分，队长的指令保留在上下文中', () => {
  const { tokens } = run(25, { start: 5, end: 1 })
  assert.deepEqual(tokens.map(t => t.text), ['复读', '北', '桥', '助手', '北', '桥', '结束'])
  assert.deepEqual(tokens.map(t => t.active), [false, false, false, false, true, true, true])
  assert.equal(tokens[1].text, tokens[4].text)
})

test('26 · 秩 3 可保留前三个正交方向，第四项仍有误差', () => {
  const result = run(26, { rank: 3 })
  assert.deepEqual(result.matrix.values[2], [0, 0, 0, 1])
  assert.equal(run(26, { rank: 4 }).solved, false)
})

test('27 · 守桥和追人的概率比等于参考值时损失为 ln 2', () => {
  const { bars, caption } = run(27, { chosen: 80 })
  assert.equal(bars[0].value, bars[1].value)
  assert.ok(caption.endsWith(Math.log(2).toFixed(3)))
  assert.equal(run(27, { chosen: 85 }).solved, false)
  assert.equal(run(27, { chosen: 90 }).solved, true)
})

test('28 · 同分无相对优势，格式奖励过大时错误答案的优势转正', () => {
  const adv = (group, bonus) => run(28, { group, bonus }).bars.map(b => b.value)
  assert.deepEqual(run(28, {group: 0, bonus: 2}).bars.map(b => b.label), ['北桥', '南桥', '撤', '快跑啊'])
  assert.deepEqual(adv(1, 2), [0, 0, 0, 0])
  assert.ok(adv(0, 2)[1] > 0)
  assert.equal(adv(0, 0.5)[1], 0)
  assert.ok(adv(0, 0.25)[1] < 0)
  near(adv(0, 0.25).reduce((a, b) => a + b), 0)
})

test('29 · 解码步减少两步，读弹幕成本到两步时刚好抵消', () => {
  for (const mode of [0, 1]) {
    const grid = run(29, { mode, prefill: 2 }).matrix.values
    assert.equal(grid[0].length, mode ? 6 : 8)
    assert.deepEqual([1, 2, 3, 4].map(id => grid.flat().filter(x => x === id).length), [6, 2, 2, 2])
  }
  assert.equal(run(29, { mode: 1, prefill: 1 }).solved, true)
  assert.equal(run(29, { mode: 1, prefill: 2 }).solved, false)
})

test('30 · 相同前缀只共享完整块，独有尾部按需分配', () => {
  assert.deepEqual(run(30, { page: 1, share: 1 }).matrix.values,
    [[1, 2, 3, null], [1, 2, 4, null], [1, 2, 5, 6]])
  assert.deepEqual(run(30, { page: 3, share: 1 }).matrix.values, [[1], [2], [3]])
})

test('31 · 共享刻度抹掉小数，按 4 个数分组能恢复非零值', () => {
  const restored = group => run(31, { width: 0, group }).matrix.values[1]
  near(restored(2)[1], 0)
  near(restored(1)[1], 2 * 0.09 / 7)
  assert.equal(run(31, { width: 1, group: 2 }).solved, false)
})

test('32 · 贪心验证到首个错字为止，全部通过则补一字', () => {
  for (let length = 1; length <= 7; length++) {
    const { tokens, caption } = run(32, { length })
    assert.equal(tokens.filter(t => t.active).length, Math.min(length, 3))
    assert.equal(tokens.map(t => t.text).join(''), '夜猫抢桥扑了空'.slice(0, length))
    assert.ok(caption.includes(`「${'夜猫抢星'.slice(0, length + 1)}」`))
  }
})

test('33 · 位置零隐藏跨头错误，位置八与 NumPy 逐头旋转结果一致', () => {
  const first = run(33, { position: 0, split: 0, base: 0 })
  assert.deepEqual(first.matrix.values[0], first.matrix.values[1])
  const correct = run(33, { position: 8, split: 1, base: 1 }).matrix.values
  const expected = [-3.11357477, 1.89817794, 0.55285815, 4.04931111, -0.29100007, 0.97438449, 1.97871649, 1.02497554]
  correct[1].concat(correct[3]).forEach((n, i) => near(n, expected[i], 1e-8))
  assert.equal(run(33, { position: 8, split: 0, base: 1 }).solved, false)
})
