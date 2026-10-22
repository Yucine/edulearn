import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useAppStore } from '../store/useAppStore'
import Icon from './Icon'
import LockedTabToast from './LockedTabToast'
import { NAV_TABS } from '../data/navTabs'
import { getTabLockInfo } from '../utils/featureUnlocks'
import { useNavClickGuard } from '../utils/useNavClickGuard'

// Нижняя навигация — только для мобильного вида. На больших экранах её
// прячем, там роль навигации выполняет боковая панель (Sidebar)
export default function BottomNav() {
  const user = useAppStore((s) => s.user)
  const handleNavClick = useNavClickGuard()
  const [lockedInfo, setLockedInfo] = useState(null)

  return (
    <nav
      className="fixed bottom-0 left-0 w-full max-w-none z-40 flex flex-row items-stretch justify-around px-2 pt-2 md:hidden"
      style={{
        background: 'var(--surface)',
        borderTop: '1px solid var(--border)',
        paddingBottom: 'max(10px, env(safe-area-inset-bottom))',
      }}
    >
      <LockedTabToast info={lockedInfo} onClose={() => setLockedInfo(null)} />

      {NAV_TABS.map((tab) => {
        const lockInfo = getTabLockInfo(tab.key, user)
        const { locked, reason } = lockInfo

        if (locked) {
          return (
            <button
              key={tab.to}
              onClick={() => setLockedInfo({ reason })}
              className="flex-1 flex flex-col items-center gap-1 py-1.5 rounded-2xl mx-1"
              style={{ color: 'var(--ink-faint)', opacity: 0.5 }}
            >
              <div className="relative">
                <Icon name={tab.icon} size={22} />
                <Icon name="Lock" size={11} style={{ position: 'absolute', bottom: -2, right: -4, color: 'var(--coral)' }} />
              </div>
              <span className="text-[10px] font-semibold">{tab.label}</span>
            </button>
          )
        }

        return (
          <NavLink
            key={tab.to}
            to={tab.to}
            onClick={(e) => handleNavClick(e, tab.to)}
            data-tour-target={`nav-${tab.to.slice(1)}`}
            className="flex-1 flex flex-col items-center gap-1 py-1.5 rounded-2xl mx-1 transition-colors"
            style={({ isActive }) => ({
              color: isActive ? 'var(--primary)' : 'var(--ink-faint)',
            })}
          >
            <Icon name={tab.icon} size={22} />
            <span className="text-[10px] font-semibold">{tab.label}</span>
          </NavLink>
        )
      })}
    </nav>
  )
}
