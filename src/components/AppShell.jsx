import { useEffect } from 'react'
import Sidebar from './Sidebar'
import { isTelegramMiniApp, getTelegramWebApp } from '../utils/telegram'

// Оболочка приложения:
// - На мобильном (< lg): классический "телефонный" узкий столбец, контент
//   центрируется, снизу — вкладки (BottomNav, рендерится отдельно в App.jsx).
// - На десктопе (>= lg): слева боковая панель навигации, справа — контент
//   в читаемой ширине колонки, а не растянутый на весь экран.
// - Внутри Telegram Mini App своя рамка уже есть — не дублируем её тенью.
export default function AppShell({ children, withBottomNav = true }) {
  const inTelegram = isTelegramMiniApp()
  useEffect(() => {
    try { if (localStorage.getItem('eduquest-theme') === 'dark') document.documentElement.dataset.theme = 'dark' } catch {}
    // Telegram Mini Apps must be expanded via Telegram's API; browser fullscreen
    // requires a user gesture and is intentionally not forced on phones.
    const tg = getTelegramWebApp()
    const desktop = window.matchMedia('(min-width: 768px)').matches && !('ontouchstart' in window && navigator.maxTouchPoints > 0)
    if (tg && desktop) { try { tg.expand?.(); tg.requestFullscreen?.() } catch {} }
    document.documentElement.classList.toggle('eduquest-desktop', desktop)
    const onResize = () => {
      const isDesktop = window.matchMedia('(min-width: 768px)').matches && !(('ontouchstart' in window) && navigator.maxTouchPoints > 0)
      document.documentElement.classList.toggle('eduquest-desktop', isDesktop)
      if (tg && isDesktop) { try { tg.expand?.(); tg.requestFullscreen?.() } catch {} }
    }
    window.addEventListener('resize', onResize)
    return () => { window.removeEventListener('resize', onResize); document.documentElement.classList.remove('eduquest-desktop') }
  }, [])
  return (
    <div className="min-h-screen w-full flex justify-start items-start" style={{ background: 'var(--bg)' }}>
      {withBottomNav && <Sidebar />}

      <div className="w-full flex justify-start md:flex-1 md:min-w-0">
        <div
          className="relative w-full max-w-[430px] md:max-w-none min-h-screen flex flex-col"
          style={{ background: 'var(--bg)', boxShadow: inTelegram ? 'none' : '0 0 60px rgba(31,34,90,0.06)' }}
        >
          <div className={`flex-1 flex flex-col ${withBottomNav ? 'pb-20 md:pb-8' : ''} md:pt-2`}>{children}</div>
        </div>
      </div>
    </div>
  )
}
