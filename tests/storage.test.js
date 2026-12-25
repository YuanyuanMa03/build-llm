import test from 'node:test'
import assert from 'node:assert/strict'
import {noteId, readStore, restoreState, syncNote, writeField} from '../web/storage.js'
import {course, defaults} from '../web/course.js'
import {softmax, percent} from '../web/lessons/softmax.js'

function memoryStorage() {
  const data = new Map()
  return {getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value)}
}

test('忽略旧版深色偏好，保留当前课程、笔记和代码草稿', () => {
  const storage = memoryStorage()
  storage.setItem('handrolled-llm:v1:last', '3')
  storage.setItem('handrolled-llm:v1:3:note', JSON.stringify('向量点积'))
  storage.setItem('handrolled-llm:v1:3:draft', JSON.stringify('def score(a, b): pass'))
  const before = readStore(storage)
  storage.setItem('handrolled-llm:v1:theme', JSON.stringify('dark'))
  const after = readStore(storage)
  assert.deepEqual(after, before)
  assert.equal(after.last, 3)
  assert.equal(after.records[3].note, '向量点积')
  assert.equal(after.records[3].draft, 'def score(a, b): pass')
})

test('入门课和三个项目在不同标签页交叉保存，草稿、依赖和成绩各自保留', () => {
  const storage = memoryStorage()
  const tabs = [0, 1, 2, 3].map(() => readStore(storage))
  for (const i of [0, 1, 2]) {
    const tab = tabs[i]
    tab.work.projects[i].draft = '项目代码 ' + i
    tab.work.projects[i].dependencies = '依赖 ' + i
    assert.ok(writeField(storage, tab, 'work', i))
  }
  tabs[3].work.primer.draft = '入门课代码'
  assert.ok(writeField(storage, tabs[3], 'work', 'primer'))
  tabs[0].work.projects[0].passed = true
  assert.ok(writeField(storage, tabs[0], 'work', 0))
  const {work} = readStore(storage)
  assert.deepEqual(work.primer, tabs[3].work.primer)
  assert.deepEqual(work.projects, tabs.slice(0, 3).map((tab, i) => tab.work.projects[i]))
})

test('旧项目存档按项回退，新版空草稿不会复活旧代码', () => {
  const storage = memoryStorage()
  const previous = {draft: '原来的代码', dependencies: '复用函数', passed: true}
  storage.setItem('handrolled-llm:v1:work', JSON.stringify({primer: previous, projects: [previous, previous]}))
  const tab = readStore(storage)
  assert.deepEqual(tab.work.projects[0], previous)
  tab.work.projects[0] = {...previous, draft: '', passed: false}
  assert.ok(writeField(storage, tab, 'work', 0))
  const {work} = readStore(storage)
  assert.deepEqual(work.projects[0], tab.work.projects[0])
  assert.deepEqual(work.projects[1], previous)
  assert.deepEqual(work.primer, previous)
})

test('同一项目旧测试晚返回，不回滚另一页的新草稿', () => {
  const storage = memoryStorage()
  const a = readStore(storage)
  a.work.projects[1].draft = '旧版'
  writeField(storage, a, 'work', 1)
  const b = readStore(storage)
  b.work.projects[1].draft = '新版'
  writeField(storage, b, 'work', 1)
  a.work.projects[1].passed = true
  assert.equal(writeField(storage, a, 'work', 1), false)
  assert.deepEqual(readStore(storage).work.projects[1], b.work.projects[1])
})

test('另一页改写草稿后，刷新不再沿用旧代码的通过标记', () => {
  const storage = memoryStorage()
  const a = readStore(storage), b = readStore(storage)
  a.records[1].draft = 'def f(): return 1'
  writeField(storage, a, 'draft', 1)
  a.records[1].program = true
  assert.ok(writeField(storage, a, 'program', 1))
  assert.equal(readStore(storage).records[1].program, true)

  // B 打开时还没通过，编辑器只写 draft，不会另写 program。
  b.records[1].draft = 'def f(): return 0'
  writeField(storage, b, 'draft', 1)
  const saved = readStore(storage).records[1]
  assert.equal(saved.draft, b.records[1].draft)
  assert.equal(saved.program, false)
})

test('旧草稿的测试晚返回时，不替新版标记通过，也不撤销新版的结果', () => {
  const storage = memoryStorage()
  const a = readStore(storage)
  a.records[2].draft = 'def first(): pass'
  writeField(storage, a, 'draft', 2)
  const b = readStore(storage)
  b.records[2].draft = 'def second(): pass'
  writeField(storage, b, 'draft', 2)
  a.records[2].program = true
  assert.equal(writeField(storage, a, 'program', 2), false)
  assert.equal(readStore(storage).records[2].program, false)
  b.records[2].program = true
  assert.ok(writeField(storage, b, 'program', 2))
  a.records[2].program = false
  assert.equal(writeField(storage, a, 'program', 2), false)
  const saved = readStore(storage).records[2]
  assert.equal(saved.draft, b.records[2].draft)
  assert.equal(saved.program, true)
})

