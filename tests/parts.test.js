import { test } from 'node:test'
import assert from 'node:assert/strict'
import lessons from '../web/lessons/parts.js'

const lab = (id, settings) => lessons.find(l => l.id === id).compute(settings)
const close = (actual, expected, eps = 1e-8) =>
  assert.ok(Math.abs(actual - expected) < eps, `${actual} ≠ ${expected}`)

test('02–04 行程可重复选活动，偏好能扣分，刷屏只能抬高点积', () => {
  assert.deepEqual(lab(2, { first: 2, second: 2 }).matrix.values.at(-1), [6, 6])
  assert.deepEqual(lab(3, { spicy: 2, sweet: -1 }).bars.map(b => b.value), [8, -4, 3])
  assert.equal(lab(3, { spicy: 1, sweet: 3 }).solved, false) // 并列第一
  for (const copies of [1, 5, 10]) {
    assert.equal(lab(4, { copies, mode: 0 }).bars[1].value, copies)
    close(lab(4, { copies, mode: 1 }).bars[1].value, Math.SQRT1_2)
  }
})

test('05 只用一款滤镜无法调出傍晚色调，混合暖度的边界与显示一致', () => {
  assert.equal(lab(5, { hot: 1, mode: 0 }).solved, false)
  const { bars, solved } = lab(5, { hot: 1, mode: 1 })
  close(10 * bars[0].value + 90 * bars[1].value, 68.48468629)
  assert.ok(solved)
  const over = lab(5, { hot: 1.1, mode: 1 })
  assert.equal(over.solved, false)
  assert.match(over.caption, /成片暖度 70\.02/)
})

test('06–07 队聊掩码在归一化前生效，回放时两个头各自分配权重', () => {
  const { values } = lab(6, { past: 2, future: 0 }).matrix
  assert.deepEqual(values[0], [1, null, null])
  assert.deepEqual(values[1], [0.5, 0.5, null])
  close(2 * values[2][0] + values[2][1], 0.27747043) // W @ X 最后一行第一列
  const heads = lab(7, { strength: 3, split: 1 }).matrix.values
  for (const row of [...values, ...heads]) close(row.reduce((s, v) => s + (v ?? 0), 0), 1)
  close(heads[0][0], 0.909443)
  close(heads[1][2], heads[0][0])
})

test('08–10 战绩逐行归一化，护盾经过六次更新，偏差取绝对值', () => {
  const { values } = lab(8, { gain: 5, method: 2 }).matrix
  close(values[0][0], -1.34163542)
  close(values[1][0], -1.34164057)
  close(lab(9, { blocks: 3, add: 1 }).series.at(-1), 53.1441)
  for (const x of [-5, 0, 5]) {
    assert.equal(lab(10, { x, activate: 1 }).bars.at(-1).value, Math.abs(x))
    assert.equal(lab(10, { x, activate: 0 }).bars.at(-1).value, 0)
  }
})

test('11–12 交叉熵连接到正确方向的梯度，有限差分交叉验证', () => {
  const { bars } = lab(11, { fish: 2 })
  const [analytic, numeric] = lab(12, { rule: 1, step: 2 }).matrix.values
  close(analytic[0], -0.34099886)
  bars.forEach(({ value }, i) => {
    close(value - Number(i === 0), analytic[i])
    close(analytic[i], numeric[i])
  })
  assert.equal(lab(12, { rule: 0, step: 2 }).solved, false)
})

test('13 两种优化器的第八步与 NumPy 对照，过大的学习率让 SGD 原地震荡', () => {
  close(lab(13, { rate: 0.25, track: 0 }).series.at(-1), 0.00006103515625)
  close(lab(13, { rate: 0.25, track: 1 }).series.at(-1), 0.01873227)
  assert.deepEqual(lab(13, { rate: 1, track: 0 }).series, Array(9).fill(4))
})
