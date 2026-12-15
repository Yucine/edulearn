import { getSubscriptionForSubject } from '../../utils/subscription.js'

export function filterUsers(users, { query, subject, tier, activity, progress, sort }, now = Date.now()) {
  const search = query.trim().toLowerCase().replace(/^@/, '')
  const since = new Date(now - (Math.max(1, Number(activity)) - 1) * 86400000).toISOString().slice(0, 10)
  return users.filter(user => {
    if (subject && user.subject !== subject && !user.selectedSubjects.includes(subject)) return false
    if (tier && getSubscriptionForSubject(user, subject || user.subject) !== tier) return false
    if (activity === '-1' && user.lastVisit) return false
    if (Number(activity) > 0 && (!user.lastVisit || user.lastVisit < since)) return false
    if (progress && (progress === 'started') !== (user.lessonsCompleted > 0)) return false
    return [user.name, user.telegramUsername, user.telegramId].join(' ').toLowerCase().includes(search)
  }).sort((a,b) => {
    if (sort === 'lessons') return b.lessonsCompleted - a.lessonsCompleted
    if (sort === 'name') return (a.name || '').localeCompare(b.name || '', 'ru')
    return (b.lastVisit || '').localeCompare(a.lastVisit || '')
  })
}
