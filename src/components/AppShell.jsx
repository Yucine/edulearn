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
    // Desktop layout is based on input capability, not the initial viewport width:
    // Telegram Desktop may start as a narrow portrait-like sheet.
    const detectDesktop = () => {
      const desktop = window.matchMedia('(hover: hover) and (pointer: fine)').matches
      setIsDesktop(desktop)
      document.documentElement.classList.toggle('eduquest-desktop', desktop)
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
          {isDesktop && (
            <div className="sticky top-0 z-[60] flex justify-end px-4 py-2" style={{ background: 'var(--bg)' }}>
              <button type="button" onClick={toggleFullscreen} className="rounded-xl px-3 py-2 text-sm font-semibold border" style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}>
                {isFullscreen ? 'Выйти из полноэкранного режима' : 'На весь экран'}
              </button>
            </div>
          )}
          <div className={`flex-1 flex flex-col ${withBottomNav ? 'pb-20 md:pb-8' : ''} md:pt-2`}>{children}</div>
        </div>
      </div>
    </div>
  )
}
