import { useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useAppStore } from '../store/useAppStore'
import shopData from '../data/shop.json'
import leaderboardData from '../data/leaderboard.json'
import { getAllAchievements } from '../utils/allAchievements'
import { getTabLockInfo } from '../utils/featureUnlocks'
import Icon from '../components/Icon'
import AvatarBadge from '../components/AvatarBadge'
import AllAchievementsModal from '../components/AllAchievementsModal'
import StatInfoModal from '../components/StatInfoModal'
import { todayKey } from '../utils/dates'

const TABS = [
  { id: 'overview', label: 'Обзор' },
  { id: 'shop', label: 'Магазин' },
  { id: 'subscription', label: 'Подписка' },
]

const TIERS = [
  {
    id: 'free',
    name: 'Бесплатная',
    price: '0 ₽',
    features: [
      'Энергия: 5, тратится по 1 за урок, восстанавливается со временем',
      'Реклама каждые 3 урока',
      'Только уроки лёгкой сложности («новая тема»)',
      'Часть тестов ЦТ недоступна',
      'Видео к теории недоступны',
    ],
    accent: 'var(--ink-soft)',
  },
  {
    id: 'premium',
    name: 'Премиум',
    price: '$7 / мес',
    features: [
      'Безграничная энергия — занимайся сколько угодно',
      'Без рекламы',
      'Полный курс по всем предметам',
      'Все тесты ЦТ',
      'Все видео к теории',
    ],
    accent: 'var(--primary)',
    highlighted: true,
  },
]

