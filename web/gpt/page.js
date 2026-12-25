import './gpt.css'
import {escape, icon, celebrate} from '../ui.js'
import {lessonHref, number} from '../course.js'
import {renderMarkdown} from '../markdown.js'
import {download} from '../workshop/editor.js'
import {stages, sections, project} from './project.js'
import {laboratory} from './lab.js'
import {runNumPy} from './python.js'
import program from './lab.py?raw'
import guide from '../../gpt/README.md?raw'
import starter from '../../gpt/starter.py?raw'
import reference from '../../gpt/reference.py?raw'
import verify from '../../gpt/verify.py?raw'
import pyodideLicense from './Pyodide-LICENSE.txt?raw'
import pythonLicense from './Python-LICENSE.txt?raw'
import numpyLicense from './NumPy-LICENSE.txt?raw'

const repo = 'https://github.com/YuanyuanMa03/build-llm/blob/main/'
const [instructions,delivery] = guide.split(/^## 合上讲义.*$/m)
const chapters = instructions.split(/^## [1-7]　.*$/m)
const probes = Array.from(instructions.matchAll(/```python\n([\s\S]*?)```/g),m=>m[1])
const prints = ['print(chars, chunks)','print(s)','print(joined, w)','print(scores, loss, dl)',
  'print("反向传播", grads["tok"][1, 0], "数值差分", estimate)','','']
const templates = sections(starter)

function markdown(text) {
  const local = text.replaceAll('https://yuanyuanma03.github.io/build-llm/#/','#/')
    .replace(/\]\(\.\.\/(\d\d)-[\w-]+\.md\)/g,'](#/read/$1)')
    .replaceAll('](../README.md)','](#/map)')
    .replaceAll('](../',']('+repo)
    .replace(/\]\(([\w-]+\.(?:py|txt))\)/g,']('+repo+'gpt/$1)')
  return `<article class="markdown">${renderMarkdown(local)}</article>`
}

const badge = label => `<span class="g-tag">${label}</span>`
function notices() {
  return `<details class="license"><summary>本地运行环境与开源许可</summary>
    <p>网页在一次性 Worker 里执行 Python，60 秒超时。只运行你信任的代码。草稿保存在当前浏览器，语料和训练权重需自行下载。</p>
    <a class="text-button" target="_blank" rel="noopener" href="https://github.com/pyodide/pyodide/tree/314.0.8">Pyodide 314.0.8 源码</a>
    ${[['Pyodide',pyodideLicense],['Python',pythonLicense],['NumPy 2.4.6',numpyLicense]].map(([name,text])=>
      `<details><summary>${name}</summary><pre>${escape(text)}</pre></details>`).join('')}</details>`
}

function links(state,step) {
  return `<a href="#/gpt">${icon('ArrowLeft',15)} 项目首页</a>${stages.map((s,i)=>
    `<a aria-label="第 ${i+1} 关 · ${s.title}" href="#/gpt/${i+1}" title="${s.title}" ${step===i+1?'aria-current="step"':''}
    class="${state.through>i?'g-done':''}">${i+1}</a>`).join('')}
    <a href="#/gpt/exam" ${step==='exam'?'aria-current="step"':''}>${state.trained?'✓ ':''}独立验收</a>`
}

