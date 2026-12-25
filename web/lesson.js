import {course, groupOf, number, lessonHref, defaults, finished} from './course.js'
import {escape, icon, $, toast, celebrate} from './ui.js'
import {snippet, mountReplay} from './replay.js'
import {experiment, mountExperiment} from './experiment.js'
import {softmax, foods} from './lessons/softmax.js'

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
  ? `<a class="primary" href="#/map">查看学习地图 ${icon('Map')}</a>`
  : `<a class="primary" href="${lessonHref(id+1)}">下一课 · ${escape(course[id].name)} ${icon('ArrowRight')}</a>`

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
    target.innerHTML = `加载讲义失败。<a href="https://github.com/YuanyuanMa03/handrolled-llm/blob/main/${fileNames[id-1]}.md">在 GitHub 查看原文</a>`
  }
}

function breakdown({scores}, shifted, stable) {
  const logits = scores.map(x => x + (shifted ? 1000 : 0))
  const offset = stable ? Math.max(...logits) : 0
  const weights = logits.map(x => Math.exp(x - offset))
  const p = softmax(logits)
  const overflow = !Number.isFinite(Math.max(...weights))
  return `<table><thead><tr><th>候选词</th><th>分数</th><th>取指数</th><th>除以总和</th></tr></thead>
    <tbody>${foods.map((food,i) => `<tr><td>${food}</td><td>${logits[i]}</td>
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

function progress(record, id) {
  const done = finished(record)
  $('#completion').innerHTML = `<div class="status ${done ? 'done' : ''}">
    ${done ? icon('CircleCheck') + ' 本课已完成' :
      (!record.lab ? '<a href="#experiment">完成动手实验</a>' : '<a href="#quiz">答对随堂挑战</a>') + '，点亮本课'}
    </div>${next(id)}`
  const jump = $('#completion a[href^="#"]:not([class])')
  if (jump) jump.onclick = e => {
    e.preventDefault()
    $(jump.hash).scrollIntoView({block: 'center'})
  }
}

export function lessonPage(lesson, record, save, updateProgress) {
  const {id, name, title, intro, takeaway, code, quiz: test} = lesson
  const state = record.state ??= defaults(lesson)
  $('#main').innerHTML = `<div class="content">
    <div class="lesson-meta">
      <span class="tag">第 ${number(id)} 课</span><span class="category">${groupOf(id).name}</span>
      ${id === 1 ? '' : `<span class="category">${escape(name)}</span>`}
      <div class="lesson-actions">${readLink(id)}<button id="favorite" class="icon-button">${icon('Bookmark',19)}</button></div>
    </div>
    <h1>${id === 1 ? '<span class="marker">Softmax</span>：' : ''}${escape(title)}</h1>
    <p class="intro">${escape(intro)}</p>
    ${experiment(lesson)}
    <section class="block discovery">
      <h2>${icon('Lightbulb', 24)} ${id === 1 ? '为什么要先取指数？' : '拆开看 · ' + escape(name)}</h2>
      <p>${escape(takeaway)}</p>
      ${id === 1 ? `<div class="math-demo">
        <div class="toggles"><strong>Softmax 计算过程</strong><label><input id="shift" type="checkbox"> 全体 +1000</label>
        <label><input id="stable" type="checkbox"> 先减最大值</label></div>
        <div id="math" aria-live="polite"></div>
      </div>` : ''}
    </section>
    <section class="block">
      <h2>${icon('CodeXml', 24)} 用 Python 写出来</h2>
      ${snippet(code)}
      <div class="further">${readLink(id)} ${notebook(id)}</div>
      ${resources(id)}
    </section>
    ${quiz(lesson)}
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
    <footer id="completion"></footer>
  </div>`
  function passed(key) {
    if (record[key]) return false
    record[key] = true
    save(key)
    progress(record, id)
    updateProgress()
    return true
  }
  function updateMath() {
    $('#math').innerHTML = breakdown(lesson.compute(state), $('#shift').checked, $('#stable').checked)
  }
  if (id === 1) {
    $('#shift').onchange = updateMath
    $('#stable').onchange = updateMath
  }
  mountExperiment($('#experiment'), lesson, state, (result, changed) => {
    if (id === 1) updateMath()
    if (changed) save('state')
    return changed && result.solved && passed('lab')
  })
  const buttons = document.querySelectorAll('[data-answer]')
  const respond = i => {
    const correct = i === test.answer
    for (const el of buttons) {
      const selected = +el.dataset.answer === i
      el.className = selected ? correct ? 'correct' : 'wrong' : ''
      el.setAttribute('aria-pressed', selected)
    }
    const reason = $('#reason')
    reason.hidden = false
    reason.className = correct ? 'correct' : 'wrong'
    reason.innerHTML = icon(correct ? 'CircleCheck' : 'CircleAlert') + escape(test.explain[i])
    if (correct && passed('quiz')) celebrate(reason)
  }
  for (const el of buttons) el.onclick = () => respond(+el.dataset.answer)
  if (record.quiz) respond(test.answer)
  mountReplay(id)
  notes(lesson, record, save)
  progress(record, id)
}
