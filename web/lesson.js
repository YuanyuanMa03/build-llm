import {course, groupOf, number, lessonHref, defaults, finished} from './course.js'
import {escape, icon, $, toast, celebrate} from './ui.js'
import {snippet, mountReplay} from './replay.js'
import {experiment, mountExperiment} from './experiment.js'
import {softmax, candidates} from './lessons/softmax.js'

import {storyOf, stages, achievements, stageDone, parseNumber} from './workshop/stories.js'
import {mountChat} from './workshop/chat.js'
import {editor} from './workshop/editor.js'
import {mountMasking} from './workshop/masking.js'
import {mountTokens} from './workshop/tokens.js'
import {mountOperations} from './workshop/operations.js'
import {projects} from './workshop/projects.js'
import {modelStages} from './workshop/model.js'
import {stages as gptStages} from './gpt/project.js'
import pear from './art/pear.svg'
import controller from './art/controller.svg'
import headphones from './art/live.svg'
import trophy from './art/trophy.svg'

const notebooks = import.meta.glob('../[0-9]*.ipynb', {query: '?url', import: 'default', eager: true})
const fileNames = Object.keys(notebooks).sort().map(key => key.slice(3, -6))

function resources(id) {
  const needs = []
  if ([22,24,25,26,27,28,29,32].includes(id)) needs.push('仓库的 data/xiyouji.txt')
  if ([21,22,30,31,33].includes(id)) needs.push('本地模型或分词器文件，需检查缓存路径')
  return needs.length ? `<p class="requirements">运行 Notebook 还需要${needs.join('及')}。</p>` : ''
}

function notebook(id) {
  const file = fileNames[id-1] + '.ipynb'
  return `<a class="text-button" href="${notebooks['../' + file]}" download="${file}">${icon('Download', 16)} Notebook</a>`
}

const readLink = id => `<a class="text-button" href="#/read/${number(id)}">${icon('BookOpen', 17)} 完整讲义</a>`
const next = id => id === course.length
  ? `<a class="primary" href="#/gpt">结课项目 · 小型 GPT ${icon('ArrowRight')}</a>`
  : `<a class="primary" href="${lessonHref(id+1)}">下一课 · ${escape(storyOf(id+1).short)} ${icon('ArrowRight')}</a>`

export async function readerPage(lesson) {
  const {id} = lesson
  $('#main').innerHTML = `<div class="content reader">
    <div class="reader-nav"><a class="text-button" href="${lessonHref(id)}">${icon('ArrowLeft')} 返回互动课</a>${notebook(id)}</div>
    ${resources(id)}
    <article class="markdown">正在加载讲义…</article>
    <div class="reader-nav"><a class="text-button" href="${lessonHref(id)}">${icon('FlaskConical')} 回到实验</a>${next(id)}</div>
  </div>`
  const target = $('.markdown')
  try {
    const {read} = await import('./reader.js')
    target.innerHTML = await read(fileNames[id-1])
  } catch (error) {
    console.error(error)
    target.innerHTML = `加载讲义失败。<a href="https://github.com/YuanyuanMa03/build-llm/blob/main/${fileNames[id-1]}.md">在 GitHub 查看原文</a>`
  }
}

function breakdown({scores}, shifted, stable) {
  const logits = scores.map(x => x + (shifted ? 1000 : 0))
  const offset = stable ? Math.max(...logits) : 0
  const weights = logits.map(x => Math.exp(x - offset))
  const p = softmax(logits)
  const overflow = !Number.isFinite(Math.max(...weights))
  return `<table><thead><tr><th>候选词</th><th>分数</th><th>取指数</th><th>除以总和</th></tr></thead>
    <tbody>${candidates.map((candidate,i) => `<tr><td>${candidate}</td><td>${logits[i]}</td>
    <td>e<sup>${logits[i]-offset}</sup> ≈ ${overflow ? '∞' : weights[i].toPrecision(4)}</td>
    <td>${overflow ? '无效' : (100*p[i]).toFixed(2) + '%'}</td></tr>`).join('')}</tbody></table>
    <p>${overflow ? '指数太大，超过了浮点数的范围。试试先减去这组数里的最大值。'
      : stable ? '减去最大值后，最大的指数权重是 1。给全体加分，看看概率变了没有。'
      : '上面的分数会同步到这张表。给所有词加 1000 分，电脑还算得出来吗？'}</p>`
}