function overview(root,state,signal) {
  const next = state.through===7 ? 'exam' : state.through+1
  const example = (c,answer) => `<div><b>${c}</b>${Array.from('猫集合去',x=>`<span>${x}</span>`).join('')}
    ${icon('ArrowRight',20)}<strong>${answer}</strong></div>`
  root.innerHTML = `<section class="g-hero"><div>
    ${badge('33 课 · 结课项目')}<h1>从零写一个能训练的 GPT</h1>
    <p>同样是「猫集合去」，该接北桥还是风龙？让模型读到更远的那个字。用 NumPy 写一层 Transformer，亲手训练它来续写队聊。</p>
    <div class="g-row"><a class="primary" href="#/gpt/${next}">${next==='exam'?'挑战空白验收':next===1?'开始写第 1 关':'继续第 '+next+' 关'} ${icon('ArrowRight')}</a>
    <button class="text-button" data-demo>先试一次训练 ${icon('ChevronDown',15)}</button></div>
    </div><div class="g-duel">${example('夜','北桥！')}${example('橘','风龙！')}<small>目标续写 · 仅第一个字不同</small></div></section>
    <section class="g-track"><div class="g-row"><h2>把 13 个函数写进一个文件</h2>${badge('已通过 '+state.through+' / 7 关')}</div>
    <p>每关接着你上一关的代码往下写。可以先读手算示例，再对着测试调试。最后关掉提示，在一张白纸上重新实现。</p>
    <div class="g-list">${stages.map(({title,goal},i)=>`<a href="#/gpt/${i+1}">
      <span class="${state.through>i?'g-done':''}">${state.through>i?icon('Check'):number(i+1)}</span>
      <div><h3>${title}</h3><p>${goal}</p></div>${icon('ChevronRight')}</a>`).join('')}
      <a class="g-final" href="#/gpt/exam"><span>${icon('Rocket')}</span><div><h3>${state.trained?'✓ ':''}独立验收 · 从空文件出发</h3>
        <p>${state.trained?'已用独立程序训练并生成。换语料再做一次对照实验。':state.passed?'代码通过。打开独立验收，用你的程序实际训练并生成。':'让自己的程序通过七关，换语料训练，带走代码、权重和实验记录。'}</p></div>${icon('ArrowRight')}</a></div>
    <details class="g-guide"><summary>先备知识和本机环境</summary>${markdown(chapters[0].replace(/^# .+\n\n.+\n\n/,''))}</details>
    <a href="#/model" class="text-button">想先练基础？试做只看上一个字的小模型 ${icon('ArrowRight',15)}</a>
    </section>
    <section class="g-lab"></section>
    <details class="g-guide"><summary>怎样交作业 · 本机复现、失败案例和答辩</summary>${markdown(delivery)}</details>
    ${notices()}`
  const lab = root.querySelector('.g-lab')
  root.querySelector('[data-demo]').onclick = () => lab.scrollIntoView({block:'start'})
  laboratory(lab,reference,true,signal)
}

