import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// 用同一份本地解释器支持 dev、子目录部署与离线包。隔离的 Worker 无需访问 CDN。
function pythonRuntime() {
  const resolve = createRequire(import.meta.url).resolve
  const id = 'virtual:micropython'
  return {
    name: 'micropython',
    resolveId(name) { if (name === id) return '\0' + id },
    load(name) {
      if (name !== '\0' + id) return
      const encode = ext => readFileSync(resolve('@micropython/micropython-webassembly-pyscript/micropython.' + ext), 'base64')
      return `export const runtime = "${encode('mjs')}"
              export const wasm = "data:application/wasm;base64,${encode('wasm')}"`
    },
  }
}

// 网站按需加载讲义，离线包则一起带走讲义、公式字体和 Notebook。
export default defineConfig(({ mode }) => {
  const offline = mode === 'offline'
  return {
    build: {
      outDir: offline ? 'offline' : 'dist',
      license: {fileName: 'THIRD_PARTY.md'},
    },
    plugins: [pythonRuntime(), offline && viteSingleFile({outputFileName: 'Build-LLM.html'})],
  }
})
