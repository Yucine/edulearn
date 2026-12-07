import express from 'express'
import cors from 'cors'
import compression from 'compression'
import { router } from './routes.js'
import { ensureManager } from './managers.js'
import { rateLimit } from './rateLimit.js'
import { ContentError } from './content.js'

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
  // Сжимает JSON-ответы gzip/br (в первую очередь — контент курсов, это
  // самые крупные payload'ы в приложении) — заметно меньше трафика и
  // быстрее ответ на мобильном интернете внутри Telegram
  app.use(compression())
  // Контент уроков и банка заданий может превышать стандартный лимит Express (100 КБ).
  // Разрешаем крупные пакеты контента. Vercel Functions ограничивает тело запроса примерно 4,5 МБ,
  // поэтому ставим 4 МБ, чтобы запрос не был отклонён платформой раньше Express.
  app.use(express.json({ limit: '4mb' }))

  // Общий предохранитель на весь /api — щедрый лимит, не мешает обычному
  // использованию, но не даёт одному сорвавшемуся с цепи клиенту (баг в
  // коде, скрипт) положить инстанс запросами
  app.use('/api', rateLimit({ windowMs: 60_000, max: 300, keyPrefix: 'api' }))
  // Отдельный, куда более строгий лимит на вход в панель менеджера — это
  // единственный эндпоинт, куда можно подбирать пароль
  app.use('/api/admin/login', rateLimit({ windowMs: 60_000, max: 10, keyPrefix: 'admin-login' }))

  app.use('/api', router)

  app.use((err, _req, res, _next) => {
    if (err instanceof ContentError) {
      return res.status(err.status).json({ error: err.message })
    }
    if (err?.type === 'entity.too.large' || err?.status === 413) {
      return res.status(413).json({ error: 'Данные слишком большие. Для крупных файлов используйте загрузку через панель менеджера.' })
    }
    console.error(err)
    res.status(500).json({ error: 'Внутренняя ошибка сервера' })
  })

  return app
}
