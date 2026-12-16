import { getTelegramWebApp } from './telegram'
import { CONTENT_PAGE_PARTS, CONTENT_PART_BYTES } from './contentTransfer'

// Адрес бэкенда. Если задан VITE_API_URL — используем его (для отдельного
// деплоя бэкенда, например на Fly.io). Если НЕ задан — считаем, что бэкенд
// на том же домене, что и само приложение (единый деплой на Vercel,
// например) — тогда запросы идут по относительному пути "/api/..." без
// какого-либо CORS
const API_URL = import.meta.env.VITE_API_URL || ''

// Выводим в консоль при загрузке — самый быстрый способ проверить (F12 →
// Console), на какой именно адрес сервера "смотрит" собранное приложение
if (typeof window !== 'undefined') {
  console.log(API_URL ? `[Gamma.exe] API_URL: ${API_URL}` : '[Gamma.exe] VITE_API_URL не задан — обращаюсь к бэкенду на том же домене (/api/...)')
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
let sessionDevId = null
function getDevTelegramId() {
  if (!import.meta.env.DEV || typeof window === 'undefined') return null
  sessionDevId = new URLSearchParams(window.location.search).get('devTelegramId') || sessionDevId
  return sessionDevId
}

async function apiPost(path, body, options) {
  try {
    const devTelegramId = getDevTelegramId()
    const res = await fetch(`${API_URL}${path}`, {
      ...options,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData: getInitData(), ...(devTelegramId ? { devTelegramId } : {}), ...body }),
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      console.warn(`[Gamma.exe] API ${path} -> ${res.status} ${text}`)
      return null
    }
    return await res.json()
  } catch (e) {
    // Бэкенд недоступен (не задеплоен, сеть, CORS и т.п.) — тихо продолжаем
    // работать локально, не ломая приложение для пользователя. Но в
    // консоли всё равно видно, что именно пошло не так
    console.warn(`[Gamma.exe] API недоступен (${path}):`, e.message)
    return null
  }
}

// Вариант без Telegram initData и без "тихого" проглатывания ошибок —
// используется панелью менеджера, которой важно точно знать, что пошло не
// так (неверный код vs сервер недоступен)
async function apiPostRaw(path, body, retry = false) {
  const options = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }
  const send = () => fetch(`${API_URL}${path}`, options)
  const res = retry ? await fetchContentWithRetry(send) : await send()
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const challenge = res.headers.get('x-vercel-mitigated') === 'challenge'
    throw new Error(data.error || (challenge ? 'Vercel потребовал проверку браузера (403)' : `Ошибка HTTP ${res.status}`))
  }
  return data
}

async function fetchContentWithRetry(send) {
  for (let attempt = 0; ; attempt++) {
    let response
    try {
      response = await send()
      if (attempt === 2 || ![429, 500, 502, 503, 504].includes(response.status)) return response
    } catch (error) {
      if (attempt === 2) throw error
    }
    const retryAfter = response?.headers.get('Retry-After')
    const seconds = Number(retryAfter)
    const delay = retryAfter && seconds > 0 ? Math.min(seconds, 60) * 1000 : 500 * 2 ** attempt
    await response?.body?.cancel().catch(() => {})
    await new Promise((resolve) => setTimeout(resolve, delay))
  }
}

function contentPath(subject, kind) {
  return `/api/courses/${encodeURIComponent(subject)}/${encodeURIComponent(kind)}`
}

async function readCourseContent(subject, kind, result) {
  if (!result.transfer) return result
  const { version, totalBytes } = result.transfer
  const pageSize = CONTENT_PAGE_PARTS * CONTENT_PART_BYTES
  const path = `${API_URL}${contentPath(subject, kind)}/parts/${encodeURIComponent(version)}`
  let offset = 0
  const stream = new ReadableStream({
    async pull(controller) {
      const response = await fetchContentWithRetry(() => fetch(`${path}/${offset / pageSize}`))
      if (!response.ok) throw new Error(`Не удалось прочитать курс (HTTP ${response.status})`)
      const bytes = new Uint8Array(await response.arrayBuffer())
      if (bytes.length !== Math.min(pageSize, totalBytes - offset)) throw new Error('Получена неполная часть курса')
      offset += bytes.length
      controller.enqueue(bytes)
      if (offset === totalBytes) controller.close()
    },
  })
  return { data: await new Response(stream).json(), version, updatedAt: result.updatedAt }
}

async function uploadRequest(stage, path, body) {
  try {
    return await apiPostRaw(`/api/admin/content/upload/${path}`, body, true)
  } catch (error) {
    throw new Error(`${stage}. ${error.message}`, { cause: error })
  }
}

export { getDevTelegramId }

