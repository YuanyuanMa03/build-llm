import {first} from './start.js'
import foundations from './foundations.js'
import generation from './generation.js'
import production from './production.js'

export const stories = [first, ...foundations, ...generation, ...production]
export const storyOf = id => stories.find(item => item.id === id)
export const stages = ['遇见问题','推一遍','做实验','写代码','换题试试']
export const achievements = ['predict','calculate','lab','program','quiz']
export const stageDone = (record, n) => record?.[achievements[n]] === true
export function parseNumber(input) {
  const value = input.trim().replaceAll('−', '-').replace(/[０-９．－]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248))
  if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(value)) return Number(value)
}
export function splitTickets(tickets) {
  const [cinema,show,walk] = tickets
  const used = cinema + show + walk
  if (used !== 6) return `还剩 ${6-used} 张签。每张签被抽到的机会都一样。`
  if (!walk) return '散步没有签，就永远抽不到。先给它一张，再想想另外两种。'
  if (cinema !== walk*3) return `散步有 ${walk} 张，看电影要有它的 3 倍。试试重新分配。`
  if (show !== walk*2) return '逛展的签数要是散步的 2 倍。'
  return ''
}
