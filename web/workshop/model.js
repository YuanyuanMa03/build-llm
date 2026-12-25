import {softmax} from '../lessons/softmax.js'

// 用浏览器独立计算期望值和教学图。学生的实现只收到参数，不会调用这些函数。
export function trainTrace(text, epochs, rate) {
  const chars = [...new Set(text)]
  const ids = [...text].map(c => chars.indexOf(c))
  const table = chars.map(() => chars.map(() => 0))
  const history = []
  for (let epoch = 0; epoch < epochs; epoch++) {
    for (let i = 1; i < ids.length; i++) {
      const a = ids[i-1], b = ids[i]
      const before = table[a]
      const p = softmax(before)
      table[a] = before.map((v,j) => v + rate * (Number(j === b)-p[j]))
      history.push({a,b,p,before,after:table[a],epoch,i})
    }
  }
  return {table,chars,history}
}

export function expectedModel(text, valid, seed, n, epochs, rate) {
  const {table, chars} = trainTrace(text,epochs,rate)
  const ids = [...valid].map(c=>chars.indexOf(c))
  const rows = table.map(softmax)
  const scores = ids.slice(1).map((y,i)=>-Math.log(rows[ids[i]][y]))
  let id = chars.indexOf(seed), out = seed
  const first = rows[id]
  for (let i = 0; i < n; i++) {
    const row = table[id]
    id = row.indexOf(Math.max(...row))
    out += chars[id]
  }
  return [out,scores.reduce((a,b)=>a+b,0)/scores.length,first]
}

const check = (label,args,expected) => ({label,args,expected})
const trial = (label,...args) => check(label,args,expectedModel(...args))
export const teamText = '夜猫赢了！橘猫跑了！'
export function demoInputs(text, valid, seed, epochs) {
  const other = seed === '夜' ? '橘' : seed === '橘' ? '夜' : ''
  const seeds = text === teamText && other ? [seed,other] : [seed]
  return seeds.map(s=>[text,valid,s,4,epochs,.5])
}

const finalCases = [
  trial('冲接啊，啊再接冲。输出包含起始字。','冲啊冲','冲啊冲啊','冲',3,4,.5),
  trial('只换验证文本，训练和生成都不应改变。','冲啊冲','冲冲冲冲','冲',3,4,.5),
  trial('零轮，按词表顺序打破平局。','夜猫赢','猫赢','猫',4,0,.3),
  trial('同一行连续遇到不同目标，不能先平均再更新。','约约走约','约走约','约',2,2,.2),
  trial('一个字的词表，零个续写字。','哈哈','哈哈哈','哈',0,3,.5),
  trial('换个队名与学习率，找对起始行。','夜猫冲啊夜猫赢','夜猫赢夜','猫',7,3,.7),
  ...demoInputs(teamText,'夜猫跑了！','夜',4).map(args=>trial('从「' + args[2] + '」写起，读到「猫」时会接什么？',...args))
]

export function examCases() {
  const cards = ['雨','海','星','蓝','猫','龙','桃','风']
  const take = () => cards.splice(Math.floor(Math.random()*cards.length),1)[0]
  const a = take(), b = take(), c = take()
  return [...finalCases, trial('临场换词表，用失败报告里的参数可以复测。', a+b+a+c+a+b,c+b+a+c,b,5,2,.35)]
}

