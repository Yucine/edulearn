// Собственный лёгкий рендер формул — без внешних библиотек и CSS-файлов.
// Причина: подключение стилей KaTeX через сборщик оказалось ненадёжным в
// этом окружении (см. историю правок), поэтому вместо стороннего пакета
// здесь простой парсер небольшого подмножества LaTeX, который рендерит
// формулу через обычные <span> с инлайн-стилями — без единой внешней
// зависимости, а значит и без риска, что стили не подключатся.

const SYMBOLS = {
  pi: 'π', mu: 'μ', rho: 'ρ', alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ',
  Delta: 'Δ', theta: 'θ', lambda: 'λ', sigma: 'σ', Sigma: 'Σ', omega: 'ω', Omega: 'Ω',
  pm: '±', mp: '∓', cdot: '·', times: '×', div: '÷',
  approx: '≈', equiv: '≡', ne: '≠', leq: '≤', geq: '≥', lt: '<', gt: '>',
  Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔', to: '→', infty: '∞',
  uparrow: '↑', downarrow: '↓', degree: '°',
  sum: '∑', prod: '∏', int: '∫',
}

// --------------------------- Парсер ---------------------------
function parseLatex(str) {
  let i = 0
  const peek = () => str[i]
  const eof = () => i >= str.length

  function parseGroup() {
    i++ // '{'
    const nodes = parseSequence(['}'])
    if (peek() === '}') i++
    return nodes
  }

  function parseArg() {
    while (!eof() && peek() === ' ') i++
    if (peek() === '{') return parseGroup()
    if (eof()) return []
    return [parseSingleAtom()]
  }

  function parseCommand() {
    i++ // '\'
    if (eof()) return { type: 'text', value: '\\' }
    if (!/[a-zA-Z]/.test(peek())) {
      // спецсимволы-команды вроде \; \, \! — просто небольшой пробел
      i++
      return { type: 'space', size: 0.25 }
    }
    let name = ''
    while (!eof() && /[a-zA-Z]/.test(peek())) {
      name += str[i]
      i++
    }
    if (name === 'dfrac' || name === 'frac' || name === 'tfrac') {
      const num = parseArg()
      const den = parseArg()
      return { type: 'frac', num, den }
    }
    if (name === 'sqrt') return { type: 'sqrt', content: parseArg() }
    if (name === 'text') return { type: 'group', content: parseArg() }
    if (name === 'vec') return { type: 'vec', content: parseArg() }
    if (name === 'qquad' || name === 'quad') return { type: 'space', size: name === 'qquad' ? 1.4 : 0.7 }
    if (name === 'left' || name === 'right') {
      // LaTeX left/right delimiters are layout hints; the delimiter itself follows
      // immediately and is rendered by the normal parser.
      return { type: 'space', size: 0 }
    }
    if (name === 'sin' || name === 'cos' || name === 'tan' || name === 'ln' || name === 'log') {
      return { type: 'text', value: name }
    }
    if (name in SYMBOLS) return { type: 'text', value: SYMBOLS[name] }
    return { type: 'text', value: name }
  }

  function parseSingleAtom() {
    if (peek() === '\\') return parseCommand()
    if (peek() === '{') return { type: 'group', content: parseGroup() }
    const ch = str[i]
    i++
    return { type: 'text', value: ch }
  }

  function parseAtomWithScripts() {
    const base = parseSingleAtom()
    let sub = null
    let sup = null
    while (peek() === '_' || peek() === '^') {
      if (peek() === '_') {
        i++
        sub = parseArg()
      } else {
        i++
        sup = parseArg()
      }
    }
    if (sub || sup) return { type: 'scripted', base, sub, sup }
    return base
  }

  function parseSequence(stopChars) {
    const nodes = []
    while (!eof() && !stopChars.includes(peek())) {
      nodes.push(parseAtomWithScripts())
    }
    return nodes
  }

  try {
    return parseSequence([])
  } catch {
    return [{ type: 'text', value: str }]
  }
}

