import './masking.css'

const words = ['阿焰', '标记', '风龙']
const pictures = [
  '<path fill="#ffb76a" d="M4 16Q2 9 9 5l1 5q5-3 5-8 12 9 9 16-2 7-10 7T4 16Z"/><path fill="#ffed9e" d="M9 19q0-4 5-7 0 4 4 4 3 9-4 9-5 0-5-6Z"/>',
  '<circle fill="#ff9e9f" cx="14" cy="14" r="10"/><circle fill="#fff" cx="14" cy="14" r="4"/><path d="M14 1v6m0 14v6M1 14h6m14 0h6"/>',
  '<path fill="#78ded1" d="M7 11 3 3l9 4q4-2 9-3l-2 7 6 4-1 6-10 1-4 3-1-5-6-1 4-4-5-3Z"/><path d="m11 12 4 2m7 3h-1m-8 4 2-3 2 3"/>',
].map(shape => `<svg aria-hidden="true" viewBox="0 0 28 28" width="28" height="28" fill="none" stroke="#383456" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${shape}</svg>`)

function board(root, title, help, rows) {
  root.innerHTML = `<section class="mask-lab">
    <div class="mask-title"><h3>${title}</h3><button type="button">重置</button></div>
    <div class="mask-help">${help}</div>
    <div class="mask-stage">
      <div class="mask-table">
        <span>${rows.length === 3 ? '读到 ↓' : '分头 ↓'}</span>
        ${words.map((word, i) => `<b>${pictures[i]}${word}</b>`).join('')}
        ${rows.map((row, i) => `<b>${row}</b>${words.map(() =>
          `<button type="button" class="mask-cell mask-row-${i}"><span></span></button>`
        ).join('')}`).join('')}
      </div>
      <div class="mask-view" role="status" aria-atomic="true"></div>
    </div>
  </section>`
  return {
    reset: root.querySelector('.mask-title button'),
    cells: [...root.querySelectorAll('.mask-cell')],
    panel: root.querySelector('.mask-view'),
  }
}

function cover(root, passed) {
  const { reset, cells, panel } = board(root, '别让队聊助手偷看风龙',
    '每行只看自己和前文。点格子遮住或揭开一个词，同分的可见词平分这一行。', words)
  const hidden = Array(9).fill(false)
  function update(active) {
    let leaks = 0, blocked = 0
    const errors = []
    cells.forEach((cell, i) => {
      const row = Math.floor(i / 3), col = i % 3
      const visible = 3 - hidden.slice(row * 3, row * 3 + 3).filter(Boolean).length
      const share = hidden[i] ? 0 : 1 / visible
      const label = hidden[i] ? '×' : ['', '1', '1/2', '1/3'][visible]
      cell.querySelector('span').textContent = label
      cell.style.setProperty('--mask-width', `${100 * share}%`)
      cell.setAttribute('aria-pressed', String(hidden[i]))
      cell.setAttribute('aria-label', `读到${words[row]}，${words[col]}${hidden[i] ? '被挡住' : '占' + label}`)
      if (hidden[i] === (col > row)) return
      if (hidden[i]) blocked++
      else leaks++
      errors.push({ row, col, hidden: hidden[i] })
    })
    if (!errors.length) passed()
    const error = errors.find(e => e.row === active) || errors[0]
    const row = error ? error.row : active
    const preview = words.map((word, col) => {
      const covered = hidden[row * 3 + col]
      return `<span class="${covered ? 'mask-covered' : col > row ? 'mask-leak' : ''}">${covered ? '挡住' : word}</span>`
    }).join('')
    let tip = '挡板排成了三角形！每行可见的份额都加起来等于 1。'
    if (error) {
      const word = words[error.col]
      tip = error.hidden
        ? `「${word}」是${error.row === error.col ? '当前词' : '前文'}，再点一次放它进来。`
        : `「${word}」还没出现，试着挡住它。`
    }
    panel.innerHTML = `<div>读到「${words[row]}」时的视野</div>
      <div class="mask-preview">${preview}</div>
      <strong>${error ? `偷看 ${leaks} 格 · 误挡 ${blocked} 格` : '三行都通过了'}</strong>
      <div>${tip}</div>`
  }
  cells.forEach((cell, i) => {
    cell.onclick = () => {
      hidden[i] = !hidden[i]
      update(Math.floor(i / 3))
    }
  })
  reset.onclick = () => { hidden.fill(false); update(1) }
  update(1)
}

function replaySignal(root, passed) {
  const teams = ['找队友', '找目标']
  const { reset, cells, panel } = board(root, '回放信号，分头找人和龙',
    '第一行给阿焰、第二行给风龙各分 80%。点一个词，从同行其他词里份额最大的那个移来 10 个百分点。', teams)
  let votes
  function update(active) {
    cells.forEach((cell, i) => {
      const row = Math.floor(i / 3), col = i % 3
      const amount = votes[row][col] * 10
      cell.querySelector('span').textContent = `${amount}%`
      cell.style.setProperty('--mask-width', `${amount}%`)
      cell.setAttribute('aria-label', `${teams[row]}，${words[col]}现有${amount}%，点按增加十个百分点`)
      cell.setAttribute('aria-disabled', String(amount === 100))
    })
    const a = votes[0][0], b = votes[1][2]
    if (a === 8 && b === 8) passed()
    const target = votes[active][active * 2] === 8 ? 1 - active : active
    const score = votes[target][target * 2]
    let tip = '阿焰标记了风龙！把队友和目标的线索拼在一起。'
    if (score < 8) tip = `「${teams[target]}」还差 ${(8 - score) * 10} 个百分点，点这行的「${words[target * 2]}」。`
    if (score > 8) tip = `「${teams[target]}」给多了，点同行的其他词，匀回一份。`
    panel.innerHTML = `<div class="mask-math">找队友　${a * 10}% × 10 = ${a}</div>
      <div class="mask-math">找目标　${b * 10}% × 20 = ${b * 2}</div>
      <strong>拼接结果　[ ${a}, ${b * 2} ]</strong><div>${tip}</div>`
  }
  cells.forEach((cell, i) => {
    cell.onclick = () => {
      const row = Math.floor(i / 3), col = i % 3
      const group = votes[row]
      if (group[col] === 10) return
      const other = group.map((n, j) => j === col ? -1 : n)
      group[other.indexOf(Math.max(...other))]--
      group[col]++
      update(row)
    }
  })
  reset.onclick = () => { votes = [[3, 4, 3], [3, 4, 3]]; update(0) }
  reset.onclick()
}

export function mountMasking(root, id, passed) {
  if (id === 6) cover(root, passed)
  if (id === 7) replaySignal(root, passed)
}
