import BoostyDonationId from '../components/BoostyDonationId'
import StarsDonationButton from '../components/StarsDonationButton'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useAppStore } from '../store/useAppStore'
import shopData from '../data/shop.json'
import leaderboardData from '../data/leaderboard.json'
import { getAllAchievements } from '../utils/allAchievements'
import Icon from '../components/Icon'
import Mascot from '../components/Mascot'
import AvatarBadge from '../components/AvatarBadge'
import AllAchievementsModal from '../components/AllAchievementsModal'
import StatInfoModal from '../components/StatInfoModal'
import ReportButton from '../components/ReportButton'
import { todayKey } from '../utils/dates'
import { loadReminderPreferences, saveReminderPreferences } from '../utils/reminderPreferences'

const TABS = [
  { id: 'overview', label: 'Обзор' },
  { id: 'shop', label: 'Магазин' },
  { id: 'support', label: 'Поддержать' },
]


export default function Profile() {
  const user = useAppStore((s) => s.user)
  const location = useLocation()
  const [tab, setTab] = useState(location.state?.openSettings ? 'settings' : 'overview')
  const [activeInfo, setActiveInfo] = useState(null)
  const extendedToday = user.lastActiveDate === todayKey()
  const markTourVisited = useAppStore((s) => s.markTourVisited)
  const catalog = useAppStore((s) => s.achievementCatalog)
  const latestAchievement = useMemo(() => {
    const achievements = new Map(getAllAchievements(catalog).map((achievement) => [achievement.id, achievement.name]))
    const latestId = [...user.achievementsUnlocked].reverse().find((id) => achievements.has(id))
    return achievements.get(latestId)
  }, [user.achievementsUnlocked, catalog])

  const openInfo = (e, base) => setActiveInfo({ ...base, anchorRect: e.currentTarget.getBoundingClientRect() })

  const rank = useMemo(() => {
    const currentLeagueUsers = leaderboardData.leagues[leaderboardData.currentLeagueIndex].users
    const all = [...currentLeagueUsers, { id: 'me', points: user.points }].sort((a, b) => b.points - a.points)
    return all.findIndex((u) => u.id === 'me') + 1
  }, [user.points])

  return (
    <div className="pb-4">
<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
      <header className="page-heading profile-actions"><button aria-label="Настройки" onClick={() => setTab('settings')}><Icon name="Settings" size={20}/></button></header>
      <div className="px-4 pt-4 pb-3">
        <div className="rounded-3xl p-5 flex items-center gap-4" style={{ background: 'var(--primary)' }}>
=======
      {/* Header card */}
      <div className="px-4 pt-4 pb-3">
        <div className="rounded-3xl p-5 flex items-center gap-4" style={{ background: 'linear-gradient(135deg, var(--primary), var(--secondary))' }}>
>>>>>>> parent of 8775d9b (редизайн)
=======
      {/* Header card */}
      <div className="px-4 pt-4 pb-3">
        <div className="rounded-3xl p-5 flex items-center gap-4" style={{ background: 'linear-gradient(135deg, var(--primary), var(--secondary))' }}>
>>>>>>> parent of 8775d9b (редизайн)
=======
      {/* Header card */}
      <div className="px-4 pt-4 pb-3">
        <div className="rounded-3xl p-5 flex items-center gap-4" style={{ background: 'linear-gradient(135deg, var(--primary), var(--secondary))' }}>
>>>>>>> parent of 8775d9b (редизайн)
          <AvatarBadge avatarId={user.avatarId} streak={user.streak} size={64} />
          <div className="flex-1 min-w-0">
            <p className="font-display font-bold text-[18px] text-white truncate">{user.name || 'Ученик'}</p>
            <p className="text-white/75 text-[12.5px]">Место в лиге: #{rank}</p>
            {latestAchievement && <span title={latestAchievement} className="mt-1 inline-block max-w-full truncate rounded-full px-2 py-0.5 align-top text-[11px] font-bold" style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }}>
              {latestAchievement}
            </span>}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 mt-3">
          <StatChip
            icon="Star" label="Очки" value={user.points} color="var(--primary)"
            onClick={(e) => openInfo(e, {
              icon: 'Star', color: 'var(--primary)', bg: 'rgba(79,93,255,0.12)',
              title: 'Очки',
              description: 'Получаешь за пройденные уроки, тесты и карточки. Чем больше очков — тем выше место в таблице лидеров.',
            })}
          />
          <StatChip
            icon="Flame" label="Стрик" value={user.streak} color="var(--amber)"
            onClick={(e) => openInfo(e, {
              icon: 'Flame', color: 'var(--amber)', bg: 'rgba(255,176,32,0.12)',
              title: 'Стрик',
              description: extendedToday
                ? 'Серия дней подряд с занятиями. Сегодняшний день уже засчитан.'
                : 'Серия дней подряд с занятиями. Сегодня она ещё не продлена — пройди урок, карточку или тест.',
            })}
          />
          <StatChip
            icon="Snowflake" label="Заморозки" value={user.freezes} color="var(--cyan)"
            onClick={(e) => openInfo(e, {
              icon: 'Snowflake', color: 'var(--cyan)', bg: 'rgba(23,184,196,0.12)',
              title: 'Заморозки',
              description: 'Если пропустишь день занятий, заморозка автоматически спасёт стрик от обнуления. Пополняются за достижения и в магазине.',
            })}
          />
          <StatChip
            icon="Gem" label="Кристаллы" value={user.gems} color="var(--cyan)"
            onClick={(e) => openInfo(e, {
              icon: 'Gem', color: 'var(--cyan)', bg: 'rgba(23,184,196,0.12)',
              title: 'Кристаллы',
              description: 'Тратятся в магазине на аватарки и бустеры. Получаешь за улучшение личных рекордов и достижения.',
            })}
          />
        </div>
      </div>

      <StatInfoModal info={activeInfo} onClose={() => setActiveInfo(null)} />

      {/* Daily & weekly goals — только на вкладке "Обзор" */}
      {tab === 'overview' && (
        <div className="px-4 mb-4 flex flex-col gap-2.5">
          <div className="rounded-2xl p-4" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
            <div className="flex items-center justify-between mb-2">
              <p className="font-bold text-[14px]">Цель дня</p>
              <p className="text-[12.5px] font-semibold" style={{ color: 'var(--ink-soft)' }}>
                {user.lessonsDoneToday || 0} из {user.lessonsPerDay || 1}
              </p>
            </div>
            <div className="h-2.5 rounded-full overflow-hidden" style={{ background: 'var(--border)' }}>
              <motion.div
                className="h-full rounded-full"
<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
                style={{ background: 'var(--primary)' }}
=======
                style={{ background: 'linear-gradient(90deg, var(--amber), #FF7A45)' }}
>>>>>>> parent of 8775d9b (редизайн)
=======
                style={{ background: 'linear-gradient(90deg, var(--amber), #FF7A45)' }}
>>>>>>> parent of 8775d9b (редизайн)
=======
                style={{ background: 'linear-gradient(90deg, var(--amber), #FF7A45)' }}
>>>>>>> parent of 8775d9b (редизайн)
                animate={{ width: `${Math.min(100, ((user.lessonsDoneToday || 0) / (user.lessonsPerDay || 1)) * 100)}%` }}
              />
            </div>
          </div>

          <div className="rounded-2xl p-4" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
            <div className="flex items-center justify-between mb-2">
              <p className="font-bold text-[14px]">Цель недели</p>
              <p className="text-[12.5px] font-semibold" style={{ color: 'var(--ink-soft)' }}>
                {user.lessonsDoneThisWeek} из {user.lessonsPerWeek}
              </p>
            </div>
            <div className="h-2.5 rounded-full overflow-hidden" style={{ background: 'var(--border)' }}>
              <motion.div
                className="h-full rounded-full"
<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
                style={{ background: 'var(--primary)' }}
=======
                style={{ background: 'linear-gradient(90deg, var(--primary), var(--secondary))' }}
>>>>>>> parent of 8775d9b (редизайн)
=======
                style={{ background: 'linear-gradient(90deg, var(--primary), var(--secondary))' }}
>>>>>>> parent of 8775d9b (редизайн)
=======
                style={{ background: 'linear-gradient(90deg, var(--primary), var(--secondary))' }}
>>>>>>> parent of 8775d9b (редизайн)
                animate={{ width: `${Math.min(100, (user.lessonsDoneThisWeek / user.lessonsPerWeek) * 100)}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="px-4 flex gap-2 mb-4 items-center">
        {TABS.map((t) => {
          const showSubNudge = false
          return (
            <button
              key={t.id}
              data-tour-target={t.id === 'shop' ? 'shop-tab' : undefined}
              onClick={() => {
                setTab(t.id)
                if (t.id === 'shop') markTourVisited('shopTabOpened')
              }}
              className="flex-1 py-2.5 rounded-xl font-bold text-[13px] relative"
              style={{
                background: tab === t.id ? 'var(--primary)' : 'var(--surface-muted)',
                color: tab === t.id ? '#fff' : 'var(--ink-soft)',
              }}
            >
              {t.label}
              {showSubNudge && (
                <span className="absolute top-1.5 right-2.5 w-2 h-2 rounded-full" style={{ background: 'var(--coral)' }} />
              )}
            </button>
          )
        })}
        <button onClick={() => setTab('settings')} aria-label="Настройки" title="Настройки" className="shrink-0 w-11 h-11 rounded-xl flex items-center justify-center" style={{ background: tab === 'settings' ? 'var(--primary)' : 'var(--surface-muted)', color: tab === 'settings' ? '#fff' : 'var(--ink)' }}><Icon name="Settings" size={19} /></button>
      </div>

      {tab === 'overview' && <OverviewTab user={user} />}
      {tab === 'shop' && <ShopTab user={user} />}
      {tab === 'support' && <SubscriptionTab user={user} />}
      {tab === 'settings' && <SettingsTab />}

    </div>
  )
}

function StatChip({ icon, label, value, color, onClick }) {
  return (
    <button onClick={onClick} className="rounded-2xl py-3 flex flex-col items-center gap-1" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
      <Icon name={icon} size={17} style={{ color }} />
      <span className="font-mono-num font-bold text-[15px]">{value}</span>
      <span className="text-[10.5px] font-semibold" style={{ color: 'var(--ink-soft)' }}>{label}</span>
    </button>
  )
}

function OverviewTab({ user }) {
  const [showAll, setShowAll] = useState(false)
  const catalog = useAppStore((s) => s.achievementCatalog)
  const all = useMemo(() => getAllAchievements(catalog), [catalog])
  const lastFive = useMemo(
    () =>
      user.achievementsUnlocked
        .map((id) => all.find((a) => a.id === id))
        .filter(Boolean)
        .slice(-5)
        .reverse(),
    [user.achievementsUnlocked, all]
  )

  return (
    <div className="px-4 flex flex-col gap-5">
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <p className="font-bold text-[14.5px]">Последние достижения</p>
          <button onClick={() => setShowAll(true)} className="text-[12px] font-bold" style={{ color: 'var(--primary)' }}>
            Все ({all.filter((item) => user.achievementsUnlocked.includes(item.id)).length}/{all.length})
          </button>
        </div>

        {lastFive.length === 0 ? (
          <div className="rounded-2xl p-4 text-center" style={{ background: 'var(--surface-muted)' }}>
            <p className="text-[12.5px]" style={{ color: 'var(--ink-soft)' }}>Пока нет открытых достижений — пройди урок или карточки, чтобы получить первое</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {lastFive.map((ach) => (
              <div key={ach.id} className="rounded-2xl p-3 flex items-start gap-2" style={{ background: 'rgba(139,92,246,0.08)' }}>
                <Icon name={ach.icon} size={18} style={{ color: 'var(--secondary)' }} />
                <div>
                  <p className="text-[12px] font-bold leading-tight">{ach.name}</p>
                  <p className="text-[10.5px] mt-0.5" style={{ color: 'var(--ink-soft)' }}>{ach.description}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <AnimatePresence>
        {showAll && (
          <AllAchievementsModal achievementsUnlocked={user.achievementsUnlocked} onClose={() => setShowAll(false)} />
        )}
      </AnimatePresence>
    </div>
  )
}

function ShopTab({ user }) {
  const buyBooster = useAppStore((s) => s.buyBooster)
  const buyAvatar = useAppStore((s) => s.buyAvatar)
  const selectAvatar = useAppStore((s) => s.selectAvatar)
  const [toast, setToast] = useState(null)
  const [buying, setBuying] = useState(false)

  // Пока в обучении не выбрана аватарка-котик (ОДИН РАЗ), остальные
  // аватарки временно недоступны — так гид гарантированно доводит именно
  // до этого действия. Проверяем одноразовый флаг tourVisited.catAvatarPicked,
  // а не текущий avatarId — иначе после того как ученик позже переключится
  // на другую аватарку, экран снова "требовал" бы вернуть котика и блокировал
  // выбор чего угодно ещё (это и был баг)
  const forcingCat = user.completedLessons.length >= 1 && !user.tourVisited.catAvatarPicked && user.avatarId !== 'av-cat'

  const handleBuy = async (item) => {
    if (item.id === 'sh-turbo' && !window.confirm('«Торопыга» активируется сразу после покупки и действует 30 минут. Купить и активировать сейчас?')) return
    setBuying(true)
    try {
      const res = await buyBooster(item.id)
      setToast(res.ok ? `Куплено: ${item.name}` : res.reason === 'unavailable' ? 'Не удалось купить заморозку' : 'Недостаточно кристаллов')
    } finally {
      setBuying(false)
    }
    setTimeout(() => setToast(null), 1800)
  }

  const handleAvatarClick = (a) => {
    if (forcingCat && a.id !== 'av-cat') {
      setToast('Сначала выбери котика — остальные аватарки откроются после')
      setTimeout(() => setToast(null), 2200)
      return
    }
    const owned = user.unlockedAvatars.includes(a.id)
    if (owned) {
      selectAvatar(a.id)
      return
    }
    const res = buyAvatar(a.id)
    setToast(res.ok ? `Куплено за ${a.price} кристаллов` : 'Недостаточно кристаллов')
    setTimeout(() => setToast(null), 1800)
  }

  return (
    <div className="px-4 flex flex-col gap-5 relative">
      <div>
        <p className="font-bold text-[14.5px] mb-2.5">Аватары</p>
        <div className="grid grid-cols-4 gap-2.5">
          {shopData.avatars.map((a) => {
            const owned = user.unlockedAvatars.includes(a.id)
            const active = user.avatarId === a.id
            const disabled = forcingCat && a.id !== 'av-cat'
            return (
              <button
                key={a.id}
                data-tour-target={a.id === 'av-cat' ? 'avatar-cat' : undefined}
                onClick={() => handleAvatarClick(a)}
                disabled={buying}
                className="rounded-2xl aspect-square flex flex-col items-center justify-center gap-0.5 border-2 relative"
                style={{
                  borderColor: active ? 'var(--primary)' : 'var(--border)',
                  background: 'var(--surface)',
                  opacity: disabled ? 0.35 : 1,
                }}
              >
                <Icon name={a.icon || 'User'} size={22} style={{ color: 'var(--primary)' }} />
                {!owned && (
                  <span className="text-[9.5px] font-bold flex items-center gap-0.5" style={{ color: 'var(--cyan)' }}>
                    <Icon name="Gem" size={9} /> {a.price}
                  </span>
                )}
                {owned && active && (
                  <span className="text-[9.5px] font-bold" style={{ color: 'var(--mint)' }}>Выбран</span>
                )}
                {disabled && (
                  <Icon name="Lock" size={11} style={{ position: 'absolute', top: 4, right: 4, color: 'var(--ink-faint)' }} />
                )}
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <p className="font-bold text-[14.5px] mb-2.5">Бустеры и заморозки</p>
        <div className="flex flex-col gap-2.5">
          {shopData.boosters.map((item) => {
            const owned = item.type === 'freeze' ? user.freezes : user.ownedBoosters[item.id] || 0
            return (
              <div key={item.id} className="rounded-2xl p-3.5 flex items-center gap-3" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
                <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'var(--surface-muted)' }}>
                  <Icon name={item.icon} size={20} style={{ color: 'var(--secondary)' }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-[13.5px]">{item.name} <span style={{ color: 'var(--ink-faint)', fontWeight: 600 }}>×{owned}</span></p>
                  <p className="text-[11.5px]" style={{ color: 'var(--ink-soft)' }}>{item.description}</p>
                </div>
                <button
                  onClick={() => handleBuy(item)}
                  disabled={buying}
                  className="shrink-0 px-3 py-2 rounded-xl font-bold text-[12.5px] flex items-center gap-1"
                  style={{ background: 'var(--surface-muted)', color: 'var(--cyan)' }}
                >
                  <Icon name="Gem" size={13} /> {item.price}
                </button>
              </div>
            )
          })}
        </div>
      </div>

      {toast && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="fixed bottom-24 left-1/2 -translate-x-1/2 px-4 py-2.5 rounded-full font-bold text-[13px] text-white z-50"
          style={{ background: 'var(--ink)' }}
        >
          {toast}
        </motion.div>
      )}
    </div>
  )
}

function SubscriptionTab({ user }) {
  const subjects = useAppStore((s) => s.subjects)
  const donationUrl = import.meta.env.VITE_DONATION_URL || 'https://boosty.to/'
  const subjectName = subjects.find((s) => s.id === user.subject)?.name || user.subject || 'текущий предмет'

  return (
    <div className="px-4 pb-6">
      <div
        className="rounded-[28px] p-6 text-center overflow-hidden relative"
        style={{
          background: 'var(--surface-muted)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="w-24 h-24 mx-auto mb-4 flex items-center justify-center">
          <Mascot pose="happy" size={96} alt="Квант приглашает поддержать проект" />
        </div>
        <p className="font-display text-[22px] font-bold mb-2">Gamma.exe работает бесплатно</p>
        <p className="text-[13.5px] leading-relaxed max-w-[320px] mx-auto mb-5" style={{ color: 'var(--ink-soft)' }}>
          Все уроки, предметы и учебные материалы доступны без ограничений. Если Gamma.exe помогает тебе учиться,
          мы будем очень рады поддержке проекта — она помогает нам создавать новые уроки, задания и материалы.
        </p>

        {user.donationSupported && <p className="text-sm mb-3">Спасибо! Твой донат подтверждён.</p>}
        <StarsDonationButton />
        <BoostyDonationId />
        <a
          href={donationUrl}
          target="_blank"
          rel="noreferrer"
          className="w-full max-w-[320px] mx-auto py-3.5 rounded-2xl font-bold text-[14px] text-white flex items-center justify-center gap-2"
          style={{ background: 'var(--primary)', boxShadow: 'var(--shadow-pop)' }}
        >
          <Icon name="Heart" size={17} />
          Поддержать на Бусти
          <Icon name="ExternalLink" size={15} />
        </a>

        <p className="text-[11px] mt-3" style={{ color: 'var(--ink-faint)' }}>
          Сейчас выбран предмет: {subjectName}
        </p>
      </div>


    </div>
  )
}

function SettingsTab() {
  const [dark, setDark] = useState(() => typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark')
  const [enabled, setEnabled] = useState(false)
  const [time, setTime] = useState('18:00')
  const [ready, setReady] = useState(false)
  const [message, setMessage] = useState('')
  const lastChange = useRef(0)
  useEffect(() => {
    let active = true
    loadReminderPreferences().then((settings) => {
      if (!active) return
      if (settings) {
        setEnabled(settings.enabled)
        if (settings.time) setTime(settings.time)
      }
      setReady(true)
    })
    return () => { active = false }
  }, [])
  const toggleTheme = () => {
    const next = !dark; setDark(next)
    if (next) document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme
    try { localStorage.setItem('eduquest-theme', next ? 'dark' : 'light') } catch {}
  }
  const updateReminder = async (nextEnabled, nextTime) => {
    const change = ++lastChange.current
    setEnabled(nextEnabled)
    setTime(nextTime)
    setMessage('Сохраняю…')
    const settings = await saveReminderPreferences({ enabled: nextEnabled, time: nextTime })
    if (change === lastChange.current) setMessage(settings ? 'Сохранено' : 'Сохраним, когда восстановится связь')
  }
  return (
    <div className="px-4 pb-6 flex flex-col gap-3">
      <div className="rounded-2xl p-4" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
        <div className="flex items-center justify-between gap-3">
          <div><p className="font-bold text-[14px]">Тёмная тема</p><p className="text-[12px] mt-1" style={{ color: 'var(--ink-soft)' }}>Измени оформление приложения</p></div>
          <button onClick={toggleTheme} className="w-11 h-11 rounded-xl flex items-center justify-center" style={{ background: 'var(--surface-muted)' }}><Icon name={dark ? 'Sun' : 'Moon'} size={19} /></button>
        </div>
      </div>
      <div className="rounded-2xl p-4" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
        <p className="font-bold text-[14px]">Ежедневные напоминания</p>
        <p className="text-[12px] mt-1 mb-3" style={{ color: 'var(--ink-soft)' }}>Получай сообщение от бота в Telegram в выбранное время. Можно отключить в любой момент.</p>
        <label className="flex items-center justify-between py-2"><span className="text-[13px] font-semibold">Получать напоминания</span><input type="checkbox" checked={enabled} disabled={!ready} onChange={(e) => updateReminder(e.target.checked, time)} /></label>
        {enabled && <label className="flex items-center justify-between py-2"><span className="text-[13px] font-semibold">Время отправки</span><input type="time" required value={time} onChange={(e) => { if (e.target.value) updateReminder(enabled, e.target.value) }} className="rounded-xl p-2" style={{ background: 'var(--surface-muted)', color: 'var(--ink)' }} /></label>}
        {message && <p role="status" className="text-[12px] mt-2" style={{ color: 'var(--ink-soft)' }}>{message}</p>}
      </div>
      <div className="rounded-2xl p-4" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
        <ReportButton />
      </div>
    </div>
  )
}
