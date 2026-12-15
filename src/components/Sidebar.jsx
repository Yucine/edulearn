import { NavLink } from 'react-router-dom'
import { useState } from 'react'
import { useAppStore } from '../store/useAppStore'
import Icon from './Icon'
import StatInfoModal from './StatInfoModal'
import LockedTabToast from './LockedTabToast'
import { NAV_TABS } from '../data/navTabs'
import { getTabLockInfo } from '../utils/featureUnlocks'
import { todayKey } from '../utils/dates'
import { useNavClickGuard } from '../utils/useNavClickGuard'

// Боковая навигация для больших экранов — на мобильном скрыта (см. классы
// hidden md:flex), там вместо неё используется нижняя панель BottomNav
export default function Sidebar() {
  const user = useAppStore((s) => s.user)
  const extendedToday = user.lastActiveDate === todayKey()
  const handleNavClick = useNavClickGuard()
  const [activeInfo, setActiveInfo] = useState(null)
  const [lockedInfo, setLockedInfo] = useState(null)

  return (
    <aside
      className="app-sidebar hidden md:flex flex-col shrink-0 w-48 xl:w-64 h-screen sticky top-0 overflow-y-auto px-4 py-6"
      style={{ borderRight: '1px solid var(--border)', background: 'var(--surface)' }}
    >
      <div className="sidebar-brand flex items-center gap-2 px-2 mb-8">
        <span aria-hidden="true" className="gamma-logo w-9 h-9 shrink-0" />
        <p className="font-display font-bold text-[17px]">Gamma.exe</p>
      </div>

      <nav className="flex flex-col gap-1">
        {NAV_TABS.map((tab) => {
          const lockInfo = getTabLockInfo(tab.key, user)
          const { locked, reason } = lockInfo
          if (locked) {
            return (
              <button
                key={tab.to}
                onClick={() => setLockedInfo({ reason })}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold text-[14px]"
                style={{ color: 'var(--ink-faint)', opacity: 0.55 }}
              >
                <Icon name={tab.icon} size={19} />
                {tab.label}
                <Icon name="Lock" size={13} className="ml-auto" />
              </button>
            )
          }
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              onClick={(e) => handleNavClick(e, tab.to)}
              data-tour-target={`nav-${tab.to.slice(1)}`}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold text-[14px] transition-colors"
              style={({ isActive }) => ({
                background: isActive ? 'var(--orange-soft)' : 'transparent',
                color: isActive ? 'var(--primary)' : 'var(--ink-soft)',
              })}
            >
              <Icon name={tab.icon} size={19} />
              {tab.label}
            </NavLink>
          )
        })}
      </nav>

      <LockedTabToast info={lockedInfo} onClose={() => setLockedInfo(null)} />

      <div className="mt-auto px-2">
        <StatInfoModal info={activeInfo} onClose={() => setActiveInfo(null)} />
        <button
          onClick={(e) =>
            setActiveInfo({
              icon: 'Flame', color: 'var(--amber)', bg: 'var(--gold-soft)',
              title: 'Стрик',
              description: extendedToday
                ? 'Серия дней подряд с занятиями. Сегодняшний день уже засчитан.'
                : 'Серия дней подряд с занятиями. Сегодня она ещё не продлена — пройди урок, карточку или тест.',
              anchorRect: e.currentTarget.getBoundingClientRect(),
            })
          }
          className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl"
          style={{ background: extendedToday ? 'var(--gold-soft)' : 'var(--surface-muted)' }}
        >
          <Icon name="Flame" size={16} style={{ color: extendedToday ? 'var(--amber)' : 'var(--ink-faint)' }} />
          <span className="text-[12.5px] font-bold" style={{ color: extendedToday ? 'var(--amber)' : 'var(--ink-faint)' }}>Стрик: {user.streak} {user.streak === 1 ? 'день' : 'дней'}</span>
        </button>
      </div>
    </aside>
  )
}
