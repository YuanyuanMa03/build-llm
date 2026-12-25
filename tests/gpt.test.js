import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {course} from '../web/course.js'
import {project,sections,stages,key} from '../web/gpt/project.js'

const read = name => readFileSync('gpt/'+name,'utf8')
const starter = read('starter.py')
const solution = read('reference.py')
function storage() {
  const data = new Map()
  return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}
}

test('七关与讲义、13 个函数和课堂入口一致',()=>{
  const guide = read('README.md')
  const body = guide.split(/^## 合上讲义.*$/m)
  assert.equal(body.length,2)
  const lessons = body[0].split(/^## [1-7]　.*$/m)
  assert.equal(lessons.length,8)
  const names = text => Array.from(text.matchAll(/^def (\w+)\(/gm),m=>m[1])
  assert.equal(names(starter).length,13)
  const templates = sections(starter), implementation = sections(solution)
  stages.forEach((stage,i)=>{
    assert.ok(lessons[i+1].includes('**自测 '+(i+1)+'**'))
    assert.ok(lessons[i+1].includes('```python'))
    assert.ok(stage.lessons.every(n=>course[n-1].id===n))
    for (const name of names(templates[i])) {
      assert.ok(names(implementation[i]).includes(name))
      assert.ok(lessons[i+1].includes(name+'('))
    }
  })
  assert.ok(stages.some(stage=>stage.lessons.includes(23)))
})

test('分关验收只接入学生前面的草稿，空白验收独立保存',()=>{
  const store = storage()
  const book = project(store,starter)
  assert.equal(book.source('exam'),'')
  assert.match(book.source(1),/^import numpy as np\n\ndef vocab/)
  assert.doesNotMatch(book.source(1),/def init/)
  sections(solution).forEach((part,i)=>book.edit(i+1,part))
  assert.doesNotMatch(book.source(7),/NotImplementedError/)
  assert.equal(book.source('exam'),'')
  book.complete(7)
  book.edit('exam',solution)
  book.trained()
  assert.equal(book.state.trained,false)
  book.complete('exam')
  assert.equal(book.state.trained,false)
  book.trained()
  assert.ok(book.save())
  const after = project(store,starter)
  assert.equal(after.state.through,7)
  assert.equal(after.source('exam'),solution)
  after.edit(3,'')
  assert.equal(after.state.through,2)
  assert.ok(after.state.passed && after.state.trained)
  assert.equal(after.state.parts[2],'')
  assert.match(after.source(4),/def forward/)
  after.edit('exam','import numpy')
  assert.equal(after.state.passed,false)
  assert.equal(after.state.trained,false)
  assert.equal(after.state.through,2)
})

test('另一个标签页修改后不能静默覆盖，禁用存储时仍可导出',()=>{
  const store = storage()
  const a = project(store,starter), b = project(store,starter)
  a.edit(1,'# 我的第一关')
  assert.ok(a.save())
  b.edit(1,'# 另一个版本')
  assert.equal(b.save(),false)
  assert.match(project(store,starter).source(1),/我的第一关/)
  store.setItem(key,'{损坏')
  for (const s of [store,undefined]) {
    const c = project(s,starter)
    c.edit('exam','print(2)')
    assert.equal(c.save(),false)
    assert.equal(c.source('exam'),'print(2)')
  }
})
