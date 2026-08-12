import 'dotenv/config'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { resetAllUsers } from './src/db.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

if (process.env.TURSO_DATABASE_URL) {
  // Turso настроен — просто чистим таблицу через тот же клиент, которым
  // пользуется сам сервер
  await resetAllUsers()
  console.log('✅ Все пользователи удалены из базы Turso.')
} else {
  // Локальный файл — проще и надёжнее удалить сам файл целиком
  const dbPath = process.env.DB_PATH || path.join(__dirname, 'data', 'eduquest.db')
  if (fs.existsSync(dbPath)) {
    fs.rmSync(dbPath)
    for (const suffix of ['-wal', '-shm']) {
      const sidecar = dbPath + suffix
      if (fs.existsSync(sidecar)) fs.rmSync(sidecar)
    }
    console.log(`✅ База данных удалена: ${dbPath}`)
    console.log('При следующем запуске сервера (npm run dev) она создастся заново, уже пустая — все пользователи сброшены.')
  } else {
    console.log(`База данных не найдена по пути ${dbPath} — сбрасывать нечего.`)
  }
}
