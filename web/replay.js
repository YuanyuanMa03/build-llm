import replays from './replays.json'
import {escape, icon, $} from './ui.js'
import {highlight} from './highlight.js'

export function snippet(code) {
  const lines = code.split('\n').map((s, i) =>
    `<span class="code-line" data-line="${i + 1}">${highlight(s)}</span>`)
  return `<div class="snippet">
    <div class="code-title"><span>Python · 固定示例</span><button class="text-button" id="copy">${icon('Copy',15)} 复制</button></div>
    <pre><code id="snippet">${lines.join('\n')}</code></pre>
    <div class="playback">
      <div class="transport">
        <button id="previous" class="text-button" hidden>${icon('ChevronLeft',16)} 上一步</button>
        <button id="step" class="text-button"></button>
        <button id="output" class="text-button">看输出 ${icon('ChevronsRight',16)}</button>
        <span id="position"></span>
      </div>
      <div id="inspector" aria-live="polite" hidden></div>
    </div>
  </div>`
}

export function mountReplay(id) {
  const {steps} = replays[id]
  const back = $('#previous'), step = $('#step'), view = $('#inspector')
  const output = $('#output')
  let cursor = -1
  function show(n) {
    cursor = n
    const current = steps[n]
    const end = n === steps.length - 1
    back.hidden = n < 0
    back.disabled = n === 0
    step.innerHTML = n < 0 ? icon('Play',16) + ' 逐步回放'
      : end ? icon('RotateCcw',16) + ' 从头回放' : '下一步 ' + icon('ChevronRight',16)
    output.hidden = end
    view.hidden = n < 0
    $('#position').textContent = n < 0 ? 'Python 实跑记录' : `第 ${n+1} / ${steps.length} 步`
    if (!current) return
    $('.code-line.now')?.classList.remove('now')
    $(`.code-line[data-line="${current.line}"]`).classList.add('now')
    const changes = Object.entries(current.changes).map(([variable, value]) =>
      `<div><b>${variable === 'return' ? '返回值' : escape(variable)}</b><pre>${escape(value)}</pre></div>`).join('')
    const stdout = steps.slice(0, n + 1).map(item => item.output).join('')
    view.innerHTML = `<small>第 ${current.line} 行执行后</small>${changes}
      ${stdout ? `<div><b>输出</b><pre>${escape(stdout.trimEnd())}</pre></div>` : ''}`
    if (stdout) {
      const consoleOutput = view.querySelector('div:last-child pre')
      consoleOutput.scrollTop = consoleOutput.scrollHeight
    }
  }
  back.onclick = () => show(cursor - 1)
  step.onclick = () => show((cursor + 1) % steps.length)
  output.onclick = () => show(steps.length - 1)
  show(-1)
}
