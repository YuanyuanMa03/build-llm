import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {loadMicroPython} from '@micropython/micropython-webassembly-pyscript'
import {readStore,writeField} from '../web/storage.js'
import {assemble,executePython,matches} from '../web/workshop/evaluate.js'
import {demoInputs,dependencies,exam,examCases,modelStages,modelState,expectedModel,teamText,trainTrace} from '../web/workshop/model.js'

const src = readFileSync(new URL('../mini_lm/reference.py',import.meta.url),'utf8').split('\nif __name__')[0].trim()
const functions = src.slice(src.indexOf('def vocab')).split(/\n+(?=def )/)
const codeFor = fn => functions.find(s => s.startsWith('def ' + fn + '('))
async function grade(code,fn,cases) {
  const mp = await loadMicroPython({heapsize:2**21})
  const results = executePython(mp,code,fn,cases.map(c=>c.args))
  return results.map(({actual,error},i) => matches(actual,cases[i].expected) ? null :
    [fn,cases[i].label,error ?? actual,cases[i].expected]).filter(Boolean)
}

test('分八步只调用本人的函数，源代码改动会让依赖它的步骤重新待测',async () => {
  const records = readStore(null).work.models
  assert.equal(modelState(7,records).missing,0)
  assert.deepEqual(dependencies(7),[0,1,2,3,4,5,6])
  for (const t of modelStages) {
    const {missing,helpers} = modelState(t.index,records)
    assert.equal(missing,undefined)
    assert.equal(t.solution,undefined)
    const withHelpers = code => assemble(code,t.fn,helpers)
    assert.ok((await grade(withHelpers(t.starter),t.fn,t.cases)).length)
    const draft = codeFor(t.fn)
    assert.deepEqual(await grade(withHelpers(draft),t.fn,t.cases),[])
    records[t.index] = {draft,dependencies:helpers,passed:true}
    assert.equal(modelState(t.index,records).passed,true)
  }
  records[2].draft += '\n# 重新计算'
  assert.equal(modelState(3,records).passed,false)
  assert.equal(modelState(7,records).missing,3)
  assert.equal(modelState(5,records).passed,true)
  assert.equal(records[7].draft,codeFor('model'))
})

test('前一步粘贴过全套函数，当前步也必须亲自完成',async () => {
  const {starter,fn,cases} = modelStages[1]
  for (const incomplete of [starter,'# 还没定义函数',starter.replace('pass','return []')]) {
    assert.equal((await grade(assemble(incomplete,fn,src),fn,cases)).length > 0,true)
  }
  assert.deepEqual(await grade(assemble(codeFor(fn),fn,src),fn,cases),[])
})

test('一字模型的对照题从不同队名开始，读到「猫」后的续写相同',async () => {
  const inputs = demoInputs(teamText,'夜猫跑了！','夜',4)
  const mp = await loadMicroPython({heapsize:2**21})
  const result = executePython(mp,src,'model',inputs)
  assert.deepEqual(result.map(row=>row.actual[0]),['夜猫跑了！','橘猫跑了！'])
  assert.deepEqual(demoInputs('夜猫赢夜','夜猫','夜',2),[['夜猫赢夜','夜猫','夜',4,2,.5]])
})

test('一字模型阶段验收从空白开始，换词表、验证集和学习率，能发现误用验证数据',async () => {
  const {work:{models}} = readStore(null)
  assert.equal(exam.starter,'')
  assert.equal(exam.solution,undefined)
  assert.deepEqual(modelState(exam.index,models),{helpers:'',missing:undefined,passed:false})
  const cases = examCases()
  assert.ok(cases.at(-1).args[0].length===6 && new Set(cases.at(-1).args[0]).size===3)
  assert.deepEqual(await grade(src,exam.fn,cases),[])
  const leaked = src.replace('table = fit(text, chars','table = fit(text + valid, chars')
  const failures = await grade(leaked,exam.fn,cases)
  assert.ok(failures.some(([,label])=>label===cases[1].label))
})

test('慢放显示每个时间点的真实分数，换验证集时续写和概率不变',() => {
  const {history,table} = trainTrace('冲啊冲',1,.5)
  assert.deepEqual(history.map(h=>h.before),[[0,0],[0,0]])
  assert.deepEqual(table,[[-.25,.25],[.25,-.25]])
  const repeated = trainTrace('冲冲啊',1,.5).history
  assert.deepEqual(repeated[0].after,repeated[1].before)
  const [out,loss,p] = expectedModel('冲啊冲','冲啊冲啊','冲',3,4,.5)
  const changed = expectedModel('冲啊冲','冲冲冲冲','冲',3,4,.5)
  assert.equal(out,'冲啊冲啊')
  assert.equal(out,changed[0])
  assert.deepEqual(p,changed[2])
  assert.ok(loss < Math.LN2 && changed[1] > Math.LN2)
})

test('分步项目与阶段验收分开存档，旧标签页的通过结果不会覆盖新稿',() => {
  const map = new Map()
  const storage = {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}
  const store = readStore(storage)
  for (const [i,entry] of store.work.models.entries()) {
    entry.draft = '草稿'+i
    assert.ok(writeField(storage,store,'work','model-'+i))
  }
  const newer = readStore(storage)
  assert.deepEqual(newer.work,store.work)
  newer.work.models[8].draft = '另一版'
  writeField(storage,newer,'work','model-8')
  store.work.models[8].passed = true
  assert.equal(writeField(storage,store,'work','model-8'),false)
  store.work.models[8].passed = false
  assert.equal(writeField(storage,store,'work','model-8'),false)
  newer.work.models[7].dependencies = '修改过的依赖'
  assert.ok(writeField(storage,newer,'work','model-7'))
  store.work.models[7].passed = true
  assert.equal(writeField(storage,store,'work','model-7'),false)
  assert.deepEqual(readStore(storage).work,newer.work)
})
