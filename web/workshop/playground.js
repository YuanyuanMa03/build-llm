import {softmax} from '../lessons/softmax.js'
import {assemble,explainError} from './evaluate.js'

const dates = ['看电影', '散步', '逛展']
const menu = [[4,0], [0,4], [3,3]]
const labels = ['看看推荐结果', '训练并续写', '比较两场弹幕']
const fields = [
  `<label>阿梨发来消息<select name="taste">
      <option value="1,1">想看点故事，也想和你聊天</option>
      <option value="2,-1">今天想安静地看完一个故事</option>
      <option value="0,1">我有好多话想跟你讲</option>
      <option value="0,0">你来选吧，都好</option>
    </select></label>`,
  `<label>训练弹幕（按首次出现给字编号）<input name="chat" value="夜猫冲啊夜猫加油夜猫冲啊" maxlength="48" required></label>
    <label>开头<input name="seed" value="夜" maxlength="2" required></label>
    <label>轮数<select name="epochs"><option>4</option><option>0</option><option>1</option><option>10</option></select></label>`,
  `<label>训练用的弹幕<input name="train" value="冲啊冲" maxlength="48" required></label>
    <label>新一场的弹幕<input name="valid" value="冲冲冲冲" maxlength="48" required></label>`
]

const percentage = x => (100*x).toFixed(1) + '%'
const firstMax = row => row.indexOf(Math.max(...row))

// 用户文本只在页面上转成编号。解释器收到的是普通的数值列表。
export function example(index, values) {
  if (index === 0) {
    const taste = values.taste.split(',').map(Number)
    return {
      args:[menu, taste],
      describe(p) {
        const choices = dates.map((name,i) => name + ' ' + percentage(p[i]))
        return '偏好 [' + taste.join(', ') + ']　→　' + choices.join(' · ') +
          (new Set(p).size === 1 ? '。打成平手了！' : '。最有可能去' + dates[firstMax(p)] + '。')
      }
    }
  }
  if (index === 1) {
    const chars = [...values.chat.trim()]
    const vocab = [...new Set(chars)]
    const seed = vocab.indexOf(values.seed.trim())
    if (chars.length < 2 || vocab.length > 16) throw new Error('至少写两个字，先试一条不同字符不超过 16 个的弹幕。')
    if (seed < 0) throw new Error('开头填一个在训练弹幕里出现过的字。没见过的字还没有编号。')
    return {
      args:[chars.map(c=>vocab.indexOf(c)), vocab.length, Number(values.epochs)],
      describe(table) {
        let i = seed, text = vocab[i]
        const p = softmax(table[i])
        for (let n = 0; n < 10; n++) {
          i = firstMax(table[i])
          text += vocab[i]
        }
        return '「' + text + '」第一步接「' + vocab[firstMax(p)] + '」的概率为 ' + percentage(Math.max(...p)) +
          '。每次都取最高分，同分选编号小的字。换成零轮再看，模型还记得队名吗？'
      }
    }
  }
  const ids = text => {
    if (!/^[冲啊]{2,48}$/u.test(text)) throw new Error('这个模型的词表只有「冲」和「啊」。每条弹幕至少输入两个字，先去掉空格和标点。')
    return [...text].map(c => c === '冲' ? 0 : 1)
  }
  return {
    args:[ids(values.train), ids(values.valid), 0],
    describe([loss, words]) {
      const compare = Math.abs(loss-Math.LN2) < 1e-5 ? '接近' : loss < Math.LN2 ? '优于' : '差于'
      return '从「冲」开始，生成「冲' + words.map(i => '冲啊'[i]).join('') + '」。新一场的平均损失 ' +
        loss.toFixed(4) + '，' + compare + '均匀猜测的 0.6931。只换新一场的弹幕，为什么生成结果不变？'
    }
  }
}

export function mountPreview(root, index, task, record, helpers) {
  root.innerHTML = `<form class="tryout">
    <h2>试试成品 <small></small></h2>
    <div>${fields[index]}<button type="submit" class="primary">${labels[index]}</button></div>
    <p role="status"></p>
  </form>`
  const button = root.querySelector('button')
  const status = root.querySelector('p')
  let revision = 0
  function reset() {
    revision++
    root.querySelector('small').textContent = task.fn + ' · ' + (record.passed ? '使用你的通关代码' : '预览参考实现')
    status.textContent = ''
  }
  root.oninput = reset
  root.querySelector('form').onsubmit = async e => {
    e.preventDefault()
    const version = revision
    try {
      const {args, describe} = example(index, Object.fromEntries(new FormData(e.currentTarget)))
      const code = assemble(record.passed ? record.draft : task.solution,task.fn,helpers)
      button.disabled = true
      status.textContent = '正在本机运行…'
      const {runPython} = await import('./runner.js')
      const {results, error} = await runPython(code, task.fn, [args])
      if (version !== revision || !root.isConnected) return
      const failure = error || results[0].error
      status.textContent = failure ? explainError(failure) : describe(results[0].actual)
    } catch (err) {
      if (version === revision) status.textContent = err.message
    } finally {
      button.disabled = false
    }
  }
  reset()
  return reset
}
