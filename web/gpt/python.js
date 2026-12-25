import {sandbox} from '../workshop/sandbox.js'
import worker from './worker.js?raw'
import url from './runtime/numpy.bin?url'

let packed
export async function runNumPy(program,task,signal) {
  if (!packed) {
    const response = await fetch(url,{signal})
    if (!response.ok) throw Error('无法载入 NumPy，请刷新或下载完整离线包。')
    packed = await response.arrayBuffer()
  }
  return sandbox(worker,{program,task,packed},60,signal)
}
