// 每次运行使用新 Worker。无同源权限的 iframe 使 Python 无法接触站点存储。
// 源码和参数只通过消息传递，沙盒不访问外网。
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

export function sandbox(source,task,seconds=5,signal) {
  return new Promise(resolve=>{
    const frame = document.createElement('iframe')
    frame.hidden = true
    frame.sandbox = 'allow-scripts'
    const {port1,port2} = new MessageChannel()
    const cancel = () => finish({error:'已停止本次运行。'})
    function finish(result) {
      clearTimeout(timer)
      signal?.removeEventListener('abort',cancel)
      port1.close()
      frame.remove()
      resolve(result)
    }
    const timer = setTimeout(() => finish({error:`运行超过 ${seconds} 秒，已停止。检查循环条件和递归出口。`}),seconds*1000)
    if (signal?.aborted) return cancel()
    signal?.addEventListener('abort',cancel,{once:true})
    port1.onmessage = event => finish(event.data)
    frame.onload = () => frame.contentWindow?.postMessage({source,task},'*',[port2])
    frame.srcdoc = frameHTML
    document.body.append(frame)
  })
}