function quiz({quiz}) {
  return `<section id="quiz" class="block">
    <h2>${icon('Target', 24)} 随堂挑战</h2><p>${escape(quiz.question)}</p>
    <div class="choices">${quiz.choices.map((text,i) => `<button data-answer="${i}"><b>${'ABC'[i]}</b>${escape(text)}</button>`).join('')}</div>
    <div id="reason" role="status" hidden></div>
  </section>`
}

export function showNote(record) {
  const area = $('#note')
  if (area.value !== record.note) area.value = record.note
  const conflict = record.conflict != null
  $('#note-conflict').hidden = !conflict
  $('#other-note').textContent = conflict ? record.conflict || '（空白笔记）' : ''
  $('#save-note').textContent = conflict ? '另一标签页已更新笔记，当前草稿尚未保存。'
    : record.note !== record.savedNote ? '暂时无法保存，请复制草稿备份。'
    : record.note ? '已保存在本机' : '自动保存在当前浏览器'
}

function notes(lesson, record, save) {
  const area = $('#note')
  showNote(record)
  area.oninput = () => {
    record.note = area.value
    save('note')
    showNote(record)
  }
  $('#keep-draft').onclick = () => {
    record.savedNote = record.conflict
    delete record.conflict
    area.oninput()
  }
  $('#load-note').onclick = () => {
    record.note = record.savedNote = record.conflict
    delete record.conflict
    showNote(record)
  }
  if (location.hash.endsWith('/note')) {
    $('#notes').open = true
    area.focus()
    area.scrollIntoView({block:'center'})
  }
  const favorite = $('#favorite')
  function mark() {
    favorite.setAttribute('aria-pressed', Boolean(record.star))
    favorite.title = record.star ? '取消收藏' : '收藏本课'
    favorite.setAttribute('aria-label', favorite.title)
  }
  mark()
  favorite.onclick = () => {
    record.star = !record.star
    mark()
    if (save('star')) toast(record.star ? '已加入我的笔记' : '已取消收藏')
  }
}

function enableCopy(lesson) {
  $('#copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(lesson.code)
      toast('代码已复制')
    } catch {
      const range = document.createRange()
      range.selectNodeContents($('#snippet'))
      window.getSelection().removeAllRanges()
      window.getSelection().addRange(range)
      toast('代码已选中，请手动复制')
    }
  }
}

function decision(root, story, passed) {
  const {id, ask, options, why, answer} = story
  const [series, art, label] = id <= 5 ? ['date',pear,'周末约会']
    : id <= 13 ? ['game',controller,'夜猫队开黑']
    : id <= 23 ? ['live',headphones,'两张演出票']
    : ['cup',trophy,'星桥杯联赛']
  root.innerHTML = `<section class="decision">
    <div class="scenario ${series}"><img src="${art}" alt=""><p><b>${label}</b>${escape(story.story)}</p></div>
    <div class="reasoning"><h2>${escape(ask)}</h2>
      <div class="choices">${options.map((option,i)=>`<button><b>${'ABC'[i]}</b>${escape(option)}</button>`).join('')}</div>
      <div class="explain" role="status">先做个决定，看看会发生什么。</div>
    </div></section>`
  const feedback = root.querySelector('.explain')
  const buttons = root.querySelectorAll('.choices button')
  buttons.forEach((button,i) => {
    button.onclick = () => {
      const correct = answer === i
      buttons.forEach(b => { b.className = ''; b.setAttribute('aria-pressed',b === button) })
      button.className = correct ? 'correct' : 'wrong'
      feedback.textContent = why[i]
      if (correct) passed()
    }
  })
}

