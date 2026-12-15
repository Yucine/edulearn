import { formatDay } from '../../utils/dates'

export default function UserActivity({ user }) {
  const end = Date.parse(new Date().toISOString().slice(0, 10))
  const visits = new Set(user.visitDays)
  return <section className="activity-calendar"><h3>Входы за 30 дней</h3>
    <p>{visits.size} дн. с входом · {user.lastVisit ? 'последний вход ' + formatDay(user.lastVisit) : 'входов пока не зафиксировано'}</p>
    <div>{Array.from({ length: 30 }, (_, i) => {
      const day = new Date(end - (29-i)*86400000).toISOString().slice(0,10)
      const label = formatDay(day) + (visits.has(day) ? ' · вход' : ' · вход не зафиксирован')
      return <span key={day} data-visited={visits.has(day)} title={label} aria-label={label}>{day.slice(-2)}</span>
    })}</div>
    <small>Цветом отмечены дни входа. Даты по UTC.</small>
  </section>
}
