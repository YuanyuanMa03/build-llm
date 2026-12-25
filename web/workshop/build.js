import './build.css'
import {editor} from './editor.js'
import {demoInputs, dependencies, exam, examCases, modelStages, modelState, teamText, trainTrace} from './model.js'
import {number,lessonHref} from '../course.js'
import {softmax} from '../lessons/softmax.js'
import {escape, icon, $} from '../ui.js'
import {assemble,explainError} from './evaluate.js'

const home = 'https://github.com/YuanyuanMa03/build-llm/tree/main/mini_lm'
const path = i => i === exam.index ? '#/model/exam' : '#/model/' + (i+1)
const label = i => i === exam.index ? exam.title : modelStages[i].title
const decimals = a => '[' + a.map(n=>+n.toFixed(3)).join(', ') + ']'

function navigator(records, active) {
  const buttons = [...modelStages,exam].map(({index:i}) => {
    const done = modelState(i,records).passed
    return `<a href="${path(i)}" ${active === i ? 'aria-current="step"' : ''}>
      <i class="${done ? 'earned' : ''}">${done ? icon('Check',16) : i===8 ? '★' : i+1}</i>
      ${label(i)}${done ? '<span class="model-sr">已通过</span>' : ''}</a>`
  })
  return buttons.join('')
}

