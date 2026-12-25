import {escape, $} from './ui.js'

const outline = $('#outline')
let targets = []
let selectedAtBottom
function highlightCurrent() {
  if (!outline.offsetWidth || !targets.length) return
  const bottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 2
  if (!bottom) selectedAtBottom = undefined
  const index = bottom ? selectedAtBottom ?? targets.length-1 : Math.max(0, targets.findLastIndex(el => el.getBoundingClientRect().top <= 148))
  const button = outline.querySelectorAll('button')[index]
  if (button && !button.hasAttribute('aria-current')) {
    outline.querySelector('[aria-current]')?.removeAttribute('aria-current')
    button.setAttribute('aria-current','location')
  }
}

export function showOutline(page) {
  selectedAtBottom = undefined
  const reading = page === 'read'
  const names = ['动手实验', '原理拆解', 'Python 回放', '随堂挑战', '课堂笔记']
  targets = Array.from(document.querySelectorAll(reading ? '.markdown h2' : '#experiment, .block, #notes'))
  outline.hidden = !targets.length
  outline.innerHTML = `<strong>${reading ? '讲义目录' : '本课内容'}</strong>` +
    targets.map((el,i) => `<button>${escape(reading ? el.textContent : names[i])}</button>`).join('')
  outline.querySelectorAll('button').forEach((button,i) => {
    button.onclick = () => {
      if (targets[i].id === 'notes') targets[i].open = true
      targets[i].scrollIntoView({block:'start'})
      // 靠近页尾的几个小节可能滚到同一位置，保留实际点选的项目。
      selectedAtBottom = i
      highlightCurrent()
    }
  })
  highlightCurrent()
}
window.addEventListener('scroll', highlightCurrent, {passive:true})
window.addEventListener('resize', highlightCurrent)
