import {icon} from '../ui.js'
import {candidates} from '../lessons/softmax.js'
import {splitTickets} from './stories.js'
import robot from '../art/toto.svg'
import pear from '../art/pear.svg'
import cinema from '../art/cinema.svg'
import show from '../art/show.svg'
import walk from '../art/walk.svg'

const art = [cinema,show,walk]

export function mountChat(root, passed) {
  root.innerHTML = `<div class="chat">
    <div class="window">
      <div class="messages">
        <div class="received"><img src="${pear}" alt=""><div><b>阿梨</b>周六有空吗？</div></div>
        <div class="sent"><div>有呀，一起去<span aria-live="polite">⋯</span>吧！</div><img src="${robot}" alt="我"></div>
      </div>
      <div class="basket"><div class="bag-head">${icon('Dices',18)} 抽签箱 <b></b></div><div class="slots"></div></div>
    </div>
    <div class="order">
      <h2>给三个回复分 6 张签</h2>
      <p>每张签抽中的机会相同。让「看电影」的机会是「散步」的 <b>3 倍</b>，「逛展」是「散步」的 <b>2 倍</b>。</p>
      <div class="servings">${candidates.map((candidate,i)=>`<div class="serving">
        <img src="${art[i]}" alt=""><b>${candidate}</b><small></small>
        <button aria-label="减少${candidate}的签" data-i="${i}" data-d="-1">−</button><strong>0</strong>
        <button aria-label="增加${candidate}的签" data-i="${i}" data-d="1">+</button></div>`).join('')}</div>
      <div class="serve"><button class="primary">${icon('Dices',20)} 抽签补全句子</button>
        <button class="text-button">${icon('RotateCcw',16)} 重分</button></div>
      <div class="order-hint" role="status"></div>
      <div class="sample-stats" hidden><button class="text-button">连抽 100 次</button><span role="status"></span></div>
    </div></div>`
  const tickets = []
  const word = root.querySelector('.sent span')
  const hint = root.querySelector('.order-hint')
  const stats = root.querySelector('.sample-stats')
  stats.querySelector('button').onclick = () => {
    const counts = [0,0,0]
    for (let i = 0; i < 100; i++) counts[tickets[Math.floor(Math.random()*6)]]++
    stats.querySelector('span').textContent = candidates.map((c,i) => c + ' ' + counts[i] + ' 次').join(' · ')
      + '。' + (counts[0] === 50 ? '这次刚好一半，下次呢？' : '概率是 50%，每轮结果会有波动。')
  }
  let draws = 0
  function update(pick = -1) {
    const n = tickets.length
    const counts = candidates.map((_,i) => tickets.filter(j => j === i).length)
    const message = splitTickets(counts)
    root.querySelector('.bag-head b').textContent = n + ' / 6'
    root.querySelector('.slots').innerHTML = Array.from({length:6},(_,i) => {
      const candidate = tickets[i]
      return candidate == null ? '<span></span>' : `<span class="ticket type-${candidate} ${i===pick?'win':''}"><img src="${art[candidate]}" alt="${candidates[candidate]}"></span>`
    }).join('')
    root.querySelectorAll('.serving').forEach((el,i) => {
      el.querySelector('strong').textContent = counts[i]
      el.querySelector('small').textContent = n === 6 ? +(counts[i]/6*100).toFixed(1) + '%' : ''
      el.querySelector('[data-d="-1"]').disabled = !counts[i]
      el.querySelector('[data-d="1"]').disabled = n >= 6
    })
    word.textContent = pick === -1 ? '⋯' : candidates[tickets[pick]]
    hint.classList.toggle('good',pick >= 0 && !message)
    hint.textContent = pick >= 0
      ? (message || `第 ${draws} 次抽到「${candidates[tickets[pick]]}」。看电影占 3/6，有一半机会。再抽一次，一定一样吗？`)
      : n === 6 ? '签都放好了。抽一次，看看能接出哪句话。' : `还剩 ${6-n} 张签，点 + 放入抽签箱。`
    stats.hidden = pick < 0 || Boolean(message)
    stats.querySelector('span').textContent = '100 次里恰好有 50 次看电影吗？'
    if (!stats.hidden) passed()
  }
  root.querySelectorAll('[data-d]').forEach(button => {
    button.onclick = () => {
      const i = +button.dataset.i
      if (+button.dataset.d > 0) tickets.push(i)
      else tickets.splice(tickets.lastIndexOf(i),1)
      draws = 0
      update()
    }
  })
  root.querySelector('.serve .primary').onclick = () => {
    if (tickets.length < 6) {
      hint.textContent = '先用完 6 张签。想想看，散步如果拿 1 张，另外两种要拿几张？'
      return
    }
    draws++
    update(Math.floor(Math.random()*6))
  }
  root.querySelector('.serve .text-button').onclick = () => {
    tickets.length = draws = 0
    update()
  }
  update()
}
