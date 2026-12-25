import './tokens.css'

export function mountTokens(root, id, passed) {
  if (id === 19) mountDial(root, passed)
  if (id === 22) mountChat(root, passed)
}

// 数学角逆时针增加，SVG 的纵轴向下。刻度、指针和夹角共用这一套坐标。
function point(pos, radius) {
  const a = pos * Math.PI / 6
  return [110 + radius * Math.cos(a), 110 - radius * Math.sin(a)]
}

function mountDial(root, passed) {
  const ticks = Array.from({length: 12}, (_, n) => {
    const [x, y] = point(n, 94)
    const [cx, cy] = point(n, 79)
    return `<circle cx="${cx}" cy="${cy}" r="2.5"/>
      <text x="${x}" y="${y}" dy=".35em">${n}</text>`
  }).join('')
  root.innerHTML = `<section class="tk-lab">
    <div class="tk-dial">
      <svg viewBox="0 0 220 220" role="img" aria-label="舞台追光灯控台，每格逆时针转三十度">
        <circle cx="110" cy="110" r="107" class="tk-face"/>
        <circle cx="110" cy="110" r="79" class="tk-track"/>
        <g class="tk-ticks">${ticks}</g>
        <path class="tk-angle"/>
        <g class="tk-hand tk-q"><path d="M110 110H177"/><path class="tk-beam" d="M110 110L186 95Q193 110 186 125Z"/><circle r="14"/><text dy=".35em">Q</text></g>
        <g class="tk-hand tk-k"><path d="M110 110H151"/><path class="tk-beam" d="M110 110L186 95Q193 110 186 125Z"/><circle r="11"/><text dy=".35em">K</text></g>
        <circle cx="110" cy="110" r="4" fill="var(--ink)"/>
      </svg>
      <div class="tk-info">
        <div class="tk-top"><strong>开场倒计时 · 对准追光灯</strong><button type="button" class="tk-reset">重来</button></div>
        <p>拖动紫灯 Q 或点刻度，让两束光垂直，再一起转一格。</p>
        <div class="tk-values"></div>
        <div class="tk-actions">
          <button type="button" class="tk-step">紫灯转一格</button>
          <button type="button" class="tk-both">一起转一格</button>
        </div>
        <p class="tk-feedback" role="status"></p>
      </div>
    </div>
  </section>`
  const dial = root.querySelector('svg')
  const note = root.querySelector('.tk-feedback')
  let q = 1, k = 0

  function draw(together = false) {
    for (const [name, pos, radius] of [['q', q, 67], ['k', k, 41]]) {
      const hand = dial.querySelector('.tk-' + name)
      for (const path of hand.querySelectorAll('path')) {
        path.setAttribute('transform', `rotate(${-30 * pos} 110 110)`)
      }
      for (const el of hand.querySelectorAll('circle, text')) {
        el.setAttribute('transform', `translate(${point(pos, radius).join(' ')})`)
      }
    }
    const gap = (q - k + 12) % 12
    const angle = Math.min(gap, 12 - gap) * 30
    const score = Math.cos(angle * Math.PI / 180).toFixed(2)
    dial.querySelector('.tk-angle').setAttribute('d', gap
      ? `M110 110L${point(k, 29)}A29 29 0 0 ${gap > 6 ? 1 : 0} ${point(q, 29)}Z` : '')
    root.querySelector('.tk-values').innerHTML = `<span>Q ${q}</span><span>K ${k}</span>夹角 ${angle}°　点积 ${score}`
    if (angle === 90 && together) passed()
    note.classList.toggle('tk-done', angle === 90 && together)
    note.textContent = angle === 90
      ? together ? '开场！两束追光都转了 30°，点积仍为 0。换个夹角再试试。' : '正好 90°！现在一起转一格，点积会改变吗？'
      : together ? '两束光一起扫过观众席，夹角没变。单独转动 Q 试试。'
        : gap === 0 ? '重合时点积最大。试试把 Q 拨开三格。'
          : angle < 90 ? '夹角还小，点积为正。让两束光再分开一点。' : '夹角太大，点积为负。把 Q 往 K 靠近一点。'
  }

  function turn(event) {
    const rect = dial.getBoundingClientRect()
    const dx = event.clientX - rect.left - rect.width / 2
    const dy = rect.top + rect.height / 2 - event.clientY
    if (Math.hypot(dx, dy) < rect.width / 12) return
    const next = (Math.round(Math.atan2(dy, dx) * 6 / Math.PI) + 12) % 12
    if (next === q) return
    q = next
    draw()
  }
  dial.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return
    dial.setPointerCapture(event.pointerId)
    turn(event)
  }
  dial.onpointermove = event => {
    if (dial.hasPointerCapture(event.pointerId)) turn(event)
  }
  root.querySelector('.tk-step').onclick = () => {
    q = (q + 1) % 12
    draw()
  }
  root.querySelector('.tk-both').onclick = () => {
    q = (q + 1) % 12
    k = (k + 1) % 12
    draw(true)
  }
  root.querySelector('.tk-reset').onclick = () => {
    q = 1
    k = 0
    draw()
  }
  draw()
}