function workspace(root,book,step,signal) {
  const {state} = book
  const exam = step==='exam'
  const stage = exam ? 7 : step
  const info = stages[stage-1]
  const final = stage===7
  const passed = () => exam ? state.passed : state.through>=step
  const offset = exam ? 0 : (book.source(step-1)+(step>1?'\n\n':'')).split('\n').length-1
  const previous = step>1 ? book.source(step-1) : 'import numpy as np'
  const guideText = exam ? `<details class="g-guide"><summary>只看 13 个函数的输入和返回要求</summary><pre>${escape(starter.replace(/^    raise NotImplementedError.*$/gm,''))}</pre></details>` :
    `<div class="g-row g-review">回看课堂 ${info.lessons.map(n=>`<a href="${lessonHref(n)}">第 ${number(n)} 课</a>`).join('')}</div>
      <details class="g-guide"><summary>这一关怎么写 · 手算和分步讲解</summary>${markdown(chapters[step])}</details>
      <details class="g-guide"><summary>已经接入的代码 · 第 1 至 ${offset} 行</summary><pre>${escape(previous)}</pre></details>`
  root.innerHTML = `<nav class="g-nav" aria-label="GPT 编程步骤"></nav>
    <h1>${exam?'独立验收 · 从空文件写 GPT':'第 '+step+' 关 · '+info.title}</h1>
    <p>${exam?'这个文件从空白开始，和分关草稿分开保存。自己导入 NumPy，写出从切语料到生成文字的全部函数。也可以粘贴你在本机完成的程序。':info.goal}</p>
    ${guideText}
    <div class="g-row g-caption"><p>${exam?'请先写下第一行 import numpy as np。':'用自己的代码替换 raise NotImplementedError。前面各关会一起复测。'}</p>
      <small data-save>在当前浏览器自动保存</small></div>
    <section class="machine">
    <div class="filebar"><b>my_gpt.py${exam?'':' · 第 '+step+' 段'}</b>
      <button class="text-button" data-reset>重置</button>
      <button class="text-button" data-export>${icon('Download',15)} 下载${exam?'程序':'合并代码'}</button></div>
    <div class="editing"><pre aria-hidden="true"></pre>
    <textarea rows="${exam?21:Math.min(19,templates[step-1].split('\n').length+1)}" maxlength="100000" aria-label="我的 GPT 代码" spellcheck="false" autocapitalize="off" autocorrect="off" wrap="off"></textarea></div>
    <div class="runbar"><small>Python + NumPy · 首次约 10 MiB · Ctrl / ⌘ + Enter</small>
      <button class="text-button" data-cancel hidden>停止</button>
      <button class="primary" data-run>${icon('Play',16)} ${exam?'运行完整验收':'验收到第 '+step+' 关'}</button></div>
    <div class="report" role="status"></div>
    </section>
    ${exam?'':`<details class="g-guide"><summary>改个数字，单独跑自测</summary>
      <p>这里放的是讲义第 1 至 ${stage} 关的自测，调用上面的文件。可以修改、添加 print，不影响正式验收。自测草稿不保存。</p>
      <textarea class="g-probe" aria-label="自测代码" spellcheck="false" wrap="off" rows="9"></textarea>
      <button class="text-button" data-probe>${icon('Play',15)} 运行自测</button><div class="report" data-probe-report role="status"></div></details>
      <details class="g-guide"><summary>卡住了？对照这一段的参考实现</summary>
      <p>先找出第一个不同的中间结果，合上这里，再换一组输入自己写。</p><pre>${escape(sections(reference)[step-1])}</pre></details>`}
    <div data-follow></div>
    ${final?`<details class="g-guide"><summary>交付要求 · 保存模型、换语料、找失败案例</summary>${markdown(delivery)}</details>`:''}
    ${notices()}`

  const find = s => root.querySelector(s)
  const area = find('.editing textarea'), numbers = find('.editing pre')
  const run = find('[data-run]'), cancel = find('[data-cancel]'), report = find('.machine .report')
  const probe = find('.g-probe'), selfTest = find('[data-probe]')
  let pending, lab, undo
  const draft = {}
  function progress() {
    find('.g-nav').innerHTML = links(state,step)
    const follow = find('[data-follow]')
    if (final && passed() && lab && !lab.signal.aborted) return
    lab?.abort()
    follow.innerHTML = ''
    if (!passed()) return
    if (final) {
      lab = new AbortController()
      follow.innerHTML = `<section class="g-lab"></section>${exam?'':'<a class="primary" href="#/gpt/exam">关掉讲义，挑战独立验收 →</a>'}`
      laboratory(find('.g-lab'),book.source(step),false,lab.signal,draft,()=>{
        if (exam && !state.trained) {
          book.trained()
          persist()
          find('.g-nav').innerHTML = links(state,step)
        }
      })
    } else {
      follow.innerHTML = `<a class="primary" href="#/gpt/${step+1}">下一关 · ${stages[step].title} ${icon('ArrowRight')}</a>`
    }
  }
  function persist() {
    find('[data-save]').textContent = book.save()?'已保存在当前浏览器':'未能保存，可能有其他标签页在编辑。请下载代码备份。'
  }
  function lines() {
    numbers.textContent = area.value.split('\n').map((_,i)=>i+1+offset).join('\n')
    numbers.scrollTop = area.scrollTop
  }
  function stop() {
    pending?.abort()
    pending = null
    cancel.hidden = true
    run.disabled = false
    if (selfTest) selfTest.disabled = false
  }
  signal.addEventListener('abort',()=>{stop(); lab?.abort()},{once:true})
  area.value = exam ? state.exam : state.parts[step-1]
  area.onscroll = () => { numbers.scrollTop = area.scrollTop }
  area.oninput = () => {
    stop()
    book.edit(step,area.value)
    persist()
    lines()
    progress()
    report.textContent = '代码已改动，请重新验收。'
    if (probe) find('[data-probe-report]').textContent = ''
  }
  area.onkeydown = e => {
    if (e.isComposing || e.key!=='Enter') return
    if (e.ctrlKey || e.metaKey) { e.preventDefault(); run.click(); return }
    const line = area.value.slice(0,area.selectionStart).split('\n').at(-1)
    const indent = line.match(/^ */)[0] + (line.trimEnd().endsWith(':')?'    ':'')
    if (indent) {
      e.preventDefault()
      area.setRangeText('\n'+indent,area.selectionStart,area.selectionEnd,'end')
      area.oninput()
    }
  }
  find('[data-reset]').onclick = e => {
    if (undo===undefined) { undo = area.value; area.value = exam?'':templates[step-1] }
    else { area.value = undo; undo = undefined }
    e.currentTarget.textContent = undo===undefined?'重置':'撤销重置'
    area.oninput()
  }
  find('[data-export]').onclick = () => download('my_gpt.py',book.source(step))
  async function execute(custom) {
    if (pending) return
    const target = custom ? find('[data-probe-report]') : report
    if (!area.value.trim()) { target.textContent = '先写入你的程序，再运行验收。'; return }
    const task = custom ? {probe:probe.value} : {verify,stage}
    pending = new AbortController()
    const running = pending.signal
    run.disabled = true
    cancel.hidden = false
    if (selfTest) selfTest.disabled = true
    target.textContent = '正在启动本地 Python，运行'+(custom?'自测…':'第 1 至 '+stage+' 关…')
    cancel.onclick = () => { stop(); target.textContent='本次运行已停止。' }
    try {
      const {result,error,output} = await runNumPy(program,{...task,source:book.source(step)},running)
      if (running.aborted) return
      const problem = error || result?.problem
      if (problem) {
        target.innerHTML = `<b class="miss">${escape(problem)}</b>`
      } else if (custom && result?.tested) {
        target.textContent = '自测执行完毕。'
      } else if (Array.isArray(result?.checks) && result.checks.length===stage) {
        target.innerHTML = `<b class="ok">✓ ${exam?'独立验收通过':final?'七关通过':'本关通过'} · ${stage} / ${stage}</b>
          <p>${escape(result.checks.at(-1))}。${final?'现在用自己的程序训练一次，换开头，再保存权重。':'下载合并代码，或接着写下一关。'}</p>`
        book.complete(step)
        persist()
        progress()
        celebrate(target)
      } else { target.textContent = '没有收到完整的测试结果，请检查程序。' }
      if (output) target.insertAdjacentHTML('beforeend','<pre>'+escape(output)+'</pre>')
    } catch (err) {
      if (!running.aborted) target.textContent = String(err.message)
    } finally {
      if (!running.aborted) stop()
    }
  }
  if (probe) {
    probe.value = probes.slice(0,stage).join('\n') + prints[stage-1]
    probe.oninput = () => { if (pending) cancel.click(); find('[data-probe-report]').textContent='' }
    selfTest.onclick = () => execute(true)
  }
  run.onclick = () => execute(false)
  if (passed()) report.textContent = exam && state.trained ? '这版代码已通过验收，也已训练并生成过文字。' : '这版代码已通过验收。'
  lines()
  progress()
}

export function gptCourse(storage) {
  const book = project(storage,starter)
  return {
    state:book.state,
    open(main,id,signal) {
      main.innerHTML = '<div class="content gpt"></div>'
      const root = main.firstChild
      if (id==='exam' || /^[1-7]$/.test(id)) workspace(root,book,id==='exam'?id:Number(id),signal)
      else overview(root,book.state,signal)
    }
  }
}
