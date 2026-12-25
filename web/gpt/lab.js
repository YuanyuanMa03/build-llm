import corpus from '../../gpt/train.txt?raw'
import trainCLI from '../../gpt/train.py?raw'
import verify from '../../gpt/verify.py?raw'
import replay from './replay.py?raw'
import heldout from '../../gpt/valid.txt?raw'
import {escape, icon} from '../ui.js'
import {download} from '../workshop/editor.js'
import {runNumPy} from './python.js'
import program from './lab.py?raw'

const fmt = x => Number(x).toFixed(3)
const swap = text => text.replace(/北桥|风龙/g,s=>s==='北桥'?'风龙':'北桥')
const percent = x => (Number(x)*100).toFixed(1) + '%'

function losses(history) {
  const rows = history.map(row=>row.map(Number))
  const start = rows[0], end = rows.at(-1)
  const best = rows.reduce((a,b) => a[2] <= b[2] ? a : b)
  const max = Math.max(0.1,...rows.flatMap(r=>r.slice(1)))
  const x = i => 12+456*i/end[0], y = v => 135-120*v/max
  const curve = (k,color) => `<polyline stroke="${color}" stroke-width="3" fill="none" stroke-linejoin="round"
    points="${rows.map(r=>x(r[0])+','+y(r[k])).join(' ')}"/>
    ${rows.map(r=>`<circle fill="${color}" cx="${x(r[0])}" cy="${y(r[k])}" r="4"><title>第 ${r[0]} 步 · ${fmt(r[k])}</title></circle>`).join('')}`
  return `<h3>猜下一个字，错得少了吗？</h3>
    <div class="g-metrics"><b>训练　${fmt(start[1])} → ${fmt(end[1])}</b><b>验证　${fmt(start[2])} → ${fmt(end[2])}</b></div>
    <svg viewBox="0 0 480 165" role="img" aria-label="训练和验证的平均交叉熵，横轴为步数，纵轴为损失，越低越好">
      <path d="M12 15H468M12 75H468M12 135H468" stroke="var(--border)" stroke-dasharray="4"/>
      ${curve(1,'var(--violet)')}${curve(2,'var(--green)')}
      <g font-size="13" fill="var(--body)"><text x="12" y="158">起点</text><text x="468" y="158" text-anchor="end">${end[0]} 步</text></g>
    </svg>
    <p>平均损失越低，分给正确字的概率整体越高。记录中验证损失最低的是第 <b>${best[0]}</b> 步（${fmt(best[2])}）。${best===end?'再加训练步数，看看验证损失还会不会降。':'后面继续训练，验证表现反而变差了。试着在最低点停下。'}</p>
    <details><summary>逐步对账</summary><table><thead><tr><th>步数</th><th>训练损失</th><th>验证损失</th></tr></thead><tbody>
    ${rows.map(([s,t,v])=>`<tr><td>${s}</td><td>${fmt(t)}</td><td>${fmt(v)}</td></tr>`).join('')}</tbody></table></details>`
}

