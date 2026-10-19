import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Icon from './Icon'
import AvatarBadge from './AvatarBadge'
import StatInfoModal from './StatInfoModal'
import { todayKey } from '../utils/dates'
import { useSubscriptionTier } from '../utils/useSubscriptionTier'
import { useAppStore } from '../store/useAppStore'
import { ENERGY_MAX, ENERGY_REGEN_HOURS } from '../utils/subscription'

const STAT_INFO = {
  points: {
    icon: 'Star', color: 'var(--primary)', bg: 'rgba(79,93,255,0.12)',
    title: 'Очки',
    description: 'Получаешь за пройденные уроки, тесты и карточки. Чем больше очков — тем выше место в таблице лидеров.',
  },
  streak: (extendedToday) => ({
    icon: 'Flame', color: 'var(--amber)', bg: 'rgba(255,176,32,0.12)',
    title: 'Стрик',
    description: extendedToday
      ? 'Серия дней подряд с занятиями. Сегодняшний день уже засчитан — приходи и завтра, чтобы серия не прервалась.'
      : 'Серия дней подряд с занятиями. Сегодня она ещё не продлена — пройди хотя бы один урок, карточку или тест, чтобы не потерять серию.',
  }),
  freezes: {
    icon: 'Snowflake', color: 'var(--cyan)', bg: 'rgba(23,184,196,0.12)',
    title: 'Заморозки',
    description: 'Если пропустишь день занятий, заморозка автоматически спасёт стрик от обнуления. Пополняются за достижения и в магазине.',
  },
}

export default function TopStatsBar({ user }) {
  const navigate = useNavigate()
  const extendedToday = user.lastActiveDate === todayKey()
  const isFan = useSubscriptionTier(user, user.subject) === 'fan'
  const [activeInfo, setActiveInfo] = useState(null)
  const [showEnergyTimer, setShowEnergyTimer] = useState(false)
  const regenEnergy = useAppStore((s) => s.regenEnergy)
  const [, setClock] = useState(0)
  useEffect(() => {
    regenEnergy()
    const timer = setInterval(() => { regenEnergy(); setClock((n) => n + 1) }, 1000)
    const onVisible = () => { if (document.visibilityState === 'visible') regenEnergy() }
    document.addEventListener('visibilitychange', onVisible)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible) }
  }, [regenEnergy])
  const energyRemainingMs = Math.max(0, new Date(user.lastEnergyRegenAt || Date.now()).getTime() + ENERGY_REGEN_HOURS * 3600000 - Date.now())
  const energyTimer = `${String(Math.floor(energyRemainingMs / 3600000)).padStart(2, '0')}:${String(Math.floor((energyRemainingMs % 3600000) / 60000)).padStart(2, '0')}:${String(Math.floor((energyRemainingMs % 60000) / 1000)).padStart(2, '0')}`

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
            Привет,
          </p>
          <p className="font-display text-[15px] font-bold leading-tight truncate max-w-[90px]" style={{ color: 'var(--ink)' }}>
            {user.name || 'Ученик'}
          </p>
        </div>
      </button>

      <div className="top-stats-values flex flex-row flex-nowrap items-center justify-end gap-1.5 shrink-0">
        {/* Энергия вместо очков — только на бесплатном тарифе */}
        {!isFan ? (
          <button
            onClick={(e) => { setShowEnergyTimer((v) => !v); openInfo(e, {
              icon: 'Zap', color: 'var(--amber)', bg: 'rgba(255,176,32,0.12)',
              title: 'Энергия',
              description: `Тратится по 1 на урок, максимум ${ENERGY_MAX}. Каждые 30 минут восстанавливается 1 единица. На тарифе «Фанат» энергия бесконечная.`,
            }) }}
            className="flex items-center gap-1 px-2 py-1.5 rounded-full"
            style={{ background: user.energy > 0 ? 'rgba(255,176,32,0.13)' : 'rgba(255,90,110,0.13)' }}
          >
            <Icon name="Zap" size={14} style={{ color: user.energy > 0 ? 'var(--amber)' : 'var(--coral)' }} />
            <span className="font-mono-num text-[12.5px] font-bold" style={{ color: user.energy > 0 ? 'var(--amber)' : 'var(--coral)' }}>
              {user.energy}/{ENERGY_MAX}
            </span>
            {showEnergyTimer && user.energy < ENERGY_MAX && <span className="font-mono-num text-[10px] ml-0.5" style={{ color: 'var(--ink-soft)' }} title="До восстановления энергии">{energyTimer}</span>}
          </button>
        ) : (
          <button
            onClick={(e) => openInfo(e, STAT_INFO.points)}
            className="flex items-center gap-1 px-2 py-1.5 rounded-full"
            style={{ background: 'var(--surface-muted)' }}
          >
            <Icon name="Star" size={14} className="fill-current" style={{ color: 'var(--primary)' }} />
            <span className="font-mono-num text-[12.5px] font-bold" style={{ color: 'var(--primary)' }}>
              {user.points}
            </span>
          </button>
        )}

        {/* Streak — серый, пока сегодняшняя активность не засчитана (стрик
            ещё не продлён на сегодня); статичный бейдж, без "прыгающей"
            анимации при каждом перерендере (анимация роста стрика
            показывается полноэкранно в конце урока, см. StreakUpOverlay) */}
        <button
          onClick={(e) => openInfo(e, STAT_INFO.streak(extendedToday))}
          className="flex items-center gap-1 px-2 py-1.5 rounded-full"
          style={{ background: extendedToday ? 'rgba(255,176,32,0.13)' : 'var(--surface-muted)' }}
        >
          <Icon name="Flame" size={14} style={{ color: extendedToday ? 'var(--amber)' : 'var(--ink-faint)' }} />
          <span className="font-mono-num text-[12.5px] font-bold" style={{ color: extendedToday ? 'var(--amber)' : 'var(--ink-faint)' }}>
            {user.streak}
          </span>
        </button>

        {/* Заморозки стрика — активируются автоматически, если пропущен день */}
        <button
          onClick={(e) => openInfo(e, STAT_INFO.freezes)}
          className="flex items-center gap-1 px-2 py-1.5 rounded-full"
          style={{ background: 'rgba(23,184,196,0.13)' }}
        >
          <Icon name="Snowflake" size={14} style={{ color: 'var(--cyan)' }} />
          <span className="font-mono-num text-[12.5px] font-bold" style={{ color: 'var(--cyan)' }}>
            {user.freezes}
          </span>
        </button>
      </div>
    </div>
  )
}
