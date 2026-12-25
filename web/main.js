import './style.css'
import './lab.css'
import './reading.css'
import './workshop/classroom.css'
import {storyOf, achievements} from './workshop/stories.js'
import {modelPage} from './workshop/build.js'
import {exam,modelState,modelStages} from './workshop/model.js'
import {startPage, projectPage} from './workshop/pages.js'
import {course, groups, groupOf, number, lessonHref, finished} from './course.js'
import {lessonPage, readerPage, showNote} from './lesson.js'
import {icon, escape, $, toast} from './ui.js'
import logo from './art/logo.svg'
import robot from './art/toto.svg'
import {showOutline} from './outline.js'
import {noteId, readStore, syncNote, writeField} from './storage.js'

let storage
try { storage = window.localStorage } catch { /* 仍可在本页学习 */ }
const store = readStore(storage)
const {records} = store
function save(field, id) {
  try {
    return writeField(storage, store, field, id)
  } catch {
    toast('无法写入浏览器存储，进度仅在本页保留')
    return false
  }
}
const dark = () => document.documentElement.dataset.theme === 'dark'
document.documentElement.dataset.theme = store.theme || 'light'
const count = () => course.filter(l => finished(records[l.id])).length

const sidebar = $('#sidebar')
const main = $('#main')
const expanded = new Set([1, 5])
let search = ''
let active = store.last
let page

function header() {
  const links = [
    ['start', 'Lightbulb', '入门指南', '#/start'],
    ['lesson', 'BookOpen', '互动课堂', lessonHref(active)],
    ['map', 'Map', '学习地图', '#/map'],
    ['project', 'CodeXml', '项目实战', '#/project'],
    ['notes', 'NotebookPen', '我的笔记', '#/notes']
  ]
  $('#top').innerHTML = `
    <button class="icon-button" id="menu" aria-label="打开课程目录">${icon('Menu',22)}</button>
    <a class="brand" href="${lessonHref(active)}"><img src="${logo}" alt="">Build <b>LLM</b></a>
    <nav>${links.map(([type, glyph, text, to]) =>
      `<a href="${to}" ${page === type || (type === 'project' && page === 'model') || (type === 'lesson' && page === 'read') ? 'aria-current="page"' : ''}>${icon(glyph,19)}${text}</a>`).join('')}
    </nav>
    <div class="tools">
      <a href="https://github.com/YuanyuanMa03/build-llm" target="_blank" rel="noopener" aria-label="查看 GitHub 仓库">GitHub ${icon('ArrowUpRight',16)}</a>
      <button id="theme" class="icon-button"></button>
    </div>`
  const theme = $('#theme')
  function updateTheme() {
    theme.innerHTML = icon(dark() ? 'Sun' : 'Moon', 20)
    theme.title = dark() ? '切换到浅色' : '切换到深色'
    theme.setAttribute('aria-label', theme.title)
  }
  updateTheme()
  theme.onclick = () => {
    store.theme = dark() ? 'light' : 'dark'
    document.documentElement.dataset.theme = store.theme
    updateTheme()
    save('theme')
  }
  $('#menu').onclick = () => toggleDrawer(true)
}

function lessonList(lesson) {
  const {id} = lesson
  const record = records[id]
  const selected = ['lesson','read'].includes(page) && active === id
  const partial = achievements.some(key => record[key])
  return `<a class="side-lesson" href="${lessonHref(id)}" ${selected ? 'aria-current="page"' : ''}>
    <span>${number(id)}</span>${escape(storyOf(id).short)}
    ${finished(record) ? `<i class="complete" aria-label="已完成">${icon('Check', 13)}</i>` :
    `<i class="dot ${partial ? 'partial' : ''}" aria-label="${partial ? '进行中' : '未完成'}"></i>`}
  </a>`
}

