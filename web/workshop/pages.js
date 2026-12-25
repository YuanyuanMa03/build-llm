import {mountPreview} from './playground.js'
import {projects, support} from './projects.js'
import {editor} from './editor.js'
import {primer} from './start.js'
import {icon, $, escape, celebrate} from '../ui.js'
import {number, lessonHref} from '../course.js'
import {storyOf} from './stories.js'
import robot from '../art/toto.svg'

const nextLink = (href,label) => `<a class="primary" href="${href}">${label} ${icon('ArrowRight',17)}</a>`

function lab(root, task, record, save, filename, update, helpers = '') {
  editor(root, task, {
    filename, primer:task===primer, helpers, draft:record.draft, passed:record.passed,
    onChange(draft) {
      record.draft = draft
      record.passed = false
      save()
      update()
    },
    onPass() {
      record.passed = true
      save()
      update()
      celebrate(root.querySelector('.report'))
    }
  })
}

export function startPage(data, save) {
  const record = data.primer ??= {}
  $('#main').innerHTML = `<div class="content orientation">
    <div class="banner"><div><span class="tag">入门指南 · 第 00 课</span>
      <h1>从零造语言模型</h1>
      <p>给你「一起去」，你会接「看电影」还是「散步」？语言模型读前文，给可能接上的字词分配机会。选出一个接在后面，再做同一件事，就能写出一整句。</p>
      ${nextLink(lessonHref(1),'直接体验第 1 课')}</div><img src="${robot}" alt="小 T"></div>
    <h2>先算清一条回复被选中的机会</h2>
    <p>本课只用四则运算。第一次接触 Python，可以先改下面这一行。到第 3 课，你就有了做推荐器的两个函数。接着学习如何从句子里更新分数，最后用没见过的句子检查模型。</p>
    <div class="vocabulary">
      <div><b>输入</b><code>一起 / 去</code><p>模型一次处理一小段文字，叫一个 token。这里把「一起」当作一段，实际怎么切由分词器决定。</p></div>
      <div><b>打分</b><code>[3, 2, 1]</code><p>模型在训练中学会给候选词打分。分数可以是任意实数，越高说明它越看好这个词。</p></div>
      <div><b>选择</b><code>一起去看电影</code><p>可以选分数最高的词，也能按机会大小抽签。改变这条规则，回答就可能不同。</p></div>
    </div>
    <div id="starter"></div><div class="tail"></div>
    <h2>接下来怎么学？</h2>
    <p>每课先自己判断，跟着推一遍，再做实验。写代码时先跑一遍有问题的版本，读懂「预期」和「实际」差在哪。最后换个场景，试着把原因讲给同学听。</p>
    <p>「夜猫赢了！」「橘猫跑了！」两队的名字都以「猫」结尾。要接对下一字，你得让模型想起前面是哪支队。下面两个项目都能在网页和离线包里用 Python 完成。</p>
    <p><a href="#/model" class="build-entry">预备练习 · 一字模型 →</a>第 2 课后就能开始。用一张表给下一个字打分，试试只看「猫」能猜对几队。</p>
    <p><a href="#/gpt" class="build-entry">结课项目 · 从零写小型 GPT →</a>你也可以直接挑战七关，写出能读前文的模型。用自己的句子训练，看看换一个队名，续写会不会跟着变。</p>
    <div class="further"><a href="#/map">查看七章路线</a><a href="#/project">看综合项目</a>
    <a href="https://github.com/YuanyuanMa03/build-llm/blob/main/docs/学习与环境准备.md" target="_blank" rel="noopener">准备本机环境 ↗</a></div></div>`
  function update() {
    $('.tail').innerHTML = record.passed ? nextLink(lessonHref(1),'通过了，去分第一张签') : ''
  }
  lab($('#starter'),primer,record,save,'chance.py',update)
  update()
}

export function projectPage(index, records, data, save) {
  const states = data.projects ??= [{},{},{}]
  const record = states[index]
  const task = projects[index]
  const helpers = support(index, records, states)
  if (record.dependencies !== helpers) record.passed = false
  $('#main').innerHTML = `<div class="content project">
    <div class="mini-title">项目实战</div><h1>${task.title}</h1>
    <nav class="project-links">${projects.map(({title},i) => `<a href="#/project/${i+1}" ${i===index?'aria-current="page"':''}>${number(i+1)} · ${title}</a>`).join('')}<a href="#/model">04 · 一字模型预备练习</a><a href="#/gpt">结课 · 从零写小型 GPT →</a></nav>
    <p>${task.intro}</p>
    <div id="playground"></div>
    <div class="dependencies">复用函数来自 ${task.needs.map(n=>`<a href="${lessonHref(n)}/code">第 ${number(n)} 课 · ${escape(storyOf(n).task.fn)}</a>`).join('')}
      ${index===2 ? '<a href="#/project/2">项目二 · train</a>' : ''}</div>
    <details class="extension"><summary>${icon('CodeXml',18)} 查看可用函数 ${icon('ChevronDown',16)}</summary>
      <p>优先使用你在前面通过测试的代码。缺少的函数会临时使用参考实现。运行前请阅读以下代码，下载的文件也会包含它们。</p>
      <pre>${escape(helpers)}</pre></details>
    <div id="project-code"></div>
    <div class="tail" role="status"></div>
    <section class="review"><h2>${icon('NotebookPen',20)} 交付前，再试一组数据</h2>
      <p>${[
        '把所有偏好设成 0，再只改变其中一项。记录概率变化，并说明为什么同一组约会选项能给出不同的推荐结果。',
        '固定训练文本 [0, 1, 0]，分别训练 0、1、10 轮。哪一格升得最多？如果下一个字恰好重复，它会猜对吗？',
        '训练集固定为 [0, 1, 0]。分别用 [0, 1, 0, 1] 和 [0, 0, 0, 0] 验证。记录两次损失，与 0.693 比较，解释为什么一直生成「冲啊冲啊」也可能得低分。'
      ][index]}</p><p>使用「自己换一组输入」验证猜想。下载 .py 文件，附上输入、实际输出、一个失败例和你准备怎样改。请同学从头运行，检查能否复现。</p>
      <a class="text-button" href="https://github.com/YuanyuanMa03/build-llm/blob/main/docs/项目实践.md" target="_blank" rel="noopener">查看进阶任务与验收标准 ↗</a>
    </section></div>`
  const refresh = mountPreview($('#playground'), index, task, record, helpers)
  function update() {
    refresh()
    $('.tail').innerHTML = record.passed ? `<span class="good">项目测试通过 · 记得下载自己的版本</span>
      ${index===2 ? `<a href="#/model" class="text-button">练习一字模型</a>${nextLink('#/gpt','从零写小型 GPT')}` : nextLink('#/project/' + (index+2),'下一项实战')}` : ''
  }
  lab($('#project-code'), task,record,() => {
    record.dependencies = helpers
    save()
  },task.fn + '.py',update,helpers)
  update()
}