function walkthrough(root, story, passed) {
  const {steps,check} = story
  root.innerHTML = `<div class="walk">
    <div class="working">${steps.map(([title,reason,formula],i) => `<div class="part">
      <b>${i+1}</b><div><h3>${escape(title)}</h3><p>${escape(reason)}</p><code>${escape(formula)}</code></div>
      </div>`).join('')}</div>
    <form class="reckon"><h2>${icon('NotebookPen',20)} 这次你来算</h2>
      <label for="estimate">${escape(check.ask)}</label>
      <div class="response"><input id="estimate" autocomplete="off" placeholder="输入数字" required>${escape(check.unit)}</div>
      <button class="primary">检查答案 ${icon('ArrowRight',16)}</button>
      <button type="button" class="text-button">${icon('Lightbulb',16)}  给点提示</button>
      <p role="status"></p>
      <details hidden><summary>看看怎么算</summary><p>${escape(check.reason)}</p></details>
    </form></div>`
  const feedback = root.querySelector('[role=status]')
  const answer = root.querySelector('input')
  const hint = () => { feedback.className = ''; feedback.textContent = check.hint }
  root.querySelector('button[type=button]').onclick = hint
  root.querySelector('form').onsubmit = event => {
    event.preventDefault()
    const n = parseNumber(answer.value)
    const solution = root.querySelector('details')
    if (n == null) {
      feedback.className = ''
      feedback.textContent = '请填一个数字，单位不用填。'
    } else if (Math.abs(n - check.value) < 1e-7) {
      feedback.className = 'good'
      feedback.textContent = '算对了！' + check.reason
      solution.hidden = true
      passed()
    } else {
      feedback.className = 'retry'
      feedback.textContent = '再试一次。' + check.hint
      solution.hidden = false
    }
  }
}

function connection(id) {
  const {problem,example,trace,transfer,answer} = storyOf(id).bridge
  return `<section class="connect"><div class="mini-title">${icon('Lightbulb')} 把刚才的实验用在语言模型里</div>
    <h2>${escape(problem)}</h2><p>${escape(example)}</p>
    <code>${escape(trace)}</code>
    <strong>盖住上面的例子，自己试一次</strong><p>${escape(transfer)}</p>
    <details><summary>核对推理 ${icon('ChevronDown',16)}</summary><p>${escape(answer)}</p></details></section>`
}

function practice(root, lesson, record, save, passed) {
  const first = lesson.id === 1
  const state = record.state ??= defaults(lesson)
  const manual = {6:mountMasking, 7:mountMasking, 19:mountTokens, 22:mountTokens, 24:mountOperations, 29:mountOperations}[lesson.id]
  root.innerHTML = `${manual ? '<div class="extra"></div><details class="extension"><summary>对照实验 · 换一组条件再试试（选做）</summary>' : ''}
    <p class="context">${escape(first ? '把「散步」的分数改成 −1，再切换计算方式。原来的 3、2、1 是签数，这次它们是模型给的分数。两种算法会给出相同的机会吗？' : lesson.intro)}</p>
    ${experiment(lesson)}${manual ? '</details>' : ''}
    <section class="review"><h2>${icon('Lightbulb',22)} ${escape(lesson.name)} 用在了哪里？</h2>
      <p>${escape(lesson.takeaway)}</p>
      ${first ? `<div class="math-demo">
        <div class="toggles"><strong>只加分，不改变名次</strong><label><input id="shift" type="checkbox"> 全体 +1000</label>
        <label><input id="stable" type="checkbox"> 先减最大值</label></div>
        <div id="math" aria-live="polite"></div>
      </div><p>每个分数都减去同一个数，所有份额会一起缩小相同的倍数，比例不变。试试同时勾选两项。下一步写代码时会用到这个技巧。</p>` : ''}
    </section>
    ${connection(lesson.id)}`
  if (manual) {
    const extra = root.querySelector('.extra')
    manual(extra,lesson.id,() => { if (passed()) celebrate(extra) })
  }
  function updateMath() {
    $('#math').innerHTML = breakdown(lesson.compute(state), $('#shift').checked, $('#stable').checked)
  }
  if (first) {
    $('#shift').onchange = updateMath
    $('#stable').onchange = updateMath
  }
  mountExperiment($('#experiment'), lesson, state, (result, changed) => {
    if (first) updateMath()
    if (changed) save('state')
    return !manual && changed && result.solved && passed()
  })
}

function projectsForLesson(id) {
  if (id === course.length) return `<h2>结课项目 · 让两支队伍去不同的地方</h2>
    <p>「夜猫集合去」接「北桥！」，「橘猫集合去」接「风龙！」。开头只差一个字，只看「去」就没法区分。写一层 Transformer，训练它从前文找到队名，再换成没练过的「夜猫快守」试试。</p>
    <div class="milestone-links"><a href="#/gpt/1">分七关写小型 GPT →</a>
      <a href="#/gpt/exam">已经会写了？从空白开始结课验收 →</a></div>`

  const practice = modelStages.filter(t=>t.after === id)
  const step = gptStages.findIndex(stage=>stage.lessons.includes(id))
  if (!practice.length && step < 0) return ''
  return `<div class="milestone-links"><strong>选做 · 把这一课写进模型</strong>
    ${step >= 0 ? `<a href="#/gpt/${step+1}">GPT 第 ${step+1} 关 · ${escape(gptStages[step].title)} →</a>` : ''}
    ${practice.map(t=>`<a href="#/model/${t.index+1}">一字模型 · ${t.title} →</a>`).join('')}</div>`
}

