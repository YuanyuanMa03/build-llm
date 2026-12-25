import first from './lessons/softmax.js'
import parts from './lessons/parts.js'
import decoding from './lessons/decoding.js'
import engineering from './lessons/engineering.js'

export const course = [first, ...parts, ...decoding, ...engineering]
export const groups = [
  {start: 1, end: 4, name: '给词打分', icon: 'Shapes', intro: '从给词打分开始，看看机器怎样比较两个词。'},
  {start: 5, end: 10, name: '读懂上下文', icon: 'Network', intro: '让词从上下文找线索，再搭出一层 Transformer。'},
  {start: 11, end: 13, name: '从错误中学习', icon: 'TrendingDown', intro: '算出这次猜得有多离谱，找到下一步该往哪走。'},
  {start: 14, end: 19, name: '让文字接下去', icon: 'Dices', intro: '控制下一词的随机性，给生成过程加上记忆和位置。'},
  {start: 20, end: 21, name: '拼出一台小模型', icon: 'Blocks', intro: '跑一次迷你模型，再数一数真实模型的参数。'},
  {start: 22, end: 28, name: '让模型听懂要求', icon: 'Brain', intro: '从《西游记》学读写，再让模型听懂指令和偏好。'},
  {start: 29, end: 33, name: '让模型跑得更快', icon: 'Rocket', intro: '省显存、提吞吐，最后到 Notebook 里运行真实模型。'}
]
export const groupOf = id => groups.find(g => id >= g.start && id <= g.end)
export const number = n => String(n).padStart(2, '0')
export const defaults = lesson => Object.fromEntries(lesson.controls.map(c => [c.key, c.value]))
export const finished = record => ['predict','calculate','lab','program','quiz'].every(k => record?.[k] === true)
export const lessonHref = id => '#/lesson/' + number(id)
