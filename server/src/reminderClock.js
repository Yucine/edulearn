const formatters = new Map()
const minute = 60_000
const day = 1440 * minute

function wallTime(instant, zone) {
  let formatter = formatters.get(zone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('sv-SE', {
      timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    })
    formatters.set(zone, formatter)
  }
  const parts = Object.fromEntries(formatter.formatToParts(instant).map(p => [p.type, p.value]))
  return Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute)
}

export function reminderSchedule(now, zone, time, lastSent) {
  let start = Math.floor(now / minute) * minute
  const wall = wallTime(start, zone)
  const localDate = new Date(wall).toISOString().slice(0, 10)
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new RangeError('Invalid reminder time')
  const [hours, minutes] = time.split(':').map(Number)
  const firstDay = lastSent && lastSent >= localDate ? Date.parse(lastSent) + day : Math.floor(wall / day) * day
  if (!Number.isFinite(firstDay)) throw new RangeError('Invalid reminder date')
  const target = firstDay + (hours * 60 + minutes) * minute
  // On each constant-offset interval civil time advances linearly. At a clock
  // change, find the first minute of the new interval (including DST gaps).
  for (;;) {
    const current = wallTime(start, zone)
    if (current >= target) return { at: start, localDate }
    const candidate = start + target - current
    const end = Math.min(candidate, start + day)
    if (wallTime(end, zone) - end === current - start) {
      if (end === candidate) return { at: end, localDate }
      start = end
    } else {
      let lo = start, hi = end
      while (hi - lo > minute) {
        const mid = lo + Math.floor((hi - lo) / minute / 2) * minute
        if (wallTime(mid, zone) - mid === current - start) lo = mid
        else hi = mid
      }
      start = hi
    }
  }
}
