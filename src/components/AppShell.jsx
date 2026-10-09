import { useEffect, useState } from 'react'
import Sidebar from './Sidebar'
import Icon from './Icon'
import { isTelegramMiniApp } from '../utils/telegram'

// Оболочка приложения:
// - На мобильном (< lg): классический "телефонный" узкий столбец, контент
//   центрируется, снизу — вкладки (BottomNav, рендерится отдельно в App.jsx).
// - На десктопе (>= lg): слева боковая панель навигации, справа — контент
//   в читаемой ширине колонки, а не растянутый на весь экран.
// - Внутри Telegram Mini App своя рамка уже есть — не дублируем её тенью.
export default function AppShell({ children, withBottomNav = true }) {
  const inTelegram = isTelegramMiniApp()
  const [isFullscreen, setIsFullscreen] = useState(false)
  useEffect(() => {
    try { if (localStorage.getItem('eduquest-theme') === 'dark') document.documentElement.dataset.theme = 'dark' } catch {}
    const update = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])
  const toggleFullscreen = async () => {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen() } catch {}
  }

  return (
    <div className="min-h-screen w-full flex justify-center md:justify-start" style={{ background: 'var(--bg)' }}>
      {withBottomNav && <Sidebar />}
      {!inTelegram && <button onClick={toggleFullscreen} className="hidden md:flex fixed top-3 right-3 z-50 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold border" style={{ background: 'var(--surface)', color: 'var(--ink)', borderColor: 'var(--border)', boxShadow: 'var(--shadow-card)' }}><Icon name={isFullscreen ? 'Minimize' : 'Maximize'} size={17} />{isFullscreen ? 'Оконный режим' : 'На весь экран'}</button>}

      <div className="w-full flex justify-center md:flex-1 md:min-w-0">
        <div
          className="relative w-full max-w-[430px] md:max-w-[1100px] min-h-screen flex flex-col"
          style={{ background: 'var(--bg)', boxShadow: inTelegram ? 'none' : '0 0 60px rgba(31,34,90,0.06)' }}
        >
          <div className={`flex-1 flex flex-col ${withBottomNav ? 'pb-20 md:pb-8' : ''} md:pt-2`}>{children}</div>
        </div>
      </div>
    </div>
  )
}
