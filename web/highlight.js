import hljs from 'highlight.js/lib/core'
import python from 'highlight.js/lib/languages/python'

hljs.registerLanguage('python', python)
export const highlight = source => hljs.highlight(source, {language: 'python'}).value
