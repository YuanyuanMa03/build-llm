// 在一次性 Worker 内装载构建时校验过的运行时。即使从单 HTML 打开也不请求 CDN。
self.onmessage = async ({data:{packed,program,task}}) => {
  let output = ''
  const log = s => { if (output.length<3000) output += s.slice(0,3000) + '\n' }
  try {
    const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
    const files = await new Response(stream).json()
    function bytes(name) {
      if (!Object.hasOwn(files,name)) throw Error('缺少资源 ' + name)
      const s = files[name]
      return Uint8Array.fromBase64 ? Uint8Array.fromBase64(s) : Uint8Array.from(atob(s),c=>c.charCodeAt(0))
    }
    function load(name) {
      const url = URL.createObjectURL(new Blob([bytes(name)],{type:'text/javascript'}))
      return import /* webpackIgnore: true */ (url)
    }
    // Emscripten 和 Pyodide 用 fetch 请求 wasm、标准库和 wheel。只在内存中查表。
    self.fetch = async path => {
      const name = String(path.url ?? path).split('/').at(-1)
      const type = name.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream'
      return new Response(bytes(name),{headers:{'Content-Type':type}})
    }
    const {loadPyodide} = await load('pyodide.mjs')
    const {default:createPyodideModule} = await load('pyodide.asm.mjs')
    const py = await loadPyodide({
      indexURL:'https://runtime.invalid/', packageBaseUrl:'https://runtime.invalid/',
      lockFileContents:new TextDecoder().decode(bytes('pyodide-lock.json')),
      createPyodideModule,packages:['numpy']
    })
    py.setStdout({batched:log})
    py.setStderr({batched:log})
    py.globals.set('_task',JSON.stringify(task))
    const result = JSON.parse(py.runPython(program))
    self.postMessage({result,output})
  } catch (err) {
    self.postMessage({error:String(err.message || err).slice(-1800),output})
  }
}
