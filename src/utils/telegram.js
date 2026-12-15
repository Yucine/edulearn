// Интеграция с Telegram Mini Apps. Если приложение открыто не в Telegram
// (обычный браузер), все функции — безопасные no-op, ничего не ломается

export function getTelegramWebApp() {
  return typeof window !== 'undefined' ? window.Telegram?.WebApp : undefined
}

// Данные пользователя Telegram (id, имя, username, фото) — доступны сразу,
// без отдельного запроса разрешений, если приложение открыто внутри Telegram
export function getTelegramUser() {
  const tg = getTelegramWebApp()
  return tg?.initDataUnsafe?.user || null
}

export function isTelegramMiniApp() {
  const tg = getTelegramWebApp()
  // initData не пустой только внутри настоящего Telegram-клиента
  return Boolean(tg && (tg.initData || tg.initDataUnsafe?.user))
}

export function isDesktopClient() {
  const platform = getTelegramWebApp()?.platform
  if (['tdesktop', 'macos', 'unigram'].includes(platform)) return true
  if (['android', 'android_x', 'ios'].includes(platform)) return false
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches
}

// Вызывается один раз при старте приложения
export function initTelegram() {
  const tg = getTelegramWebApp()
  if (!tg) return

  tg.ready()
  if (isTelegramMiniApp() && isDesktopClient() && !tg.isFullscreen && tg.isVersionAtLeast?.('8.0')) {
    try { tg.requestFullscreen?.() } catch { /* Continue opening in the current window. */ }
  }
  tg.disableVerticalSwipes?.() // чтобы свайп вниз не сворачивал приложение случайно

  // Красим системные элементы Telegram под наш дизайн, а не наоборот —
  // так фирменный стиль Gamma.exe не теряется
  syncTelegramTheme()

  // Реальная высота видимой области Telegram отличается от 100vh (мешает
  // системная панель телеграма) — держим актуальное значение в CSS-переменной
  const applyViewportHeight = () => {
    document.documentElement.style.setProperty('--tg-viewport-height', `${tg.viewportStableHeight || tg.viewportHeight || window.innerHeight}px`)
  }
  applyViewportHeight()
  tg.onEvent?.('viewportChanged', applyViewportHeight)
}

export function syncTelegramTheme() {
  const dark = document.documentElement.dataset.theme === 'dark'
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || (dark ? '#171D23' : '#F7F6F2')
  document.querySelector('link[rel="icon"]')?.setAttribute('href', dark ? '/gamma-dark.png' : '/gamma-light.png')
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg)
  try {
    const tg = getTelegramWebApp()
    tg?.setHeaderColor?.(bg)
    tg?.setBackgroundColor?.(bg)
  } catch { /* Older clients may only support named colors. */ }
}

// Управление системной кнопкой "Назад" Telegram — показываем её на
// вложенных экранах (урок и т.п.). Вызывать изнутри useEffect в компоненте
export function syncTelegramBackButton(visible, onBack) {
  const tg = getTelegramWebApp()
  if (!tg?.BackButton) return undefined
  if (visible) {
    tg.BackButton.show()
    tg.BackButton.onClick(onBack)
  } else {
    tg.BackButton.hide()
  }
  return () => {
    tg.BackButton.offClick(onBack)
  }
}
