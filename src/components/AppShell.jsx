import { useEffect, useState } from 'react'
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
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isDesktop, setIsDesktop] = useState(false)

  useEffect(() => {
    try { if (localStorage.getItem('eduquest-theme') === 'dark') document.documentElement.dataset.theme = 'dark' } catch {}
    const tg = getTelegramWebApp()
    // On desktop, ask Telegram to expand the Mini App window (not fullscreen).
    // Layout then follows the actual viewport width so manually narrowing the
    // window switches back to the phone layout. Phones never call expand().
    const desktopInput = window.matchMedia('(hover: hover) and (pointer: fine)').matches
    if (desktopInput) {
      try { tg?.expand?.() } catch {}
    }
    const detectDesktop = () => {
      // Keep desktop capability enabled even when the user narrows the window;
      // CSS switches composition at the viewport breakpoint without a JS class gap.
      setIsDesktop(desktopInput && window.innerWidth >= 768)
      document.documentElement.classList.toggle('eduquest-desktop', desktopInput)
    }
    const syncFullscreen = () => {
      setIsFullscreen(Boolean(document.fullscreenElement || tg?.isFullscreen))
    }
    detectDesktop()
    syncFullscreen()
    window.addEventListener('resize', detectDesktop)
    document.addEventListener('fullscreenchange', syncFullscreen)
    tg?.onEvent?.('fullscreenChanged', syncFullscreen)
    return () => {
      window.removeEventListener('resize', detectDesktop)
      document.removeEventListener('fullscreenchange', syncFullscreen)
      tg?.offEvent?.('fullscreenChanged', syncFullscreen)
      document.documentElement.classList.remove('eduquest-desktop')
    }
  }, [])

  const toggleFullscreen = async () => {
    const tg = getTelegramWebApp()
    try {
      if (tg?.isFullscreen && tg.exitFullscreen) {
        tg.exitFullscreen()
      } else if (document.fullscreenElement) {
        await document.exitFullscreen()
      } else if (tg?.requestFullscreen) {
        tg.requestFullscreen()
      } else if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen()
      } else if (tg?.expand) {
        // Older Telegram clients support expand but not the fullscreen API.
        tg.expand()
      }
    } catch (error) {
      console.warn('Fullscreen toggle was not available in this client', error)
    }
  }
  return (
    <div className="min-h-screen w-full flex justify-start items-start" style={{ background: 'var(--bg)' }}>
      {withBottomNav && <Sidebar />}

      <div className="w-full flex justify-start md:flex-1 md:min-w-0">
        <div
          className="relative w-full max-w-[430px] md:max-w-none min-h-screen flex flex-col"
          style={{ background: 'var(--bg)', boxShadow: inTelegram ? 'none' : '0 0 60px rgba(31,34,90,0.06)' }}
        >
          {isDesktop && (
            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? 'Выйти из полноэкранного режима' : 'На весь экран'}
              aria-label={isFullscreen ? 'Выйти из полноэкранного режима' : 'На весь экран'}
              className="fixed right-4 bottom-4 z-[80] rounded-full px-3 py-2 text-xs font-semibold border shadow-md"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}
            >
              {isFullscreen ? 'Выйти из полного экрана' : 'На весь экран'}
            </button>
          )}
          <div className={`flex-1 flex flex-col ${withBottomNav ? 'pb-20 md:pb-8' : ''} md:pt-2`}>{children}</div>
        </div>
      </div>
    </div>
  )
}
