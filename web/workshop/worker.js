// 此模块作为源码装入隔离的 Worker，由 runner.js 注入 MicroPython 和评测函数。
self.onmessage = async event => {
  const {code, fn, inputs, url} = event.data
  let output = ''
  const log = text => { if (output.length < 2400) output += text.slice(0, 2400) + '\n' }
  try {
    const mp = await loadMicroPython({url, stdout:log, stderr:log, heapsize: 2 ** 21})
    const results = executePython(mp, code, fn, inputs)
    self.postMessage({results, output})
  } catch (e) {
    self.postMessage({error:e.message, output})
  }
}
