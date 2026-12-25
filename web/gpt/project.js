export const stages = [
  {title:'给每个位置出题', lessons:[22], goal:'把「夜猫赢了！」切成输入和答案。检查每个相邻字对恰好用过一次。'},
  {title:'建立九张参数表', lessons:[2,8], goal:'用两次查表告诉模型「这是哪个字、它在第几位」，再把每行向量调到合适的尺度。'},
  {title:'让两个头各自看前文', lessons:[5,6,7], goal:'只改最后一个字，前几个位置的输出应该原封不动。用遮罩堵住偷看答案的路。'},
  {title:'组装一层 Transformer', lessons:[9,10,11,20], goal:'把注意力、残差和前馈层串起来。给每个候选字打分，算出猜错的代价。'},
  {title:'手写整层反向传播', lessons:[12,23], goal:'从打分倒推回字表。让验收器逐个拨动 188 个小模型参数，核对你算出的梯度。'},
  {title:'让损失真的下降', lessons:[13,24], goal:'用 Adam 更新全部参数，训练时把验证题藏好。看模型什么时候开始只记住原题。'},
  {title:'把新字送回模型', lessons:[14,15], goal:'先选分数最高的字，再试按概率采样。反复填入新字，长度超过窗口后继续写。'},
]

export const key = 'build-llm:gpt:v1'
export const prefix = 'import numpy as np\n\n'
export function sections(source) {
  const parts = source.split(/^# %% [1-7]\r?$/m).slice(1).map(s => s.trim() + '\n')
  if (parts.length !== stages.length) throw Error('GPT 文件缺少分段标记。')
  return parts
}

export function project(storage, starter) {
  let raw, data, writable = true
  try {
    raw = storage.getItem(key)
    data = JSON.parse(raw)
  } catch { writable = false }
  const parts = sections(starter).map((s,i) => typeof data?.parts?.[i]==='string' ? data.parts[i] : s)
  const state = {
    parts, exam:typeof data?.exam === 'string' ? data.exam : '',
    through:Number.isInteger(data?.through) && data.through>=0 && data.through<=7 ? data.through : 0,
    trained:data?.trained===true && data?.passed===true && Boolean(data?.exam),
    passed:data?.passed===true && Boolean(data?.exam)
  }
  return {
    state,
    source(step) { return step==='exam' ? state.exam : prefix + parts.slice(0,step).join('\n\n') },
    edit(step,text) {
      if (step==='exam') {
        state.exam = text
        state.passed = state.trained = false
      } else {
        parts[step-1] = text
        state.through = Math.min(state.through,step-1)
      }
    },
    complete(step) {
      if (step==='exam') state.passed = true
      else state.through = Math.max(state.through,step)
    },
    trained() {
      if (state.passed) state.trained = true
    },
    save() {
      try {
        if (!writable) return false
        if (storage.getItem(key)!==raw) return false
        const json = JSON.stringify(state)
        storage.setItem(key,json)
        raw = json
        return true
      } catch { return false }
    }
  }
}
