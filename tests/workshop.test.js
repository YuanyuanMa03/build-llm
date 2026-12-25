import assert from 'node:assert/strict'
import test from 'node:test'
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript'
import { course } from '../web/course.js'
import { executePython, matches } from '../web/workshop/evaluate.js'
import { primer } from '../web/workshop/start.js'
import { parseNumber, splitTickets, stories, storyOf } from '../web/workshop/stories.js'

function text(value, name) {
  assert.ok(typeof value === 'string' && value.trim(), `缺少${name}`)
  assert.doesNotMatch(value, /\b(?:undefined|NaN|Infinity|FIXME|TODO)\b|待填充|待补充/, name)
}

test('33 课按实验顺序衔接，情境、决策反馈、手算步骤与迁移题齐全', () => {
  assert.equal(stories.length, 33)
  assert.deepEqual(stories.map(s => s.id), course.map(l => l.id))
  for (const s of stories) {
    const lesson = `第 ${s.id} 课`
    assert.equal(storyOf(s.id), s)
    text(s.short, lesson + '短标题')
    assert.ok([...s.short].length <= 10, lesson + '标题过长')
    text(s.story, lesson + '情境')
    if (s.id !== 1) {
      text(s.ask, lesson + '决策问题')
      assert.ok(Array.isArray(s.options) && [2, 3].includes(s.options.length), lesson)
      assert.equal(new Set(s.options).size, s.options.length, lesson + '选项重复')
      assert.ok(Number.isInteger(s.answer) && s.answer >= 0 && s.answer < s.options.length, lesson)
      assert.ok(Array.isArray(s.why) && s.why.length === s.options.length, lesson + '反馈与选项未对齐')
      for (const item of [...s.options, ...s.why]) text(item, lesson + '选项或反馈')
    }
    assert.ok(Array.isArray(s.steps), lesson + '缺少推演步骤')
    assert.equal(s.steps.length, s.id === 1 ? 4 : 3, lesson + '步骤数量')
    for (const step of s.steps) {
      assert.ok(Array.isArray(step) && step.length === 3, lesson + '每步需标题、说明和算例')
      for (const item of step) text(item, lesson + '推演步骤')
      assert.doesNotMatch(step[2], /[\n\r]/, lesson + '算例应为单行')
    }
    for (const field of ['ask', 'hint', 'reason']) text(s.check[field], lesson + '手算题 ' + field)
    assert.equal(typeof s.check.unit, 'string', lesson + '单位')
    assert.ok(Number.isFinite(s.check.value), lesson + '答案必须为有限数')
    assert.equal(parseNumber(String(s.check.value)), s.check.value, lesson + '能输入标准答案')
    assert.ok(s.task, lesson + '缺少编程题')
    for (const key of ['problem','example','trace','transfer','answer']) {
      text(s.bridge[key],lesson + '模型推演 ' + key)
    }
    assert.ok(s.task.guide.length >= 2, lesson + '缺少读代码的引导')
    for (const step of s.task.guide) text(step,lesson + '编程引导')
  }
})

test('逐课用题目给出的数字复算手算题，正负数与小数能按页面精度判分', () => {
  const answers = [
    // 01–07
    3 / 10 * 100, 2 + 3 + 2, 3 * 2 - 2, 3 / Math.hypot(3, 4),
    20 * 0.25 + 80 * 0.75, 1 / (3 + 1), 0.6 * 10 + 0.4 * 5,
    // 08–13
    Math.sqrt((2 * (2 - 5) ** 2 + 2 * (8 - 5) ** 2) / 4),
    80 * 0.75 * 1.1, Math.max(0, -6) + 4 * Math.max(0, 3),
    3 * 0.693, (0.5 - 0.8) / 0.4, 2 - 0.25 * 2 * (2 - 6),
    // 14–18
    4 + 3, (9 - 3) / 2, 5 / (15 + 5) * 100,
    [40, 40 + 35, 40 + 35 + 15, 100].findIndex(n => n >= 76) + 1, 5 + (4 - 1),
    // 19–23
    Math.cos((5 - 2) * Math.PI / 6), 2 * (0.6 + 0.6), (6 - 2) * 4 * 10 * 2,
    Math.ceil(5 / 2), (4 - 7) / (2 * 0.25),
    // 24–28
    3 - [0.9, 0.7, 0.6, 0.8].indexOf(0.6), 3 + 1 + 1 + 1,
    (12 + 8) * 3, (36 / 8) / (30 / 20), 2 - (6 + 2 + 1 + 1) / 4,
    // 29–33
    Math.max(5, 2 + 1 + 2) + 3, 1 + [1, 2, 3].reduce((n, tail) => n + Math.ceil((2 + tail) / 4), 0),
    Math.abs(-0.53 - (-3) * (1.4 / 7)), 4 / (4 * 0.25 + 1), 15 / Math.sqrt(100)
  ]
  assert.equal(answers.length, stories.length)
  for (const { id, check } of stories) {
    assert.ok(Math.abs(answers[id - 1] - check.value) < 1e-7, `第 ${id} 课手算题答案与题意不符`)
  }
  assert.equal(parseNumber('  −０.７５ '), -0.75)
  for (const input of ['', ' ', '3分', 'NaN', '1.2.3', 'Infinity']) assert.equal(parseNumber(input), undefined)
})

