import {icon, escape, celebrate} from './ui.js'
import {charts} from './charts.js'
import {defaults} from './course.js'
import {foods, sample, percent} from './lessons/softmax.js'
import robot from './art/toto.svg'
import pizza from './art/pizza.svg'
import burger from './art/burger.svg'
import ice from './art/ice.svg'

function control(c) {
  if (c.options) return `<div class="switch" role="group" aria-label="${escape(c.label)}">
    ${c.options.map((opt, i) => `<button data-key="${c.key}" data-index="${i}">${escape(opt)}</button>`).join('')}
  </div>`
  if (c.action) return `<button class="primary" data-key="${c.key}">${icon('Sparkles')}${escape(c.label)}</button>`
  return `<input aria-label="${escape(c.label)}" data-key="${c.key}" type="range" min="${c.min}" max="${c.max}" step="${c.step || 1}">
    <output data-value="${c.key}"></output>`
}

function kitchen({controls}) {
  const drawings = [pizza, burger, ice]
  return `<div class="kitchen">
    <div class="chef">
      <div class="bubble">我最喜欢吃<span id="word" aria-live="polite">？</span></div>
      <img class="robot" src="${robot}" alt="小 T">
      <button id="draw" class="primary">${icon('Dices', 19)} 抽一个词</button>
    </div>
    <svg class="branches" viewBox="0 0 90 200" preserveAspectRatio="none" aria-hidden="true">
      <g stroke="currentColor" fill="none" stroke-dasharray="5 5" stroke-linecap="round" stroke-width="2">
        <path d="M4 100 C45 100 30 23 82 23M4 100H82M4 100C45 100 30 177 82 177"/>
      </g>
      <path d="m77 17 7 6-7 6m0 65 7 6-7 6m0 65 7 6-7 6" stroke="currentColor" fill="none" stroke-width="2.3" stroke-linecap="round"/>
    </svg>
    <div class="food-table">
      <div class="columns"><span>候选词</span><span>原始分数 <small>logits</small></span><span>选中概率</span></div>
      ${foods.map((name, i) => `<div class="food color-${i}">
        <div class="food-label"><img src="${drawings[i]}" alt="">${name}</div>
        <div class="food-control">${control(controls[i])}</div>
        <div class="chance"><div class="track"><i></i></div><b></b></div>
      </div>`).join('')}
    </div>
  </div>`
}

function lab(lesson) {
  return `<div class="simulation">
    <div class="visual"></div>
    <div class="controls">${lesson.controls.map(c => `<div class="knob">
      ${c.action ? '' : `<span>${escape(c.label)}</span>`}${control(c)}
    </div>`).join('')}</div>
  </div>`
}

export function experiment(lesson) {
  const first = lesson.id === 1
  return `<section id="experiment" aria-label="动手实验">
    <div class="lab-header">
      <h2>${icon('FlaskConical', 22)}${escape(lesson.lab)}</h2>
      ${first ? control(lesson.controls.at(-1)) : ''}
      <button class="text-button" id="reset">${icon('RotateCcw',16)} 重置</button>
    </div>
    ${first ? '' : `<p class="lab-goal">${escape(lesson.goal)}</p>`}
    <div class="canvas">${first ? kitchen(lesson) : lab(lesson)}</div>
    <div class="mission" aria-live="polite"></div>
  </section>`
}

function updateFood(root, result, draw) {
  const {probabilities, valid} = result
  const picked = draw && valid ? sample(probabilities, Math.random()) : -1
  const button = root.querySelector('#draw')
  button.disabled = !valid
  button.title = valid ? '按当前概率抽一个词' : '概率无效，请调整分数或计算方式'
  const word = root.querySelector('#word')
  word.textContent = foods[picked] ?? '？'
  word.className = picked < 0 ? '' : 'color-' + picked
  root.querySelectorAll('.food').forEach((row, i) => {
    const p = probabilities[i]
    const bad = p === null || p < 0 || p > 1
    row.classList.toggle('picked', i === picked)
    row.classList.toggle('bad', bad)
    row.querySelector('b').textContent = p === null ? '无效' : percent(p)
    row.querySelector('i').style.width = bad ? '0' : 100 * p + '%'
  })
  if (picked >= 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    word.animate([{ transform: 'scale(.7)' }, { transform: 'scale(1.2)' }, { transform: 'scale(1)' }], 330)
  }
}

function mission(lesson, result) {
  if (lesson.id !== 1) {
    return `<div class="hint-icon">${icon(result.solved ? 'CircleCheck' : 'Lightbulb', 21)}</div>
      <div><strong>${result.solved ? '实验成功' : '看一看'}</strong>${escape(result.feedback)}</div>`
  }
  let task = lesson.goal
  if (result.scores[2] < 0 && !result.solved) task = '保留负分，切换到 Softmax。'
  else if (!result.valid || result.scores.some(v => v < 0)) task = '试试让冰淇淋得负分，再切到 Softmax。'
  return `<div class="hint-icon">${icon(result.solved ? 'CircleCheck' : 'Lightbulb', 21)}</div>
    <div><strong>${result.solved ? '实验成功' : '试一试'}</strong>
    ${escape(result.solved ? result.feedback : task)}
    ${!result.solved && (!result.valid || result.scores.some(v => v < 0)) ?
      `<p>${escape(result.feedback)}</p>` : ''}</div>`
}

export function mountExperiment(root, lesson, state, onUpdate) {
  const fields = root.querySelectorAll('[data-key]')
  const tip = root.querySelector('.mission')
  function update(changed = true) {
    for (const el of fields) {
      const key = el.dataset.key
      const c = lesson.controls.find(item => item.key === key)
      if (c.action) el.disabled = state[key] >= c.max
      else if (c.options) el.setAttribute('aria-pressed', state[key] === +el.dataset.index)
      else {
        el.value = state[key]
        el.style.setProperty('--fill', (state[key] - c.min) / (c.max - c.min) * 100 + '%')
        root.querySelector(`[data-value="${key}"]`).textContent = state[key] + (c.unit || '')
      }
    }
    const result = lesson.compute(state)
    if (lesson.id === 1) updateFood(root, result)
    else root.querySelector('.visual').innerHTML = charts(result)
    tip.innerHTML = mission(lesson, result)
    tip.classList.toggle('success', result.solved)
    if (onUpdate(result, changed) && result.solved) celebrate(tip)
  }
  for (const el of fields) {
    const {key, index} = el.dataset
    if (el.type === 'range') {
      el.oninput = () => { state[key] = +el.value; update() }
    } else {
      el.onclick = () => { state[key] = index == null ? state[key] + 1 : +index; update() }
    }
  }
  root.querySelector('#reset').onclick = () => {
    Object.assign(state, defaults(lesson))
    update()
  }
  if (lesson.id === 1) root.querySelector('#draw').onclick = () => updateFood(root, lesson.compute(state), true)
  update(false)
}
