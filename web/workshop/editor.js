import {escape, icon} from '../ui.js'
import {assemble, matches, explainError} from './evaluate.js'
import license from './MicroPython-LICENSE.txt?raw'

export function download(name, source) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([source], {type:'text/plain;charset=utf-8'}))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 5000)
}

const format = v => Array.isArray(v) ? '[' + v.map(format).join(', ') + ']'
  : typeof v === 'number' ? String(Number(v.toPrecision(7)))
  : v === null ? 'None' : JSON.stringify(v)
const display = v => escape(format(v)?.slice(0,450) ?? '没有返回值')

export function editor(root, task, {draft, passed, onChange, onPass, filename, primer = false, helpers = '', onFail}) {
  const {fn,goal,starter,solution,cases,hint} = task
  const first = cases[0]
  const program = source => assemble(source,fn,helpers)
  const offset = program('').split('\n').length - 1
  const feedback = error => explainError(error,offset)
  root.innerHTML = `<div class="coding">
    <div class="brief">
      <h2>${icon('CodeXml',24)} ${primer ? '改一行，跑一次' : '实现 ' + escape(fn)}</h2>
      <p>${escape(goal)}</p>
      <div class="io"><small>调用示例</small><code>${escape(fn)}(${first.args.map(display).join(', ')})</code>
        <small>应该返回</small><code>${display(first.expected)}</code></div>
      ${task.guide ? `<details><summary>${solution ? '逐行读懂起始代码' : '把任务拆成几步'}</summary>${task.guide.map(text => `<p>${escape(text)}</p>`).join('')}</details>` : ''}
      <details><summary>${icon('Lightbulb',17)} 给我一点提示</summary><p>${escape(hint)}</p></details>
      ${solution ? `<details class="solution" ${passed ? '' : 'hidden'}><summary>对照参考实现</summary>
        <p>想想你的代码和它在哪一步不同，再关上这里自己写一遍。</p>
        <pre>${escape(solution)}</pre>
      </details>` : ''}
      <details><summary>第一次用 Python？</summary><p>def 用来定义函数，括号里写输入的名字。缩进表示哪些行属于同一段。# 后面是注释，return 会把结果交回调用者。可在函数里加 print 打印中间量。</p>
        <a href="#/start">打开入门课 ${icon('ArrowRight',14)}</a></details>
    </div>
    <div class="machine">
      <div class="filebar"><b>${escape(filename)}</b>
        ${solution && !primer ? '<button class="text-button blank">只留函数头</button>' : ''}
        <button class="text-button restore">${icon('RotateCcw',14)} 重置</button>
        <button class="text-button export">${icon('Download',14)} 下载</button>
      </div>
      <div class="editing"><pre aria-hidden="true"></pre>
        <textarea autocorrect="off" autocapitalize="off" spellcheck="false" wrap="off" maxlength="16000"
          aria-label="Python 代码" rows="${Math.min(25,Math.max(task.rows || 7,starter.split('\n').length+2))}"></textarea></div>
      <div class="runbar"><small>MicroPython · 已导入 math</small>
        <button class="primary run">${icon('Play',16)} 运行测试</button></div>
      <div class="report" role="status"></div>
      <details class="custom"><summary>自己换一组输入</summary>
        <label>实参列表（JSON）<input type="text" value="${escape(JSON.stringify(first.args))}"></label>
        <button class="text-button">运行这一组 ${icon('Play',13)}</button>
        <div role="status"></div>
      </details>
    </div></div>
    <details class="license"><summary>运行环境与开源许可</summary><p>本地运行 MicroPython，限时 5 秒，不支持 NumPy。下载到本机后请先阅读代码，再交给 Python 运行。</p><pre>${escape(license)}</pre></details>`
  const find = s => root.querySelector(s)
  const area = find('textarea'), report = find('.report'), run = find('.run')
  const numbers = find('.editing pre')
  const custom = find('.custom button')
  const ownReport = find('.custom div')
  let revision = 0
  area.value = draft ?? starter
  function lineNumbers() {
    numbers.textContent = area.value.split('\n').map((_, i) => i+1).join('\n')
    numbers.scrollTop = area.scrollTop
  }
  lineNumbers()
  area.onscroll = () => { numbers.scrollTop = area.scrollTop }
  area.oninput = () => {
    revision++
    lineNumbers()
    report.textContent = '代码有改动，请重新测试。'
    ownReport.textContent = ''
    onChange(area.value)
  }
  area.onkeydown = e => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); run.click(); return }
    if (e.key !== 'Enter' || e.isComposing) return
    const prev = area.value.slice(0, area.selectionStart).split('\n').at(-1)
    const indent = prev.match(/^ */)[0] + (prev.trimEnd().endsWith(':') ? '    ' : '')
    if (indent) {
      e.preventDefault()
      area.setRangeText('\n' + indent,area.selectionStart,area.selectionEnd,'end')
      area.oninput()
    }
  }
  let undo
  const blank = find('.blank')
  if (blank) blank.onclick = () => {
    if (area.value === starter.split('\n')[0] + '\n    ') return
    undo = area.value
    area.value = starter.split('\n')[0] + '\n    '
    find('.restore').innerHTML = icon('RotateCcw',14) + ' 撤销'
    find('.solution').hidden = true
    area.oninput()
    area.focus()
  }
  find('.restore').onclick = e => {
    const button = e.currentTarget
    const reset = undo === undefined
    if (reset) { undo = area.value; area.value = starter }
    else { area.value = undo; undo = undefined }
    button.innerHTML = icon('RotateCcw',14) + (reset ? ' 撤销重置' : ' 重置')
    area.oninput()
  }
  find('.export').onclick = () => download(filename, 'import math\n\n' + program(area.value) + '\n\nprint(' + fn + '(' + first.args.map(v => JSON.stringify(v)).join(', ') + '))\n')
  if (passed) report.textContent = '这版代码已通过全部测试。'
  async function execute(single) {
    const target = single ? ownReport : report
    let inputs = cases.map(c => c.args)
    if (single) {
      try {
        const args = JSON.parse(find('.custom input').value)
        if (!Array.isArray(args)) throw new Error()
        inputs = [args]
      } catch { target.textContent = '请按示例填写数组，用英文方括号和双引号。'; return }
    }
    const version = revision
    run.disabled = custom.disabled = true
    target.textContent = '在浏览器中运行 Python…'
    try {
      const {runPython} = await import('./runner.js')
      const {results, error, output} = await runPython(program(area.value), fn, inputs)
      if (version !== revision || !root.isConnected) return
      const logs = output ? `<pre>${escape(output)}</pre>` : ''
      if (!single && solution) find('.solution').hidden = false
      if (error) {
        if (!single) onFail?.()
        target.innerHTML = `<p>${escape(feedback(error))}</p>${logs}`
        return
      }
      if (single) {
        const {error,actual} = results[0]
        target.innerHTML = `<pre>${error ? escape(feedback(error)) : '返回 ' + display(actual)}</pre>${logs}`
        return
      }
      let count = 0
      const rows = cases.map(({label, args, expected}, i) => {
        const {actual, error} = results[i]
        const ok = !error && matches(actual, expected)
        if (ok) count++
        return `<details ${ok ? '' : 'open'}><summary class="${ok ? 'ok' : 'miss'}">
          ${icon(ok ? 'CircleCheck':'CircleAlert',17)} ${escape(label)}</summary>
          <code>${escape(fn)}(${args.map(display).join(', ')})</code>
          <p>预期 ${display(expected)}<br>${error ? escape(feedback(error)) : '实际 ' + display(actual)}</p></details>`
      }).join('')
      const all = count === cases.length
      target.innerHTML = `<b>通过 ${count} / ${cases.length} 个测试</b>${rows}${logs}`
      if (all) onPass(area.value)
      else onFail?.()
    } catch (e) {
      target.textContent = '运行环境加载失败，请刷新重试。' + e.message
    } finally {
      run.disabled = custom.disabled = false
    }
  }
  run.onclick = () => execute(false)
  custom.onclick = () => execute(true)
}
