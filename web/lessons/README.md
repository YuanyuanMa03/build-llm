# 互动课接口

第 1 课有专用的抽词界面，其余课程按顺序放在 `parts.js`、`decoding.js` 和 `engineering.js`，各自默认导出数组。课程数据和计算函数使用原生 JavaScript。下例展示数据格式，文案均为纯文本。

```js
{
  id: 2, name: '向量与矩阵', // 短目录名
  title: '怎样把一只猫装进数字里？', // h1 不用加课名和编号
  intro: '...', // 约 45-75 字，生活问题、朴素方案的不足，引入实验
  lab: '给小猫画像', // 实验名 12字内
  goal: '...', // 一句话的操作挑战，明确可验证的目标
  controls: [ // 1-3个，可不止1种控件
    {key:'x', label:'身高', min:0, max:10, step:1, value:1, unit:'cm'},
    {key:'m', label:'方案', options:['直接相加','乘起来'], value:0}, // options 索引值，建议 2-4 项
    // 可选动作按钮 value 为累计点击数，可选 max 限制点击次数
    {key:'n', label:'再抽一次', action:true, value:0}
  ],
  compute({x,m,n}) { // 纯函数，不能 Math.random，需要随机用点击数等做 seed
    return {
      // 以下图表至少一种，按教学需要选 1-2 种
      bars: [{label:'小猫', value:x, text:x+'cm'}, {label:'小狗',value:-2}], // 支持负值，text 可选；默认按最大绝对值缩放，建议2-6项
      max:10, // 可选，图表值域
      matrix: { rows:['行1','行2'], cols:['A','B'], values:[[1,0],[0.2,0.8]] }, // 热图，值为数值，null 表示遮挡
      tokens: ['悟空','上','天'], // 分词序列，或 [{text:'悟空', active:true},{text:'上'}]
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