function mountChat(root, passed) {
  root.innerHTML = `<section class="tk-lab">
    <div class="tk-press">
      <div class="tk-top"><strong>返场弹幕挑战</strong><span class="tk-count"></span><button type="button" class="tk-reset">重来</button></div>
      <p>依次点同一条弹幕里相邻的两块。每轮合并最常见的一对，并列时任选。</p>
      <div class="tk-orders"></div>
      <p class="tk-feedback" role="status"></p>
    </div>
  </section>`
  const orders = root.querySelector('.tk-orders')
  const note = root.querySelector('.tk-feedback')
  const reset = root.querySelector('.tk-reset')
  let rows, rounds, selected

  function render(newWord = '') {
    const count = rows.flat().length
    root.querySelector('.tk-count').textContent = `合并 ${rounds}/3 轮 · 剩 ${count} 块`
    orders.innerHTML = rows.map((row, i) =>
      `<div><span>0${i + 1}</span>${row.map((word, j) =>
        `<button type="button" data-row="${i}" data-col="${j}" aria-label="第${i + 1}条弹幕，第${j + 1}块，${word}"
          aria-pressed="false" class="${word === newWord ? 'tk-fresh' : ''}" ${rounds === 3 ? 'disabled' : ''}>${word}</button>`
      ).join('')}</div>`
    ).join('')
  }

  function select(button) {
    selected?.setAttribute('aria-pressed', 'false')
    selected = button
    selected?.setAttribute('aria-pressed', 'true')
  }

  orders.onclick = event => {
    const button = event.target.closest('button')
    if (!button || rounds === 3) return
    if (!selected || selected === button) {
      select(selected ? null : button)
      note.textContent = selected ? `选中「${button.textContent}」，再点左边或右边紧挨着的那一块。` : '已取消，换一对试试。'
      return
    }
    const i = Number(button.dataset.row)
    const j = Number(button.dataset.col)
    const prev = Number(selected.dataset.col)
    if (selected.dataset.row !== button.dataset.row || Math.abs(j - prev) !== 1) {
      select(button)
      note.textContent = `两块要在同一条弹幕里挨着。现在从「${button.textContent}」开始选。`
      return
    }
    const at = Math.min(j, prev)
    const left = rows[i][at], right = rows[i][at + 1]
    select(null)
    const counts = new Map()
    for (const row of rows) {
      for (let n = 1; n < row.length; n++) {
        const pair = row[n - 1] + ' ' + row[n]
        counts.set(pair, (counts.get(pair) ?? 0) + 1)
      }
    }
    const freq = counts.get(left + ' ' + right)
    const best = Math.max(...counts.values())
    if (freq < best) {
      note.textContent = `「${left}＋${right}」出现 ${freq} 次。还有一对出现了 ${best} 次，再找找。`
      return
    }
    const word = left + right
    for (const row of rows) {
      for (let n = 0; n < row.length - 1; n++) {
        if (row[n] === left && row[n + 1] === right) row.splice(n, 2, word)
      }
    }
    rounds++
    render(word)
    if (rounds === 3) passed()
    note.classList.toggle('tk-done', rounds === 3)
    note.textContent = rounds === 3
      ? `「${word}」也合好了！16 块变成 ${rows.flat().length} 块，四条弹幕一个字都没丢。`
      : `「${word}」一次省了 ${freq} 块。刚合好的词还能跟左右邻居继续合并。`
    const focus = rounds === 3 ? reset : orders.querySelector(`[data-row="${i}"][data-col="${at}"]`)
    focus.focus({preventScroll: true})
  }
  function restart() {
    rows = ['再来一首', '再来两首', '再来一首', '想听两首'].map(s => [...s])
    rounds = 0
    selected = null
    render()
    note.classList.remove('tk-done')
    note.textContent = '乐队想听见你们的呼声！三轮内试试把 16 块压到 9 块。'
  }
  reset.onclick = restart
  restart()
}
