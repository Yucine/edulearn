import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../utils/api'
import { SUBSCRIPTION_LABELS, SUBSCRIPTION_TIERS, getSubscriptionForSubject } from '../utils/subscription'
import { useAppStore } from '../store/useAppStore'
import Icon from '../components/Icon'
import SettingsEditor from '../components/admin/SettingsEditor'
import CourseEditor from '../components/admin/CourseEditor'
import FlashcardsEditor from '../components/admin/FlashcardsEditor'
import TheoryEditor from '../components/admin/TheoryEditor'
import TestsEditor from '../components/admin/TestsEditor'

const CONTENT_KINDS = [
  { id: 'course', label: 'Уроки' },
  { id: 'flashcards', label: 'Карточки' },
  { id: 'theory', label: 'Теория' },
  { id: 'tests', label: 'Тесты' },
]

const CONTENT_EDITORS = {
  course: CourseEditor,
  flashcards: FlashcardsEditor,
  theory: TheoryEditor,
  tests: TestsEditor,
}

// Панель менеджера — вход по почте и паролю (аккаунт создаётся на сервере
// из ADMIN_EMAIL/ADMIN_PASSWORD, см. server/.env.example).
// статусы пользователей и редактор контента (уроки/карточки/теория/тесты) —
// контент хранится в базе (см. server/src/content.js), при первом запуске
// сервера заполняется из встроенных JSON-файлов проекта, дальше правки
// менеджера сохраняются поверх и подхватываются приложением ученика
export default function Admin() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authed, setAuthed] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState('users')
  const [catalog, setCatalog] = useState(null)
  const [catalogError, setCatalogError] = useState('')

  const applyCatalog = (subjects) => {
    setCatalog(subjects)
    useAppStore.getState().setSubjectCatalog(subjects.filter(({ archived }) => !archived))
  }

  const loadCatalog = async () => {
    setCatalogError('')
    try {
      const { subjects } = await api.adminSubjects(email, password)
      applyCatalog(subjects)
    } catch (failure) {
      setCatalogError(failure.message)
    }
  }

  const login = async () => {
    setError('')
    setLoading(true)
    try {
      await api.adminLogin(email, password)
      setAuthed(true)
      void loadCatalog()
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  if (!authed) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6" style={{ background: 'var(--bg)' }}>
        <div className="w-full max-w-[320px]">
          <button onClick={() => navigate('/profile')} className="flex items-center gap-1 text-[13px] font-semibold mb-6" style={{ color: 'var(--ink-soft)' }}>
            <Icon name="ChevronLeft" size={16} /> Назад в профиль
          </button>
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4" style={{ background: 'linear-gradient(135deg, var(--secondary), var(--primary))' }}>
            <Icon name="Lock" size={24} style={{ color: '#fff' }} />
          </div>
          <h1 className="font-display text-[20px] font-bold mb-1">Вход для менеджера</h1>
          <p className="text-[13px] mb-5" style={{ color: 'var(--ink-soft)' }}>Почта и пароль аккаунта менеджера</p>

          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Почта"
            autoComplete="username"
            className="w-full px-4 py-3.5 rounded-2xl border-2 text-[15px] font-semibold outline-none mb-2.5"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && login()}
            placeholder="Пароль"
            autoComplete="current-password"
            className="w-full px-4 py-3.5 rounded-2xl border-2 text-[15px] font-semibold outline-none mb-3"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
          />
          {error && <p className="text-[12.5px] font-semibold mb-3" style={{ color: 'var(--coral)' }}>{error}</p>}
          <button
            onClick={login}
            disabled={!email.trim() || !password.trim() || loading}
            className="w-full py-3.5 rounded-2xl font-bold text-white disabled:opacity-40"
            style={{ background: 'var(--primary)' }}
          >
            {loading ? 'Проверяю…' : 'Войти'}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen px-4 py-6" style={{ background: 'var(--bg)' }}>
      <div className="flex items-center justify-between mb-5">
        <h1 className="font-display text-[20px] font-bold">Панель менеджера</h1>
        <button onClick={() => navigate('/profile')} className="text-[13px] font-semibold" style={{ color: 'var(--ink-soft)' }}>
          Выйти
        </button>
      </div>

      <div className="flex flex-wrap gap-2 mb-5">
        <button
          onClick={() => setTab('users')}
          className="flex-1 py-2.5 rounded-xl font-bold text-[13px]"
          style={{ background: tab === 'users' ? 'var(--primary)' : 'var(--surface-muted)', color: tab === 'users' ? '#fff' : 'var(--ink-soft)' }}
        >
          Пользователи
        </button>

        <button
          onClick={() => setTab('content')}
          className="flex-1 py-2.5 rounded-xl font-bold text-[13px]"
          style={{ background: tab === 'content' ? 'var(--primary)' : 'var(--surface-muted)', color: tab === 'content' ? '#fff' : 'var(--ink-soft)' }}
        >
          Контент
        </button>
        <button onClick={() => setTab('reports')} className="flex-1 rounded-xl py-2.5 text-[13px] font-bold"
          style={{ background: tab === 'reports' ? 'var(--primary)' : 'var(--surface-muted)', color: tab === 'reports' ? '#fff' : 'var(--ink-soft)' }}>
          Обращения
        </button>
        {[['achievements', 'Достижения'], ['messages', 'Сообщения бота']].map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)} className="flex-1 rounded-xl px-2 py-2.5 text-[13px] font-bold"
            style={{ background: tab === key ? 'var(--primary)' : 'var(--surface-muted)', color: tab === key ? '#fff' : 'var(--ink-soft)' }}>
            {label}
          </button>
        ))}
      </div>

      {['achievements', 'messages'].includes(tab) && <SettingsEditor key={tab} kind={tab} email={email} password={password} />}
      {tab === 'users' && <UsersTab email={email} password={password} />}
      {tab === 'content' && (catalog
        ? <ContentTab email={email} password={password} catalog={catalog} onCatalogChange={applyCatalog} />
        : <div className="text-sm">
            {catalogError ? <><p role="alert" style={{ color: 'var(--coral)' }}>{catalogError}</p><button type="button" className="mt-2 font-bold" onClick={loadCatalog}>Повторить загрузку</button></> : 'Загружаю предметы…'}
          </div>)}
      {tab === 'reports' && <ReportsTab email={email} password={password} />}
    </div>
  )
}

