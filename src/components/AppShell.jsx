import Sidebar from './Sidebar'
import { isTelegramMiniApp } from '../utils/telegram'

// Оболочка приложения:
// - На мобильном (< lg): классический "телефонный" узкий столбец, контент
//   центрируется, снизу — вкладки (BottomNav, рендерится отдельно в App.jsx).
// - На десктопе (>= lg): слева боковая панель навигации, справа — контент
//   в читаемой ширине колонки, а не растянутый на весь экран.
// - Внутри Telegram Mini App своя рамка уже есть — не дублируем её тенью.
export default function AppShell({ children, withBottomNav = true }) {
  const inTelegram = isTelegramMiniApp()

  return (
    <div className="min-h-screen w-full flex justify-center md:justify-start" style={{ background: 'var(--bg)' }}>
      {withBottomNav && <Sidebar />}

      <div className="w-full flex justify-center md:flex-1 md:min-w-0">
        <div
          className="relative w-full max-w-[430px] md:max-w-[720px] min-h-screen flex flex-col"
          style={{ background: 'var(--bg)', boxShadow: inTelegram ? 'none' : '0 0 60px rgba(31,34,90,0.06)' }}
        >
          <div className={`flex-1 flex flex-col ${withBottomNav ? 'pb-20 md:pb-8' : ''} md:pt-2`}>{children}</div>
        </div>
      </div>
    </div>
  )
}
