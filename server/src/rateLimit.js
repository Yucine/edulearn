// Простой rate limiter в памяти процесса — без дополнительных зависимостей
// и без внешнего хранилища (Redis и т.п.). Ограничивает число запросов с
// одного IP за скользящее окно времени.
//
// ЧЕСТНО О ГРАНИЦАХ ЭТОГО ПОДХОДА: на serverless-хостинге (Vercel) у
// каждого "холодного" инстанса функции — своя, отдельная память, так что
// это НЕ единый глобальный лимит на весь трафик, а лимит "на инстанс".
// Для 1000+ пользователей с обычным поведением этого достаточно — он
// защищает от одного зациклившегося клиента или брутфорса пароля
// админки в рамках теплого инстанса. Для гарантированной защиты на
// уровне всего приложения (а не инстанса) на реальном масштабе стоит
// подключить распределённый rate limiter (например, Upstash Redis —
// у Vercel есть готовая интеграция) — здесь оставлена простая версия,
// которая не требует ничего дополнительно настраивать и уже ощутимо
// поднимает планку.
const buckets = new Map()

// Не даём Map расти бесконечно на долгоживущем (не serverless) инстансе —
// периодически подчищаем протухшие записи
function cleanup(now) {
  for (const [key, entry] of buckets) {
    if (now - entry.windowStart > 5 * 60 * 1000) buckets.delete(key)
  }
}
let lastCleanup = 0

export function rateLimit({ windowMs, max, keyPrefix = '' }) {
  return (req, res, next) => {
    const now = Date.now()
    if (now - lastCleanup > 60_000) {
      lastCleanup = now
      cleanup(now)
    }

    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket?.remoteAddress || 'unknown'
    const key = `${keyPrefix}:${ip}`
    const entry = buckets.get(key)

    if (!entry || now - entry.windowStart > windowMs) {
      buckets.set(key, { windowStart: now, count: 1 })
      return next()
    }

    entry.count += 1
    if (entry.count > max) {
      const retryAfterSec = Math.ceil((windowMs - (now - entry.windowStart)) / 1000)
      res.set('Retry-After', String(retryAfterSec))
      return res.status(429).json({ error: 'Слишком много запросов, попробуйте чуть позже' })
    }
    next()
  }
}
