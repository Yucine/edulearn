import Formula from './Formula'

// Рендерит inline LaTeX в тексте: $...$, \( ... \), \[ ... \].
// Обычный текст остаётся текстом, HTML не интерпретируется.
export default function RichText({ children, className = '', style, color = 'var(--ink)' }) {
  const text = String(children ?? '')
  const re = /\$([^$]+)\$|\\\((.+?)\\\)|\\\[([\s\S]+?)\\\]/g
  const out = []
  let last = 0
  let match
  while ((match = re.exec(text))) {
    if (match.index > last) out.push(text.slice(last, match.index))
    const latex = match[1] || match[2] || match[3]
    out.push(<Formula key={`${match.index}-${out.length}`} latex={latex} color={color} />)
    last = re.lastIndex
  }
  if (last < text.length) out.push(text.slice(last))
  return <span className={className} style={style}>{out.length ? out : text}</span>
}