function ReportsTab({ email, password }) {
  const [kind, setKind] = useState('')
  return <div className="flex flex-col gap-3">
    <label className="flex items-center gap-2 text-sm font-bold">
      Тип обращения
      <select value={kind} onChange={(event) => setKind(event.target.value)} className="rounded-xl p-2" style={{ background: 'var(--surface)' }}>
        <option value="">Все обращения</option>
        <option value="question">Жалобы на вопросы</option>
        <option value="bug">Ошибки приложения</option>
        <option value="payment">Вопросы по оплате</option>
      </select>
    </label>
    <ReportList key={kind} email={email} password={password} kind={kind || null} />
  </div>
}

function ReportList({ email, password, kind }) {
  const [reports, setReports] = useState([])
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.adminReports(email, password, null, kind).then((result) => {
      if (!active) return
      setReports(result.reports)
      setHasMore(result.hasMore)
    }).catch((failure) => {
      if (active) setError(failure.message)
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [email, password, kind])

  const loadMore = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await api.adminReports(email, password, reports[reports.length - 1].id, kind)
      setReports((current) => [...current, ...result.reports])
      setHasMore(result.hasMore)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setLoading(false)
    }
  }

  const sources = { lesson: 'Урок', test: 'Тест', flashcard: 'Карточки' }
  return (
    <div className="flex flex-col gap-3">
      {loading && reports.length === 0 && <p>Загружаю обращения…</p>}
      {error && <p role="alert" style={{ color: 'var(--coral)' }}>{error}</p>}
      {!loading && !error && reports.length === 0 && <p>Обращений пока нет</p>}
      {reports.map((report) => (
        <article key={report.id} className="rounded-2xl p-4" style={{ background: 'var(--surface)' }}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-bold">{report.kind === 'payment' ? 'Вопрос по оплате' : report.kind === 'bug' ? 'Ошибка приложения' : 'Жалоба на вопрос'}</h2>
            <time className="text-xs" dateTime={report.created_at}>{new Date(report.created_at).toLocaleString('ru-RU')}</time>
          </div>
          {report.context && (
            <div className="mt-2 break-words text-xs" style={{ color: 'var(--ink-soft)' }}>
              <p>{sources[report.context.source]} · {report.context.itemTitle || report.context.itemId}</p>
              <p>{[report.context.subjectId, report.context.itemId, report.context.questionId].filter(Boolean).join(' / ')}</p>
              {report.context.question && <p className="mt-1 whitespace-pre-wrap">{report.context.question}</p>}
            </div>
          )}
          {report.message && <p className="mt-2 whitespace-pre-wrap break-words text-sm">{report.message}</p>}
          <p className="mt-2 text-xs" style={{ color: 'var(--ink-faint)' }}>Telegram ID {report.telegram_id}</p>
        </article>
      ))}
      {hasMore && <button type="button" disabled={loading} onClick={loadMore} className="rounded-xl py-2.5 text-sm font-bold" style={{ background: 'var(--surface-muted)' }}>
        {loading ? 'Загружаю…' : 'Показать ещё'}
      </button>}
    </div>
  )
}