// --------------------------- Рендер ---------------------------
function RenderNodes({ nodes }) {
  // Соседние обычные символы склеиваем в один текстовый узел — так и опрятнее,
  // и пробелы между ними не теряются
  const out = []
  let buffer = ''
  const flush = () => {
    if (buffer) {
      out.push(<span key={out.length}>{buffer}</span>)
      buffer = ''
    }
  }
  nodes.forEach((n) => {
    if (n.type === 'text') {
      buffer += n.value
    } else {
      flush()
      out.push(<RenderNode key={out.length} node={n} />)
    }
  })
  flush()
  return <>{out}</>
}

function RenderNode({ node }) {
  switch (node.type) {
    case 'text':
      return <span>{node.value}</span>
    case 'group':
      return <RenderNodes nodes={node.content} />
    case 'space':
      return <span style={{ display: 'inline-block', width: `${node.size}em` }} />
    case 'frac':
      return (
        <span
          style={{
            display: 'inline-flex',
            flexDirection: 'column',
            verticalAlign: 'middle',
            margin: '0 0.18em',
            textAlign: 'center',
            fontSize: '0.88em',
          }}
        >
          <span style={{ padding: '0 0.18em', borderBottom: '1.4px solid currentColor', lineHeight: 1.35 }}>
            <RenderNodes nodes={node.num} />
          </span>
          <span style={{ padding: '0 0.18em', lineHeight: 1.35 }}>
            <RenderNodes nodes={node.den} />
          </span>
        </span>
      )
    case 'sqrt':
      return (
        <span style={{ display: 'inline-flex', alignItems: 'flex-start', margin: '0 0.05em' }}>
          <span style={{ fontSize: '1.05em', marginRight: '0.03em' }}>√</span>
          <span style={{ borderTop: '1.4px solid currentColor', paddingTop: '0.04em', paddingLeft: '0.1em' }}>
            <RenderNodes nodes={node.content} />
          </span>
        </span>
      )
    case 'vec':
      return (
        <span>
          <RenderNodes nodes={node.content} />
          <span style={{ fontSize: '0.7em', verticalAlign: 'super', marginLeft: '0.02em' }}>→</span>
        </span>
      )
    case 'scripted': {
      const hasBoth = node.sub && node.sup
      // Частый случай: только степень ИЛИ только индекс — используем
      // обычный vertical-align, это надёжнее самодельных сдвигов
      if (!hasBoth) {
        return (
          <span style={{ display: 'inline' }}>
            <RenderNode node={node.base} />
            <span style={{ fontSize: '0.7em', verticalAlign: node.sup ? 'super' : 'sub', lineHeight: 0 }}>
              <RenderNodes nodes={node.sup || node.sub} />
            </span>
          </span>
        )
      }
      // Редкий случай: и степень, и индекс одновременно — степень строго
      // сверху, индекс строго снизу относительно базовой линии символа
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center' }}>
          <RenderNode node={node.base} />
          <span style={{ display: 'inline-flex', flexDirection: 'column', fontSize: '0.7em', lineHeight: 1.1, marginLeft: '0.03em' }}>
            <span>
              <RenderNodes nodes={node.sup} />
            </span>
            <span>
              <RenderNodes nodes={node.sub} />
            </span>
          </span>
        </span>
      )
    }
    default:
      return null
  }
}

const SIZE_PX = { sm: 14, md: 17, lg: 22 }

// Единая точка рендера формул по всему приложению — принимает LaTeX-строку
// (поле `latex` в данных) и рисует её через собственный парсер выше. Если
// latex не задан, откатываемся на обычный текст (fallback/formula).
export default function Formula({ latex, fallback, size = 'md', color }) {
  const fontSize = SIZE_PX[size] || SIZE_PX.md

  if (!latex) {
    return (
      <span className="font-mono-num font-bold" style={{ color, fontSize }}>
        {fallback}
      </span>
    )
  }

  let nodes
  try {
    nodes = parseLatex(String(latex))
  } catch (error) {
    // A malformed formula from course content must never crash the whole lesson.
    return <span className="font-mono-num font-bold" style={{ color, fontSize, whiteSpace: 'pre-wrap' }}>{fallback || latex}</span>
  }

  return (
    <span
      className="font-mono-num font-bold"
      style={{ color, fontSize, display: 'inline-flex', alignItems: 'center', flexWrap: 'wrap' }}
    >
      <RenderNodes nodes={nodes} />
    </span>
  )
}
