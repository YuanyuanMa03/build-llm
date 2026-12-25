import assert from 'node:assert/strict'
import {readFileSync, readdirSync, writeFileSync, unlinkSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {course} from '../web/course.js'

// 单文件分发也必须保留第三方声明。只处理本次构建生成的两个文件。
const path = 'offline/Build-LLM.html'
const notices = 'offline/THIRD_PARTY.md'
const html = readFileSync(path, 'utf8')
const licenses = readFileSync(notices, 'utf8').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
assert.match(licenses, /Copyright/)
assert.match(html, /<\/body>/)
assert.doesNotMatch(html, /<(?:script|link) [^>]*?(?:src|href)="(?!data:)/)
const [script] = html.matchAll(/<script type="module"[^>]*>([\s\S]+?)<\/script>/g)
assert.doesNotMatch(script[1], /\bimport\(/)
execFileSync(process.execPath, ['--input-type=module', '--check'], {input:script[1]})

const expected = readdirSync('.').filter(f => /^\d\d-.*\.ipynb$/.test(f))
assert.equal(expected.length, course.length)
const embedded = new Set(Array.from(html.matchAll(/data:application\/octet-stream;base64,([\w+/=]+)/g), m => m[1]))
assert.ok(embedded.has(readFileSync('web/gpt/runtime/numpy.bin','base64')), '离线包缺少 GPT 运行环境')
for (const name of expected) {
  assert.ok(embedded.has(readFileSync(name, 'base64')), `${name} 缺失或与源文件不同`)
}
writeFileSync(path, html.replace('</body>', () => `<template id="third-party-licenses">${licenses}</template>\n</body>`))
unlinkSync(notices)
console.log(`${path} 已内嵌第三方许可和 ${expected.length} 份通过原文件比对的 Notebook。`)