function UsersTab({ email, password }) {
  const subjects = useAppStore((s) => s.subjects)
  const [users, setUsers] = useState(null)
  const [error, setError] = useState('')
  const [editingUser, setEditingUser] = useState(null)
  const [query, setQuery] = useState('')

  const reload = () => {
    api.adminUsers(email, password).then((res) => setUsers(res.users)).catch((e) => setError(e.message))
  }

  useEffect(() => {
    reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (error) return <p className="text-[13px] font-semibold" style={{ color: 'var(--coral)' }}>{error}</p>
  if (!users) return <p className="text-[13px]" style={{ color: 'var(--ink-soft)' }}>Загрузка…</p>

  const filteredUsers = users.filter((u) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return `${u.name || ''} ${u.telegramUsername || ''} ${u.telegramId || ''}`.toLowerCase().includes(q)
  })

  if (users.length === 0) {
    return (
      <div className="rounded-2xl p-6 text-center" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
        <p className="text-[13px]" style={{ color: 'var(--ink-soft)' }}>Пока никто не зарегистрировался</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="rounded-2xl p-3.5 mb-1" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
        <div className="flex items-center justify-between gap-3 mb-2">
          <div><p className="font-display text-[15px] font-bold">Пользователи</p><p className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>Доступы, подписки и прогресс в одном месте.</p></div>
          <button onClick={reload} className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'var(--surface-muted)' }} title="Обновить"><Icon name="RotateCcw" size={15} /></button>
        </div>
        <TextSearch value={query} onChange={setQuery} placeholder="Поиск по имени или Telegram…" />
      </div>
      <p className="text-[12.5px] mb-1" style={{ color: 'var(--ink-soft)' }}>{users.length} пользователей в базе · нажмите на карточку, чтобы отредактировать</p>
      {filteredUsers.map((u) => {
        const subjectMeta = subjects.find((s) => s.id === u.subject)
        const openSubjects = subjects.filter((s) => (u.selectedSubjects || []).includes(s.id))
        return (
          <button
            key={u.telegramId}
            onClick={() => setEditingUser(u)}
            className="text-left rounded-2xl p-3.5"
            style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}
          >
            <div className="flex items-center justify-between mb-1.5">
              <p className="font-bold text-[14px]">{u.name || 'Ученик'}</p>
              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full" style={{ background: 'var(--surface-muted)', color: 'var(--ink-soft)' }}>
                {(() => {
                  const tier = getSubscriptionForSubject(u, u.subject)
                  const expiresAt = u.subjectSubscriptions?.[u.subject]?.expiresAt
                  return `${SUBSCRIPTION_LABELS[tier]}${tier === 'fan' && expiresAt ? ` до ${expiresAt.split('-').reverse().join('.')}` : ''}`
                })()}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px]" style={{ color: 'var(--ink-faint)' }}>
              {u.boostySupported && <span>{u.boostySaleId ? 'Бусти · платёж №' + u.boostySaleId : 'Бусти · подтверждено вручную'}</span>}
              {u.donatedStars > 0 && <span>Telegram Stars · {u.donatedStars} ⭐</span>}
              {!u.donationSupported && <span>Нет подтверждённого доната</span>}
              {u.telegramUsername && <span>@{u.telegramUsername}</span>}
              <span className="flex items-center gap-1"><Icon name="Star" size={12} /> {u.points}</span>
              <span className="flex items-center gap-1"><Icon name="Flame" size={12} /> {u.streak}</span>
              <span className="flex items-center gap-1"><Icon name="Gem" size={12} /> {u.gems}</span>
              <span className="flex items-center gap-1"><Icon name="Trophy" size={12} /> {u.lessonsCompleted} уроков</span>
              <span>обновлён {new Date(u.updatedAt).toLocaleString('ru-RU')}</span>
            </div>
            {openSubjects.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {openSubjects.map((s) => (
                  <span
                    key={s.id}
                    className="flex items-center gap-1 text-[10.5px] font-bold px-2 py-1 rounded-full"
                    style={{ background: `${s.color}18`, color: s.color }}
                  >
                    <Icon name={s.icon} size={11} /> {s.name}{s.id === u.subject ? ' (активный)' : ''}
                  </span>
                ))}
              </div>
            )}
            {subjectMeta && openSubjects.length === 0 && (
              <span className="flex items-center gap-1 text-[11.5px] mt-1" style={{ color: 'var(--ink-faint)' }}>
                <Icon name={subjectMeta.icon} size={12} /> {subjectMeta.name}
              </span>
            )}
          </button>
        )
      })}

      {filteredUsers.length === 0 && <div className="rounded-2xl p-5 text-center" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}><p className="text-[12px]" style={{ color: 'var(--ink-soft)' }}>По вашему запросу ничего не найдено.</p></div>}

      {editingUser && (
        <UserEditSheet
          user={editingUser}
          email={email}
          password={password}
          onClose={() => setEditingUser(null)}
          onSaved={(profile) => {
            setUsers((prev) => prev.map((u) => (u.telegramId === profile.telegramId ? { ...u, ...profile, lessonsCompleted: u.lessonsCompleted } : u)))
            setEditingUser(null)
          }}
        />
      )}
    </div>
  )
}