function list() {
  const term = search.trim().toLowerCase()
  $('#list').innerHTML = groups.map(g => {
    const items = course.slice(g.start-1, g.end).filter(l =>
      !term || [number(l.id), l.name, storyOf(l.id).short, l.title, g.name, l.lab].join(' ').toLowerCase().includes(term))
    if (!items.length) return ''
    const open = expanded.has(g.start) || term
    return `<div class="unit">
      <button data-group="${g.start}" aria-expanded="${Boolean(open)}" ${term ? 'disabled' : ''}>
        ${icon(g.icon, 18)} ${g.name} ${icon('ChevronDown', 16)}</button>
      ${open ? items.map(lessonList).join('') : ''}
    </div>`
  }).join('') || '<p class="dim">没有找到相关课程</p>'
  sidebar.querySelectorAll('[data-group]').forEach(b => {
    b.onclick = () => {
      const n = +b.dataset.group
      if (expanded.has(n)) expanded.delete(n)
      else expanded.add(n)
      list()
      $(`[data-group="${n}"]`).focus({preventScroll:true})
    }
  })
}

function updateProgress() {
  const done = count()
  $('#meter').innerHTML = `<div>学习进度 <span><b>${done}</b> / ${course.length} 课</span></div>
    <progress max="${course.length}" value="${done}" aria-label="学习进度"></progress>`
  list()
}

function revealCurrent() {
  const row = sidebar.querySelector('[aria-current]')
  if (!row || !document.body.classList.contains('open')) return
  const {bottom, top} = row.getBoundingClientRect()
  if (bottom > innerHeight - 28 || top < sidebar.getBoundingClientRect().top) {
    sidebar.scrollTop += top - innerHeight * .45
  }
}

function directory() {
  sidebar.innerHTML = `<div class="side-title"><strong>课程目录</strong>
    <button class="icon-button" id="search-toggle" aria-label="搜索课程" title="搜索课程">${icon('Search')}</button>
    <button class="icon-button" id="collapse" aria-label="收起目录" title="收起目录">${icon('PanelLeftClose')}</button></div>
    <div id="meter"></div>
    <a class="build-entry" href="#/model">${icon('CodeXml')} 从空白写小模型 ${icon('ChevronRight')}</a>
    <input type="search" id="search" hidden aria-label="搜索课程" placeholder="输入课名、问题或编号">
    <div id="list"></div>`
  search = ''
  expanded.add(groupOf(active).start)
  updateProgress()
  revealCurrent()
  $('#collapse').onclick = () => {
    toggleDrawer(false)
  }
  const field = $('#search')
  $('#search-toggle').onclick = () => {
    field.hidden = !field.hidden
    if (field.hidden) {
      field.value = search = ''
      list()
    } else field.focus()
  }
  field.oninput = () => { search = field.value; list() }
  sidebar.onclick = e => {
    if (e.target.closest('a')) toggleDrawer(false)
  }
}

function toggleDrawer(open) {
  document.body.classList.toggle('open', open)
  $('#shade').hidden = !open
  sidebar.inert = !open
  main.inert = open
  $('#top').inert = open
  if (open) $('#collapse').focus()
  else if (sidebar.contains(document.activeElement)) $('#menu').focus()
  revealCurrent()
}

function mapPage() {
  const passed = i => modelState(i,store.work.models).passed
  const steps = modelStages.filter(t=>passed(t.index)).length
  main.innerHTML = `<div class="content overview">
    <div class="banner"><div><h1>学习<span class="marker">地图</span></h1>
    <p>七章 33 课，从一个词的概率到模型训练与推理。每课经过判断、手算、实验、编程和迁移题五步。</p>
    <a class="primary" href="${lessonHref(active)}">${count() || active > 1 ? '继续学习' : '开始学习'} · 第 ${number(active)} 课 ${icon('ArrowRight')}</a></div>
    <img src="${robot}" alt=""></div>
    <div class="further"><a href="#/start">第 00 课 · 学前准备</a><a href="#/project">项目实战</a><a href="#/model">造模型 · ${steps} / 8 步</a>
      <a href="#/model/exam">${passed(exam.index) ? '✓ 独立验收已通过' : '独立验收 · 待完成 →'}</a></div>
    ${groups.map((g,i) => {
      const lessons = course.slice(g.start-1, g.end)
      return `${g.start === 1 || g.start === 22 ? `<h2 class="volume">${g.start === 1 ? '第一卷　零件与组装' : '第二卷　训练与推理工程'}</h2>` : ''}
        <section class="path color-${i % 5}">
          <div class="milestone">${icon(g.icon,24)}</div>
          <h3>第 ${i+1} 章 · ${g.name}<small>${lessons.filter(l => finished(records[l.id])).length} / ${lessons.length} 课</small></h3>
          <p>${g.intro}</p>
          ${lessons.map(l => `<a href="${lessonHref(l.id)}">
            <b>${number(l.id)}</b><strong>${escape(storyOf(l.id).short)}</strong>
            <span>${escape(l.name)} · ${achievements.filter(k=>records[l.id][k]).length}/5 步</span>${finished(records[l.id]) ? icon('CircleCheck') : icon('ChevronRight')}</a>`).join('')}
        </section>`
    }).join('')}
  </div>`
}

