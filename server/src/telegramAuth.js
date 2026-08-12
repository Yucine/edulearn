import crypto from 'node:crypto'

// Проверка подлинности initData от Telegram Mini App — алгоритм из
// официальной документации Telegram:
// https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
//
// БЕЗ этой проверки любой человек мог бы прислать чужой telegram_id в теле
// запроса и подменить/накрутить чужой профиль — поэтому проверка обязательна
// на каждом эндпоинте, который читает или пишет данные пользователя.
export function validateTelegramInitData(initData, botToken) {
  if (!initData || typeof initData !== 'string') {
    return { valid: false, reason: 'initData отсутствует' }
  }
  if (!botToken) {
    return { valid: false, reason: 'BOT_TOKEN не настроен на сервере' }
  }

  const params = new URLSearchParams(initData)
  const receivedHash = params.get('hash')
  if (!receivedHash) return { valid: false, reason: 'нет hash в initData' }
  params.delete('hash')

  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n')

  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest()
  const computedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex')

  if (computedHash !== receivedHash) {
    return { valid: false, reason: 'подпись не совпадает' }
  }

  // initData протухает — Telegram рекомендует отклонять слишком старые
  // запросы (например, старше суток), чтобы перехваченный initData нельзя
  // было использовать повторно бесконечно долго
  const authDate = Number(params.get('auth_date'))
  if (authDate && Date.now() / 1000 - authDate > 86400) {
    return { valid: false, reason: 'initData устарела' }
  }

  let user = null
  try {
    user = JSON.parse(params.get('user') || 'null')
  } catch {
    // не критично — просто не будет данных пользователя
  }

  return { valid: true, user }
}

// Express-мидлвара: ожидает initData в теле запроса (req.body.initData),
// проверяет подпись и кладёт telegram-пользователя в req.telegramUser
export function requireTelegramAuth(req, res, next) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN

  // В режиме разработки (без настроенного токена бота) разрешаем передавать
  // telegramId напрямую — удобно для локальной отладки без реального
  // Telegram-клиента. В проде ОБЯЗАТЕЛЬНО настройте TELEGRAM_BOT_TOKEN.
  if (!botToken) {
    if (process.env.NODE_ENV === 'production') {
      return res.status(500).json({ error: 'Сервер не настроен: отсутствует TELEGRAM_BOT_TOKEN' })
    }
    const devId = req.body.devTelegramId || req.query.devTelegramId
    if (devId) {
      req.telegramUser = { id: String(devId), first_name: 'Dev', username: 'dev_user' }
      return next()
    }
  }

  const { valid, user, reason } = validateTelegramInitData(req.body.initData, botToken)
  if (!valid) {
    return res.status(401).json({ error: `Не удалось подтвердить Telegram-пользователя: ${reason}` })
  }
  if (!user?.id) {
    return res.status(401).json({ error: 'В initData нет данных пользователя' })
  }
  req.telegramUser = user
  next()
}
