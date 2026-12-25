import {runtime, wasm} from 'virtual:micropython'
import worker from './worker.js?raw'
import {executePython} from './evaluate.js'
import {sandbox} from './sandbox.js'

export function runPython(code, fn, inputs) {
  const interpreter = new TextDecoder().decode(Uint8Array.from(atob(runtime), c => c.charCodeAt(0)))
  const source = `${interpreter};\nconst executePython = (${executePython.toString()});\n${worker}`
  return sandbox(source,{code,fn,inputs,url:wasm})
}
