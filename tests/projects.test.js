import assert from 'node:assert/strict'
import test from 'node:test'
import {loadMicroPython} from '@micropython/micropython-webassembly-pyscript'
import {assemble, executePython, matches} from '../web/workshop/evaluate.js'
import {projects, support} from '../web/workshop/projects.js'
import {storyOf} from '../web/workshop/stories.js'

const sum = xs => xs.reduce((total, x) => total + x, 0)

// 独立计算预期结果。直接用分差算各活动的概率，极大负分对应的分母可为 Infinity。
function recommend(menu, taste) {
  const scores = menu.map(row => sum(row.map((v, i) => v * taste[i])))
  return scores.map(x => 1 / sum(scores.map(y => Math.exp(y - x))))
}

// 在指数空间维护 w = exp(分数)。一次梯度更新等价于给每一项乘一个因子。
function weights(ids, size, epochs) {
  const rows = Array.from({length: size}, () => Array(size).fill(1))
  for (let epoch = 0; epoch < epochs; epoch++) {
    for (let i = 1; i < ids.length; i++) {
      const previous = ids[i - 1]
      const row = rows[previous]
      const total = sum(row)
      rows[previous] = row.map((w, j) => w * Math.exp((Number(j === ids[i]) - w / total) / 2))
    }
  }
  return rows
}

function train(...args) {
  return weights(...args).map(row => row.map(Math.log))
}

function evaluate(ids, valid, seed) {
  const rows = weights(ids, 2, 4)
  const losses = valid.slice(1).map((target, i) => {
    const row = rows[valid[i]]
    return -Math.log(row[target] / sum(row))
  })
  const next = i => Number(rows[i][1] > rows[i][0])
  const a = next(seed), b = next(a)
  return [sum(losses) / losses.length, [a, b, next(b)]]
}

const checks = [
  {fn: 'recommend', reference: recommend, more: [
    [[[4, 0], [0, 4], [3, 3]], [0, 0]],
    [[[4, 0], [0, 4], [3, 3]], [1, 0]],
    [[[2, -1, 0]], [3, 7, 2]],
  ]},
  {fn: 'train', reference: train, more: [
    ...[0, 1, 10].map(n => [[0, 1, 0], 2, n]),
    [[0, 0, 1, 0, 2], 3, 3],
  ]},
  {fn: 'evaluate', reference: evaluate, more: [
    [[0, 1, 0], [0, 1, 0, 1], 0],
    [[0, 1, 0], [0, 0, 0, 0], 0],
    [[0, 0, 1, 0], [1, 0, 0, 1, 1], 1],
  ]},
]

test('阿梨的三种约会按电影、散步、逛展排列，偏好变化后推荐顺序能改变', () => {
  const [activities, taste] = projects[0].cases[0].args
  assert.deepEqual(activities, [[4, 0], [0, 4], [3, 3]])
  assert.deepEqual(taste, [1, 1])
  for (const [weights, winner] of [[[1, 0], 0], [[0, 1], 1], [taste, 2]]) {
    const p = recommend(activities, weights)
    assert.equal(p.indexOf(Math.max(...p)), winner)
  }
})

async function run(source, fn, inputs) {
  const mp = await loadMicroPython({heapsize: 2 ** 21})
  const outputs = executePython(mp, source, fn, inputs)
  for (const {error} of outputs) assert.equal(error, undefined)
  return outputs.map(row => row.actual)
}

test('原地改写分数的前置函数不会改坏弹幕模型的训练和验证结果', async () => {
  const records = {}
  for (const id of [11, 12]) {
    const {fn, solution, cases} = storyOf(id).task
    const code = solution.replace('def ' + fn, 'def original_' + fn)
    const draft = `${code}
def ${fn}(scores, target):
    result = original_${fn}(scores, target)
    scores[:] = ${id === 12 ? 'result' : '[0] * len(scores)'}
    return result`
    const results = await run(draft, fn, cases.map(c => c.args))
    assert.ok(cases.every((c, i) => matches(results[i], c.expected)))
    records[id] = {program: true, draft}
  }
  const previous = {passed: true, draft: projects[1].solution, dependencies: support(1, records, [])}
  for (const i of [1, 2]) {
    const {fn, solution, cases} = projects[i]
    const source = assemble(solution,fn,support(i, records, [{}, previous]))
    const outputs = await run(source, fn, cases.map(c => c.args))
    assert.ok(cases.every((c, j) => matches(outputs[j], c.expected)), fn)
  }
})

test('第 12 课改版后直接进项目三，等项目二用新依赖通过测试再复用它', async () => {
  const gradient = storyOf(12).task.solution
  const records = {12: {program: true, draft: gradient}}
  const previous = {
    passed: true, draft: projects[1].solution + '\n# 我写的训练器',
    dependencies: support(1, records, []),
  }
  const helpers = () => support(2, records, [{}, previous])
  assert.match(helpers(), /我写的训练器/)
  records[12].draft += '\n# 更新后的梯度'
  const fallback = helpers()
  assert.match(fallback, /更新后的梯度/)
  assert.doesNotMatch(fallback, /我写的训练器/)
  assert.match(fallback, /项目二 · 参考实现/)
  const args = [[0, 0, 1], [0, 1, 0], 0]
  const [output] = await run(assemble(projects[2].solution,'evaluate',fallback), 'evaluate', [args])
  assert.ok(matches(output, evaluate(...args)))
  previous.dependencies = support(1, records, [])
  assert.match(helpers(), /我写的训练器/)
})

for (const [index, {fn, reference, more}] of checks.entries()) {
  test(`项目 ${index + 1} · ${fn} 网页用例可独立复算，起始代码可运行但未过关`, async () => {
    const task = projects[index]
    assert.equal(task.fn, fn)
    assert.ok(task.cases.length >= 3)
    const helpers = support(index, {}, [])
    const inputs = task.cases.map(c => c.args)
    const actual = await run(assemble(task.starter,fn,helpers), fn, inputs)
    assert.ok(task.cases.some((c, i) => !matches(actual[i], c.expected)))
    for (const c of task.cases) assert.ok(matches(reference(...c.args), c.expected), c.label)
  })

  test(`项目 ${index + 1} · ${fn} 可分别复用参考函数和学生已通过的前置函数`, async () => {
    const task = projects[index]
    const inputs = [...task.cases.map(c => c.args), ...more]
    for (const mine of [false, true]) {
      // 用调用记录确认实际走过每个前置函数，未通过的草稿故意不可运行。
      const records = {}
      function draft(t) {
        return mine ? t.solution.replace('\n', `\n    called.append("${t.fn}")\n`) : 'raise ValueError()'
      }
      for (const id of [1, 3, 11, 12]) records[id] = {program: mine, draft: draft(storyOf(id).task)}
      const previous = {passed: mine, draft: draft(projects[1]), dependencies: support(1, records, [])}
      const helpers = support(index, records, [{}, previous, {}])
      const required = [['score', 'softmax'], ['score_gradient'], ['cross_entropy', 'score_gradient', 'train']][index]
      const source = `called = []\n${assemble(task.solution,fn,helpers)}
def exercise(*args):
    result = ${fn}(*args)
    return [result, called]`
      const actual = await run(source, 'exercise', inputs)
      for (const [i, [result]] of actual.entries()) {
        assert.ok(matches(result, reference(...inputs[i])), JSON.stringify({fn, mine, input: inputs[i], result}))
      }
      const calls = new Set(actual.at(-1)[1])
      assert.deepEqual(calls, new Set(mine ? required : []))
    }
  })
}
