import { renderMarkdown } from './markdown.js'
import 'katex/dist/katex.min.css'

const sources = import.meta.glob('../[0-9]*.md', {query: '?raw', import: 'default'})

export async function read(name) {
  const source = await sources['../' + name + '.md']()
  return renderMarkdown(source)
}
