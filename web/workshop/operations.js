import './operations.css'

export function mountOperations(root, id, passed) {
  if (id === 24) mountContest(root, passed)
  if (id === 29) mountBus(root, passed)
}

// 对局为教学模拟。只有训练录像参与更新，锁定存档后才揭晓独立测试场次。
function snapshot(weight) {
  const p = 1 / (1 + Math.exp(-weight))
  function loss(rate) {
    return -rate * Math.log(p) - (1 - rate) * Math.log(1 - p)
  }
  return {weight, p, loss, train: loss(9 / 10), valid: loss(14 / 20)}
}

function mountContest(root, passed) {
  const limit = 6
  root.innerHTML = `<section class="ops-lab">
    <div class="ops-title"><h3>星桥杯 · 练满 6 步，选验证损失最低的存档出战</h3>
      <button type="button" class="ops-reset">重来</button></div>
    <div class="ops-layout">
      <div class="ops-board">
        <div class="ops-legend"><span>训练损失 <b></b></span><span>验证损失 <b></b></span></div>
        <div class="ops-chart">
          <svg viewBox="0 0 700 100" preserveAspectRatio="none" aria-hidden="true"></svg>
          ${Array.from({length: limit + 1}, (_, i) =>
            `<button type="button"><span>${i}</span></button>`).join('')}
        </div>
      </div>
      <div class="ops-controls">
        <strong class="ops-readout"></strong>
        <div class="ops-actions">
          <button type="button" class="ops-main">练一步</button>
          <button type="button" class="ops-submit">锁定出战</button>
        </div>
        <div class="ops-note" role="status"></div>
      </div>
    </div>
  </section>`
  const find = selector => root.querySelector(selector)
  const plot = find('.ops-chart svg')
  const buttons = root.querySelectorAll('.ops-chart button')
  const [train, valid] = root.querySelectorAll('.ops-legend b')
  const step = find('.ops-main')
  const submit = find('.ops-submit')
  const note = find('.ops-note')
  const readout = find('.ops-readout')
  let saves = [snapshot(0)]
  let picked = 0

  function draw() {
    const latest = saves.length - 1
    const chosen = saves[picked]
    // 两条曲线共用纵轴。按钮贯穿整列，窄屏也不用瞄准一个小点。
    plot.innerHTML = ['train', 'valid'].map(key => {
      const points = saves.map((s, i) => [i * 100 + 50, (0.75 - s[key]) * 230])
      return `<g class="ops-${key}"><polyline points="${points.join(' ')}" />
        ${points.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i === picked ? 7 : 5}"/>`).join('')}</g>`
    }).join('')
    buttons.forEach((button, i) => {
      const s = saves[i]
      button.disabled = !s
      button.setAttribute('aria-pressed', i === picked)
      button.setAttribute('aria-label', s
        ? `第 ${i} 步存档，训练损失 ${s.train.toFixed(3)}，验证损失 ${s.valid.toFixed(3)}`
        : `尚未训练到第 ${i} 步`)
    })
    train.textContent = chosen.train.toFixed(3)
    valid.textContent = chosen.valid.toFixed(3)
    readout.textContent = `第 ${picked} 步 · 对手抢桥概率 ${(chosen.p * 100).toFixed(1)}%`
    step.disabled = latest === limit
    submit.disabled = latest < limit
    if (!latest) {
      note.textContent = '模拟战绩里，早八队在训练场次有 9/10 抢北桥，验证场次只有 14/20。练一步试试。'
    } else if (picked !== latest) {
      note.textContent = `已选第 ${picked} 步。出战用这版。` + (step.disabled
        ? '还可以点数字比较其他存档。' : `继续练则从第 ${latest} 步往后练。`)
    } else if (chosen.valid < saves[latest - 1].valid) {
      note.textContent = '两组扣分都少了！点数字切换存档，练满 6 步后锁定出战。'
    } else {
      note.textContent = '训练损失还在降，验证局却退步了。点数字翻回先前的存档。'
    }
  }

  step.onclick = () => {
    const last = saves.at(-1)
    saves.push(snapshot(last.weight + 0.9 - last.p))
    picked = saves.length - 1
    draw()
  }
  buttons.forEach((button, i) => {
    button.onclick = () => {
      picked = i
      draw()
    }
  })
  submit.onclick = () => {
    const latest = saves.length - 1
    const best = saves.reduce((j, s, i) => s.valid < saves[j].valid ? i : j, 0)
    // 若选了最后一步，就与验证局最佳版比；两者重合时与未训练版比。
    const other = picked !== latest ? latest : best !== picked ? best : 0
    const score = i => saves[i].loss(17 / 25)
    if (picked === best) passed()
    const good = score(picked) < score(other)
    readout.textContent = '战报 · 25 局里有 17 局抢北桥'
    find('.ops-actions').hidden = true
    buttons.forEach(button => { button.disabled = true })
    note.innerHTML = `<div class="ops-grades">
        <span>你的第 ${picked} 步<b>${score(picked).toFixed(3)}</b></span>
        <span>对照第 ${other} 步<b>${score(other).toFixed(3)}</b></span>
      </div>新对局损失比第 ${other} 步${good ? '低' : '高'}。${best === picked
        ? '选对了！我们根据验证局选版本，新对局只在最后评估。' : `目标是验证损失最低的第 ${best} 步，点重来再试一次。`}`
  }
  find('.ops-reset').onclick = () => {
    saves = [snapshot(0)]
    picked = 0
    find('.ops-actions').hidden = false
    draw()
  }
  draw()
}

const riders = ['小橘', '阿岚', '团子', '阿满']
const lengths = [6, 2, 2, 2]

function mountBus(root, passed) {
  root.innerHTML = `<section class="ops-lab">
    <div class="ops-title"><h3></h3><button type="button" class="ops-reset">重来</button></div>
    <div class="ops-layout">
      <div class="ops-board">
        <div class="ops-tickets">${riders.map((name, i) =>
          `<button type="button"><b>${name} · ${lengths[i]} 字</b><span></span></button>`).join('')}</div>
        <div class="ops-bus"><div class="ops-seat"></div><div class="ops-seat"></div>
          <svg viewBox="0 0 42 52" aria-hidden="true">
            <path d="M2 3h18q10 0 14 18l3 12H2Z" fill="#ddf8fc" stroke="#37315b" stroke-width="2.5"/>
            <path d="m9 22 8-9m-2 13 10-11" stroke="#76b5ca" stroke-width="3" stroke-linecap="round"/>
            <rect x="23" y="40" width="15" height="8" rx="4" fill="#fff5d8" stroke="#37315b" stroke-width="2"/>
          </svg>
        </div>
      </div>
      <div class="ops-controls">
        <strong class="ops-readout"></strong>
        <div class="ops-actions">
          <button type="button" class="ops-main"></button>
          <button type="button" class="ops-switch" hidden></button>
        </div>
        <div class="ops-note" role="status"></div>
      </div>
    </div>
  </section>`
  const find = selector => root.querySelector(selector)
  const tickets = root.querySelectorAll('.ops-tickets button')
  const windows = root.querySelectorAll('.ops-seat')
  const ride = find('.ops-main')
  const swap = find('.ops-switch')
  const note = find('.ops-note')
  let cost = 1
  let seats, next, boarding, batches, turns

  function reset() {
    seats = [null, null]
    next = boarding = batches = turns = 0
    draw()
  }

  function draw() {
    const empty = seats.includes(null)
    const occupied = seats.some(Boolean)
    const done = !occupied && next === riders.length
    const total = turns + batches * cost
    // 整批轮换需 8 次写字和 2 次读弹幕，及时补位需 6 次写字和 3 次读弹幕。
    const goal = Math.min(8 + 2 * cost, 6 + 3 * cost)
    find('h3').textContent = `弹幕开黑车 · ${goal} 步内送完 4 人`
    tickets.forEach((ticket, i) => {
      const aboard = seats.some(person => person?.id === i)
      ticket.disabled = i !== next || !empty
      ticket.querySelector('span').textContent = i < next ? aboard ? '车上' : '已下车'
        : ticket.disabled ? '候车' : '点我上车'
    })
    windows.forEach((seat, i) => {
      const p = seats[i]
      seat.innerHTML = p ? `<b>${riders[p.id]} · 剩 ${p.left} 字</b>
        <div aria-hidden="true">${Array.from({length: lengths[p.id]}, (_, j) =>
          `<i class="${j < lengths[p.id] - p.left ? 'ops-written' : ''}"></i>`).join('')}</div>`
        : '<span>空座</span>'
    })
    find('.ops-readout').textContent = `写 ${turns} + 读 ${batches} × ${cost} = ${total} 步`
    ride.disabled = !occupied && !done
    ride.textContent = done ? '再跑一趟' : `发车 · ${boarding ? '读弹幕再' : ''}写 1 字`
    swap.hidden = !done
    swap.textContent = cost === 1 ? '挑战长弹幕' : '换回短弹幕'
    note.classList.toggle('ops-win', done && total <= goal)
    if (done && total <= goal) {
      passed()
      note.textContent = cost === 1 ? '准点到站！补位省了两步，额外读弹幕只花一步。试试长弹幕。'
        : '准点到站！攒到两人一起读弹幕，少读一批省下的三步抵过了空等的两步。'
    } else if (done) {
      note.textContent = `晚了 ${total - goal} 步。` + (cost > 1
        ? '读长弹幕很慢，等两座都空再一起上车试试。' : '让小橘和阿岚一起上车，短回复写完就补人。')
    } else if (!occupied) {
      note.textContent = `点亮起的票接观众上车。每批读弹幕花 ${cost} 步，发车时小 T 给每人回一个字。`
    } else if (boarding) {
      note.textContent = `这批读弹幕要 ${cost} 步，写字再花 1 步。` + (empty && next < riders.length
        ? '还有空座，同批上车能一起读。' : '读弹幕时全车暂停，读完一起写。')
    } else if (empty && next < riders.length) {
      note.textContent = `补 ${riders[next]} 上车要多读 ${cost} 步。也可以先发车，等两座都空了再接人。`
    } else {
      note.textContent = '没新弹幕就不用等。继续发车，让小 T 给每位乘客再回一个字。'
    }
  }

  tickets.forEach((ticket, i) => {
    ticket.onclick = () => {
      seats[seats.indexOf(null)] = {id: i, left: lengths[i]}
      next++
      boarding++
      draw()
    }
  })
  ride.onclick = () => {
    if (!seats.some(Boolean)) return reset()
    if (boarding) batches++
    boarding = 0
    turns++
    seats = seats.map(person => {
      if (!person || person.left === 1) return null
      return {id: person.id, left: person.left - 1}
    })
    draw()
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      find('.ops-bus').animate?.([{transform:'translateX(-4px)'}, {transform:'translateX(5px)'}, {transform:'none'}], 250)
    }
  }
  swap.onclick = () => {
    cost = cost === 1 ? 3 : 1
    reset()
  }
  find('.ops-reset').onclick = reset
  reset()
}
