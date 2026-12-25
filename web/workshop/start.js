export const first = {
  id:1, short:'给心动的人回消息',
  story:'暗恋了半个学期的阿梨，突然约你周六见。你打出「一起去」，输入法却总接「看电影」。能不能保留最常用的回复，也给「逛展」和「散步」留点机会？',
  steps:[
    ['先把分数当抽签数','6 张签里有 3 张写着「看电影」。每张签被抽到的机会一样，所以看电影有一半机会。这份机会的大小叫概率，它不能是负数。','看电影  3 ÷ (3 + 2 + 1) = 50%'],
    ['可分数有时是负的','模型给出的原始分数叫 logits，负分只代表不那么看好。散步变成 −1 分，照旧计算会得到负概率。总不能往箱子里投负一张签吧？','散步  −1 ÷ (3 + 2 − 1) = −25%'],
    ['把每个分数都变成正数','用约等于 2.718 的数 e 当底，算 e 的分数次方。0 分换 1 份，−1 分换约 0.37 份。分数越大，份额越多。份额可以是小数。','3、2、−1 分  →  20.09、7.39、0.37 份'],
    ['再看每个词占多少','每份除以总份数，三份概率刚好加成 1。这两步合起来叫 Softmax。它保留原来的排名，哪怕得负分的词也有机会被选到。','散步  0.37 ÷ (20.09 + 7.39 + 0.37) ≈ 1.3%']
  ],
  check:{
    ask:'阿梨问几点碰面。模型给「两点、三点、四点」打分，取指数后分别得到 6、3、1 份。抽到「三点」的概率是多少？请填百分数。',
    unit:'%',value:30,hint:'3 份是「三点」的份额。三个词加起来有多少份？再乘 100 写成百分数。',
    reason:'3 ÷ (6 + 3 + 1) × 100 = 30。题目给的已经是份额，不需要再取一次指数。'
  },
  task:{
    goal:'修好输入法的最后一步。scores 是一组原始分数。代码已经算好正的份额 weights，但忘了把每一份换成概率。改一行，让函数返回一组和为 1 的概率。',
    fn:'softmax',
    guide:[
      '第 1–3 行，scores 是输入的分数列表。max 找最高分，[] 建一个空列表，准备装每个词的份额。',
      '第 4–5 行，for 每次取出一个分数。先减最高分防止数字太大，再用 math.exp 算 e 的幂，append 把结果放到列表末尾。',
      '第 6–10 行，sum 算出总份额。用 [0, 0] 试一遍，weights 应是 [1, 1]，total 是 2。现在想一想，每次放进 result 的应该是 1 还是 0.5？'
    ],
    starter:`def softmax(scores):
    top = max(scores)
    weights = []
    for score in scores:
        weights.append(math.exp(score - top))
    total = sum(weights)
    result = []
    for w in weights:
        result.append(w)  # TODO 每份占总数的多少？
    return result`,
    hint:'for w in weights 会依次取出每个份额 w。把 w 除以总份数 total，除法用 /。append 会把括号里的结果放进列表。',
    solution:`def softmax(scores):
    top = max(scores)
    weights = [math.exp(score - top) for score in scores]
    total = sum(weights)
    return [w / total for w in weights]`,
    cases:[
      {args:[[0,0]],expected:[0.5,0.5],label:'两个词同分，各占一半'},
      {args:[[3,2,-1]],expected:[0.7213991843,0.2653879288,0.01321288695],label:'得负分的词也有正概率'},
      {args:[[1003,1002,999]],expected:[0.7213991843,0.2653879288,0.01321288695],label:'每个词加 1000，结果相同且不溢出'},
      {args:[[-5]],expected:[1],label:'只剩一个候选词时，概率为 1'}
    ]
  }
}

export const primer = {
  fn:'chance', goal:'下面的函数会算一个词被抽中的机会。第一行定义函数，括号里是收到的两个数。return 后面的式子决定交回什么结果。把加号改为除号 /，再运行测试。',
  starter:`def chance(count, total):
    return count + total`,
  hint:'count 是这个词的签数，total 是所有签数。3 张占 6 张的一半。',
  solution:`def chance(count, total):
    return count / total`,
  cases:[
    {args:[3,6],expected:0.5,label:'看电影占一半'},
    {args:[1,4],expected:0.25,label:'四张里只有一张'},
    {args:[0,8],expected:0,label:'零张签不会被抽中'}
  ]
}