function challenge(root, lesson, record, passed) {
  const index = [3,13,24].indexOf(lesson.id)
  root.innerHTML = quiz(lesson) + `<section class="review">
    <h2>${icon('BookOpen',20)} 带到下一次练习</h2>
    <p>${escape(lesson.takeaway)}</p>
    ${projectsForLesson(lesson.id)}
    ${index < 0 ? '' : `<p>到这里就能挑战项目 ${number(index+1)} 了。把课上写过的函数用起来！</p>
      <a class="primary" href="#/project/${index+1}">${projects[index].title} ${icon('ArrowRight')}</a>`}
    <div class="further">${readLink(lesson.id)} ${notebook(lesson.id)}</div>${resources(lesson.id)}</section>`
  const test = lesson.quiz
  const buttons = root.querySelectorAll('[data-answer]')
  function respond(i) {
    const correct = i === test.answer
    for (const el of buttons) {
      const selected = +el.dataset.answer === i
      el.className = selected ? correct ? 'correct' : 'wrong' : ''
      el.setAttribute('aria-pressed',selected)
    }
    const reason = $('#reason')
    reason.hidden = false
    reason.className = correct ? 'correct' : 'wrong'
    reason.innerHTML = icon(correct ? 'CircleCheck' : 'CircleAlert') + escape(test.explain[i])
    if (correct && passed()) celebrate(reason)
  }
  for (const el of buttons) el.onclick = () => respond(+el.dataset.answer)
  if (record.quiz) $('#quiz h2').insertAdjacentHTML('afterend','<p class="good">已通过。再答一次，看看还能不能讲出原因。</p>')
}

