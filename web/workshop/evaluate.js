// 先载入依赖，避免上一关粘贴的同名函数替本关作答。
export function assemble(source, fn, helpers = '') {
  if (!helpers) return source
  const clear = helpers.includes(fn) ? `if '${fn}' in globals(): del ${fn}\n` : ''
  return helpers + '\n\n' + clear + source
}

// 与浏览器 Worker 共用。只传参数给学生函数，期望值由页面独立比对。
export function executePython(mp, code, fn, inputs) {
  mp.runPython('import math')
  mp.runPython(code)
  mp.runPython('import json as _json')
  const results = []
  for (const args of inputs) {
    try {
      mp.globals.set('_args_json', JSON.stringify(args))
      mp.runPython(`_actual_json = _json.dumps(${fn}(*_json.loads(_args_json)))`)
      results.push({actual: JSON.parse(mp.globals.get('_actual_json'))})
    } catch (e) {
      results.push({error: e instanceof SyntaxError ? '返回值无法表示为有限数字、文本或列表。检查除零和溢出。' : e.message})
    }
  }
  return results
}

export function matches(actual, expected) {
  if (Array.isArray(expected)) return Array.isArray(actual) && actual.length === expected.length &&
    expected.every((x, i) => matches(actual[i], x))
  if (typeof expected === 'number') return Number.isFinite(actual) && Math.abs(actual - expected) <= 1e-5
  return actual === expected
}

export function explainError(msg, offset = 0) {
  const tips = {
    IndentationError:'检查缩进。函数体和循环体通常缩进 4 个空格。',
    SyntaxError:'检查冒号、括号和英文符号。把待填的空白换成表达式。',
    NameError:'这个名字还没有定义。检查拼写、大小写和函数名。',
    IndexError:'下标从 0 开始。长度为 n 的列表，最后一个元素的下标是 n − 1。',
    ZeroDivisionError:'分母变成了 0。先用 print 打印分母，看看是哪组输入触发的。',
    TypeError:'检查函数参数的个数、类型，以及返回的是单个数字还是列表。',
    OverflowError:'数字太大。检查指数的输入，试试先减去最大值。',
    ImportError:'这里使用轻量版 Python，已提供 math。NumPy 示例请在 Notebook 运行。',
    ValueError:'检查输入的取值范围。例如，对数的输入必须大于 0。'
  }
  const name = Object.keys(tips).find(n => msg.includes(n))
  const line = Number([...msg.matchAll(/line (\d+)/g)].at(-1)?.[1])
  const where = line > offset ? '第 ' + (line - offset) + ' 行' : line ? '辅助函数第 ' + line + ' 行' : ''
  const brief = msg.trim().split('\n').at(-1).slice(0,250)
  return [where, tips[name], brief].filter(Boolean).join(' · ')
}
