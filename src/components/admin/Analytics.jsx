import { useEffect, useState } from 'react'
import { api } from '../../utils/api'

const number = new Intl.NumberFormat('ru-RU')
const percent = (part, total) => total ? number.format(Math.round(1000 * part / total) / 10) + ' %' : '—'
const date = (value) => value.split('-').reverse().join('.')

function Metrics({ title, items }) {
  return <section><h3 className="mb-2 font-bold">{title}</h3>
    <dl className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {items.map(([label, value]) => <div key={label} className="rounded-xl bg-[var(--surface-muted)] p-3">
        <dt className="text-sm">{label}</dt><dd className="text-xl font-bold">{typeof value === 'number' ? number.format(value) : value}</dd>
      </div>)}
    </dl>
  </section>
}

export default function Analytics({ email, password }) {
  const [days, setDays] = useState(30)
  const [refresh, setRefresh] = useState(0)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    setData(null)
    setError('')
    api.adminAnalytics(email, password, days).then((result) => {
      if (active) setData(result)
    }).catch((failure) => { if (active) setError(failure.message) })
    return () => { active = false }
  }, [email, password, days, refresh])

  const audience = data?.engagement
  const learning = data?.learning
  const reports = Object.fromEntries((data?.support || []).map(({ kind, n }) => [kind, n]))
  return <div className="grid gap-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <label>Период <select className="rounded-lg border p-2" value={days} onChange={(e) => setDays(Number(e.target.value))}>
        {[7, 30, 90].map((n) => <option key={n} value={n}>{n} дней</option>)}
      </select></label>
      <button className="action-secondary rounded-lg px-3 py-2" onClick={() => setRefresh(refresh + 1)}>Обновить</button>
    </div>
    {error ? <p role="alert">{error}</p> : !data ? <p role="status">Загружаю показатели…</p> : <>
      <Metrics title="Аудитория за период" items={[
        ['Зарегистрировались', data.trend.reduce((sum, day) => sum + day.registrations, 0)],
        ['Уникальные посетители', audience.active],
        ['Вернулись на 7-й день', percent(data.retention.returned, data.retention.eligible)],
      ]} />
      <p className="text-xs">В расчёте возврата {data.retention.eligible} пользователей, которые заходили в день регистрации и чей седьмой день пришёлся на выбранный период и уже закончился. Даты по UTC.</p>
      <Metrics title={'Посещаемость на ' + date(data.end)} items={[
        ['За сегодня (DAU)', audience.dau], ['За 7 дней (WAU)', audience.wau], ['За 30 дней (MAU)', audience.mau],
      ]} />
      <p className="text-xs">{audience.since ? 'История входов в Telegram ведётся с ' + date(audience.since) : 'История входов в Telegram пока пуста.'}</p>
      <details className="rounded-xl border p-3"><summary className="cursor-pointer font-bold">Динамика по дням</summary>
        <div className="mt-2 max-h-80 overflow-auto"><table className="w-full text-right text-sm"><thead><tr><th className="text-left">Дата</th><th>Регистрации</th><th>Посетители</th></tr></thead>
          <tbody>{data.trend.slice().reverse().map((row) => <tr key={row.day} className="border-t"><th className="py-1 text-left">{date(row.day)}</th><td>{row.registrations}</td><td>{audience.since && row.day >= audience.since ? row.visits : '—'}</td></tr>)}</tbody>
        </table></div>
      </details>
      <Metrics title="Обучение за всё время" items={[
        ['Всего зарегистрировано', learning.users], ['Прошли хотя бы один урок', learning.learners],
        ['Доля прошедших первый урок', percent(learning.learners, learning.users)], ['Пройдено уроков', learning.lessons],
        ['Средняя точность лучших попыток', learning.accuracy == null ? '—' : number.format(learning.accuracy) + ' %'],
        ['Учеников с результатом теста', learning.testUsers], ['Учеников с результатом по карточкам', learning.cardUsers],
      ]} />
      <Metrics title="Поддержка и платежи за период" items={[
        ['Ошибки приложения', reports.bug || 0], ['Жалобы на задания', reports.question || 0], ['Вопросы об оплате', reports.payment || 0],
        ['Платежи Stars без возвратов', data.payments.payments], ['Получено Stars без возвратов', data.payments.stars],
      ]} />
      <Metrics title="Текущая аудитория по выбранному предмету" items={data.subjects.map(({ name, n }) => [name, n])} />
      {!data.subjects.length && <p>Пока никто не выбрал предмет.</p>}
      <Metrics title="Подписки и поддержка проекта" items={[
        ['Пользователи с действующим тарифом «Фанат»', learning.fans], ['Пользователи с подтверждённым донатом', learning.supporters],
      ]} />
    </>}
  </div>
}