test('第 1 课分签代替选择题，未用完与配比错误均有提示，只有 3、2、1 可过关', () => {
  const valid = []
  for (let a = 0; a <= 6; a++) {
    for (let b = 0; b <= 6 - a; b++) {
      for (let c = 0; c <= 6 - a - b; c++) {
        const feedback = splitTickets([a, b, c])
        if (feedback === '') valid.push([a, b, c])
        else text(feedback, '分签反馈')
      }
    }
  }
  assert.deepEqual(valid, [[3, 2, 1]])
})

function signature(code, fn) {
  const header = /^def ([a-zA-Z_]\w*)\(([^)]*)\):/.exec(code)
  assert.equal(header?.[1], fn, '函数名需要与评测入口一致')
  const params = header[2].split(',').map(p => p.trim())
  for (const name of params) assert.match(name, /^[a-zA-Z_]\w*$/)
  return params
}

test('判分支持嵌套列表与小数容差，不放过缺项、错误类型或非有限数', () => {
  assert.ok(matches([[1 + 0.000001], '哈'], [[1], '哈']))
  for (const wrong of [[1.0001], ['1'], [true], [Infinity], [], [1, 2]]) {
    assert.equal(matches(wrong, [1]), false)
  }
})

// 每份代码独立加载解释器，防止起始代码意外使用参考解或其他课留下的名字。
for (const [label, task] of [['入门', primer], ...stories.map(s => [`第 ${s.id} 课`, s.task])]) {
  test(`${label} · ${task?.fn} 在 MicroPython 中可调用，起始代码未过关，参考解通过全部用例`, async () => {
    const { fn, goal, hint, starter, solution, cases } = task
    text(goal, '任务说明')
    text(hint, '代码提示')
    text(solution, '参考实现')
    assert.match(fn, /^[a-zA-Z_]\w*$/)
    const params = signature(starter, fn)
    assert.deepEqual(signature(solution, fn), params, '两份代码需要使用相同参数')
    assert.ok(Array.isArray(cases) && cases.length >= 3)
    const inputs = cases.map(c => c.args)
    assert.equal(new Set(inputs.map(args => JSON.stringify(args))).size, cases.length, '重复的测试输入')
    for (const c of cases) {
      text(c.label, '用例反馈')
      assert.ok(Array.isArray(c.args) && c.args.length === params.length, c.label)
      for (const item of [c.args, c.expected].flat(Infinity)) {
        assert.ok(Number.isFinite(item) || typeof item === 'string', c.label + '只能使用数字、字符串及其列表')
      }
    }
    assert.deepEqual(JSON.parse(JSON.stringify(cases)), cases)
    for (const kind of ['starter', 'solution']) {
      const mp = await loadMicroPython({ heapsize: 2 ** 21 })
      const results = executePython(mp, task[kind], fn, inputs)
      assert.equal(results.length, cases.length)
      const misses = []
      for (const [i, { actual, error }] of results.entries()) {
        const { expected, label } = cases[i]
        assert.equal(error, undefined, `${kind} · ${label} 调用出错 ${error}`)
        if (!matches(actual, expected)) misses.push({ label, actual, expected })
      }
      if (kind === 'starter') assert.ok(misses.length > 0, '起始代码不改就通过了所有用例')
      else assert.deepEqual(misses, [], '参考实现与期望结果不符')
    }
  })
}
