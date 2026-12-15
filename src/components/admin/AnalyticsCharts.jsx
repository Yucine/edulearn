import { useId, useState } from 'react'

import { formatDay } from '../../utils/dates'
const fmt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 })
const palette = ['var(--mint)', 'var(--primary-dark)', 'var(--secondary-dark)']

export function Comparison({ title, items, unit = '', maximum }) {
  const max = maximum || Math.max(1, ...items.map(([, value]) => value || 0))
  return <section className="admin-chart"><h3>{title}</h3>
    {!items.length && <p>Пока нет данных</p>}
    <dl>{items.map(([label, value]) => <div key={label} className="metric-row">
      <dt>{label}</dt><dd>{value == null ? '—' : fmt.format(value) + unit}</dd>
      <div className="metric-track" aria-hidden="true"><i style={{ width: (100 * (value || 0) / max) + '%' }} /></div>
    </div>)}</dl>
  </section>
}

export function Timeline({ title, rows, series, unit = '', percent = false }) {
  const id = useId()
  const [picked, setPicked] = useState(null)
  const index = Math.min(picked ?? rows.length - 1, rows.length - 1)
  const row = rows[index]
  const max = percent ? 100 : Math.max(1, ...rows.flatMap(r => series.map(([key]) => r[key] || 0)))
  const ceiling = max > 1 ? Math.ceil(max / 2) * 2 : 1
  const x = i => 49 + i * 534 / Math.max(1, rows.length - 1)
  const y = v => 142 - 126 * v / ceiling
  const value = v => v == null ? '—' : fmt.format(v) + unit
  return <section className="admin-chart"><h3 id={id}>{title}</h3>
    <div className="chart-legend">{series.map(([key,label], k) => <span key={key}><i style={{background:palette[k]}} />{label}</span>)}</div>
    <svg viewBox="0 0 600 172" role="img" aria-labelledby={id} onPointerMove={event => {
      const bounds = event.currentTarget.getBoundingClientRect()
      const position = ((event.clientX - bounds.left) / bounds.width * 600 - 49) / 534
      setPicked(Math.round(Math.min(1, Math.max(0, position)) * (rows.length - 1)))
    }}>
      {(ceiling === 1 ? [0, 1] : [0, ceiling / 2, ceiling]).map(v => <g key={v}><line x1="49" x2="583" y1={y(v)} y2={y(v)} stroke="var(--border)"/><text x="42" y={y(v)+4} textAnchor="end">{fmt.format(v)}</text></g>)}
      {series.map(([key], k) => <g key={key} stroke={palette[k]} fill={palette[k]}>
        <path fill="none" strokeWidth="2.4" d={rows.map((r,i) => r[key] == null ? '' : ((i && rows[i-1][key] != null) ? 'L' : 'M') + x(i) + ' ' + y(r[key])).join(' ')} />
        {rows.map((r,i) => r[key] != null && (rows.length <= 30 || i === index || rows[i-1]?.[key] == null || rows[i+1]?.[key] == null) &&
          <circle key={r.day} cx={x(i)} cy={y(r[key])} r={i === index ? 4 : 2}/>)}
      </g>)}
      <line x1={x(index)} x2={x(index)} y1="12" y2="145" stroke="var(--ink-soft)" strokeDasharray="3 4"/>
      <text x="49" y="165">{formatDay(rows[0].day)}</text><text x="583" y="165" textAnchor="end">{formatDay(rows.at(-1).day)}</text>
    </svg>
    <label className="chart-day">{formatDay(row.day)}
      <input type="range" min="0" max={rows.length - 1} value={index} aria-label={'Дата на графике «' + title + '»'} aria-valuetext={formatDay(row.day)} onChange={event => setPicked(Number(event.target.value))}/>
    </label>
    <div className="chart-legend">{series.map(([key,label]) => <span key={key}>{label} <b>{value(row[key])}</b></span>)}</div>
    <details><summary>Значения по дням</summary><div className="chart-table"><table><thead><tr><th>Дата, UTC</th>{series.map(([key,label]) => <th key={key}>{label}</th>)}</tr></thead>
      <tbody>{rows.map(r => <tr key={r.day}><th>{formatDay(r.day)}</th>{series.map(([key]) => <td key={key}>{value(r[key])}</td>)}</tr>)}</tbody>
    </table></div></details>
  </section>
}
