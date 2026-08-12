import 'dotenv/config'
import { createApp } from './app.js'

// Точка входа для ЛОКАЛЬНОГО запуска (npm run dev / npm start) и для
// деплоя на хостинги с постоянно работающим процессом (Fly.io и т.п.).
// Для Vercel используется отдельная точка входа — /api/index.js в
// корне фронтенд-проекта, она переиспользует ту же createApp()
const app = createApp()
const PORT = process.env.PORT || 3001

app.listen(PORT, () => {
  console.log(`EduQuest backend слушает порт ${PORT}`)
  if (!process.env.TELEGRAM_BOT_TOKEN) {
    console.warn('⚠️  TELEGRAM_BOT_TOKEN не задан — initData не будет проверяться (годится только для локальной разработки, см. .env.example)')
  }
  if (process.env.TURSO_DATABASE_URL) {
    console.log('🗄️  База данных: Turso (облачная)')
  } else {
    console.log('🗄️  База данных: локальный файл (server/data/eduquest.db)')
  }
})
