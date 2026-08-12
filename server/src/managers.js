import crypto from 'node:crypto'
import { client, init } from './db.js'

// Хеширование пароля через встроенный scrypt (без дополнительных
// зависимостей вроде bcrypt) — соль + хэш хранятся вместе через ":"
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':')
  const check = crypto.scryptSync(password, salt, 64).toString('hex')
  // timingSafeEqual требует буферы одинаковой длины
  const a = Buffer.from(hash, 'hex')
  const b = Buffer.from(check, 'hex')
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

export async function ensureManager(email, password) {
  await init()
  const res = await client.execute({ sql: 'SELECT id FROM managers WHERE email = ?', args: [email] })
  if (res.rows.length > 0) return
  await client.execute({
    sql: 'INSERT INTO managers (email, password_hash, created_at) VALUES (?, ?, ?)',
    args: [email, hashPassword(password), new Date().toISOString()],
  })
}

// Возвращает true/false — верны ли почта и пароль менеджера
export async function verifyManager(email, password) {
  await init()
  if (!email || !password) return false
  const res = await client.execute({ sql: 'SELECT password_hash FROM managers WHERE email = ?', args: [email] })
  if (res.rows.length === 0) return false
  return verifyPassword(password, res.rows[0].password_hash)
}
