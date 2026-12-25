// 只在构建端下载 NumPy。网站按需载入同一份文件，离线课堂把它内嵌。
import {createRequire} from 'node:module'
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'

const require = createRequire(import.meta.url)
const {version} = require('pyodide/package.json')
const numpy = require('pyodide/pyodide-lock.json').packages.numpy
const dir = 'web/gpt/runtime'
mkdirSync(dir,{recursive:true})
const wheel = dir + '/' + numpy.file_name
const hash = data => createHash('sha256').update(data).digest('hex')
if (!existsSync(wheel) || hash(readFileSync(wheel)) !== numpy.sha256) {
  const url = `https://cdn.jsdelivr.net/pyodide/v${version}/full/${numpy.file_name}`
  const data = execFileSync('curl',['-fsSL','--max-time','120','--retry','3',url],{maxBuffer:16*1024**2})
  if (hash(data)!==numpy.sha256) throw Error('NumPy 与 pyodide-lock.json 的校验值不一致')
  writeFileSync(wheel,data)
}

const files = ['pyodide.mjs','pyodide.asm.mjs','pyodide.asm.wasm','python_stdlib.zip','pyodide-lock.json']
const pack = Object.fromEntries(files.map(name => [name,readFileSync(require.resolve('pyodide/'+name),'base64')]))
pack[numpy.file_name] = readFileSync(wheel,'base64')
const encoded = gzipSync(JSON.stringify(pack),{level:6})
writeFileSync(dir+'/numpy.bin', encoded)
console.log(`GPT 实验环境 · Pyodide ${version} + NumPy ${numpy.version} · ${(encoded.length/1048576).toFixed(1)} MiB`)
