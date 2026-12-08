import { useMemo } from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'

const sizes = { sm: 14, md: 17, lg: 22 }
const wrappers = [['$$', '$$'], ['\\[', '\\]'], ['\\(', '\\)'], ['$', '$']]

export default function Formula({ latex, fallback, size, color, displayMode = false }) {
  const value = String(latex || fallback || '').trim()
  const wrapped = wrappers.find(([start, end]) => value.startsWith(start) && value.endsWith(end) && value.length > start.length + end.length)
  const source = wrapped ? value.slice(wrapped[0].length, -wrapped[1].length) : value
  const block = displayMode || wrapped?.[0] === '$$' || wrapped?.[0] === '\\['
  const plain = !latex && !wrapped && !/[\\^_{}]/.test(value)
  const markup = useMemo(() => {
    if (!source || plain) return null
    try {
      return katex.renderToString(source, { displayMode: block, trust: false, strict: 'ignore' })
    } catch {
      return null
    }
  }, [source, block, plain])

  const style = { color, fontSize: sizes[size], maxWidth: '100%' }
  if (!markup) return <span style={style}>{fallback || value}</span>
  return <span className={block ? 'block overflow-x-auto' : 'inline-block align-middle max-w-full overflow-x-auto'} style={style} dangerouslySetInnerHTML={{ __html: markup }} />
}