export const api = {
  // Есть ли уже профиль этого telegram-пользователя в общей базе
  createStarDonation: (amount) => apiPost('/api/donations/stars', { amount }),
  starDonationStatus: (orderId) => apiPost('/api/donations/stars/status', { orderId }),
  authMe: () => apiPost('/api/auth/me', {}),

  // Регистрация в общей базе сразу после прохождения онбординга
  registerOnboarding: (payload) => apiPost('/api/users/onboarding', payload),

  // Синхронизация прогресса (очки, кристаллы, стрик, достижения и т.д.)
  sendProgress: (event) => apiPost('/api/users/progress', event),
  syncProgress: (payload) => apiPost('/api/users/sync', payload),

  // Состав лиги (по умолчанию — лига самого пользователя)
  fetchLeaderboard: (leagueIndex) => apiPost('/api/leaderboard', { league: leagueIndex }),
  getReminderSettings: () => apiPost('/api/reminders/get', {}),
  saveReminderSettings: (settings) => apiPost('/api/reminders/settings', settings, { keepalive: true }),
  acknowledgeStreakEvent: (eventId) => apiPost('/api/streak/acknowledge', { eventId }, { keepalive: true }),
  purchaseFreeze: (purchaseId) => apiPost('/api/streak/purchase-freeze', { purchaseId }),
  sendReport: (report) => apiPost('/api/reports', report),
  dismissTourSteps: (steps) => apiPost('/api/tour/dismiss', { steps }, { keepalive: true }),

  // Контент курса из базы (публично читается приложением ученика).
  // Возвращает null, если контента ещё нет в базе (например, пока не
  // задеплоен бэкенд) — тогда приложение использует встроенные данные
  fetchVersions: async (subject) => {
    const response = await fetch(API_URL + contentPath(subject, 'versions'), { cache: 'no-cache' })
    if (!response.ok) throw new Error('Не удалось проверить версии материалов')
    return response.json()
  },
  fetchCourseContent: async (subject, kind, version) => {
    try {
      const url = API_URL + contentPath(subject, kind)
      let res = await fetch(version ? url + '?v=' + encodeURIComponent(version) : url)
      if (res.status === 409) res = await fetch(url, { cache: 'reload' })
      if (!res.ok) return null
      return await readCourseContent(subject, kind, await res.json())
    } catch {
      return null
    }
  },
  getSubjects: async () => {
    try {
      const response = await fetch(`${API_URL}/api/subjects`, { cache: 'no-store' })
      if (!response.ok) return null
      const { subjects } = await response.json()
      return Array.isArray(subjects) ? subjects : null
    } catch {
      return null
    }
  },

  // Панель менеджера — вход по почте и паролю (см. server/.env.example,
  // ADMIN_EMAIL/ADMIN_PASSWORD создают первый аккаунт при запуске сервера)
  managerSettings: (email, password, kind, update = {}) => apiPostRaw(`/api/admin/settings/${kind}`, { email, password, ...update }),
  adminLogin: (email, password) => apiPostRaw('/api/admin/login', { email, password }),
  adminUsers: (email, password) => apiPostRaw('/api/admin/users', { email, password }),
  adminAnalytics: (email, password, days) => apiPostRaw('/api/admin/analytics', { email, password, days }),
  adminReports: (email, password, before, kind) => apiPostRaw('/api/admin/reports', { email, password, before, kind }),
  adminSubjects: (email, password) => apiPostRaw('/api/admin/subjects', { email, password }),
  adminCreateSubject: (email, password, name, id) => apiPostRaw('/api/admin/subjects/create', { email, password, name, id }),
  adminArchiveSubject: (email, password, id, archived) => apiPostRaw('/api/admin/subjects/archive', { email, password, id, archived }),
  adminUpdateUser: (email, password, telegramId, fields) =>
    apiPostRaw('/api/admin/users/update', { email, password, telegramId, ...fields }),
  adminGetContent: async (email, password, subject, kind) => {
    const result = await apiPostRaw('/api/admin/content', { email, password, subject, kind })
    return readCourseContent(subject, kind, result)
  },
  adminSaveContent: (email, password, subject, kind, data) =>
    apiPostRaw('/api/admin/content/save', { email, password, subject, kind, data }),
  adminSaveContentChunked: async (email, password, subject, kind, file) => {
    if (!file.size) throw new Error('JSON-файл пуст')
    const credentials = { email, password }
    const { uploadId } = await uploadRequest('Не удалось начать загрузку', 'start', {
      ...credentials, subject, kind, totalBytes: file.size,
    })
    for (let offset = 0; offset < file.size; offset += CONTENT_PART_BYTES) {
      const index = offset / CONTENT_PART_BYTES
      const part = new Uint8Array(await file.slice(offset, offset + CONTENT_PART_BYTES).arrayBuffer())
      let binary = ''
      for (let start = 0; start < part.length; start += 0x8000) {
        binary += String.fromCharCode(...part.subarray(start, start + 0x8000))
      }
      await uploadRequest(`Не удалось отправить часть ${index + 1}`, 'chunk', {
        ...credentials, uploadId, index, chunk: btoa(binary),
      })
    }
    return uploadRequest('Не удалось опубликовать JSON', 'finish', { ...credentials, uploadId })
  },
}

