import {runtime, wasm} from 'virtual:micropython'
import worker from './worker.js?raw'
import {executePython} from './evaluate.js'

// 每次运行用一个新 Worker。无同源权限的 iframe 使 Python 的 JS 接口接触不到站点存储。
// iframe 不接受学生输入拼成的 HTML，源码和参数仅通过结构化消息传递。
const frameHTML = `<!doctype html><meta http-equiv="Content-Security-Policy"
 content="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob: data:; worker-src data:; connect-src data:">
<script>
onmessage = event => {
  if (event.source !== parent) return
  const port = event.ports[0]
  const worker = new Worker('data:text/javascript;charset=utf-8,' + encodeURIComponent(event.data.source), {type:'module'})
  worker.onerror = e => port.postMessage({error:'未能启动 Python。' + (e.message || '请检查浏览器能否运行 WebAssembly。')})
  worker.onmessage = event => port.postMessage(event.data)
  worker.postMessage(event.data.task)
}
<\/script>`

export function runPython(code, fn, inputs) {
  return new Promise(resolve => {
    const frame = document.createElement('iframe')
    frame.hidden = true
    frame.sandbox = 'allow-scripts'
    const {port1, port2} = new MessageChannel()
    function finish(result) {
      clearTimeout(timer)
      port1.close()
      frame.remove()
      resolve(result)
    }
    const timer = setTimeout(() => finish({error:'运行超过 5 秒，已停止。检查循环条件和递归出口。'}), 5000)
    port1.onmessage = event => finish(event.data)
    frame.onload = () => {
      const interpreter = new TextDecoder().decode(Uint8Array.from(atob(runtime), c => c.charCodeAt(0)))
      const source = `${interpreter};\nconst executePython = (${executePython.toString()});\n${worker}`
      frame.contentWindow.postMessage({source,task:{code,fn,inputs,url:wasm}}, '*', [port2])
    }
    frame.srcdoc = frameHTML
    document.body.append(frame)
  })
}
