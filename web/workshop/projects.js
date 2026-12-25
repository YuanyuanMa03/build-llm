import {storyOf} from './stories.js'

// 组合之前通过测试的函数。尚未学到的先借用参考版本，编辑器会标明来源。
export const projects = [
  {
    title:'做一个约会推荐器', needs:[3,1],
    intro:'阿梨说「想边逛边聊」。看电影、散步、逛剧情展，哪一项被抽中的机会最大？把第 3 课的打分函数接到第 1 课的抽签箱，换两种偏好试试。',
    fn:'recommend',
    goal:'menu 每行是一个活动的体验分，示例按 [剧情, 聊天] 排，表示能看多少故事、有多少机会聊天。0 看电影 [4, 0]，1 散步 [0, 4]，2 逛展 [3, 3]。taste 是对应的偏好权重。用 score 给每行打分，再用 softmax 转成概率，按原顺序返回。活动至少一项，特征数可变，每行与 taste 等长。',
    starter:`def recommend(menu, taste):
    scores = []
    for activity in menu:
        # TODO 给这项活动打分
        scores.append(0)
    return scores  # TODO 让机会加起来等于 1`,
    hint:'score(activity, taste) 一次给一项活动打分。等循环结束，才轮到 softmax 给所有活动一起分配机会。',
    solution:`def recommend(menu, taste):
    scores = [score(activity, taste) for activity in menu]
    return softmax(scores)`,
    cases:[
      {args:[[[4,0],[0,4],[3,3]],[1,1]],expected:[.10650698,.10650698,.78698604],label:'既想看故事也想聊天，逛剧情展排第一'},
      {args:[[[2],[1]],[0]],expected:[.5,.5],label:'唯一一项偏好为零，两个活动机会均等'},
      {args:[[[2,1],[1,1]],[-1,2]],expected:[.26894142,.73105858],label:'想多聊几句，剧情太多反而扣分'},
      {args:[[[10],[9]],[1000]],expected:[1,0],label:'偏好权重很大也要算得出推荐概率'}
    ]
  },
  {
    title:'训练一个应援弹幕模型', needs:[12],
    intro:'电竞社「星桥杯」开赛，室友往直播间发了句「冲啊冲」。你想让小 T 接着喊下去。只看前一个字，学习它后面最可能出现哪个字，这就能训练一个二元语言模型。完成第 13 课后试试。',
    fn:'train',
    goal:'弹幕 ids 是字编号列表，编号从 0 开始，词表共 size 个字。下面的两字示例中，0 是「冲」，1 是「啊」。表的行是前一个字，列是下一个字。每读到一对相邻字 (a,b)，用 score_gradient(table[a][:], b) 在副本上求梯度，保护原分数。原表第 a 行每格减去对应梯度的 0.5 倍。按原顺序训练 epochs 轮，返回分数表。',
    starter:`def train(ids, size, epochs):
    table = [[0.0] * size for _ in range(size)]
    for epoch in range(epochs):
        for i in range(len(ids)-1):
            a, b = ids[i], ids[i+1]
            # TODO 找到第 a 行，求梯度
            # TODO 用循环更新这一行
            pass
    return table`,
    hint:'先写 g = score_gradient(table[a][:], b)。末尾的 [:] 复制一行。即使梯度函数直接改写输入，你也能从原分数开始更新。再用 for j in range(size) 遍历列。第一个字对若是 0、1，两字同分时梯度为 [0.5, −0.5]。',
    solution:`def train(ids, size, epochs):
    table = [[0.0] * size for _ in range(size)]
    for _ in range(epochs):
        for i in range(len(ids)-1):
            a, b = ids[i], ids[i+1]
            g = score_gradient(table[a][:], b)
            for j in range(size):
                table[a][j] -= 0.5 * g[j]
    return table`,
    cases:[
      {args:[[0,1],2,1],expected:[[-.25,.25],[0,0]],label:'第一步只更新第 0 行'},
      {args:[[0,1,0],2,2],expected:[[-.43877033,.43877033],[.43877033,-.43877033]],label:'再练一轮，两行都应变得更有把握'},
      {args:[[0,0,1],2,1],expected:[[-.06122967,.06122967],[0,0]],label:'0 先接 0 再接 1，第二次要用更新后的第 0 行计算梯度'},
      {args:[[2,1],3,1],expected:[[0,0,0],[0,0,0],[-1/6,1/3,-1/6]],label:'词表扩大到三个字'},
      {args:[[1],2,5],expected:[[0,0],[0,0]],label:'单字组成不了相邻字对'}
    ]
  },
  {
    title:'让弹幕模型接受挑战', needs:[11],
    intro:'夜猫队就要翻盘了！看台从「冲啊冲啊」喊成了「冲冲冲冲」。小 T 还在按原来的节奏喊。它学会了加油，还是只会轮流发两个字？完成第 24 课后，拿两段新弹幕测一测。',
    fn:'evaluate',
    goal:'先用项目二的 train 在弹幕 ids 上训练四轮，0 代表「冲」，1 代表「啊」。用 cross_entropy 在每行的副本上打分，保护原表，求验证弹幕 valid 相邻字对的平均损失。再从 seed 连续生成 3 个字，每次选分数最高的字，同分选 0。返回 [平均损失, 新生成的三个编号]。验证弹幕至少有两个字。',
    starter:`def evaluate(ids, valid, seed):
    table = train(ids, 2, 4)
    loss = 0.0
    for i in range(len(valid)-1):
        # TODO 用验证集打分，不能再训练
        pass
    generated = []
    for _ in range(3):
        # TODO 选出下一个字，把它当成新的 seed
        pass
    return [loss, generated]`,
    hint:'用 table[valid[i]][:] 复制这一行，再交给 cross_entropy。这样打分时改动输入也不会影响后面的生成。目标是 valid[i+1]，总损失除以相邻字对的数量。生成时比较 table[seed] 的两列，记得更新 seed。',
    solution:`def evaluate(ids, valid, seed):
    table = train(ids, 2, 4)
    loss = 0.0
    for i in range(len(valid)-1):
        loss += cross_entropy(table[valid[i]][:], valid[i+1])
    generated = []
    for _ in range(3):
        scores = table[seed]
        seed = scores.index(max(scores))
        generated.append(seed)
    return [loss / (len(valid)-1), generated]`,
    cases:[
      {args:[[0,1,0],[1,0,1],0],expected:[0.2188672,[1,0,1]],label:'留出句也交替出现，优于均匀猜测'},
      {args:[[0,1,0],[1,1],1],expected:[1.626728,[0,1,0]],label:'新句改成重复字，同一个模型可能输给均匀猜测'},
      {args:[[0,1,0,0],[1,0,0,1,1],1],expected:[0.81203371,[0,0,0]],label:'冲后面既有啊也有冲。用四个字对算平均，生成时每次都重新查表'},
      {args:[[],[0,1],1],expected:[Math.log(2),[0,0,0]],label:'没有训练数据时回到均匀基线'}
    ]
  }
]

export function support(index, records, projectRecords) {
  const parts = projects[index].needs.map(id => {
    const task = storyOf(id).task
    const mine = records[id]?.program && records[id].draft
    return '# 第 ' + id + ' 课 · ' + (mine ? '你的实现' : '参考实现') + '\n' + (mine || task.solution)
  })
  if (index===2) {
    const dependencies = support(1,records,projectRecords)
    const previous = projectRecords[1]
    const mine = previous?.passed && previous.dependencies === dependencies && previous.draft
    parts.push(dependencies, '# 项目二 · ' + (mine ? '你的实现' : '参考实现') + '\n' + (mine || projects[1].solution))
  }
  return parts.join('\n\n')
}
