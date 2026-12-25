import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import test from 'node:test'
import { charts } from '../web/charts.js'
import { course, defaults, finished, groups, lessonHref, number } from '../web/course.js'
import { candidates, sample, softmax } from '../web/lessons/softmax.js'
import { renderMarkdown } from '../web/markdown.js'
import { restoreState } from '../web/storage.js'

const text = value => assert.ok(typeof value === 'string' && value.trim(), '缺少非空文本')
const finite = value => assert.ok(Number.isFinite(value), `图表数值无效 ${value}`)
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, `${a} ≠ ${b}`)

test('课程编号、分组、路由与实验和小测的完成条件保持一致', () => {
  const ids = Array.from({ length: 33 }, (_, i) => i + 1)
  assert.deepEqual(course.map(l => l.id), ids)
  assert.deepEqual(groups.flatMap(g => ids.filter(id => id >= g.start && id <= g.end)), ids)
  assert.equal(lessonHref(1), '#/lesson/01')
  assert.equal(lessonHref(33), '#/lesson/33')
  assert.equal(finished({ lab: true }), false)
  assert.equal(finished({ quiz: true }), false)
  assert.equal(finished({ lab: true, quiz: true }), false)
  assert.equal(finished({ predict:true, calculate:true, lab:true, program:true, quiz:true }), true)
})

test('README 的在线入口和逐课实验链接与 Pages 路由一致', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8')
  const base = 'https://yuanyuanma03.github.io/build-llm/'
  assert.ok(readme.includes(`[在线体验互动课堂](${base})`))
  assert.ok(readme.includes(`[学习地图](${base}#/map)`))
  const links = [...readme.matchAll(/\[动手实验\]\(([^)]+)\)/g)].map(m => m[1])
  assert.deepEqual(links, course.map(l => base + lessonHref(l.id)))
})

// 穷举滑块刻度和选项，有限按钮点到上限，无上限的“换一批签”只取前 3 次点击。
function choices(control) {
  const { label, key, min, max, step = 1, options, action, value } = control
  text(label)
  assert.match(key, /^[a-z][a-z0-9]*$/i)
  if (options) {
    options.forEach(text)
    assert.ok(options.length > 1)
    return [...options.keys()]
  }
  if (action) {
    assert.equal(value, 0)
    const limit = max ?? 3
    assert.ok(Number.isInteger(limit) && limit > 0)
    return Array.from({ length: limit + 1 }, (_, i) => i)
  }
  assert.ok(max > min && step > 0)
  const steps = Math.round((max - min) / step)
  near(min + steps * step, max)
  // 与浏览器从 range.value 读取的十进制值一致，避免 0.1 + 0.2 的舍入误差。
  return Array.from({ length: steps + 1 }, (_, i) => Number((min + i * step).toFixed(10)))
}

function verifyChart(result) {
  const { matrix, bars, series, tokens, vectors, caption } = result
  if (caption != null) text(caption)
  assert.ok(matrix || bars || series || tokens || vectors, '缺少图表')
  if (matrix) {
    const { rows, cols, values } = matrix
    assert.ok(rows.length && cols.length)
    rows.forEach(text)
    cols.forEach(text)
    assert.equal(values.length, rows.length)
    for (const row of values) {
      assert.equal(row.length, cols.length)
      for (const n of row) if (n !== null) finite(n) // null 表示被挡住的格子
    }
  }
  for (const field of [bars, series, tokens, vectors]) {
    if (field) assert.ok(field.length > 0)
  }
  for (const bar of bars ?? []) {
    text(bar.label)
    finite(bar.value)
    if (bar.text != null) text(bar.text)
  }
  for (const vector of vectors ?? []) {
    text(vector.label)
    finite(vector.x)
    finite(vector.y)
  }
  for (const token of tokens ?? []) {
    text(token.text ?? token)
    if (token.active != null) assert.equal(typeof token.active, 'boolean')
  }
  series?.forEach(finite)
  assert.doesNotMatch(charts(result), /NaN|Infinity|undefined/)
}

function verifyCandidates({ probabilities, scores, valid }, mode) {
  assert.equal(scores.length, candidates.length)
  assert.equal(probabilities.length, candidates.length)
  scores.forEach(finite)
  if (!mode && scores.reduce((a, b) => a + b) === 0) {
    assert.ok(probabilities.every(x => x === null))
    assert.equal(valid, false)
    return
  }
  probabilities.forEach(finite)
  near(probabilities.reduce((a, b) => a + b), 1)
  assert.equal(valid, probabilities.every(x => x >= 0 && x <= 1))
  if (mode) assert.ok(valid)
}

