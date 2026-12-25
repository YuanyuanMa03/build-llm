import test from 'node:test'
import assert from 'node:assert/strict'
import {loadMicroPython} from '@micropython/micropython-webassembly-pyscript'
import {example} from '../web/workshop/playground.js'
import {projects, support} from '../web/workshop/projects.js'
import {executePython} from '../web/workshop/evaluate.js'

test('项目成品执行练习中的 Python，换输入后使用新的打分、训练和验证结果', async () => {
  const mp = await loadMicroPython()
  function preview(index, fields) {
    const {fn,solution} = projects[index]
    const {args,describe} = example(index,fields)
    const [result] = executePython(mp, solution + '\n' + support(index,{},[]), fn, [args])
    assert.equal(result.error,undefined)
    return describe(result.actual)
  }
  assert.match(preview(0,{taste:'1,1'}),/逛展 78.7%/)
  assert.match(preview(0,{taste:'2,-1'}),/最有可能去看电影/)
  assert.match(preview(0,{taste:'0,0'}),/平手/)
  assert.match(preview(1,{chat:'夜猫冲啊夜猫',seed:'夜',epochs:'4'}),/夜猫冲啊夜猫/)
  assert.match(preview(1,{chat:'夜猫冲啊夜猫',seed:'夜',epochs:'0'}),/夜夜夜夜夜夜/)
  assert.match(preview(2,{train:'冲啊冲',valid:'冲冲冲冲'}),/冲啊冲啊.*1.6267.*差于/)
  assert.match(preview(2,{train:'冲啊冲',valid:'冲啊冲啊'}),/冲啊冲啊.*0.2189.*优于/)
})

test('成品对词表之外的输入和过短的训练语料给出提示', () => {
  assert.throws(()=>example(1,{chat:'一起去',seed:'约'}),/编号/)
  assert.throws(()=>example(1,{chat:'约',seed:'约'}),/两个字/)
  assert.throws(()=>example(2,{train:'冲啊冲',valid:'加油！'}),/词表/)
})