export default function Profile() {
  const user = useAppStore((s) => s.user)
  const location = useLocation()
  const [tab, setTab] = useState(location.state?.openSubscription ? 'subscription' : 'overview')
  const [activeInfo, setActiveInfo] = useState(null)
  const extendedToday = user.lastActiveDate === todayKey()
  const markTourVisited = useAppStore((s) => s.markTourVisited)

  const openInfo = (e, base) => setActiveInfo({ ...base, anchorRect: e.currentTarget.getBoundingClientRect() })

  const rank = useMemo(() => {
    const currentLeagueUsers = leaderboardData.leagues[leaderboardData.currentLeagueIndex].users
    const all = [...currentLeagueUsers, { id: 'me', points: user.points }].sort((a, b) => b.points - a.points)
    return all.findIndex((u) => u.id === 'me') + 1
  }, [user.points])

  return (
    <div className="pb-4">
      {/* Header card */}
      <div className="px-4 pt-4 pb-3">
        <div className="rounded-3xl p-5 flex items-center gap-4" style={{ background: 'linear-gradient(135deg, var(--primary), var(--secondary))' }}>
          <AvatarBadge avatarId={user.avatarId} streak={user.streak} size={64} />
          <div className="flex-1 min-w-0">
            <p className="font-display font-bold text-[18px] text-white truncate">{user.name || 'Ученик'}</p>
            <p className="text-white/75 text-[12.5px]">Место в лиге: #{rank}</p>
            <span className="inline-block mt-1 text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }}>
              {user.subscription === 'free' ? 'Бесплатный тариф' : 'Премиум тариф'}
            </span>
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
                style={{ background: 'linear-gradient(90deg, var(--amber), #FF7A45)' }}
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
                style={{ background: 'linear-gradient(90deg, var(--primary), var(--secondary))' }}
                animate={{ width: `${Math.min(100, (user.lessonsDoneThisWeek / user.lessonsPerWeek) * 100)}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="px-4 flex gap-2 mb-4">
        {TABS.map((t) => {
          const showSubNudge =
            t.id === 'subscription' &&
            tab !== 'subscription' &&
            !getTabLockInfo('leaderboard', user).locked &&
            !getTabLockInfo('tests', user).locked &&
            user.subscription === 'free'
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
      </div>

      {tab === 'overview' && <OverviewTab user={user} />}
      {tab === 'shop' && <ShopTab user={user} />}
      {tab === 'subscription' && <SubscriptionTab user={user} />}

      <div className="px-4 mt-6 text-center">
        <Link to="/admin" className="text-[11.5px]" style={{ color: 'var(--ink-faint)', opacity: 0.6 }}>
          Вход для менеджера
        </Link>
      </div>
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
  const all = useMemo(() => getAllAchievements(), [])
  const lastFive = useMemo(
    () =>
      user.achievementsUnlocked
        .slice(-5)
        .reverse()
        .map((id) => all.find((a) => a.id === id))
        .filter(Boolean),
    [user.achievementsUnlocked, all]
  )

  return (
    <div className="px-4 flex flex-col gap-5">
      {user.telegramId ? (
        <div className="rounded-2xl p-3.5 flex items-center gap-2.5" style={{ background: 'rgba(31,190,114,0.08)' }}>
          <Icon name="Check" size={16} style={{ color: 'var(--mint)' }} />
          <p className="text-[12px] font-semibold" style={{ color: 'var(--ink)' }}>
            Аккаунт привязан к Telegram{user.telegramUsername ? ` (@${user.telegramUsername})` : ''} — прогресс сохраняется автоматически
          </p>
        </div>
      ) : (
        <div className="rounded-2xl p-3.5 flex items-center gap-2.5" style={{ background: 'var(--surface-muted)' }}>
          <Icon name="Info" size={16} style={{ color: 'var(--ink-soft)' }} />
          <p className="text-[12px]" style={{ color: 'var(--ink-soft)' }}>
            Открой приложение через Telegram-бота, чтобы прогресс сохранялся в общей базе
          </p>
        </div>
      )}

      <div>
        <div className="flex items-center justify-between mb-2.5">
          <p className="font-bold text-[14.5px]">Последние достижения</p>
          <button onClick={() => setShowAll(true)} className="text-[12px] font-bold" style={{ color: 'var(--primary)' }}>
            Все ({user.achievementsUnlocked.length}/{all.length})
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

  // Пока в обучении не выбрана аватарка-котик (ОДИН РАЗ), остальные
  // аватарки временно недоступны — так гид гарантированно доводит именно
  // до этого действия. Проверяем одноразовый флаг tourVisited.catAvatarPicked,
  // а не текущий avatarId — иначе после того как ученик позже переключится
  // на другую аватарку, экран снова "требовал" бы вернуть котика и блокировал
  // выбор чего угодно ещё (это и был баг)
  const forcingCat = user.completedLessons.length >= 1 && !user.tourVisited.catAvatarPicked && user.avatarId !== 'av-cat'

  const handleBuy = (item) => {
    const res = buyBooster(item.id)
    setToast(res.ok ? `Куплено: ${item.name}` : 'Недостаточно кристаллов')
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
    setToast(res.ok ? `Куплено за ${a.price} кристаллов: ${a.emoji}` : 'Недостаточно кристаллов')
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
                className="rounded-2xl aspect-square flex flex-col items-center justify-center gap-0.5 border-2 relative"
                style={{
                  borderColor: active ? 'var(--primary)' : 'var(--border)',
                  background: 'var(--surface)',
                  opacity: disabled ? 0.35 : 1,
                }}
              >
                <span className="text-[22px]">{a.emoji}</span>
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
  const setSubscription = useAppStore((s) => s.setSubscription)

  return (
    <div className="px-4 flex flex-col gap-3">
      <div className="rounded-2xl p-3.5 flex items-center gap-2.5" style={{ background: 'var(--surface-muted)' }}>
        <Icon name="Info" size={17} style={{ color: 'var(--ink-soft)' }} />
        <p className="text-[12px]" style={{ color: 'var(--ink-soft)' }}>
          Это демо — тарифы можно свободно переключать, чтобы посмотреть разницу.
        </p>
      </div>

      {TIERS.map((tier) => {
        const active = user.subscription === tier.id
        return (
          <div
            key={tier.id}
            className="rounded-2xl p-4 relative overflow-hidden"
            style={{
              background: 'var(--surface)',
              border: tier.highlighted ? `2px solid ${tier.accent}` : '2px solid var(--border)',
              boxShadow: tier.highlighted ? 'var(--shadow-pop)' : 'var(--shadow-card)',
            }}
          >
            {tier.highlighted && (
              <span className="absolute top-3 right-3 text-[10px] font-bold px-2 py-0.5 rounded-full text-white" style={{ background: tier.accent }}>
                Популярный
              </span>
            )}
            <p className="font-display font-bold text-[17px]" style={{ color: tier.accent }}>{tier.name}</p>
            <p className="font-mono-num font-bold text-[22px] mb-3">{tier.price}</p>
            <ul className="flex flex-col gap-1.5 mb-4">
              {tier.features.map((f) => (
                <li key={f} className="flex items-start gap-2 text-[12.5px]" style={{ color: 'var(--ink-soft)' }}>
                  <Icon name="Check" size={14} style={{ color: 'var(--mint)' }} className="mt-0.5 shrink-0" />
                  {f}
                </li>
              ))}
            </ul>
            <button
              onClick={() => setSubscription(tier.id)}
              disabled={active}
              className="w-full py-2.5 rounded-xl font-bold text-[13.5px]"
              style={{
                background: active ? 'var(--surface-muted)' : tier.accent,
                color: active ? 'var(--ink-soft)' : '#fff',
              }}
            >
              {active ? 'Текущий тариф' : 'Выбрать'}
            </button>
          </div>
        )
      })}
    </div>
  )
}