function notesPage() {
  const items = course.filter(l => records[l.id]?.star || records[l.id]?.note?.trim())
  main.innerHTML = `<div class="content overview">
    <h1>我的<span class="marker">笔记</span></h1>
    <p class="dim">收藏和课堂笔记保存在当前浏览器。</p>
    ${items.length ? items.map(l => {
      const record = records[l.id]
      return `<section class="saved">
        <a href="${lessonHref(l.id)}">${icon(record.star ? 'Bookmark' : 'BookOpen')}第 ${number(l.id)} 课 · ${escape(l.name)} ${icon('ChevronRight')}</a>
        ${record.note ? `<p>${escape(record.note)}</p>` : ''}
        <a class="text-button" href="${lessonHref(l.id)}/note">${icon('NotebookPen')} ${record.note ? '编辑笔记' : '写笔记'}</a>
      </section>`
    }).join('') : `<div class="empty">
      <img src="${robot}" alt=""><h2>记下你的第一个发现</h2>
      <p>在课前点书签收藏课程，或在每课末尾写下笔记。</p>
      <a class="primary" href="${lessonHref(active)}">回到课堂 ${icon('ArrowRight')}</a></div>`}
  </div>`
}

async function render() {
  const [,type, rawId] = location.hash.split('/')
  page = ['read','map','notes','project','start','model'].includes(type) ? type : 'lesson'
  const lesson = (['read','lesson'].includes(page) && course[Number(rawId) - 1]) || course[store.last - 1] || course[0]
  active = store.last = lesson.id
  const record = records[active]
  if (!location.hash) history.replaceState(null, '', lessonHref(active))
  save('last')
  document.body.dataset.page = page
  document.title = (page === 'model' ? '从空白写小模型' : page === 'map' ? '学习地图' : page === 'notes' ? '我的笔记' : page === 'project' ? '项目实战' : page === 'start' ? '从零造语言模型' : storyOf(active).short) + ' · Build LLM'
  header()
  toggleDrawer(false)
  directory()
  window.scrollTo(0,0)
  main.focus({preventScroll:true})
  if (page === 'model') modelPage(rawId, store.work.models, i => save('work','model-' + i))
  else if (page === 'start') startPage(store.work, () => save('work','primer'))
  else if (page === 'project') {
    const index = ['1','2','3'].includes(rawId) ? Number(rawId)-1 : 0
    projectPage(index, records, store.work, () => save('work', index))
  } else if (page === 'map') mapPage()
  else if (page === 'notes') notesPage()
  else if (page === 'read') await readerPage(lesson)
  else lessonPage(lesson, record, field => save(field, lesson.id), updateProgress)
  showOutline(page)
}

$('#shade').onclick = () => toggleDrawer(false)
window.addEventListener('keydown', event => {
  if (event.key === 'Escape') toggleDrawer(false)
})

document.addEventListener('click', event => {
  const link = event.target.closest('a')
  if (link?.hash && link.href === location.href && !event.defaultPrevented) {
    window.scrollTo(0, 0)
  }
})
window.addEventListener('hashchange', render)
window.addEventListener('storage', event => {
  const id = noteId(event.key)
  if (!id || event.storageArea !== storage) return
  const onLesson = page === 'lesson' && active === id
  syncNote(records[id], storage.getItem(event.key), onLesson && document.activeElement === $('#note'))
  if (onLesson) showNote(records[id])
  if (page === 'notes') notesPage()
})
history.scrollRestoration = 'manual'
render()