function trace(root) {
  root.innerHTML = `<div class="replay-head"><h2>把训练慢放一次</h2>
    <select aria-label="选择训练弹幕"><option>冲啊冲</option><option>夜猫冲啊夜猫赢</option><option>冲冲啊</option></select></div>
    <p>让模型玩接龙。每次只给它看一个字，让它猜紧挨着的下一个字。你觉得它猜错时，哪些分数该改？</p>
    <div class="slow-grid">
      <div><div class="tape"></div><div class="matrix-wrap"></div><p class="guess" role="status"></p></div>
      <div class="slow-read" aria-live="polite"></div>
    </div>
    <div class="slow-actions"><button type="button" class="text-button restart">${icon('RotateCcw',16)} 从头看</button>
      <span></span><button class="primary learn-one"></button></div>`
  const select = root.querySelector('select')
  const go = root.querySelector('.learn-one')
  let step, guessing
  function render() {
    const text = select.value
    const {chars,history} = trainTrace(text,1,.5)
    const atEnd = step === history.length
    const {a,b,i,before,after,p} = history[guessing ? step : Math.max(0, step-1)]
    const rows = chars.map(()=>chars.map(()=>0))
    for (const item of history.slice(0,step)) rows[item.a] = item.after
    root.querySelector('.tape').innerHTML = [...text].map((char,j) =>
      `<span class="${j===i-1?'current':j===i?'target':''}">${char}<small>${chars.indexOf(char)}</small></span>`
    ).join('')
    const grid = root.querySelector('.matrix-wrap')
    const feedback = root.querySelector('.guess')
    feedback.textContent = ''
    grid.innerHTML = `<table><caption>分数表 · 当前字查行，下一字查列</caption>
      <thead><tr><th>↓ / →</th>${chars.map(c=>'<th>'+c+'</th>').join('')}</tr></thead>
      <tbody>${rows.map((row,j)=>`<tr class="${!guessing && a===j ? 'is-row' : ''}"><th>${chars[j]}</th>
        ${row.map((v,k)=>guessing
          ? `<td><button data-row="${j}" data-col="${k}" aria-label="${chars[j]} 后接 ${chars[k]}，当前 ${+v.toFixed(2)} 分">${+v.toFixed(2)}</button></td>`
          : `<td class="${j===a && k===b?'is-answer':''}">${+v.toFixed(2)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
    for (const cell of grid.querySelectorAll('button')) cell.onclick = () => {
      const {row,col} = cell.dataset
      if (+row !== a) feedback.textContent = '你在给「' + chars[row] + '」之后的字打分。这次刚读到「' + chars[a] + '」，换到它那一行。'
      else if (+col !== b) feedback.textContent = '行找对了！你选的是接「' + chars[col] + '」，原文接的却是「' + chars[b] + '」。换一列试试。'
      else { step++; guessing = false; render(); go.focus({preventScroll:true}) }
    }
    const read = root.querySelector('.slow-read')
    read.innerHTML = guessing
      ? `<strong>轮到你了　${chars[a]} → ${chars[b]}</strong><p>读到紫色的「${chars[a]}」，正确答案是绿色的「${chars[b]}」。请在分数表里点一下这次应该涨分的格子。</p><p>回想刚才的例子，哪个字决定改哪一行？</p>`
      : `<strong>${step ? '刚学完' : '第一题'}　${chars[a]} → ${chars[b]}</strong>` + (step
      ? `<p>看「${chars[a]}」这一行。学习率取 0.5，正确字「${chars[b]}」的分数往上调，其他候选字的分数往下调。</p>
        <code>原分数　${decimals(before)}<br>新分数　${decimals(after)}</code>
        <p>再遇到「${chars[a]}」，接「${chars[b]}」的机会从 <b>${(100*p[b]).toFixed(1)}%</b> 变成 <b>${(100*softmax(after)[b]).toFixed(1)}%</b>。${atEnd ? '这就是一轮训练。' : '其他行没动。'}</p>`
      : `<p>先建词表，字下面的小数字是编号。${chars.length} 个字互相接，需要 ${chars.length} × ${chars.length} 个分数。</p>
        <p>刚开始全是 0，每个字的机会都是 1/${chars.length}。第一题只改紫色这行。猜猜绿色这一格应该变大还是变小？</p>`)
    root.querySelector('.slow-actions span').textContent = '已学 ' + step + ' / ' + history.length + ' 对'
    go.hidden = guessing
    go.textContent = atEnd ? '再看一遍' : step ? '我来改下一对' : '学习「' + chars[a] + ' → ' + chars[b] + '」'
    go.onclick = () => {
      if (atEnd) return reset()
      if (step) guessing = true
      else step++
      render()
      if (guessing) grid.querySelector('button').focus()
    }
  }
  function reset() { step=0; guessing=false; render() }
  root.querySelector('.restart').onclick = select.onchange = reset
  reset()
}

function demo(root, source) {
  root.innerHTML = `<form class="tryout mine">
    <h2>夜猫赢了，橘猫跑了。模型分得清吗？</h2>
    <p>先猜两队会接什么动作。用默认输入训练，你的程序会分别从「夜」和「橘」写起。改成 10 轮，能同时猜对吗？也可以换一批弹幕单独续写。</p>
    <div><label>训练弹幕<input name="text" value="${teamText}" maxlength="64" required></label>
      <label>验证弹幕<input name="valid" value="夜猫跑了！" maxlength="64" required></label>
      <label>开头<input name="seed" value="夜" maxlength="2" required></label>
      <label>轮数<select name="epochs"><option>4</option><option>0</option><option>1</option><option>10</option></select></label>
      <button class="primary">训练并续写</button></div><div role="status"></div>
    </form>`
  const form = root.querySelector('form')
  const output = form.querySelector('[role=status]')
  const button = form.querySelector('button')
  let revision = 0
  form.oninput = () => { revision++; output.textContent = '' }
  form.onsubmit = async e => {
    e.preventDefault()
    const {text, valid, seed, epochs} = Object.fromEntries(new FormData(form))
    const chars = [...new Set(text)]
    const version = revision
    if ([...text].length<2 || chars.length>16 || [...valid].length<2) {
      output.textContent = '每条至少写两个字，训练弹幕别超过 16 种字。'
      return
    }
    if (!chars.includes(seed) || [...valid].some(c=>!chars.includes(c))) {
      output.textContent = '训练弹幕之外的字没有编号。开头请填一个学过的字，验证弹幕也只能用词表里的字。'
      return
    }
    button.disabled = true
    output.textContent = '正在运行你的程序…'
    try {
      const {runPython} = await import('./runner.js')
      const inputs = demoInputs(text,valid,seed,+epochs)
      const {results,error} = await runPython(source,'model',inputs)
      if (revision !== version || !root.isConnected) return
      const failure = error || results.find(row=>row.error)?.error
      if (failure) {
        output.textContent = explainError(failure)
        return
      }
      const [,loss,p] = results[0].actual
      const written = results.map(row=>row.actual[0])
      if (written.some(s=>typeof s !== 'string') || !Number.isFinite(loss) || !Array.isArray(p) || p.length!==chars.length || !p.every(Number.isFinite)) throw Error()
      output.innerHTML = `<strong>${written.map(escape).join('　')}</strong>
        ${written.length === 2 ? `<p>${written.every(s=>s[1]==='猫')
          ? '读到「猫」后，两队都查同一行，贪心续写只能选同一个字。要让答案随队名变，就得让模型读到更早的字。'
          : '看看队名里的第二个字。模型能写出「猫」了吗？试着多训练几轮。'}</p>` : ''}
        <p>验证损失 ${loss.toFixed(4)}　·　均匀猜测 ${Math.log(chars.length).toFixed(4)}</p>
        <p>「${escape(seed)}」后面的机会　${chars.map((c,i)=>escape(c)+' '+(p[i]*100).toFixed(1)+'%').join('　')}</p>`
    } catch {
      if (revision === version) output.textContent = '没有拿到完整输出。用同样的参数在「自己换一组输入」中检查返回值。'
    } finally { button.disabled = false }
  }
}

export function modelPage(raw, records, save) {
  const index = raw === 'exam' ? exam.index : /^[1-8]$/.test(raw) ? Number(raw)-1 : -1
  const tested = i=>modelState(i,records).passed
  const progress = modelStages.filter(t=>tested(t.index)).length
  const next = modelStages.find(t=>!tested(t.index))?.index ?? exam.index
  const nav = `<nav aria-label="一字模型预备练习" class="model-nav">${navigator(records,index)}</nav>`
  const main = $('#main')
  if (index<0) {
    main.innerHTML = `<div class="content builder">
      <a href="#/map" class="text-button">${icon('Map')} 学习地图</a>
      <div class="lesson-head"><h1>预备练习 · 一字模型</h1>
      <p class="intro">只给模型看一个字，它能把弹幕接下去吗？用八个函数建词表、训练、续写、验证。想让它读到更早的字，也可以直接去写 <a href="#/gpt">结课项目 · 小型 GPT →</a></p></div>
      <section class="slow"></section>
      <div class="model-start"><h2>一字模型 · ${progress} / 8</h2>
      <a class="primary" href="${path(next)}">${progress===0?'开始写代码':progress===8?exam.title:'继续写'} ${icon('ArrowRight')}</a></div>
      <p>每步只给函数头，可以看思路。后面的程序只会调用你自己写过并通过测试的函数。也可以直接挑战阶段验收，在空白编辑器里从头写一遍。</p>${nav}
      <p>学完第 02 课就能开始。第 13 课后能训练，第 14 课后能续写，第 24 课后能用新句子验证模型。</p>
      <div class="further"><a href="#/project">回到项目实战</a><a href="${home}" target="_blank" rel="noopener">在自己的电脑上验收 ↗</a></div></div>`
    trace($('.slow'))
    return
  }
  const independent = index===exam.index
  const task = independent ? {...exam,cases:examCases(),rows:24} : {...modelStages[index],rows:12}
  const record = records[index]
  const {helpers,missing,passed} = modelState(index,records)
  main.innerHTML = `<div class="content builder">
    <a href="#/model" class="text-button">${icon('ArrowLeft')} 一字模型预备练习</a>
    <div class="lesson-head"><h1>${independent ? '阶段验收 · 独立写一字模型' : number(index+1)+'　'+task.title}</h1>
    <p class="intro">${independent?'这是一份独立草稿。编辑器不会放入之前的代码或参考实现。首次打开是空白，之后可以接着写。':'把 pass 换成你的代码。提交后会用多组输入检查。'}
    ${!independent ? `<a href="${lessonHref(task.after)}">回看第 ${number(task.after)} 课 ↗</a>` : ''}</p></div>
    ${independent ? '' : nav}
    <section class="build-work"></section><div class="tail" role="status"></div>
    <div id="demo"></div>
    <div class="further"><a href="${home}" target="_blank" rel="noopener">本机验收指南 ↗</a>
      ${independent?'<a href="#/model">回到分步练习</a>':'<a href="#/model/exam">跳到阶段验收 →</a>'}<a href="#/gpt">结课项目 · 小型 GPT →</a></div>
    </div>`
  const area = $('.build-work')
  if (missing!==undefined) {
    area.innerHTML = `<div class="brief"><h2>先准备自己的 ${modelStages[missing].fn} 函数</h2><p>${escape(task.goal)}</p>
      <p>这一关要调用前面写的代码。改过的函数需要重新测试，原来的草稿会保留。</p>
      <a href="${path(missing)}">去写「${label(missing)}」 →</a></div>`
    return
  }
  area.innerHTML = `${helpers?`<details class="extension"><summary>可用的函数 · ${dependencies(index).map(i=>modelStages[i].fn).join('、')}</summary>
    <p>以下是你写过的代码。当前测试和下载文件都会带上这些函数。</p><pre>${escape(helpers)}</pre></details>`:''}
    <div class="workbench"></div>`
  const tail = $('.tail'), box = $('#demo')
  function refresh() {
    if (!independent) $('.model-nav').innerHTML = navigator(records,index)
    tail.innerHTML = ''
    box.innerHTML = ''
    if (!record.passed) return
    const finish = index>=7
    tail.innerHTML = `<span class="good">${independent?'一字模型通过阶段验收，记得下载 my_model.py':'这一步已通过'}</span>
      ${independent ? `<a class="primary" href="#/gpt">从零写小型 GPT ${icon('ArrowRight')}</a>` :
        `<a class="primary" href="${path(index+1)}">${label(index+1)} ${icon('ArrowRight')}</a>`}`
    if (finish) demo(box,assemble(record.draft,task.fn,helpers))
  }
  function change(draft,ok) {
    const wasPassed = record.passed
    Object.assign(record,{draft,passed:ok,dependencies:helpers})
    const saved = save(index)
    if (wasPassed !== ok || !saved) refresh()
    if (!saved) tail.textContent = '当前版本未存到浏览器。请先下载备份，检查其他标签页是否已改稿。'
  }
  record.passed = passed
  editor(area.querySelector('.workbench'),task,{
    filename:index>=7?'my_model.py':task.fn+'.py', draft:record.draft,passed,helpers,
    onChange:draft=>change(draft,false),onPass:draft=>change(draft,true),
    onFail:()=>{if (record.passed) change(record.draft,false)}
  })
  refresh()
}
