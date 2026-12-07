import { getTelegramWebApp } from './telegram'

// Адрес бэкенда. Если задан VITE_API_URL — используем его (для отдельного
// деплоя бэкенда, например на Fly.io). Если НЕ задан — считаем, что бэкенд
// на том же домене, что и само приложение (единый деплой на Vercel,
// например) — тогда запросы идут по относительному пути "/api/..." без
// какого-либо CORS
const API_URL = import.meta.env.VITE_API_URL || ''

// Выводим в консоль при загрузке — самый быстрый способ проверить (F12 →
// Console), на какой именно адрес сервера "смотрит" собранное приложение
if (typeof window !== 'undefined') {
  console.log(API_URL ? `[EduQuest] API_URL: ${API_URL}` : '[EduQuest] VITE_API_URL не задан — обращаюсь к бэкенду на том же домене (/api/...)')
}

function getInitData() {
  return getTelegramWebApp()?.initData || ''
}

// Только для локальной разработки (npm run dev, вне настоящего Telegram-
// клиента): позволяет открыть приложение как ?devTelegramId=12345 и
// работать с сервером так, будто это реальный telegram-пользователь.
// В продакшн-сборке (import.meta.env.DEV === false) это всегда пусто —
// сервер в NODE_ENV=production и вовсе игнорирует devTelegramId (см.
// server/src/telegramAuth.js), так что это не открывает лазейку в проде.
function getDevTelegramId() {
  if (!import.meta.env.DEV || typeof window === 'undefined') return null
  return new URLSearchParams(window.location.search).get('devTelegramId')
}

async function apiPost(path, body) {
  try {
    const devTelegramId = getDevTelegramId()
    const res = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData: getInitData(), ...(devTelegramId ? { devTelegramId } : {}), ...body }),
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      console.warn(`[EduQuest] API ${path} -> ${res.status} ${text}`)
      return null
    }
    return await res.json()
  } catch (e) {
    // Бэкенд недоступен (не задеплоен, сеть, CORS и т.п.) — тихо продолжаем
    // работать локально, не ломая приложение для пользователя. Но в
    // консоли всё равно видно, что именно пошло не так
    console.warn(`[EduQuest] API недоступен (${path}):`, e.message)
    return null
  }
}

// Вариант без Telegram initData и без "тихого" проглатывания ошибок —
// используется панелью менеджера, которой важно точно знать, что пошло не
// так (неверный код vs сервер недоступен)
async function apiPostRaw(path, body) {
  const res = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Ошибка ${res.status}`)
  }
  return data
}

export { getDevTelegramId }

export const api = {
  // Есть ли уже профиль этого telegram-пользователя в общей базе
  authMe: () => apiPost('/api/auth/me', {}),

  // Регистрация в общей базе сразу после прохождения онбординга
  registerOnboarding: (payload) => apiPost('/api/users/onboarding', payload),

  // Синхронизация прогресса (очки, кристаллы, стрик, достижения и т.д.)
  syncProgress: (payload) => apiPost('/api/users/sync', payload),

  // Состав лиги (по умолчанию — лига самого пользователя)
  fetchLeaderboard: (leagueIndex) => apiPost('/api/leaderboard', { league: leagueIndex }),
  getReminderSettings: () => apiPost('/api/reminders/get', {}),
  saveReminderSettings: (settings) => apiPost('/api/reminders/settings', settings),

  // Контент курса из базы (публично читается приложением ученика).
  // Возвращает null, если контента ещё нет в базе (например, пока не
  // задеплоен бэкенд) — тогда приложение использует встроенные данные
  fetchCourseContent: async (subject, kind) => {
    try {
      const res = await fetch(`${API_URL}/api/courses/${subject}/${kind}`)
      if (!res.ok) return null
      return await res.json()
    } catch {
      return null
    }
  },

  // Панель менеджера — вход по почте и паролю (см. server/.env.example,
  // ADMIN_EMAIL/ADMIN_PASSWORD создают первый аккаунт при запуске сервера)
  adminLogin: (email, password) => apiPostRaw('/api/admin/login', { email, password }),
  adminUsers: (email, password) => apiPostRaw('/api/admin/users', { email, password }),
  adminUpdateUser: (email, password, telegramId, fields) =>
    apiPostRaw('/api/admin/users/update', { email, password, telegramId, ...fields }),
  adminGetContent: (email, password, subject, kind) => apiPostRaw('/api/admin/content', { email, password, subject, kind }),
  adminSaveContent: (email, password, subject, kind, data) =>
    apiPostRaw('/api/admin/content/save', { email, password, subject, kind, data }),
  adminSaveContentChunked: async (email, password, subject, kind, data) => {
    const json = JSON.stringify(data)
    const bytes = new TextEncoder().encode(json)
    const chunkSize = 256 * 1024
    const totalChunks = Math.ceil(bytes.length / chunkSize)
    if (bytes.length > 20 * 1024 * 1024 || totalChunks > 100) {
      throw new Error('Файл слишком большой. Максимальный размер — 20 МБ.')
    }
    const uploadId = globalThis.crypto?.randomUUID?.()
    if (!uploadId) throw new Error('Браузер не поддерживает безопасную загрузку файла. Обновите Telegram или браузер.')
    const credentials = { email, password }
    await apiPostRaw('/api/admin/content/upload/start', {
      ...credentials, uploadId, subject, kind, totalChunks, totalBytes: bytes.length,
    })
    for (let index = 0; index < totalChunks; index++) {
      const part = bytes.subarray(index * chunkSize, Math.min((index + 1) * chunkSize, bytes.length))
      let binary = ''
      for (let offset = 0; offset < part.length; offset += 0x8000) {
        binary += String.fromCharCode(...part.subarray(offset, Math.min(offset + 0x8000, part.length)))
      }
      await apiPostRaw('/api/admin/content/upload/chunk', {
        ...credentials, uploadId, index, chunk: btoa(binary),
      })
    }
    return apiPostRaw('/api/admin/content/upload/finish', { ...credentials, uploadId })
  },
}

