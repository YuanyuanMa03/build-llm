import MarkdownIt from 'markdown-it'
import { katex } from '@mdit/plugin-katex'
import { highlight } from './highlight.js'

const md = new MarkdownIt({
  html: false,
  highlight: (source, lang) => lang === 'python' ? highlight(source) : '',
}).use(katex, {logger: code => ['unicodeTextInMathMode', 'newLineInDisplayMode'].includes(code) ? 'ignore' : 'warn', trust: false, throwOnError: false})

md.renderer.rules.link_open = (tokens, i, options, env, renderer) => {
  const token = tokens[i]
  const href = token.attrGet('href')
  const lesson = href.match(/^(\d\d)-[\w-]+\.md$/)
  if (lesson) token.attrSet('href', '#/read/' + lesson[1])
  if (href === 'README.md') token.attrSet('href', '#/map')
  if (href.startsWith('https://')) {
    token.attrSet('target', '_blank')
    token.attrSet('rel', 'noopener noreferrer')
  }
  return renderer.renderToken(tokens, i, options)
}

export const renderMarkdown = source => md.render(source)
