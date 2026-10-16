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
    // Keep phones in Telegram's normal Fullsize sheet. On desktop, request
    // Telegram's larger fullscreen viewport so the host window itself can use
    // the computer-sized canvas; CSS alone cannot resize Telegram's window.
    const tg = getTelegramWebApp()
    // Telegram Desktop may initially open in a narrow window, so width alone
    // must not classify it as a phone. Fine pointer + hover is the reliable signal.
    const isDesktopViewport = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches
    const desktop = isDesktopViewport()
    if (tg && desktop) { try { tg.requestFullscreen?.() } catch { try { tg.expand?.() } catch {} } }
    document.documentElement.classList.toggle('eduquest-desktop', desktop)
    const onResize = () => {
      const isDesktop = isDesktopViewport()
      document.documentElement.classList.toggle('eduquest-desktop', isDesktop)
      if (tg && isDesktop) { try { tg.requestFullscreen?.() } catch { try { tg.expand?.() } catch {} } }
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