export const modelStages = [
  {
    title:'给字编号', fn:'vocab', args:'text', after:2, needs:[],
    goal:'把训练文本变成一个不重复的字符列表，按第一次出现的顺序排列。列表下标就是编号。空文本返回空列表。',
    guide:['先拿纸写「夜猫冲啊夜猫赢」。从左到右，遇到已经写下的字就略过。','for c in text 会逐字读取。「c not in chars」能判断这个字是否是第一次见。不要把训练文本本身去重。'],
    hint:'从空列表开始，用 append 记下第一次见到的字。用 set 直接转列表可能打乱编号。',
    cases:[check('第二个冲沿用 0 号',['冲啊冲'],['冲','啊']), check('保留首次出现的顺序',['夜猫冲啊夜猫赢'],[...'夜猫冲啊赢']), check('标点也是字',['啊！啊！'],['啊','！']),check('空文本',[''],[])]
  },
  {
    title:'把句子变成题', fn:'pairs', args:'text, chars', after:2, needs:[0],
    goal:'chars 是给定的词表。让每个字预测右边紧挨着的字，按顺序返回 [[当前编号, 目标编号], …]。词表含输入的所有字。少于两个字返回空列表。',
    guide:['「冲啊冲」里的「啊」身兼两职。它是第一题的答案，也是第二题的输入。三个字只有两道题。','chars.index(c) 查出 c 的编号。验证时也要用原来的 chars，不能按新的出场顺序重新编号。','先把每个字换成编号。i 从 0 开始，最后一个目标在 i + 1，所以循环只走到倒数第二个字。'],
    hint:'在纸上把编号写两遍，第二行往左挪一格。每一列就是一组输入和目标。',
    cases:[check('两道题共享中间的字',['冲啊冲',['冲','啊']],[[0,1],[1,0]]),check('验证文本沿用训练词表',['猫赢猫猫',[...'夜猫赢']],[[1,2],[2,1],[1,1]]),check('单字没有目标',['猫',['猫']],[]),check('无输入',['',[]],[])]
  },
  {
    title:'分数变概率', fn:'probs', args:'row', after:3, needs:[],
    goal:'row 是已知当前字后，每个候选字的原始分数。写出稳定的 Softmax，返回等长概率列表。row 至少有一项。',
    guide:['把「冲」那行的 [0, 0] 想成两个谁也没赢过的候选字。它俩各占多少？','用 math.exp 算指数前先减去最高分。这会让最大的一份正好为 1。最后每一份都除以同一个总量。'],
    hint:'输入 [1000, 1000] 也应该各占一半。先平移，再取指数，最后归一化。',
    cases:[check('第一次猜，一人一半',[[0,0]],[.5,.5]),check('负分也参与',[[2,-1,0]],softmax([2,-1,0])),check('大数不会溢出',[[1000,1001]],softmax([0,1])),check('一个候选',[[-3]],[1])]
  },
  {
    title:'从错误中学一次', fn:'update', args:'row, target, rate', after:12, needs:[2],
    goal:'给一行分数做一次梯度下降，返回更新后的整行。target 是正确字的编号，rate 是学习率。每次都用更新前的概率一起算完梯度。',
    guide:['调用你刚写的 probs(row)。若「冲」后接「啊」，模型猜 [0.5, 0.5]，正确分配是 [0, 1]。','每个位置用预测概率减正确分配，得到 [0.5, −0.5]。把原分数减去学习率乘梯度，学习率为 0.5 时得到 [−0.25, 0.25]。','只有正确位置要减 1。一个循环里反复改分又重算概率会让后面的结果依赖列顺序。'],
    hint:'单独存好概率列表，把 target 那一项减去 1，即得到一整行梯度。',
    cases:[check('啊的分数提高',[[0,0],1,.5],[-.25,.25]),check('三个候选，正确字在最左边',[[0,0,0],0,.3],[.2,-.1,-.1]),check('非零分数也按真实概率更新',[[1,-1],1,.5],trainTraceRow([1,-1],1,.5)),check('学习率为零时原样返回',[[1,2],0,0],[1,2])]
  },
  {
    title:'训练整张表', fn:'fit', args:'text, chars, epochs, rate', after:13, needs:[1,3],
    goal:'建一张全零方表，行和列都按 chars 排列。读完所有相邻字对算一轮，共读 epochs 轮。遇到 [a,b] 就调用 update，只替换第 a 行。返回训练后的分数表。',
    guide:['每一行回答一个问题，例如「刚读到冲，下一字打几分？」。V 个字需要 V 行，每行 V 个数。','每次循环新建一行。先用 pairs(text, chars) 制作题目，再用两层循环依次遍历轮数和题目。','用 table[a] = … 接住 update 的结果。别在每轮开头重新清空分数。'],
    hint:'若读到「冲冲啊」，两次都要写第 0 行。第二次应在第一次的结果上继续学。',
    cases:[check('冲接啊，只改第一行',['冲啊',[...'冲啊'],1,.5],[[-.25,.25],[0,0]]),check('词表顺序由调用者指定，不能重新编号',['冲啊',[...'啊冲'],1,.5],[[0,0],[.25,-.25]]),check('同一行改两遍',['冲冲啊',[...'冲啊'],2,.4],trainTrace('冲冲啊',2,.4).table),check('没训练时是方形零表',['夜猫赢',[...'夜猫赢'],0,.1],Array.from({length:3},()=>[0,0,0])),check('未作为输入的字保留零行',['夜猫冲啊夜猫赢',[...'夜猫冲啊赢'],3,.2],trainTrace('夜猫冲啊夜猫赢',3,.2).table)]
  },
  {
    title:'让模型续写', fn:'write', args:'table, chars, seed, n', after:14, needs:[0],
    goal:'从词表里的单字 seed 出发，贪心续写 n 个字。每次选当前行分数最高的字，同分选编号最小的。返回包含 seed 的完整字符串。',
    guide:['先手写一次「冲→啊→冲」。如果每次都查「冲」那行，结果会变成「冲啊啊」。','用 text[-1] 找刚写下的字，用 chars.index 查行。row.index(max(row)) 会挑出第一个最高分的位置。','训练时下一题来自原文，生成时下一题来自模型自己的选择。不需要先算概率，Softmax 不改变名次。'],
    hint:'每轮给字符串末尾追加一个字，再用这个新字查表。n 是新增的字数。',
    cases:[check('每一步都重新查行',[[[0,2],[2,0]],[...'冲啊'],'冲',3],'冲啊冲啊'),check('平局取最早编号',[[[0,0],[0,0]],[...'夜猫'],'猫',2],'猫夜夜'),check('零步只保留开头',[[[0]],['星'],'星',0],'星'),check('三字成环',[[[0,2,0],[0,0,2],[3,0,0]],[...'一起走'],'起',4],'起走一起走')]
  },
  {
    title:'拿新句子考试', fn:'loss', args:'table, chars, valid', after:24, needs:[1,2],
    goal:'用验证文本 valid 的每一对相邻字考模型。只查表，不更新。返回正确字的平均负对数概率。文本至少两个字，均在训练词表内。',
    guide:['每次用真实前一个字查行，再用真实后一个字取概率。即便猜错，下一题仍然用原文。','单题扣分是 −math.log(正确字的概率)。为每道题加分，最后除以字对数。','若分差特别大，先算概率可能下溢。令 m 为行最大值，扣分可直接写成 m − 正确分数 + ln(所有 exp(分数 − m) 之和)。'],
    hint:'[0,0] 上两个目标都扣 ln 2。三个字只有两项扣分。不要在验证集里调用 update。',
    cases:[check('均匀猜测',[[[0,0],[0,0]],[...'冲啊'],'冲冲啊'],Math.LN2),check('每一题按真实上文查行',[[[0,1],[2,0]],[...'冲啊'],'啊啊冲'],(Math.log(1+Math.exp(2))+Math.log(1+Math.exp(-2)))/2),check('真实上文从冲换成啊，第二题要换行',[[[0,1],[2,0]],[...'冲啊'],'冲啊冲'],(Math.log1p(Math.exp(-1))+Math.log1p(Math.exp(-2)))/2),check('大分差也能记分',[[[1000,0],[0,0]],[...'冲啊'],'冲啊'],1000)]
  },
  {
    title:'接通整台模型', fn:'model', args:'text, valid, seed, n, epochs, rate', after:24, needs:[0,4,5,6],
    goal:'把前面写的七个函数串起来。用 text 学习，用 valid 考试，从单字 seed 开始续写 n 字。返回 [含开头的完整字符串, 验证平均损失, seed 那一行的概率列表]。',
    guide:['只用训练文本构建词表。把词表、轮数 epochs 和学习率 rate 一起交给训练函数。','训练一次，固定同一张表。分别用它做续写、验证，并读取 seed 的下一字分布。','前两个用例只换了验证集。如果生成结果或起始分布变了，检查有没有用验证集训练。'],
    hint:'先在纸上列出手里每个函数的输入、输出，然后按顺序调用它们。概率列表按训练词表顺序返回。',
    cases:finalCases
  }
].map((task,index) => ({...task,index,starter:`def ${task.fn}(${task.args}):\n    pass`}))

