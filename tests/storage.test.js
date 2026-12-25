import test from 'node:test'
import assert from 'node:assert/strict'
import {noteId, readStore, restoreState, syncNote, writeField} from '../web/storage.js'
import {course, defaults} from '../web/course.js'
import {softmax, percent} from '../web/lessons/softmax.js'

test('另一标签页移动滑块、切课或答题不会覆盖笔记与实验成绩', () => {
  const data = new Map()
  const storage = {getItem: key => data.get(key), setItem: (key, value) => data.set(key, value)}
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
