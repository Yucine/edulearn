import { daysBetween, todayKey } from './dates.js'

export function previousDay(day) {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() - 1)
  return todayKey(date)
}

export function settleStreak(state, today = todayKey()) {
  if (!state.streak || !state.lastActiveDate) return state
  const through = previousDay(today)
  const covered = state.streakCheckedThrough > state.lastActiveDate
    ? state.streakCheckedThrough
    : state.lastActiveDate
  const missed = daysBetween(covered, through)
  if (!Number.isFinite(missed) || missed <= 0) return state

  const lost = missed > state.freezes
  const kind = lost ? 'lost' : 'frozen'
  return {
    ...state,
    streak: lost ? 0 : state.streak,
    freezes: Math.max(0, state.freezes - missed),
    streakCheckedThrough: through,
    streakEvent: !lost && state.streakEvent?.kind === 'lost'
      ? state.streakEvent
      : { id: `${kind}:${through}`, kind, streak: state.streak },
  }
}

export function recordStreakActivity(state, day = todayKey()) {
  if (state.lastActiveDate && day <= state.lastActiveDate) return state
  const settled = settleStreak(state, day)
  return { ...settled, streak: settled.streak + 1, lastActiveDate: day }
}