function attention({prompt,weights},head) {
  const chars = Array.from(prompt)
  const last = weights[head].at(-1)
  const focus = last.indexOf(Math.max(...last))
  return `<div class="g-scroll"><table class="g-grid" aria-label="各位置的注意力百分比"><thead><tr><th>读 →</th>
    ${chars.map(c=>`<th>${escape(c)}</th>`).join('')}</tr></thead>
    <tbody>${weights[head].map((row,i)=>`<tr><th>${escape(chars[i])}</th>${row.map((v,j)=>j>i?
      '<td class="g-masked" aria-label="未来位置">×</td>':
      `<td style="background:rgba(126,103,247,${0.05+Number(v)*0.47})" title="第 ${i+1} 位读第 ${j+1} 位 · ${percent(v)}">${Math.round(v*100)}%</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div><p>横着读一行。× 是看不到的未来。末行「${escape(chars.at(-1))}」给第 ${focus+1} 个字「${escape(chars[focus])}」的权重最大，约 ${percent(last[focus])}。切换头看它们怎么分工。单张图无法证明模型用了哪条线索，还要改开头做对照。</p>`
}

function results(panel,model) {
  panel.innerHTML = `<div class="g-results">
    <div class="g-row"><h3>训练前后，同一句开头</h3><small>${Number(model.params).toLocaleString()} 个参数 · 第 ${Number(model.history.at(-1)[0])} 步</small></div>
    <div class="g-pair">${model.predictions.map(p=>`<div>
      <p>训练前　${escape(p.prompt)}<s>${escape(p.before)}</s></p>
      <strong>训练后　${escape(p.prompt)}<mark>${escape(p.after)}</mark></strong>
      <p>下一个字　${p.top.map(([c,v])=>`<b>${escape(c)} ${percent(v)}</b>`).join('　')}</p>
    </div>`).join('')}</div>
    <p>上面列出调温前概率最高的三个候选字（词表不足三个时全部列出）。试试两个没训练过的组合，再删去首字，比较预测。</p>
    <div class="g-row g-retry"><button data-testpair>换成「夜猫快守 / 橘猫快守」</button><button data-cut>两句都去掉首字</button>
      <a download="my_gpt.npz">${icon('Download',16)} 下载末步权重 .npz</a></div>
    <div class="g-pack"><a download="build-llm-gpt.zip">${icon('Download',18)} 下载完整项目 .zip</a>
      <p>带走本次代码、语料、权重、实验记录和报告提纲。解压后在装有 NumPy 的环境里运行 <code>python3 replay.py</code>，可对比本机和网页的续写。</p></div>
    <div class="g-pair g-charts"><div>${losses(model.history)}</div>
    <div><h3>最后一个字在看谁？</h3>
      <div class="g-row g-toggle">${['第一句','第二句','头 1','头 2'].map((s,i)=>`<button data-view="${i}">${s}</button>`).join('')}</div>
      <div data-attention></div>
    </div></div>
    <p>小数据能检验实现，也容易被记住。换一组没训练过的句式，记录它第一次答错的例子，别从两次命中推断它懂得对话。</p>
    </div>`
  let line=0, head=0
  function inspect() {
    panel.querySelectorAll('[data-view]').forEach((b,i)=>{
      b.setAttribute('aria-pressed',String(i===line || i===head+2))
      b.onclick = () => { if (i<2) line=i; else head=i-2; inspect() }
    })
    panel.querySelector('[data-attention]').innerHTML = attention(model.predictions[line],head)
  }
  inspect()
  for (const [name,data] of [['my_gpt.npz',model.weights],['build-llm-gpt.zip',model.archive]]) {
    if (typeof data!=='string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) throw Error('生成文件失败，请检查返回值。')
    const type = name.endsWith('.zip') ? 'application/zip' : 'application/octet-stream'
    const bytes = Uint8Array.from(atob(data),c=>c.charCodeAt(0))
    panel.querySelector('[download="'+name+'"]').href = URL.createObjectURL(new Blob([bytes],{type}))
  }
}

export function laboratory(root,source,demo,signal,draft={},onTrain=()=>{}) {
  root.innerHTML = `<div class="g-row"><h2>${icon('FlaskConical',23)} ${demo?'先做一次对照实验':'训练我写的 GPT'}</h2>
    <strong class="g-tag">${demo?'示范程序 · 不计入验收':'使用你的 my_gpt.py'}</strong></div>
    <p>夜猫队去北桥，橘猫队去风龙。两条指令只差第一个字。如果模型只看「去」，它能把两队分开吗？</p>
    <form><fieldset>
    <div class="g-pair"><label>第一句开头<input name="first" value="夜猫集合去" required></label>
      <label>第二句开头<input name="second" value="橘猫集合去" required></label></div>
    <details><summary>换语料、调步数和生成方式</summary>
    <p>每行一句。留几句新组合只用来评分，里面的字要在训练集出现过。两份各限 1200 字，共用一个最多 128 字的词表。</p>
    <div class="g-pair"><label>训练集 · 用来更新参数<textarea name="train" rows="6" maxlength="1200" required></textarea></label>
      <label>验证集 · 只评分<textarea name="valid" rows="6" maxlength="1200" required></textarea></label></div>
    <div class="g-row g-retry"><button type="button" data-swap>互换北桥和风龙</button>
    <button type="button" data-original>恢复示例语料</button>
    <button type="button" data-data>下载两份语料和实验记录</button></div>
    <div class="g-row"><label>训练步数<input name="steps" type="number" value="300" min="1" max="600" required></label>
      <label>续写字数<input name="count" type="number" value="3" min="1" max="32" required></label>
      <label>温度<input name="temperature" type="number" value="0" min="0" max="2" step="0.1" required></label></div>
    <p>温度为 0 每次挑最高分，调到 0.8 则按概率抽取。固定随机种子 7 方便复现。窗口 12 字，特征 16 维，2 个头，学习率 0.01。</p></details>
    <div class="g-row"><button class="primary" type="submit"></button>
    <small>第一次载入约 10 MiB · 本机运行，离开页面前请下载结果</small></div>
    </fieldset></form>
    <button class="text-button" data-stop hidden>停止运行</button>
    <p role="status"></p><div data-results></div>`
  const find = s => root.querySelector(s)
  const form = find('form'), f = form.elements
  const panel = find('[data-results]'), status = find('[role=status]'), stop = find('[data-stop]')
  let model, pending
  function clearResults() {
    panel.querySelectorAll('a[download]').forEach(a=>URL.revokeObjectURL(a.href))
    panel.replaceChildren()
  }
  function update(retrain) {
    if (retrain) model = null
    clearResults()
    status.textContent = ''
    find('[type=submit]').innerHTML = icon('Play',16) + (model?'用当前权重重新生成':'从零训练并生成')
  }
  function restore() {
    f.train.value = corpus
    f.valid.value = heldout
    f.first.value = '夜猫集合去'
    f.second.value = '橘猫集合去'
    update(true)
  }
  restore()
  if (draft.values) {
    for (const [name,value] of draft.values) f[name].value = value
    find('details').open = draft.open
  }
  find('[data-original]').onclick = restore
  find('[data-swap]').onclick = () => {
    for (const area of [f.train,f.valid]) area.value = swap(area.value)
    update(true)
    status.textContent = '重新训练，看看两队的目的地会不会跟着变。'
  }
  const settings = () => ({
    train:f.train.value, valid:f.valid.value, steps:+f.steps.value,
    count:+f.count.value, temperature:+f.temperature.value, prompts:[f.first.value,f.second.value]
  })
  find('[data-data]').onclick = () => download('experiment.json',JSON.stringify({
    ...settings(),seed:7,context:12,d:16,heads:2,lr:0.01,history:model?.history,
    predictions:panel.childElementCount ? model?.predictions : undefined
  },null,2))
  form.addEventListener('invalid', e=>{
    const more = e.target.closest('details')
    if (more) more.open = true
  },true)
  form.oninput = e => update(['train','valid','steps'].includes(e.target.name))
  signal.addEventListener('abort',()=>{
    pending?.abort()
    clearResults()
    // 编辑模型使旧权重失效，保留本页输入，方便修完代码再训练。
    draft.values = Array.from(form.querySelectorAll('[name]'),e=>[e.name,e.value])
    draft.open = find('details').open
  },{once:true})
  stop.onclick = () => pending?.abort()
  form.onsubmit = async e => {
    e.preventDefault()
    if (pending || signal.aborted) return
    const task = {source,...settings(),demo,weights:model?.weights,history:model?.history,
      scripts:{'train.py':trainCLI,'replay.py':replay,'verify.py':verify}}
    pending = new AbortController()
    find('fieldset').disabled = true
    clearResults()
    status.textContent = model ? '正在用已训练的权重续写…' : `正在载入 NumPy，在本机训练 ${task.steps} 步…`
    stop.hidden = false
    try {
      const {result,error} = await runNumPy(program,task,pending.signal)
      if (pending.signal.aborted || signal.aborted) { status.textContent='已停止。'; return }
      if (error || result?.problem) throw Error(error || result.problem)
      const next = {...model,...result}
      results(panel,next)
      model = next
      if (!task.weights) onTrain()
      find('[type=submit]').innerHTML = icon('Play',16) + ' 用当前权重重新生成'
      function retry(prompts) {
        f.first.value = prompts[0]
        f.second.value = prompts[1]
        form.requestSubmit()
      }
      find('[data-testpair]').hidden = ![corpus,swap(corpus)].includes(task.train)
      find('[data-testpair]').onclick = () => retry(['夜猫快守','橘猫快守'])
      find('[data-cut]').hidden = task.prompts.some(s=>Array.from(s).length<2)
      find('[data-cut]').onclick = () => retry(task.prompts.map(s=>Array.from(s).slice(1).join('')||s))
      status.textContent = task.weights ? '续写完成，本次没有更新参数。' : '训练完成。改开头或温度可复用权重，改语料或步数会重新训练。'
    } catch (err) {
      status.textContent = pending.signal.aborted ? '已停止。' : String(err.message)
    } finally {
      pending = null
      stop.hidden = true
      find('fieldset').disabled = false
    }
  }
}