function trainTraceRow(row,target,rate) {
  return softmax(row).map((v,i)=>row[i]-rate*(v-Number(i===target)))
}

export const exam = {
  fn:'model', index:8, title:'阶段验收', needs:[], starter:'',
  goal:'从空白写出 model(text, valid, seed, n, epochs, rate)。对 text 按字首次出现的顺序建词表，零分起步，按原序逐字对做 epochs 轮交叉熵梯度下降，每次只用当前字预测下一字，学习率为 rate。返回 [含 seed 的贪心续写字符串, valid 上的平均交叉熵, seed 行的下一个字概率列表]。从词表里的单字开始，续写 n 个字，同分取最早编号。n 和 epochs 是非负整数，rate 可以是 0。验证文本至少两个字，所有字都在训练词表内。',
  hint:'手算一次「冲啊冲」。会有几行，第一行何时改变？换成「冲冲冲冲」验证时，哪些输出不能变？'
}

// 依赖保存的是测过的真实源码。上游被编辑后，下游必须重新通过，且保留每份草稿。
export function dependencies(index) {
  const used = new Set()
  function collect(i) {
    for (const n of modelStages[i].needs) {
      collect(n)
      used.add(n)
    }
  }
  if (index < modelStages.length) collect(index)
  return [...used].sort((a,b)=>a-b)
}

export function modelState(index, records) {
  const needed = dependencies(index)
  const helpers = needed.map(n=>records[n]?.draft ?? '').join('\n\n')
  const missing = needed.find(n=>!modelState(n, records).passed)
  const record = records[index]
  const passed = Boolean(record?.draft && record.passed && missing === undefined && helpers === record.dependencies)
  return {helpers, missing, passed}
}
