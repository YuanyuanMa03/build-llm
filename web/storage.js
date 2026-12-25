import {course} from './course.js'

// 沿用改名前的存储键，保留老用户的笔记、收藏和实验记录。
// 课号、实验、笔记分键写入，滑动滑块不会覆盖另一个标签页刚写的笔记。
const prefix = 'handrolled-llm:v1:'
const key = (field, id) => prefix + (id ? id + ':' : '') + field
const fields = ['note', 'lab', 'quiz', 'star', 'state', 'stage', 'predict', 'calculate', 'program', 'draft']
const workField = id => 'work:' + id
// 独立于可编辑的内存记录，记住本页最后读到或成功写入的版本。
const modelVersions = new WeakMap()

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
    if (!Number.isInteger(record.stage) || record.stage < 0 || record.stage > 4) record.stage = 0
    if (typeof record.draft !== 'string') record.draft = undefined
    // 旧存档只有布尔标记。新标记绑定实际通过的代码，null 表示从未编辑过。
    record.program = record.program === true || record.program?.draft === (record.draft ?? null)
    for (const flag of ['lab','quiz','star','predict','calculate']) record[flag] = record[flag] === true
    record.savedNote = record.note = noteText(record.note)
    records[lesson.id] = record
  }
  // 入门课和每个项目各写一个键，尚未单独保存的项目仍可从旧存档恢复。
  const legacy = read('work')
  function codeRecord(id) {
    const value = read(workField(id)) ?? (id === 'primer' ? legacy?.primer : legacy?.projects?.[id])
    return {
      draft:typeof value?.draft === 'string' ? value.draft : undefined,
      dependencies:typeof value?.dependencies === 'string' ? value.dependencies : '',
      passed:value?.passed === true,
    }
  }
  const projects = [0,1,2].map(codeRecord)
  const models = Array.from({length:9},(_,i) => {
    const record = codeRecord('model-' + i)
    modelVersions.set(record,JSON.stringify(record))
    return record
  })
  return {records, work:{primer:codeRecord('primer'),projects,models}, last: course.some(l => l.id === last) ? last : 1, theme: read('theme') === 'dark' ? 'dark' : 'light'}
}

export function writeField(storage, store, field, id) {
  if (field === 'work') {
    const record = id === 'primer' ? store.work.primer
      : /^model-[0-8]$/.test(id) ? store.work.models[Number(id.at(-1))] : store.work.projects[id]
    if (!record) return false
    const storageKey = key(workField(id))
    // 另一页已修改此项目时，旧测试结果不能把整份草稿写回去。
    if (modelVersions.has(record)) {
      const latest = decode(storage.getItem(storageKey)) ?? {dependencies:'',passed:false}
      if (JSON.stringify(latest) !== modelVersions.get(record)) return false
    } else if (record.passed) {
      const latest = decode(storage.getItem(storageKey))
      if (latest && latest.draft !== record.draft) return false
    }
    storage.setItem(storageKey, JSON.stringify(record))
    if (modelVersions.has(record)) modelVersions.set(record,JSON.stringify(record))
    return true
  }
  const record = id ? store.records[id] : store
  const storageKey = key(field, id)
  if (field === 'note') {
    // storage 事件可能还没送达，落盘前再比较一次。
    syncNote(record, storage.getItem(storageKey), true)
    if (record.conflict != null) return false
  }
  let value = record[field]
  if (field === 'program') {
    const draft = record.draft ?? null
    // 测试结束前另一页可能已经改稿，旧页也不能撤销新版的通过标记。
    if (decode(storage.getItem(key('draft', id))) !== draft) return false
    value = record.program === true ? {draft} : false
  }
  if (field === 'draft') {
    // 旧标签页未必知道别处已通过，不能依赖它再调用一次 writeField('program')。
    const passed = key('program', id)
    if (decode(storage.getItem(passed))) storage.setItem(passed, 'false')
  }
  storage.setItem(storageKey, JSON.stringify(value))
  if (field === 'note') record.savedNote = record.note
  return true
}
