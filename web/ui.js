import {
  createElement, FlaskConical, Map, Bookmark, Moon, Sun, PanelLeftClose,
  Shapes, Network, TrendingDown, Dices, Blocks, Brain, Rocket, ChevronDown,
  ChevronLeft, ChevronRight, ChevronsRight, Play, Check, CircleCheck, RotateCcw, Lightbulb,
  ArrowRight, ArrowLeft, BookOpen, Download, CodeXml, Copy, Menu,
  Search, NotebookPen, Target, ArrowUpRight,
  CircleAlert, Sparkles
} from 'lucide'

const icons = {
  FlaskConical, Map, Bookmark, Moon, Sun, PanelLeftClose,
  Shapes, Network, TrendingDown, Dices, Blocks, Brain, Rocket, ChevronDown,
  ChevronLeft, ChevronRight, ChevronsRight, Play, Check, CircleCheck, RotateCcw, Lightbulb,
  ArrowRight, ArrowLeft, BookOpen, Download, CodeXml, Copy, Menu,
  Search, NotebookPen, Target, ArrowUpRight,
  CircleAlert, Sparkles
}
export const icon = (name, size = 18) => createElement(icons[name], {
  width: size, height: size, 'aria-hidden': 'true', 'stroke-width': 1.9,
}).outerHTML
export const escape = value => String(value).replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
export const $ = selector => document.querySelector(selector)
let timeout
export function toast(message) {
  const target = $('#toast')
  target.textContent = message
  target.hidden = false
  clearTimeout(timeout)
  timeout = setTimeout(() => { target.hidden = true }, 2300)
}

export function celebrate(container) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const { x, y, width, height } = container.getBoundingClientRect()
  for (let i = 0; i < 26; i++) {
    const dot = document.createElement('i')
    dot.className = 'confetti'
    const color = ['#f9c247','#8372ff','#2fc5a0','#fa8c72'][i % 4]
    dot.style.cssText = `top:${y + height / 2}px; left:${x + width / 2}px; background:${color}`
    document.body.append(dot)
    const dx = (Math.random() - .5) * 360
    dot.animate([
      { transform: 'translateY(0)' },
      { transform: `translate(${dx / 2}px, -${45 + Math.random() * 90}px) rotate(120deg)`, offset: .4 },
      { transform: `translate(${dx}px, 80px) rotate(420deg)`, opacity: 0 }
    ], {duration: 700 + Math.random() * 450, easing: 'ease-out'}).onfinish = () => dot.remove()
  }
}