// Карточка редактирования одного ученика — открывается по клику на строку
// в списке. Три вещи, которые менеджер может поменять: имя, доступ к
// предметам (открыть/закрыть — влияет на то, какие предметы ученик видит
// переключателем на дороге уроков) и уровень подписки
function UserEditSheet({ user, email, password, onClose, onSaved }) {
  const subjects = useAppStore((s) => s.subjects)
  const [name, setName] = useState(user.name || '')
  const [donationSupported, setDonationSupported] = useState(Boolean(user.boostyManual))
  const [openSubjectIds, setOpenSubjectIds] = useState(user.selectedSubjects || [])
  const [subjectSubscriptions, setSubjectSubscriptions] = useState(() => ({ ...(user.subjectSubscriptions || {}) }))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const toggleSubject = (id) => {
    setOpenSubjectIds((prev) => {
      const opening = !prev.includes(id)
      if (opening && !subjectSubscriptions[id]) {
        setSubjectSubscriptions((current) => ({ ...current, [id]: { tier: 'free' } }))
      }
      return opening ? [...prev, id] : prev.filter((x) => x !== id)
    })
  }

  const updateSubjectSubscription = (id, patch) => {
    setSubjectSubscriptions((prev) => ({ ...prev, [id]: { ...(prev[id] || { tier: 'free' }), ...patch } }))
  }

  const save = async () => {
    setSaving(true)
    setError('')
    try {
      const res = await api.adminUpdateUser(email, password, user.telegramId, {
        name,
        ...(donationSupported !== user.boostyManual && { donationSupported }),
        selectedSubjects: openSubjectIds,
        subjectSubscriptions: Object.fromEntries(openSubjectIds.map((id) => [id, subjectSubscriptions[id] || { tier: 'free' }])),
      })
      onSaved(res.profile)
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0" style={{ background: 'rgba(20,20,40,0.5)' }} onClick={onClose} />
      <div
        className="relative w-full sm:max-w-[400px] rounded-t-3xl sm:rounded-3xl p-5 max-h-[88vh] overflow-y-auto"
        style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-pop)' }}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-[17px] font-bold">Редактировать ученика</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: 'var(--surface-muted)' }}>
            <Icon name="X" size={16} />
          </button>
        </div>

        <p className="text-[11px] font-bold mb-1.5" style={{ color: 'var(--ink-faint)' }}>Имя</p>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl border-2 text-[14px] font-semibold outline-none mb-4"
          style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
        />

        <label className="flex items-center gap-2 text-sm mb-1">
          <input type="checkbox" checked={donationSupported} onChange={(e) => setDonationSupported(e.target.checked)} />
          Подтвердить донат на Бусти вручную
        </label>

        <p className="text-[11px] font-bold mb-1.5" style={{ color: 'var(--ink-faint)' }}>Доступ к предметам</p>
        <p className="text-[11.5px] mb-2" style={{ color: 'var(--ink-faint)' }}>
          Отмеченные предметы видны ученику на дороге уроков; прогресс по закрытому предмету не удаляется — его
          можно открыть обратно в любой момент.
        </p>
        <div className="flex flex-col gap-1.5 mb-5">
          {subjects.map((s) => {
            const checked = openSubjectIds.includes(s.id)
            return (
              <div key={s.id} className="rounded-xl border-2 p-3" style={{ borderColor: checked ? s.color : 'var(--border)', background: checked ? `${s.color}12` : 'var(--bg)' }}>
                <button
                  onClick={() => toggleSubject(s.id)}
                  className="w-full flex items-center justify-between text-left"
                >
                  <span className="flex items-center gap-2 font-semibold text-[13.5px]">
                    <Icon name={s.icon} size={16} style={{ color: s.color }} /> {s.name}
                  </span>
                  <div className="w-5 h-5 rounded-md flex items-center justify-center" style={{ background: checked ? s.color : 'var(--surface-muted)' }}>
                    {checked && <Icon name="Check" size={13} style={{ color: '#fff' }} />}
                  </div>
                </button>

              </div>
            )
          })}
        </div>

        {error && <p className="text-[12.5px] font-semibold mb-3" style={{ color: 'var(--coral)' }}>{error}</p>}
        <button
          onClick={save}
          disabled={saving}
          className="w-full py-3 rounded-2xl font-bold text-white"
          style={{ background: 'var(--primary)' }}
        >
          {saving ? 'Сохраняю…' : 'Сохранить'}
        </button>
      </div>
    </div>
  )
}

