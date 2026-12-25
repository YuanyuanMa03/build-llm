import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {course} from '../web/course.js'

const replays = JSON.parse(readFileSync(new URL('../web/replays.json', import.meta.url), 'utf8'))

test('每段 Python 回放与源码一致，有有效行号、变量变化和真实输出', () => {
  for (const {id, code} of course) {
    const {sha256, steps} = replays[id]
    assert.equal(sha256, createHash('sha256').update(code).digest('hex'),
      `第 ${id} 课源码已修改，请重新运行 python scripts/record.py`)
    const lines = code.split('\n')
    for (const step of steps) {
      assert.ok(lines[step.line - 1]?.trim())
      assert.ok(Object.keys(step.changes).length || step.output)
    }
    assert.ok(steps.some(s => s.output))
  }
  assert.match(replays[1].steps.at(-1).output, /0\.7214 0\.2654 0\.0132/)
  assert.equal(replays[24].steps.filter(step => step.output).length, 16)
})