export function lessonPage(lesson, record, save, updateProgress) {
  const {id, name, title, code} = lesson
  const story = storyOf(id)
  const {task} = story
  const first = id === 1
  const labTitle = {24:'决赛该用哪份训练存档？', 29:'你来调度弹幕开黑车'}[id] ?? lesson.lab
  const labels = [first ? '喜欢的人发来消息，怎么接？' : title, first ? '负一张签，怎么抽？' : story.short + ' · 一步步算', labTitle, '把思路写成 Python', '换个场景，还会用吗？']
  const explicit = ['story','math','lab','code','quiz'].indexOf(location.hash.split('/')[3])
  let current = explicit >= 0 ? explicit : record.stage ?? 0
  const courseTitle = groupOf(id).name
  $('#main').innerHTML = `<div class="content classroom">
    <div class="lesson-meta"><button id="toc" class="text-button">${icon('BookOpen',17)} 课程目录</button>
      ${icon('ChevronRight',15)} <span>第 ${number(id)} 课</span>
      <span class="category">${escape(courseTitle)}</span>
      <div class="lesson-actions">${readLink(id)}<button id="favorite" class="icon-button">${icon('Bookmark',19)}</button></div>
    </div>
    <nav class="steps" aria-label="本课五步">${stages.map((step,i) => `<button data-stage="${i}"><i></i>${step}</button>`).join('')}</nav>
    <div class="lesson-head"><h1 tabindex="-1"></h1><p class="intro" hidden></p></div>
    <div id="workspace"></div><footer id="completion"></footer>
    <details id="notes"><summary>${icon('NotebookPen')} 课堂笔记 ${icon('ChevronDown')}</summary>
      <textarea id="note" rows="4" maxlength="8000" aria-label="课堂笔记" placeholder="用自己的话，讲讲这次实验里最意外的发现。"></textarea>
      <small id="save-note" role="status"></small>
      <div id="note-conflict" hidden>
        <p>另一标签页的内容</p>
        <blockquote id="other-note"></blockquote>
        <button class="text-button" id="load-note">放弃草稿，载入另一版</button>
        <button class="text-button" id="keep-draft">用当前草稿覆盖另一版</button>
      </div>
    </details>
    </div>`
  const workspace = $('#workspace')
  const footer = $('#completion')
  const buttons = document.querySelectorAll('[data-stage]')
  $('#toc').onclick = () => $('#menu').click()
  function status() {
    buttons.forEach((b,i) => {
      const done = stageDone(record,i)
      b.classList.toggle('complete-step',done)
      if (current === i) b.setAttribute('aria-current','step')
      else b.removeAttribute('aria-current')
      b.querySelector('i').innerHTML = done ? icon('Check',16) : i+1
      b.setAttribute('aria-label',stages[i] + (done ? '，已通过' : ''))
    })
    const done = stageDone(record,current)
    const missing = achievements.findIndex((_,i) => !stageDone(record,i))
    const tips = [first ? '按比例分好再抽一次' : '先做一次正确的判断', '独立算出这道新题', '完成上面的实验目标', '通过所有代码测试', '答对随堂挑战']
    const last = current === stages.length-1
    footer.innerHTML = `<button class="text-button back">${icon('ChevronLeft',17)} ${current ? '上一步' : '入门指南'}</button>
      <span class="status ${done ? 'done':''}">${done ? icon('CircleCheck',17) + (finished(record) ? '本课已完成' : '这一步已通过') : tips[current]}</span>
      ${last && finished(record) ? next(id) :
        `<button class="primary ahead" ${done ? '' : 'disabled'}>${last ? '补完「' + stages[missing] + '」' : first && current===0 ? '要是出现负分呢？' : stages[current+1]} ${icon('ArrowRight',17)}</button>`}`
    footer.querySelector('.back').onclick = () => current ? go(current-1) : location.hash = '#/start'
    const ahead = footer.querySelector('.ahead')
    if (ahead) ahead.onclick = () => go(last ? missing : current+1)
  }
  function passed() {
    const key = achievements[current]
    if (record[key]) return false
    record[key] = true
    save(key)
    updateProgress()
    status()
    return true
  }
  function go(index, initial = false) {
    current = index
    record.stage = index
    save('stage')
    if (!initial && location.hash !== lessonHref(id)) history.replaceState(null,'',lessonHref(id))
    const heading = $('.lesson-head h1')
    heading.textContent = labels[index]
    const subtitle = $('.lesson-head p')
    subtitle.hidden = !(first && index===0 || index===1 || index===3)
    subtitle.textContent = index===0 ? story.story : index===1 ? '把问题拆成几个小步骤，再独立算一道新题。'
      : first ? '刚才把所有分数减去最大值，程序就能处理很大的数。现在还差最后一步。' : name + ' · 先运行一次，找到没通过的用例，再修改代码。'
    workspace.innerHTML = ''
    const panel = document.createElement('div')
    panel.className = 'stage stage-' + index
    workspace.append(panel)
    if (index === 0) {
      if (first) mountChat(panel,passed)
      else decision(panel, story, passed)
    } else if (index === 1) walkthrough(panel, story, passed)
    else if (index === 2) practice(panel,lesson,record,save,passed)
    else if (index === 3) {
      panel.innerHTML = `<div class="workbench"></div>
        <details class="extension"><summary>${icon('CodeXml',19)} 进阶 · 看看 NumPy 版本如何运行 ${icon('ChevronDown',16)}</summary>
        <p>逐步查看固定示例的运行记录。NumPy 是用来批量计算数组的 Python 库，可以在本机 Notebook 里试用。</p>
        ${snippet(code)}<div class="further">${readLink(id)} ${notebook(id)}</div>${resources(id)}</details>`
      mountReplay(id)
      enableCopy(lesson)
      function retest() {
        if (!record.program) return
        record.program = false
        save('program')
        updateProgress()
        status()
      }
      editor(panel.querySelector('.workbench'),task,{
        draft:record.draft, passed:record.program, filename:number(id) + '_' + task.fn + '.py',
        onChange(draft) {
          record.draft = draft
          save('draft')
          retest()
        },
        onFail: retest,
        onPass: passed
      })
    } else challenge(panel,lesson,record,passed)
    status()
    if (!initial) {
      window.scrollTo(0,0)
      heading.focus({preventScroll:true})
    }
  }
  buttons.forEach((b,i) => { b.onclick = () => go(i) })
  go(current,true)
  notes(lesson, record, save)
}
