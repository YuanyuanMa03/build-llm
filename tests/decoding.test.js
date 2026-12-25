import test from 'node:test'
import assert from 'node:assert/strict'
import decoding from '../web/lessons/decoding.js'

const run = (id, state) => decoding.find(lesson => lesson.id === id).compute(state)
const values = result => result.bars.map(bar => bar.value)
const near = (actual, expected, eps = 1e-10) => assert.ok(Math.abs(actual - expected) < eps,
  `${actual} ≠ ${expected}`)

test('14 · 贪心固定取第一名，采样可重放，换种子后结果变化', () => {
  const state = { mode: 1, size: 2, round: 0 }
  const draws = run(14, state)
  assert.deepEqual(draws.bars.map(b => b.label), ['吗', '吧', '呀', '团建'])
  assert.deepEqual(values(run(14, { ...state, mode: 0 })), [1000, 0, 0, 0])
  assert.deepEqual(draws, run(14, state))
  assert.deepEqual(draws.tokens, run(14, { ...state, size: 0 }).tokens)
  assert.notDeepEqual(draws.tokens, run(14, { ...state, round: 1 }).tokens)
  const counts = values(draws)
  assert.equal(counts.reduce((a, b) => a + b), 1000)
  near(counts[0] / 1000, 0.831, 0.04)
  assert.ok(counts[3] > 0)
})

test('15 · 零温走贪心分支，正温保序，升温时头名概率递减', () => {
  assert.deepEqual(values(run(15, { t: 0 })), [1, 0, 0])
  let last = 1
  for (let i = 1; i <= 40; i++) {
    const [a, b, c] = values(run(15, { t: i / 10 }))
    near(a + b + c, 1)
    assert.ok(last > a && a > b && b > c && c > 0)
    last = a
  }
})

test('16 · 截断后的分布仍归一，前两项概率之比与原文数字相符', () => {
  for (let k = 1; k <= 4; k++) {
    const p = values(run(16, { k }))
    near(p.reduce((a, b) => a + b), 1)
    assert.equal(p.filter(v => v > 0).length, k)
    if (k > 1) near(p[0] / p[1], Math.exp(2))
  }
  near(values(run(16, { k: 2 }))[0], 0.8808, 0.0001)
})

test('17 · Top-P 保留跨线项，门槛相同时尖分布保留更少候选', () => {
  const kept = p => run(17, { p }).matrix.values.map(row => row.filter(v => v !== null).length)
  assert.deepEqual(kept(83), [1, 4])
  assert.deepEqual(kept(85), [2, 4])
  assert.deepEqual(kept(95), [3, 4])
  assert.deepEqual(kept(100), [4, 4])
})

test('18 · 首轮算 3 个位置并产出首个预测，缓存版之后每轮只新增 1 个', () => {
  assert.deepEqual(values(run(18, { n: 1, cache: 1 })), [3, 3, 10])
  assert.deepEqual(values(run(18, { n: 8, cache: 1 })), [52, 10, 10])
  assert.equal(run(18, { n: 9, cache: 1 }).solved, false)
  for (const cache of [0, 1]) {
    for (let n = 1; n <= 12; n++) {
      const { tokens, solved } = run(18, { cache, n })
      let budget = 10, visible = 0
      for (let i = 0; i < n; i++) {
        budget -= cache && i ? 1 : 3 + i
        if (budget >= 0) visible++
      }
      assert.equal(tokens[1].text, '想和你再看一场呀'.slice(0, visible))
      assert.equal(solved, visible === 8 && budget === 0)
    }
  }
})

test('19 · 单位向量点积仅依赖位置差', () => {
  for (let k = 0; k <= 6; k++) {
    for (let q = 0; q <= 8; q++) {
      const [a, b] = run(19, { k, q }).vectors
      near(a.x * b.x + a.y * b.y, Math.cos((q - k) * Math.PI / 6))
    }
  }
})

test('20 · 更换前缀需接入注意力才能影响输出，前馈层再放大主角信号', () => {
  const p = (animal, stage) => values(run(20, { animal, stage }))
  assert.deepEqual(p(0, 0), p(1, 0))
  const weight = Math.exp(2) / (Math.exp(2) + 2)
  for (const animal of [0, 1]) {
    assert.equal(run(20, { animal, stage: 2 }).tokens.at(-1).text, animal ? '蓝灯' : '紫灯')
    const partial = p(animal, 1)
    const full = p(animal, 2)
    near(Math.log(partial[animal] / partial[2]), 2 * weight - 2)
    near(Math.log(full[animal] / full[2]), 4 * weight - 2)
    assert.ok(partial[animal] < partial[2] && full[animal] > full[2])
  }
})

test('21 · Qwen3 权重分账与讲义记录一致，取消共享仅增加一张词表', () => {
  const count = tie => values(run(21, { heads: 2, tie })).reduce((a, b) => a + b)
  assert.equal(count(1), 4022468096)
  assert.equal(count(0) - count(1), 151936 * 2560)
})
