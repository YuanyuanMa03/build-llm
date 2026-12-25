# 互动课接口

## 一课的五个步骤

先在 [workshop](../workshop) 里找课号。第 01 课在 `start.js`，第 02–13 课在 `foundations.js`，第 14–23 课在 `generation.js`，第 24–33 课在 `production.js`。同一课的 `id` 与本目录的实验、根目录的讲义和 Notebook 保持一致。

1. 遇见问题。先用 `story` 给出可观察的现象。用 `ask` 和 `options` 让学生预测，`answer` 从 0 编号，`why` 按选项逐项解释。第 01 课改为在 `chat.js` 分配并抽取候选词。
2. 推一遍。每个 `steps` 条目含标题、口语解释、一个可复算的例子。`check` 给另一组输入、单位、数值答案、提示与解题过程。在 `tests/workshop.test.js` 写出独立计算式。
3. 做实验。常规实验用本目录里的 `compute`。第 06、07、19、22、24、29 课分别在 `masking.js`、`tokens.js`、`operations.js` 处理手动操作。只有达成目标才调用 `passed()`，下方的对照实验选做。
4. 写代码。为 `task` 指定 `fn`、`goal`、`starter`、`hint`、`solution` 和多组 `cases`。每组含 `args`、`expected` 和描述边界的 `label`。浏览器和测试使用同一 MicroPython 包。起始程序应能运行且至少有一项不通过，参考解须全部通过。改第 01、03、11、12 课时连同 `projects.js` 的复用接口、成品和下载脚本一起核对。
5. 换题试试。本目录的 `quiz` 给新条件，检验学生能否把同一原理用到另一道题。

每课用 `bridge` 把实验接到真实的模型计算。`problem` 提一个具体问题，`example` 解释如何下手，`trace` 给出能手算的中间值，再用 `transfer` 换条件，`answer` 供学生核对推理。用 `task.guide` 逐段解释起始代码，至少保留一个能识别典型误解的用例。

浏览器验收时先故意做错，检查反馈，再独立修正。核对当前步骤、刷新后的进度、改稿后失效的测试记录，以及手机端的交互。离线版还要检查单文件中的解释器能运行。改[造模型](../workshop/model.js)时，分步练习只组合已经通过的本人源码，独立验收从空白开始。同步检查[本机验收器](../../mini_lm/verify.py)与网页输出。

## 实验接口

第 1 课有专用的抽词界面，其余课程按顺序放在 `parts.js`、`decoding.js` 和 `engineering.js`，各自默认导出数组。课程数据和计算函数使用原生 JavaScript。下例展示数据格式，文案均为纯文本。

```js
{
  id: 2, name: '向量与矩阵', // 短目录名
  title: '两串编号，怎么变成约会行程？', // h1 不用加课名和编号
  intro: '...', // 约 45-75 字，生活问题、朴素方案的不足，引入实验
  lab: '给周末约会排两站', // 实验名 12字内
  goal: '...', // 一句话的操作挑战，明确可验证的目标
  controls: [ // 1-3个，可不止1种控件
    {key:'x', label:'聊天', min:0, max:10, step:1, value:1, unit:'分'},
    {key:'m', label:'方案', options:['直接相加','乘起来'], value:0}, // options 索引值，建议 2-4 项
    // 可选动作按钮 value 为累计点击数，可选 max 限制点击次数
    {key:'n', label:'再抽一次', action:true, value:0}
  ],
  compute({x,m,n}) { // 纯函数，不能 Math.random，需要随机用点击数等做 seed
    return {
      // 以下图表至少一种，按教学需要选 1-2 种
      bars: [{label:'电影', value:x, text:x+'分'}, {label:'散步',value:-2}], // 支持负值，text 可选；默认按最大绝对值缩放，建议2-6项
      max:10, // 可选，图表值域
      matrix: { rows:['行1','行2'], cols:['A','B'], values:[[1,0],[0.2,0.8]] }, // 热图，值为数值，null 表示遮挡
      tokens: ['阿焰','标记','风龙'], // 分词序列，或 [{text:'悟空', active:true},{text:'上'}]
      vectors: [{label:'猫', x:1, y:3},{label:'狗', x:2,y:1}], // 坐标图
      vectorLimit: 4, // 固定坐标轴范围，避免拖动时参照物跟着缩放
      series: [3,2,1,0], // 折线图
      // 可选的辅助说明，放在图中
      caption: '...', // 动态数字/等式/结果，40字以内
      // 必须
      feedback: '...', // 随输入变化的口语反馈或提示，照顾初态、失败、成功，70字以内
      solved: x===3 && m===1 // 初态 false，任意满足即 true
    }
  },
  takeaway: '...', // 实验后原理总结，衔接代码，约 65-120 字
  code: '...', // 固定示例，单独运行即可打印结果。使用标准库和 NumPy
  quiz: {
    question: '...', // 换个场景验证是否理解
    choices: ['...', '...', '...'], // 简短自然
    answer: 1, // 正确项下标从0起
    explain: ['...', '...', '...'] // 每项对应一条具体反馈
  }
}
```

修改 Python 片段后，在仓库根目录运行 `python scripts/record.py` 重新录制 `web/replays.json`。录制会执行各课代码，请先审阅示例。使用固定输入和随机种子，以便重复核对。

运行 `npm test` 检查控件取值、目标可达性、数值与回放源码的一致性。无限次点击的控件只抽查前几次。测试不替代对教学结论的核实。
