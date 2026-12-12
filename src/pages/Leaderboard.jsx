import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { useAppStore } from '../store/useAppStore'
import leaderboardData from '../data/leaderboard.json'
import shopData from '../data/shop.json'
import { api } from '../utils/api'
import Icon from '../components/Icon'
import Mascot from '../components/Mascot'

const PROMOTE_COUNT = 5
const DEMOTE_COUNT = 5

function rewardForRank(rank) {
  return leaderboardData.rankRewards.find((r) => rank >= r.minRank && rank <= r.maxRank) || null
}

function avatarIcon(avatarId) {
  return shopData.avatars.find((a) => a.id === avatarId)?.icon || 'User'
}

export default function Leaderboard() {
  const user = useAppStore((s) => s.user)
  const markTourVisited = useAppStore((s) => s.markTourVisited)
  const avatar = shopData.avatars.find((a) => a.id === user.avatarId)
  const [showQuantumIntro, setShowQuantumIntro] = useState(!user.tourVisited?.leaderboard)

  useEffect(() => {
    if (!user.tourVisited?.leaderboard) setShowQuantumIntro(true)
  }, [user.tourVisited?.leaderboard])
  // Какую лигу сейчас смотрим — по умолчанию свою. Нажатие на любую другую
  // лигу в лестнице просто подменяет данные в этом же экране, без перехода
  // на отдельную страницу
  const [viewedLeagueIndex, setViewedLeagueIndex] = useState(leaderboardData.currentLeagueIndex)
  const [rosterResult, setRosterResult] = useState(null)
  const [retry, setRetry] = useState(0)
  const [loadingServer, setLoadingServer] = useState(Boolean(user.telegramId))
  const [myServerLeagueIndex, setMyServerLeagueIndex] = useState(null)
  const [hasSnappedToMyLeague, setHasSnappedToMyLeague] = useState(false)

  useEffect(() => {
    if (!user.telegramId) {
      setRosterResult(null)
      return
    }
    let cancelled = false
    setLoadingServer(true)
    api.fetchLeaderboard(viewedLeagueIndex).then((res) => {
      if (cancelled) return
      setRosterResult({ league: viewedLeagueIndex, telegramId: user.telegramId, users: res?.users ?? null })
      if (res && typeof res.myLeagueIndex === 'number') {
        setMyServerLeagueIndex(res.myLeagueIndex)
        if (!hasSnappedToMyLeague) {
          setHasSnappedToMyLeague(true)
          if (res.myLeagueIndex !== viewedLeagueIndex) setViewedLeagueIndex(res.myLeagueIndex)
        }
      }
    }).catch((error) => {
      console.warn('[Gamma.exe] Не удалось загрузить лидерборд:', error)
      if (!cancelled) setRosterResult({ league: viewedLeagueIndex, telegramId: user.telegramId, users: null })
    }).finally(() => { if (!cancelled) setLoadingServer(false) })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewedLeagueIndex, user.telegramId, user.points, retry])

  const currentLeagueIndex = myServerLeagueIndex ?? leaderboardData.currentLeagueIndex
  const isOwnLeague = viewedLeagueIndex === currentLeagueIndex
  const viewedLeague = leaderboardData.leagues[viewedLeagueIndex]
  const nextLeague = leaderboardData.leagues[viewedLeagueIndex + 1]
  const matchingResult = rosterResult?.league === viewedLeagueIndex && rosterResult.telegramId === user.telegramId
  const serverRoster = matchingResult ? rosterResult.users : null
  const usingServerData = Boolean(user.telegramId && serverRoster)

  const ranked = useMemo(() => {
    if (usingServerData) {
      return serverRoster
        .map((u) => ({
          id: u.id,
          name: u.name,
          avatar: avatarIcon(u.avatarId),
          points: u.points,
          isMe: u.id === String(user.telegramId),
        }))
        .sort((a, b) => b.points - a.points)
    }
    if (user.telegramId) return []
    if (!isOwnLeague) return [...viewedLeague.users].sort((a, b) => b.points - a.points)
    const me = { id: 'me', name: user.name || 'Ты', avatar: avatar?.icon || 'User', points: user.points, isMe: true }
    return [...viewedLeague.users, me].sort((a, b) => b.points - a.points)
  }, [usingServerData, serverRoster, user.points, user.name, user.telegramId, avatar, viewedLeague, isOwnLeague])

  const myRank = isOwnLeague ? ranked.findIndex((u) => u.isMe) + 1 : null
  const total = ranked.length
  const isAlone = isOwnLeague && total === 1
  const inPromoteZone = isOwnLeague && !isAlone && myRank <= PROMOTE_COUNT
  const inDemoteZone = isOwnLeague && !isAlone && myRank > total - DEMOTE_COUNT
  const myReward = isOwnLeague && !isAlone ? rewardForRank(myRank) : null

  // Важно: все хуки вызываются до условного экрана загрузки, иначе при
  // завершении запроса React получал разное число хуков и экран мог белеть.
  if (user.telegramId && loadingServer && !hasSnappedToMyLeague) {
    return <div className="px-4 pt-8 pb-6 min-h-[50vh] flex items-center justify-center"><div className="w-full rounded-2xl p-6 text-center" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}><div className="mx-auto mb-3 h-8 w-8 rounded-full border-2 border-current border-t-transparent animate-spin" style={{ color: 'var(--primary)' }} /><p className="font-bold text-[14px]">Загружаем таблицу лидеров…</p><p className="text-[12px] mt-1" style={{ color: 'var(--ink-soft)' }}>Подключаем данные лиги</p></div></div>
  }

  return (
    <div className="px-4 pt-4 pb-6">
      {showQuantumIntro && <div className="mb-4 rounded-3xl p-3.5 flex items-start gap-2.5" style={{ background: 'var(--surface)', border: '2px solid var(--secondary)', boxShadow: 'var(--shadow-pop)' }}>
        <div className="w-14 h-14 flex items-center justify-center shrink-0"><Mascot pose="idea" size={64} /></div>
        <div className="min-w-0 flex-1">
          <p className="text-[10.5px] font-bold mb-0.5" style={{ color: 'var(--secondary)' }}>Квант</p>
          <p className="text-[13px] leading-snug" style={{ color: 'var(--ink)' }}>Здесь ты соревнуешься с другими учениками своей лиги. За уроки, тесты и карточки ты получаешь очки — чем их больше, тем выше поднимаешься в таблице. В конце недели лучшие участники переходят в лигу выше и получают награды, а те, кто оказался внизу, могут опуститься. Нажимай на названия лиг, чтобы посмотреть их участников и награды.</p>
          <button onClick={() => { setShowQuantumIntro(false); markTourVisited('leaderboard') }} className="mt-3 w-full rounded-xl py-2 font-bold text-white" style={{ background: 'var(--primary)' }}>Всё понятно</button>
        </div>
      </div>}
      <h1 className="font-display text-[22px] font-bold mb-3">Таблица лидеров</h1>

      {/* Лестница лиг — весь путь от бронзы до алмаза, каждая лига кликабельна */}
      <div className="flex gap-2 overflow-x-auto pb-1 mb-3 no-scrollbar">
        {leaderboardData.leagues.map((league, i) => {
          const isCurrent = i === currentLeagueIndex
          const isViewed = i === viewedLeagueIndex
          return (
            <button
              key={league.name}
              onClick={() => setViewedLeagueIndex(i)}
              className="shrink-0 rounded-2xl px-3 py-2.5 flex flex-col items-center gap-1"
              style={{
                background: isViewed ? 'linear-gradient(135deg, var(--secondary), var(--primary))' : 'var(--surface)',
                boxShadow: 'var(--shadow-card)',
                minWidth: 76,
                opacity: isViewed ? 1 : 0.7,
                border: isCurrent && !isViewed ? '2px solid var(--secondary)' : '2px solid transparent',
              }}
            >
              <Icon name={league.icon || 'Award'} size={22} style={{ color: isViewed ? '#fff' : 'var(--primary)' }} />
              <span className="text-[10px] font-bold text-center leading-tight" style={{ color: isViewed ? '#fff' : 'var(--ink-soft)' }}>
                {league.name.replace(' лига', '')}
              </span>
              {isCurrent && <span className="text-[8.5px] font-bold" style={{ color: isViewed ? 'rgba(255,255,255,0.8)' : 'var(--secondary)' }}>твоя</span>}
            </button>
          )
        })}
      </div>

      {/* Просматриваемая лига */}
      {user.telegramId && !serverRoster ? (
        <div role="status" className="rounded-2xl p-4 text-center" style={{ background: 'var(--surface)' }}>
          {!matchingResult || loadingServer ? `Загружаем состав: ${viewedLeague.name}…` : <>
            <p>Не удалось загрузить состав лиги.</p>
            <button className="mt-2 font-bold" onClick={() => setRetry((n) => n + 1)}>Повторить</button>
          </>}
        </div>
      ) : <motion.div
        key={viewedLeagueIndex}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        <div
          className="rounded-2xl p-4 mb-3 flex items-center gap-3"
          style={{ background: 'linear-gradient(135deg, var(--secondary), var(--primary))' }}
        >
          <Icon name={viewedLeague.icon || 'Award'} size={32} className="shrink-0" style={{ color: '#fff' }} />
          <div className="min-w-0">
            <p className="text-white font-display font-bold text-[17px]">{viewedLeague.name}</p>
            <p className="text-white/75 text-[12px]">
              {isOwnLeague ? `Ты на ${myRank}-м месте из ${total}` : `${total} участников`}
            </p>
          </div>
        </div>

        {/* Объяснение механики — только для своей лиги, для чужой не имеет смысла */}
        {isAlone ? (
          <div className="rounded-2xl p-3.5 mb-4 flex items-center gap-3" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'rgba(79,93,255,0.1)' }}>
              <Icon name="User" size={18} style={{ color: 'var(--primary)' }} />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-[13px]">Пока в лиге только ты</p>
              <p className="text-[11.5px]" style={{ color: 'var(--ink-soft)' }}>Пригласи друзей в Telegram — соревноваться веселее вместе</p>
            </div>
          </div>
        ) : isOwnLeague ? (
          <div className={`${inPromoteZone ? 'promotion-banner ' : ''}rounded-2xl p-3.5 mb-4 flex items-center gap-3`} style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: inPromoteZone ? 'rgba(31,190,114,0.12)' : inDemoteZone ? 'rgba(255,90,110,0.12)' : 'var(--surface-muted)' }}
            >
              <Icon
                name={inPromoteZone ? 'TrendingUp' : inDemoteZone ? 'TrendingDown' : 'Minus'}
                size={18}
                style={{ color: inPromoteZone ? 'var(--mint)' : inDemoteZone ? 'var(--coral)' : 'var(--ink-soft)' }}
              />
            </div>
            <div className="min-w-0">
              {inPromoteZone && (
                <>
                  <p className="font-bold text-[13px]" style={{ color: 'var(--mint)' }}>Ты в зоне повышения!</p>
                  <p className="text-[11.5px]" style={{ color: 'var(--ink-soft)' }}>
                    Награда за переход в «{nextLeague?.name ?? viewedLeague.name}»: {viewedLeague.promoteReward}
                  </p>
                </>
              )}
              {inDemoteZone && !inPromoteZone && (
                <>
                  <p className="font-bold text-[13px]" style={{ color: 'var(--coral)' }}>Ты в зоне понижения</p>
                  <p className="text-[11.5px]" style={{ color: 'var(--ink-soft)' }}>Заработай больше очков до понедельника, чтобы остаться в лиге</p>
                </>
              )}
              {!inPromoteZone && !inDemoteZone && (
                <>
                  <p className="font-bold text-[13px]">Держишься в середине таблицы</p>
                  <p className="text-[11.5px]" style={{ color: 'var(--ink-soft)' }}>Топ-{PROMOTE_COUNT} повышаются, нижние {DEMOTE_COUNT} — понижаются</p>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl p-3.5 mb-4 flex items-center gap-3" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'var(--surface-muted)' }}>
              <Icon name="Gem" size={18} style={{ color: 'var(--ink-soft)' }} />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-[13px]">Награда за переход в эту лигу</p>
              <p className="text-[11.5px]" style={{ color: 'var(--ink-soft)' }}>{viewedLeague.promoteReward}</p>
            </div>
          </div>
        )}

        {/* Награды за места — общие для любой лиги */}
        <div className="rounded-2xl p-3.5 mb-4" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
          <p className="font-bold text-[13px] mb-2.5 flex items-center gap-1.5">
            <Icon name="Gem" size={15} style={{ color: 'var(--cyan)' }} /> Награды этой недели
            {myReward && (
              <span className="ml-auto text-[11px] font-bold" style={{ color: 'var(--mint)' }}>
                Ты получишь +{myReward.gems} кристаллов
              </span>
            )}
          </p>
          <div className="flex gap-2">
            {leaderboardData.rankRewards.map((r) => {
              const isMine = myReward && myReward.label === r.label
              return (
                <div
                  key={r.label}
                  className="flex-1 rounded-xl py-2.5 flex flex-col items-center gap-1"
                  style={{
                    background: isMine ? 'rgba(31,190,114,0.1)' : 'var(--surface-muted)',
                    border: isMine ? '2px solid var(--mint)' : '2px solid transparent',
                  }}
                >
                  <Icon name={r.icon} size={18} style={{ color: isMine ? 'var(--mint)' : 'var(--ink-soft)' }} />
                  <span className="text-[10.5px] font-bold text-center" style={{ color: isMine ? 'var(--mint)' : 'var(--ink-soft)' }}>{r.label}</span>
                  <span className="text-[11px] font-bold flex items-center gap-0.5" style={{ color: 'var(--cyan)' }}>
                    <Icon name="Gem" size={11} /> {r.gems}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        <p className="font-bold text-[14px] mb-2.5 flex items-center gap-2">
          {isOwnLeague ? 'Твоя лига' : 'Состав лиги'}: {viewedLeague.name}
          {loadingServer && <span className="text-[11px] font-normal" style={{ color: 'var(--ink-faint)' }}>обновляю…</span>}
        </p>
        <RosterList ranked={ranked} total={total} isOwnLeague={isOwnLeague} />
      </motion.div>}
    </div>
  )
}

function RosterList({ ranked, total, isOwnLeague }) {
  if (ranked.length === 0) {
    return (
      <div className="rounded-2xl p-6 text-center" style={{ background: 'var(--surface-muted)' }}>
        <p className="text-[13px]" style={{ color: 'var(--ink-soft)' }}>В этой лиге пока никого нет</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      {ranked.map((u, i) => {
        const rank = i + 1
        const isPromotion = rank <= PROMOTE_COUNT
        const isDemotion = rank > total - DEMOTE_COUNT
        const showPromoteDivider = rank === PROMOTE_COUNT + 1
        const showDemoteDivider = rank === total - DEMOTE_COUNT + 1 && total - DEMOTE_COUNT + 1 > PROMOTE_COUNT + 1
        return (
          <div key={u.id}>
            {showPromoteDivider && (
              <div className="flex items-center gap-2 my-1.5 px-1">
                <div className="flex-1 h-px" style={{ background: 'rgba(31,190,114,0.3)' }} />
                <span className="text-[10.5px] font-bold" style={{ color: 'var(--mint)' }}>зона повышения выше</span>
                <div className="flex-1 h-px" style={{ background: 'rgba(31,190,114,0.3)' }} />
              </div>
            )}
            {showDemoteDivider && (
              <div className="flex items-center gap-2 my-1.5 px-1">
                <div className="flex-1 h-px" style={{ background: 'rgba(255,90,110,0.3)' }} />
                <span className="text-[10.5px] font-bold" style={{ color: 'var(--coral)' }}>зона понижения ниже</span>
                <div className="flex-1 h-px" style={{ background: 'rgba(255,90,110,0.3)' }} />
              </div>
            )}
            <motion.div
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: Math.min(i * 0.03, 0.3) }}
              className="flex items-center gap-3 px-3.5 py-3 rounded-2xl"
              style={{
                background: u.isMe ? 'rgba(79,93,255,0.08)' : 'var(--surface)',
                border: u.isMe ? '2px solid var(--primary)' : '2px solid transparent',
                boxShadow: u.isMe ? 'none' : 'var(--shadow-card)',
              }}
            >
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-bold shrink-0"
                style={{
                  background: rank === 1 ? '#FFD166' : rank === 2 ? '#D9DCEB' : rank === 3 ? '#E8B27D' : 'var(--surface-muted)',
                  color: rank <= 3 ? '#1B1B33' : 'var(--ink-soft)',
                }}
              >
                {rank}
              </div>
              <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: 'var(--surface-muted)' }}>
                <Icon name={u.avatar || 'User'} size={18} style={{ color: 'var(--primary)' }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-[14px] truncate">{u.name}{u.isMe && ' (ты)'}</p>
              </div>
              <div className="flex items-center gap-1 font-mono-num font-bold text-[13.5px]" style={{ color: 'var(--primary)' }}>
                <Icon name="Star" size={13} /> {u.points}
              </div>
              {isOwnLeague && rewardForRank(rank) && (
                <div className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10.5px] font-bold shrink-0" style={{ background: 'rgba(23,184,196,0.12)', color: 'var(--cyan)' }}>
                  <Icon name="Gem" size={11} /> {rewardForRank(rank).gems}
                </div>
              )}
              {isPromotion && <Icon name="TrendingUp" size={16} style={{ color: 'var(--mint)' }} />}
              {isDemotion && <Icon name="TrendingDown" size={16} style={{ color: 'var(--coral)' }} />}
            </motion.div>
          </div>
        )
      })}
    </div>
  )
}
