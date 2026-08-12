import express from 'express'
import cors from 'cors'
import { router } from './routes.js'
import { ensureManager } from './managers.js'

// Собственно Express-приложение — вынесено отдельно от запуска локального
// сервера (index.js), чтобы им же могла пользоваться serverless-функция
// на Vercel (см. /api/index.js в корне фронтенд-проекта)
export function createApp() {
  const app = express()

  // Если заданы ADMIN_EMAIL/ADMIN_PASSWORD — гарантируем, что такой
  // менеджер существует в базе (создаём при первом запуске, дальше не
  // трогаем — пароль можно сменить только напрямую в базе)
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    ensureManager(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD).catch((err) =>
      console.error('Не удалось создать аккаунт менеджера:', err)
    )
  }

  // В проде укажите ALLOWED_ORIGIN — домен, с которого раздаётся фронтенд,
  // чтобы не принимать запросы с произвольных сайтов. Если фронтенд и
  // бэкенд задеплоены вместе на одном домене (единый Vercel-проект) — CORS
  // вообще не нужен, запросы идут с того же источника
  const allowedOrigin = process.env.ALLOWED_ORIGIN
  app.use(cors(allowedOrigin ? { origin: allowedOrigin } : {}))
  app.use(express.json())

  app.use('/api', router)

  app.use((err, _req, res, _next) => {
    console.error(err)
    res.status(500).json({ error: 'Внутренняя ошибка сервера' })
  })

  return app
}