test('未编辑时也能保存通过和撤销，通过标记区分初始代码和空草稿', () => {
  const storage = memoryStorage()
  const tab = readStore(storage)
  for (const value of [true, false, true]) {
    tab.records[3].program = value
    assert.ok(writeField(storage, tab, 'program', 3))
    assert.equal(readStore(storage).records[3].program, value)
  }
  const other = readStore(storage)
  other.records[3].draft = ''
  writeField(storage, other, 'draft', 3)
  assert.equal(writeField(storage, tab, 'program', 3), false)
  assert.equal(readStore(storage).records[3].program, false)
})

test('比对后若恰好发生跨页写入，读取时仍须核对实际通过的代码', () => {
  const storage = memoryStorage()
  const tab = readStore(storage)
  tab.records[1].draft = '已测试'
  writeField(storage, tab, 'draft', 1)
  tab.records[1].program = true
  writeField(storage, tab, 'program', 1)
  // 模拟两页的草稿和通过标记交错落盘，最终来自不同的代码版本。
  storage.setItem('handrolled-llm:v1:1:draft', JSON.stringify('未测试'))
  const record = readStore(storage).records[1]
  assert.equal(record.draft, '未测试')
  assert.equal(record.program, false)
})

test('旧版布尔通过标记可读取，换代码后失效', () => {
  const storage = memoryStorage()
  storage.setItem('handrolled-llm:v1:4:draft', JSON.stringify('old'))
  storage.setItem('handrolled-llm:v1:4:program', 'true')
  const tab = readStore(storage)
  assert.equal(tab.records[4].program, true)
  tab.records[4].draft = 'new'
  writeField(storage, tab, 'draft', 4)
  assert.equal(readStore(storage).records[4].program, false)
})

test('另一标签页移动滑块、切课或答题不会覆盖笔记与实验成绩', () => {
  const storage = memoryStorage()
  const a = readStore(storage), b = readStore(storage)
  a.records[1].note = '权重除以权重之和'
  a.records[1].lab = true
  writeField(storage, a, 'note', 1)
  writeField(storage, a, 'lab', 1)
  b.records[1].state = defaults(course[0])
  b.records[1].quiz = true
  b.last = 3
  writeField(storage, b, 'state', 1)
  writeField(storage, b, 'quiz', 1)
  writeField(storage, b, 'last')
  const saved = readStore(storage)
  assert.equal(saved.last, 3)
  assert.equal(saved.records[1].note, a.records[1].note)
  assert.ok(saved.records[1].lab && saved.records[1].quiz)
  assert.deepEqual(saved.records[1].state, b.records[1].state)
})

test('损坏或不匹配的进度不会使实验无法启动', () => {
  assert.equal(readStore({getItem: () => '{'}).last, 1)
  for (const lesson of course) {
    const initial = defaults(lesson)
    assert.deepEqual(restoreState(lesson, initial), initial)
    assert.equal(restoreState(lesson, {oops: 1}), undefined)
    assert.equal(restoreState(lesson, {...initial, [lesson.controls[0].key]: 1e20}), undefined)
  }
})

test('滑块存档必须落在有效刻度，包含小数步长', () => {
  assert.equal(restoreState(course[15], {k: 1.5}), undefined)
  assert.equal(restoreState(course[15], {k: 1.00000000001}), undefined)
  assert.equal(restoreState(course[14], {t: 0.15}), undefined)
  assert.deepEqual(restoreState(course[14], {t: 0.3}), {t: 0.3})
})

test('旧标签页写同一课时保留两版内容，明确选择后才能覆盖', () => {
  const data = new Map()
  const storage = {getItem: key => data.get(key), setItem: (key, value) => data.set(key, value)}
  const a = readStore(storage), b = readStore(storage)
  const note = b.records[4]
  a.records[4].note = '新笔记'
  assert.ok(writeField(storage, a, 'note', 4))
  const [key] = data.keys()
  assert.equal(noteId(key), 4)
  assert.equal(noteId(null), undefined)

  // 写入比 storage 事件更早，依然不丢字。
  note.note = '旧页草稿'
  assert.equal(writeField(storage, b, 'note', 4), false)
  assert.equal(note.conflict, '新笔记')
  assert.equal(readStore(storage).records[4].note, '新笔记')
  a.records[4].note = ''
  writeField(storage, a, 'note', 4)
  syncNote(note, storage.getItem(key))
  assert.equal(note.note, '旧页草稿')
  assert.equal(note.conflict, undefined) // 远端已恢复到原始空白版本
  a.records[4].note = '另一版'
  writeField(storage, a, 'note', 4)
  syncNote(note, storage.getItem(key))
  assert.equal(note.conflict, '另一版')
  note.savedNote = note.conflict
  assert.ok(writeField(storage, b, 'note', 4))
  assert.equal(readStore(storage).records[4].note, '旧页草稿')

  // 没在编辑的标签页直接同步，删除也能同步。
  syncNote(a.records[4], storage.getItem(key))
  assert.equal(a.records[4].note, '旧页草稿')
  note.note = ''
  assert.ok(writeField(storage, b, 'note', 4))
  syncNote(a.records[4], storage.getItem(key), true)
  assert.equal(a.records[4].conflict, '')
  syncNote(a.records[4], storage.getItem(key))
  assert.equal(a.records[4].note, '')
})

test('百分比保留极小正概率和必然事件之间的区别', () => {
  assert.deepEqual(softmax([6,-3,-3]).map(percent), ['>99.9%','<0.1%','<0.1%'])
  assert.equal(percent(1), '100.0%')
  assert.equal(percent(0), '0.0%')
})