function TextSearch({ value, onChange, placeholder }) {
  return (
    <div className="relative">
      <Icon name="Search" size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--ink-faint)' }} />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="w-full pl-9 pr-3 py-2.5 rounded-xl border text-[12.5px] outline-none" style={{ borderColor: 'var(--border)', background: 'var(--bg)' }} />
    </div>
  )
}

function QuickInfo({ icon, label, text }) {
  return <div className="rounded-xl p-2.5" style={{ background: 'var(--bg)' }}><div className="flex items-center gap-1.5 mb-0.5"><Icon name={icon} size={13} style={{ color: 'var(--primary)' }} /><span className="text-[10.5px] font-bold">{label}</span></div><p className="text-[10.5px]" style={{ color: 'var(--ink-faint)' }}>{text}</p></div>
}

function ContentTab({ email, password, catalog, onCatalogChange }) {
  const subjects = catalog.filter(({ archived }) => !archived)
  const [selectedSubject, setSelectedSubject] = useState('physics')
  const subject = subjects.find(({ id }) => id === selectedSubject)?.id ?? subjects[0]?.id ?? ''
  const [localSubjects] = useState(() => {
    try {
      const items = JSON.parse(localStorage.getItem('eduquest-extra-subjects') || '[]')
      return Array.isArray(items) ? items.filter((item) => item?.id && item?.name) : []
    } catch { return [] }
  })
  const [kind, setKind] = useState('course')
  const [data, setData] = useState(null) // распарсенный документ — редактируется формой
  const [pendingFile, setPendingFile] = useState(null)
  const [rawMode, setRawMode] = useState(false)
  const [rawText, setRawText] = useState('')
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState(null) // null | 'loaded' | 'saved' | 'error'
  const [message, setMessage] = useState('')
  const [dirty, setDirty] = useState(false)
  const fileInputRef = useRef(null)

  const clearEditor = () => {
    setPendingFile(null)
    setData(null)
    setRawMode(false)
    setRawText('')
    setStatus(null)
    setDirty(false)
  }

  const addSubject = async (name, id) => {
    if (!name?.trim()) return
    setLoading(true)
    try {
      const result = await api.adminCreateSubject(email, password, name, id)
      onCatalogChange(result.subjects)
      setSelectedSubject(result.subjectId)
      clearEditor()
    } catch (failure) {
      setStatus('error')
      setMessage(failure.message)
    } finally {
      setLoading(false)
    }
  }

  const archiveSubject = async (item, archived) => {
    if (archived && !window.confirm(`Удалить «${item.name}» из каталога? Материалы и прогресс учеников сохранятся для восстановления.`)) return
    setLoading(true)
    try {
      const result = await api.adminArchiveSubject(email, password, item.id, archived)
      onCatalogChange(result.subjects)
      if (item.id === subject || !archived) {
        setSelectedSubject(archived ? result.subjects.find((entry) => !entry.archived)?.id ?? '' : item.id)
        clearEditor()
      }
    } catch (failure) {
      setStatus('error')
      setMessage(failure.message)
    } finally {
      setLoading(false)
    }
  }

  const load = async (s, k) => {
    setLoading(true)
    setStatus(null)
    setPendingFile(null)
    try {
      const res = await api.adminGetContent(email, password, s, k)
      setData(res.data)
      setRawText(rawMode ? JSON.stringify(res.data, null, 2) : '')
      setStatus('loaded')
      setDirty(false)
    } catch (e) {
      setMessage(e.message)
      setStatus('error')
      setData(null)
    } finally {
      setLoading(false)
    }
  }

  // При переключении в режим "Сырой JSON" синхронизируем текст с формой,
  // и наоборот — при возврате из сырого JSON в форму парсим текст обратно
  const toggleRaw = () => {
    if (!rawMode) {
      setRawText(JSON.stringify(data, null, 2))
      setRawMode(true)
    } else {
      try {
        const parsed = JSON.parse(rawText)
        setData(parsed)
        setRawMode(false)
        setDirty(true)
        setStatus(null)
      } catch {
        setStatus('error')
        setMessage('Это не корректный JSON — проверьте синтаксис (запятые, кавычки, скобки), прежде чем вернуться к форме')
      }
    }
  }

  const openFileInEditor = async (file, alreadySaved = false) => {
    setLoading(true)
    try {
      const source = await file.text()
      const parsed = JSON.parse(source)
      setPendingFile(null)
      setData(parsed)
      setRawText(rawMode ? source : '')
      setStatus(null)
      setDirty(!alreadySaved)
    } catch (error) {
      setStatus('error')
      setMessage(error instanceof SyntaxError ? 'Файл не является корректным JSON' : 'Не удалось прочитать файл')
    } finally {
      setLoading(false)
    }
  }

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    if (file.size > 1024 * 1024) {
      setPendingFile(file)
      setData(null)
      setRawText('')
      setDirty(true)
      setStatus(null)
      return
    }
    openFileInEditor(file)
  }

  const save = async () => {
    let payload = data
    if (!pendingFile && rawMode) {
      try {
        payload = JSON.parse(rawText)
      } catch {
        setStatus('error')
        setMessage('Это не корректный JSON — проверьте синтаксис (запятые, кавычки, скобки)')
        return
      }
    }
    setLoading(true)
    setStatus(null)
    try {
      const file = pendingFile ?? new Blob([rawMode ? rawText : JSON.stringify(payload)], { type: 'application/json' })
      await api.adminSaveContentChunked(email, password, subject, kind, file)
      if (!pendingFile) setData(payload)
      setDirty(false)
      setStatus('saved')
      setMessage('Сохранено — приложение ученика подхватит изменения при следующем открытии раздела')
    } catch (e) {
      setStatus('error')
      setMessage(e.message)
    } finally {
      setLoading(false)
    }
  }

  const Editor = CONTENT_EDITORS[kind]

  return (
    <div>
      <div className="rounded-2xl p-3.5 mb-3" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
        <div className="flex items-center gap-2 mb-1.5"><div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'rgba(79,93,255,.1)', color: 'var(--primary)' }}><Icon name="PenLine" size={17} /></div><div><p className="font-display text-[15px] font-bold">Редактор контента</p><p className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>Выберите предмет и тип контента. Для уроков используйте полноценный пошаговый редактор.</p></div></div>
        <div className="grid grid-cols-2 gap-2 mt-3"><QuickInfo icon="BookOpen" label="Уроки" text="Структура → тема → урок" /><QuickInfo icon="Layers" label="Остальное" text="Карточки, теория, тесты" /></div>
      </div>
      <input ref={fileInputRef} type="file" accept="application/json" onChange={handleFileUpload} className="hidden" />

      <div className="rounded-2xl p-3.5 mb-4 flex items-start gap-2.5" style={{ background: 'var(--surface-muted)' }}>
        <Icon name="Info" size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ink-soft)' }} />
        <p className="text-[12px]" style={{ color: 'var(--ink-soft)' }}>
          В уроках используется отдельный редактор: обзор → теория → задания → проверка. Порядок элементов можно менять,
          задания дублировать, а перед сохранением быстро просмотреть урок целиком. JSON-режим оставлен для продвинутого
          редактирования и резервного импорта/экспорта.
        </p>
      </div>

      <div className="flex items-center justify-between gap-2 mb-2">
        <p className="text-[12px] font-bold" style={{ color: 'var(--ink-soft)' }}>Предметы</p>
        <button
          type="button"
          disabled={loading}
          onClick={() => addSubject(window.prompt('Название нового предмета'))}
          className="px-3 py-2 rounded-xl text-[12px] font-bold flex items-center gap-1.5"
          style={{ background: 'var(--primary)', color: '#fff' }}
        ><Icon name="Plus" size={14} /> Добавить предмет</button>
      </div>
      {catalog.filter(({ archived }) => archived).map((item) => (
        <div key={item.id} className="mb-2 flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs" style={{ background: 'var(--surface-muted)' }}>
          <span>{item.name} · удалён</span>
          <button type="button" disabled={loading} onClick={() => archiveSubject(item, false)} className="font-bold">Восстановить</button>
        </div>
      ))}
      {localSubjects.filter((item) => !catalog.some(({ id }) => id === item.id)).map((item) => (
        <div key={item.id} className="mb-2 flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs" style={{ background: 'var(--surface-muted)' }}>
          <span>{item.name} · сохранён в этом браузере</span>
          <button type="button" disabled={loading} onClick={() => addSubject(item.name, item.id)} className="font-bold">Перенести в каталог</button>
        </div>
      ))}
      <div className="flex gap-2 mb-3">
        <select
          aria-label="Предмет"
          value={subject}
          disabled={loading || !subjects.length}
          onChange={(e) => { setSelectedSubject(e.target.value); clearEditor() }}
          className="flex-1 px-3 py-2.5 rounded-xl border-2 font-semibold text-[13px]"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
        >
          {!subjects.length && <option value="">Нет предметов</option>}
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <button type="button" title="Удалить предмет" aria-label="Удалить предмет" disabled={loading || !subject}
          onClick={() => archiveSubject(subjects.find(({ id }) => id === subject), true)}
          className="rounded-xl px-3 disabled:opacity-40" style={{ background: 'var(--surface-muted)', color: 'var(--coral)' }}>
          <Icon name="Trash2" size={16} />
        </button>
        <select
          aria-label="Тип контента"
          value={kind}
          disabled={loading || !subject}
          onChange={(e) => { setKind(e.target.value); clearEditor() }}
          className="flex-1 px-3 py-2.5 rounded-xl border-2 font-semibold text-[13px]"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
        >
          {CONTENT_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
        </select>
      </div>

      <div className="flex gap-2 mb-3">
        <button
          onClick={() => load(subject, kind)}
          disabled={loading || !subject}
          className="flex-1 py-2.5 rounded-xl font-bold text-[13px]"
          style={{ background: 'var(--surface-muted)', color: 'var(--ink)' }}
        >
          {data || pendingFile ? 'Загрузить заново (отменит несохранённые правки)' : 'Загрузить из базы'}
        </button>
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={loading || !subject}
          className="px-4 py-2.5 rounded-xl font-bold text-[13px] flex items-center gap-1.5"
          style={{ background: 'var(--surface-muted)', color: 'var(--primary)' }}
        >
          <Icon name="FileCheck" size={14} /> JSON-файл
        </button>
      </div>

      {pendingFile && (
        <div className="mb-3 flex items-center justify-between gap-2 text-[12px]">
          <span className="min-w-0 break-all font-semibold">{pendingFile.name}{dirty && ' · ещё не сохранён'}</span>
          <button type="button" className="shrink-0 font-bold" disabled={loading} onClick={() => openFileInEditor(pendingFile, !dirty)}>
            Открыть в редакторе
          </button>
        </div>
      )}

      {data !== null && !pendingFile && (
        <>
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[12px] font-bold" style={{ color: 'var(--ink-soft)' }}>
              {CONTENT_KINDS.find((k) => k.id === kind)?.label} · {subjects.find((s) => s.id === subject)?.name} {dirty && <span style={{ color: 'var(--coral)' }}>· есть несохранённые изменения</span>}
            </span>
            <button
              onClick={toggleRaw}
              disabled={loading}
              className="text-[11.5px] font-bold px-2.5 py-1.5 rounded-lg"
              style={{ background: 'var(--surface-muted)', color: 'var(--primary)' }}
            >
              {rawMode ? '← К редактору' : 'Сырой JSON'}
            </button>
          </div>

          {rawMode ? (
            <textarea
              value={rawText}
              disabled={loading}
              onChange={(e) => { setRawText(e.target.value); setDirty(true); setStatus(null) }}
              spellCheck={false}
              className="w-full rounded-2xl border-2 p-3 font-mono text-[11.5px] leading-snug outline-none mb-3"
              style={{ borderColor: 'var(--border)', background: 'var(--surface)', height: 420 }}
            />
          ) : (
            <fieldset disabled={loading} className="mb-3 max-h-[520px] overflow-y-auto pr-0.5">
              {Editor && <Editor data={data} onChange={(next) => { setData(next); setDirty(true); setStatus(null) }} subject={subject} email={email} password={password} />}
            </fieldset>
          )}
        </>
      )}
      {status === 'error' && <p className="text-[12.5px] font-semibold mb-2" style={{ color: 'var(--coral)' }}>{message}</p>}
      {status === 'saved' && <p className="text-[12.5px] font-semibold mb-2" style={{ color: 'var(--mint)' }}>{message}</p>}
      {(pendingFile || data !== null) && (
        <button
          onClick={save}
          disabled={loading}
          className="w-full py-3 rounded-2xl font-bold text-white"
          style={{ background: 'var(--primary)' }}
        >
          {loading ? 'Подождите…' : 'Сохранить'}
        </button>
      )}
    </div>
  )
}
