import Formula from './Formula'

// Сначала распознаём блочные разделители, затем строчные. Экранированный
// доллар в обычном тексте сохраняется как символ валюты.
const tokens = /\\\$|\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$((?:\\.|[^$\\\n])+?)\$/g

export default function RichText({ children, className = '', style, color }) {
  const text = String(children ?? '')
  const parts = []
  let offset = 0
  for (const match of text.matchAll(tokens)) {
    parts.push(text.slice(offset, match.index))
    const [, dollars, brackets, parentheses, inline] = match
    parts.push(match[0] === '\\$' ? '$' : <Formula key={match.index} latex={dollars ?? brackets ?? parentheses ?? inline} displayMode={Boolean(dollars || brackets)} color={color} />)
    offset = match.index + match[0].length
  }
  parts.push(text.slice(offset))
  return <span className={className} style={style}>{parts}</span>
}
