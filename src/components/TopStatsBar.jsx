import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Icon from './Icon'
import AvatarBadge from './AvatarBadge'
import StatInfoModal from './StatInfoModal'
import { todayKey } from '../utils/dates'

const STAT_INFO = {
  points: {
    icon: 'Star', color: 'var(--primary)', bg: 'var(--orange-soft)',
    title: 'Очки',
    description: 'Получаешь за пройденные уроки, тесты и карточки. Чем больше очков — тем выше место в таблице лидеров.',
  },
  streak: (extendedToday) => ({
    icon: 'Flame', color: 'var(--amber)', bg: 'var(--gold-soft)',
    title: 'Стрик',
    description: extendedToday
      ? 'Серия дней подряд с занятиями. Сегодняшний день уже засчитан — приходи и завтра, чтобы серия не прервалась.'
      : 'Серия дней подряд с занятиями. Сегодня она ещё не продлена — пройди хотя бы один урок, карточку или тест, чтобы не потерять серию.',
  }),
  freezes: {
    icon: 'Snowflake', color: 'var(--cyan)', bg: 'var(--blue-soft)',
    title: 'Заморозки',
    description: 'Если пропустишь день занятий, заморозка автоматически спасёт стрик от обнуления. Пополняются за достижения и в магазине.',
  },
}

export default function TopStatsBar({ user }) {
  const navigate = useNavigate()
  const extendedToday = user.lastActiveDate === todayKey()
  const [activeInfo, setActiveInfo] = useState(null)

  const openInfo = (e, base) => {
    setActiveInfo({ ...base, anchorRect: e.currentTarget.getBoundingClientRect() })
  }

  return (
    <div className="top-stats-bar flex items-center justify-between gap-2 px-4 pt-3 pb-2 md:pt-4 md:pb-3">
      <StatInfoModal info={activeInfo} onClose={() => setActiveInfo(null)} />

      <button onClick={() => navigate('/profile')} className="flex items-center gap-2.5 text-left">
        <AvatarBadge avatarId={user.avatarId} streak={user.streak} size={44} />
        <div className="min-w-0">
          <p className="text-[12px] font-semibold" style={{ color: 'var(--ink-soft)' }}>
            <span className="compact-greeting">Привет,</span><span className="wide-greeting">Добро пожаловать,</span>
          </p>
          <p className="font-display text-[15px] font-bold leading-tight truncate max-w-[90px]" style={{ color: 'var(--ink)' }}>
            {user.name || 'Ученик'}
          </p>
        </div>
      </button>

      <div className="top-stats-values flex flex-row flex-nowrap items-center justify-end gap-1.5 shrink-0">
        <button onClick={(e) => openInfo(e, STAT_INFO.points)} className="flex items-center gap-1 px-2 py-1.5 rounded-full" style={{ background: 'var(--surface-muted)' }}>
          <Icon name="Star" size={14} className="fill-current" style={{ color: 'var(--primary)' }} />
          <span className="font-mono-num text-[12.5px] font-bold" style={{ color: 'var(--primary)' }}>{user.points}</span><small>Очки</small>
        </button>

        {/* Streak — серый, пока сегодняшняя активность не засчитана (стрик
            ещё не продлён на сегодня); статичный бейдж, без "прыгающей"
            анимации при каждом перерендере (анимация роста стрика
            показывается полноэкранно в конце урока, см. StreakUpOverlay) */}
        <button
          onClick={(e) => openInfo(e, STAT_INFO.streak(extendedToday))}
          className="flex items-center gap-1 px-2 py-1.5 rounded-full"
          style={{ background: extendedToday ? 'var(--gold-soft)' : 'var(--surface-muted)' }}
        >
          <Icon name="Flame" size={14} style={{ color: extendedToday ? 'var(--amber)' : 'var(--ink-faint)' }} />
          <span className="font-mono-num text-[12.5px] font-bold" style={{ color: extendedToday ? 'var(--amber)' : 'var(--ink-faint)' }}>
            {user.streak}
          </span><small>Стрик</small>
        </button>

        {/* Заморозки стрика — активируются автоматически, если пропущен день */}
        <button
          onClick={(e) => openInfo(e, STAT_INFO.freezes)}
          className="flex items-center gap-1 px-2 py-1.5 rounded-full"
          style={{ background: 'var(--blue-soft)' }}
        >
          <Icon name="Snowflake" size={14} style={{ color: 'var(--cyan)' }} />
          <span className="font-mono-num text-[12.5px] font-bold" style={{ color: 'var(--cyan)' }}>
            {user.freezes}
          </span><small>Заморозки</small>
        </button>
        <div className="desktop-goal-stat"><Icon name="Target" size={28}/><b>{user.lessonsDoneToday || 0} / {user.lessonsPerDay || 1}</b><small>Цель дня</small></div>
      </div>
    </div>
  )
}
