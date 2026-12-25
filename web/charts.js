import {escape} from './ui.js'

const format = x => {
  if (x === 0) return '0'
  if (Math.abs(x) >= 1e6 || Math.abs(x) < .001) return x.toExponential(2)
  return String(+x.toFixed(3))
}

function bars({bars, max}) {
  const bound = Math.max(max || 0, ...bars.map(b => Math.abs(b.value))) || 1
  const signed = bars.some(b => b.value < 0)
  const origin = signed ? 50 : 0
  return `<div class="bars">${bars.map(({label, value, text}, i) => {
    const width = Math.abs(value) / bound * (100 - origin)
    return `<div class="bar-row color-${i % 5}">
      <span>${escape(label)}</span>
      <div class="track ${signed ? 'signed' : ''}"><i style="left:${value < 0 ? origin - width : origin}%;width:${width}%"></i></div>
      <b>${escape(text ?? format(value))}</b></div>`
  }).join('')}</div>`
}

function matrix({rows, cols, values}) {
  const max = Math.max(...values.flat().map(Math.abs)) || 1
  return `<div class="matrix"><table><thead><tr><th></th>${cols.map(c => `<th>${escape(c)}</th>`).join('')}</tr></thead>
  <tbody>${rows.map((row, i) => `<tr><th>${escape(row)}</th>${values[i].map(n => {
    const ratio = Math.abs(n) / max
    return n === null ? '<td class="masked" aria-label="已遮挡">×</td>' :
      `<td style="--level:${(ratio * 52 + 8).toFixed(1)}%;--base:${n < 0 ? 'var(--orange)' : 'var(--violet)'}">${format(n)}</td>`
  }).join('')}</tr>`).join('')}</tbody></table></div>`
}

function vectors(items, limit = 1) {
  return `<div class="vectors">
    <svg viewBox="-125 -95 250 190" aria-label="二维向量" role="img">
      <path d="M-118 0H118 M0 -86V86" stroke="var(--muted)" opacity=".5" />
      ${items.map(({x, y}, i) => {
        const a = Math.atan2(-y, x) * 180 / Math.PI
        const len = Math.hypot(x, y) / limit * 75
        return `<g class="color-${i % 5}" transform="rotate(${a})" stroke="var(--color)" stroke-width="3" stroke-linecap="round">
          <path d="M0 0H${len}"/>${len > 5 ? `<path fill="none" d="M${len-6} -4l6 4-6 4"/>` : ''}
        </g>`
      }).join('')}
    </svg>
    <div class="legend">${items.map((v, i) => `<span class="color-${i % 5}">${escape(v.label)} (${format(v.x)}, ${format(v.y)})</span>`).join('')}</div>
  </div>`
}

function plot(values) {
  const lo = Math.min(...values), hi = Math.max(...values)
  const points = values.map((v, i) => [50 + 255 * i / (values.length - 1 || 1), 145 - (v - lo) / (hi - lo || 1) * 126])
  const last = points.at(-1)
  return `<svg class="series" viewBox="0 0 325 175" role="img" aria-label="曲线数据 ${values.map(format).join('，')}">
    <g fill="var(--muted)" font-size="11">
      <text x="44" y="23" text-anchor="end">${format(hi)}</text>
      <text x="44" y="149" text-anchor="end">${format(lo)}</text>
      <text x="50" y="164" text-anchor="middle">0</text>
      <text x="305" y="164" text-anchor="middle">${values.length-1}</text>
    </g>
    <path d="M50 19H305M50 82H305M50 145H305" stroke="var(--line)" stroke-dasharray="3 3"/>
    <polyline points="${points.join(' ')}" stroke="var(--violet)" stroke-width="2.5" stroke-linejoin="round" fill="none"/>
    <circle cx="${last[0]}" cy="${last[1]}" r="4" fill="var(--violet)"/>
  </svg>`
}

export function charts(result) {
  const {tokens, caption} = result
  return `${tokens ? `<div class="tokens">${tokens.map(t =>
    `<span class="${t.active ? 'active' : ''}">${escape(t.text ?? t)}</span>`
  ).join('')}</div>` : ''}
  <div class="plots">
    ${result.vectors ? vectors(result.vectors, result.vectorLimit) : ''}
    ${result.matrix ? matrix(result.matrix) : ''}
    ${result.series ? plot(result.series) : ''}
    ${result.bars ? bars(result) : ''}
  </div>
  ${caption ? `<div class="caption">${escape(caption)}</div>` : ''}`
}