for (const lesson of course) {
  test(`${number(lesson.id)} · ${lesson.name} 内容字段完整，控件取值有效，实验目标可达`, () => {
    const { controls, quiz, compute } = lesson
    for (const field of ['name', 'title', 'intro', 'lab', 'goal', 'takeaway', 'code']) text(lesson[field])
    text(quiz.question)
    assert.equal(quiz.choices.length, 3)
    assert.equal(new Set(quiz.choices).size, quiz.choices.length)
    assert.equal(quiz.explain.length, quiz.choices.length)
    quiz.choices.forEach(text)
    quiz.explain.forEach(text)
    assert.ok(Number.isInteger(quiz.answer) && quiz.answer >= 0 && quiz.answer < quiz.choices.length)

    const initial = defaults(lesson)
    assert.ok(controls.length > 0)
    assert.equal(Object.keys(initial).length, controls.length, '控件 key 重复')
    let states = [{}]
    for (const control of controls) {
      const values = choices(control)
      assert.ok(values.includes(initial[control.key]), `${control.key} 默认值不在可选范围`)
      states = states.flatMap(state => values.map(value => ({ ...state, [control.key]: value })))
    }
    assert.equal(compute(initial).solved, false, '默认状态不应直接过关')
    let reachable = false
    for (const state of states) {
      assert.deepEqual(restoreState(lesson, state), state)
      const result = compute(state)
      assert.equal(typeof result.solved, 'boolean')
      text(result.feedback)
      if (lesson.id === 1) verifyCandidates(result, state.mode)
      else verifyChart(result)
      if (result.solved) reachable = true
    }
    assert.ok(reachable, '没有一组控件值可以达成目标')
  })
}

test('01 · Softmax 保持分差，极端分数下不溢出，负分实验有清晰的修复路径', () => {
  const expected = [0.6652409557748218, 0.24472847105479764, 0.09003057317038046]
  for (const offset of [-1000, 0, 1000]) {
    softmax([3, 2, 1].map(x => x + offset)).forEach((p, i) => near(p, expected[i]))
  }
  const state = { ...defaults(course[0]), s2: -1 }
  const invalid = course[0].compute(state)
  assert.equal(invalid.valid, false)
  assert.equal(invalid.solved, false)
  assert.ok(invalid.probabilities[2] < 0)
  const fixed = course[0].compute({ ...state, mode: 1 })
  assert.ok(fixed.valid && fixed.solved && fixed.probabilities[2] > 0)
})

test('01 · 抽签使用左闭右开区间，跳过零概率，舍入误差不落入末尾的零概率项', () => {
  const p = [0, 0.25, 0.75, 0]
  assert.equal(sample(p, 0), 1)
  assert.equal(sample(p, 0.249), 1)
  assert.equal(sample(p, 0.25), 2)
  assert.equal(sample([0.5, 0, 0.5], 0.5), 2)
  assert.equal(sample([0.25, 0.75 - Number.EPSILON, 0], 1 - Number.EPSILON), 1)
})

test('讲义、Notebook 与课号一一对应，公式能渲染，站内链接指向现有课程或地图', () => {
  const root = new URL('../', import.meta.url)
  const files = readdirSync(root).filter(f => /^\d/.test(f)).sort()
  const markdown = files.filter(f => f.endsWith('.md'))
  const notebooks = files.filter(f => f.endsWith('.ipynb'))
  assert.equal(markdown.length, course.length)
  assert.deepEqual(notebooks, markdown.map(f => f.replace(/\.md$/, '.ipynb')))
  const read = f => readFileSync(new URL(f, root), 'utf8')

  for (const [i, file] of markdown.entries()) {
    assert.ok(file.startsWith(number(course[i].id) + '-'), file)
    const notebook = JSON.parse(read(notebooks[i]))
    assert.ok(notebook.cells.some(cell => cell.cell_type === 'code'), notebooks[i])
    const source = read(file)
    const html = renderMarkdown(source)
    assert.match(html, /<h1>/, file)
    assert.doesNotMatch(html, /katex-error|#cc0000/i, `${file} 含未能渲染的公式`)
    if (source.includes('$$')) assert.ok(html.includes('class="katex"'), file)

    const local = [...source.matchAll(/\]\(([^()\s]+\.md)\)/g)].map(([, target]) => {
      if (target === 'README.md') return '#/map'
      assert.ok(markdown.includes(target), `${file} 链接到不存在的 ${target}`)
      return '#/read/' + target.slice(0, 2)
    })
    const hrefs = [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map(([, href]) => href)
    assert.deepEqual(hrefs.filter(href => !href.startsWith('https://')), local, file)
  }
})

test('课程和实践指南的相对链接能打开，README 覆盖入门、项目与独立验收', () => {
  for (const file of ['README.md', 'docs/学习与环境准备.md', 'docs/项目实践.md', 'web/lessons/README.md', 'mini_lm/README.md','mini_lm/从一个字到两个字.md']) {
    const url = new URL('../' + file, import.meta.url)
    const source = readFileSync(url, 'utf8')
    assert.doesNotMatch(source, /handrolled-llm/)
    for (const [,href] of source.matchAll(/\]\(([^()\s]+)\)/g)) {
      if (!href.startsWith('https:')) assert.ok(statSync(new URL(href,url)), file + ' ' + href)
    }
    if (file === 'README.md') {
      for (const page of ['#/start','#/project/1','#/project/2','#/project/3','#/model','#/model/exam','build-llm-offline.zip']) {
        assert.ok(source.includes('https://yuanyuanma03.github.io/build-llm/' + page + ')'))
      }
    }
  }
})
