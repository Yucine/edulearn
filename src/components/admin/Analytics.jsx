import { useEffect, useState } from 'react'
import { api } from '../../utils/api'

import { Comparison, Timeline } from './AnalyticsCharts'
import { formatDay } from '../../utils/dates'

const rate = (n, total) => total ? 100 * n / total : null
const groups = ['Аудитория', 'Обучение', 'Платежи и обращения']

export default function Analytics({ email, password }) {
  const [group, setGroup] = useState(groups[0])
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
  const rows = data?.trend.map(r => ({ ...r,
    visits: audience.since && r.day >= audience.since ? r.visits : null,
    retentionRate: rate(r.returned, r.eligible),
  }))
  return <div className="analytics-workspace">
    <div className="admin-toolbar"><label>Период <select value={days} onChange={e => setDays(Number(e.target.value))}>
      {[7,30,90].map(n => <option key={n} value={n}>{n} дней</option>)}</select></label>
      <button onClick={() => setRefresh(n => n + 1)}>Обновить</button>
    </div>
    <div className="admin-segments" aria-label="Группа показателей">{groups.map(g => <button key={g} aria-pressed={g === group} onClick={() => setGroup(g)}>{g}</button>)}</div>
    {error ? <p role="alert">{error}</p> : !data ? <p role="status">Загружаю показатели…</p> : <>
      {group === groups[0] && <>
        <Timeline title="Посещения и регистрации по дням" rows={rows} series={[[ 'visits','Посетители' ],[ 'registrations','Регистрации' ]]} />
        <p className="chart-note">{audience.since ? 'Входы учитываются с ' + formatDay(audience.since) + '. Каждый пользователь учитывается один раз за день.' : 'История посещений пока пуста.'} Даты по UTC.</p>
        <Comparison title="Частота посещений за период · пользователи" items={[[1,1,'Входили один день'],[2,3,'2–3 дня'],[4,7,'4–7 дней'],[8,30,'8–30 дней'],[31,90,'Более 30 дней']]
          .filter(([min]) => min <= days).map(([min,max,label]) => [label,data.frequency.reduce((n,r) => n + (r.days >= min && r.days <= max ? r.users : 0),0)])} />
        <div className="analytics-grid">
          <Comparison title="Аудитория за выбранный период" items={[[ 'Уникальные посетители',audience.active ],[ 'Регистрации',rows.reduce((n,r) => n + r.registrations,0) ]]} />
          <Comparison title={'Посещаемость на ' + formatDay(data.end)} items={[[ 'Сегодня (DAU)',audience.dau ],[ '7 дней (WAU)',audience.wau ],[ '30 дней (MAU)',audience.mau ]]} />
        </div>
        <Timeline title="Возврат на седьмой день, %" rows={rows} percent unit=" %" series={[[ 'retentionRate','Доля вернувшихся' ]]} />
        <Comparison title="Возвращаемость за период" items={[[ 'Седьмой день завершился',data.retention.eligible ],[ 'Вернулись в этот день',data.retention.returned ]]} />
        <p className="chart-note">Дата на графике соответствует седьмому дню после регистрации. В расчёт входят пользователи с зафиксированным входом в день регистрации. Пропуск означает, что для этой даты нет завершённой группы.</p>
      </>}
      {group === groups[1] && <>
        <p className="chart-note">Накопленные результаты учеников на {formatDay(data.end)}. В базе хранятся лучшие попытки.</p>
        <div className="analytics-grid">
          <Comparison title="Участие в обучении · ученики" items={[[ 'Зарегистрированы',learning.users ],[ 'Прошли урок',learning.learners ],[ 'Прошли тест',learning.testUsers ],[ 'Занимались с карточками',learning.cardUsers ]]} />
          <Comparison title="Результативность" maximum={100} unit=" %" items={[[ 'Доля прошедших первый урок',rate(learning.learners,learning.users) ],[ 'Средняя точность лучших попыток',learning.accuracy ]]} />
          <Comparison title="Завершения уроков за всё время" items={[[ 'Уроков пройдено учениками',learning.lessons ]]} />
          <Comparison title="Ученики по текущему предмету" items={data.subjects.map(s => [s.name,s.n])} />
          <Comparison title="Сколько уроков прошли ученики" items={['Ещё не проходили','1–4 урока','5–9 уроков','10 и более'].map((label,i) => [label,data.progress.find(r => r.bucket === i)?.users || 0])} />
          <Comparison title="Лучшие попытки по точности" items={['Менее 50 %','От 50 до 75 %','От 75 до 100 %','Все ответы верны'].map((label,i) => [label,data.accuracy.find(r => r.bucket === i)?.scores || 0])} />
        </div>
      </>}
      {group === groups[2] && <>
        <Timeline title="Поступления Telegram Stars" rows={rows} unit=" ⭐" series={[[ 'stars','Stars без возвратов' ]]} />
        <Timeline title="Успешные платежи по дням" rows={rows} series={[[ 'payments','Платежи без возвратов' ]]} />
        <p className="chart-note">За период получено {data.payments.stars} ⭐ по {data.payments.payments} платежам.</p>
        <Timeline title="Обращения по дням" rows={rows} series={[[ 'bugs','Ошибки' ],[ 'questions','Задания' ],[ 'billing','Оплата' ]]} />
        <div className="analytics-grid"><Comparison title="Обращения за период" items={[[ 'Ошибки приложения',reports.bug || 0 ],[ 'Задания',reports.question || 0 ],[ 'Оплата',reports.payment || 0 ]]} />
        <Comparison title="Подписки и поддержка на сегодня" items={[[ 'Действующий тариф «Фанат»',learning.fans ],[ 'Подтверждённый донат',learning.supporters ]]} /></div>
      </>}
    </>}
  </div>
}
