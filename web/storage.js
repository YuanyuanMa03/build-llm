import {course} from './course.js'

// 课号、实验、笔记分键写入，滑动滑块不会覆盖另一个标签页刚写的笔记。
const prefix = 'handrolled-llm:v1:'
const key = (field, id) => prefix + (id ? id + ':' : '') + field
const fields = ['note', 'lab', 'quiz', 'star', 'state']

export const noteId = storageKey => course.find(l => key('note', l.id) === storageKey)?.id

function decode(value) {
  try { return JSON.parse(value) } catch { return null }
}

function noteText(value) {
  return typeof value === 'string' ? value : ''
}

// 笔记以最后读到的版本为准。编辑中的草稿和其他标签页的新版本分开保留。
export function syncNote(record, rawValue, editing = false) {
  const latest = noteText(decode(rawValue))
  if (latest === record.savedNote) {
    delete record.conflict
  } else if ((!editing && record.note === record.savedNote) || latest === record.note) {
    record.note = record.savedNote = latest
    delete record.conflict
  } else {
    record.conflict = latest
  }
}

export function restoreState(lesson, state) {
  if (!state) return
  for (const c of lesson.controls) {
    const n = state[c.key]
    if (!Number.isFinite(n)) return
    if (c.options && (!Number.isInteger(n) || n < 0 || n >= c.options.length)) return
    if (c.action && (!Number.isSafeInteger(n) || n < 0 || n > c.max)) return
    if (!c.options && !c.action) {
      const step = c.step ?? 1
      const ticks = (n - c.min) / step
      if (n < c.min || n > c.max || Math.abs(ticks - Math.round(ticks)) > 1e-9) return
      if (Number.isInteger(step) && Number.isInteger(c.min) && !Number.isInteger(n)) return
    }
  }
  return state
}

export function readStore(storage) {
  function read(field, id) {
    try { return decode(storage?.getItem(key(field, id))) } catch { return null }
  }
  const last = read('last')
  const records = {}
  for (const lesson of course) {
    const record = {}
    for (const field of fields) record[field] = read(field, lesson.id)
    record.state = restoreState(lesson, record.state)
    record.savedNote = record.note = noteText(record.note)
    records[lesson.id] = record
  }
  return {records, last: course.some(l => l.id === last) ? last : 1, theme: read('theme') === 'dark' ? 'dark' : 'light'}
}

export function writeField(storage, store, field, id) {
  const record = id ? store.records[id] : store
  const storageKey = key(field, id)
  if (field === 'note') {
    // storage 事件可能还没送达，落盘前再比较一次。
    syncNote(record, storage.getItem(storageKey), true)
    if (record.conflict != null) return false
  }
  storage.setItem(storageKey, JSON.stringify(record[field]))
  if (field === 'note') record.savedNote = record.note
  return true
}
