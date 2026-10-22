import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../utils/api'
import { SUBSCRIPTION_LABELS, SUBSCRIPTION_TIERS, getSubscriptionForSubject } from '../utils/subscription'
import subjects from '../data/subjects.json'
import Icon from '../components/Icon'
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
// из ADMIN_EMAIL/ADMIN_PASSWORD, см. server/.env.example). Два раздела:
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
  const [tab, setTab] = useState('users') // users | content | achievements

  const login = async () => {
    setError('')
    setLoading(true)
    try {
      await api.adminLogin(email, password)
      setAuthed(true)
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

      <div className="flex gap-2 mb-5">
        <button
          onClick={() => setTab('users')}
          className="flex-1 py-2.5 rounded-xl font-bold text-[13px]"
          style={{ background: tab === 'users' ? 'var(--primary)' : 'var(--surface-muted)', color: tab === 'users' ? '#fff' : 'var(--ink-soft)' }}
        >
          Пользователи
        </button>
        <button
          onClick={() => setTab('achievements')}
          className="flex-1 py-2.5 rounded-xl font-bold text-[13px]"
          style={{ background: tab === 'achievements' ? 'var(--primary)' : 'var(--surface-muted)', color: tab === 'achievements' ? '#fff' : 'var(--ink-soft)' }}
        >
          Достижения
        </button>
        <button
          onClick={() => setTab('content')}
          className="flex-1 py-2.5 rounded-xl font-bold text-[13px]"
          style={{ background: tab === 'content' ? 'var(--primary)' : 'var(--surface-muted)', color: tab === 'content' ? '#fff' : 'var(--ink-soft)' }}
        >
          Контент
        </button>
      </div>

      {tab === 'users' && <UsersTab email={email} password={password} />}
      {tab === 'content' && <ContentTab email={email} password={password} />}
      {tab === 'achievements' && <AchievementsTab />}
    </div>
  )
}

function AchievementsTab() {
  const [items, setItems] = useState(() => { try { return JSON.parse(localStorage.getItem('eduquest-custom-achievements') || '[]') } catch { return [] } })
  const [draft, setDraft] = useState({ name: '', description: '', icon: 'Trophy', condition: 'lessonsCompleted>=1' })
  const [message, setMessage] = useState('')
  const save = (next) => { setItems(next); try { localStorage.setItem('eduquest-custom-achievements', JSON.stringify(next)); setMessage('Достижения сохранены в этом браузере') } catch { setMessage('Не удалось сохранить достижения') } }
  return <div className="flex flex-col gap-3">
    <div className="rounded-2xl p-4" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
      <p className="font-display font-bold text-[16px] mb-1">Создание достижения</p>
      <p className="text-[11.5px] mb-3" style={{ color: 'var(--ink-soft)' }}>Заполните название, описание, иконку и условие. Условия должны соответствовать поддерживаемым правилам приложения.</p>
      <label className="text-[12px] font-bold">Название</label><input className="w-full rounded-xl p-2.5 mt-1 mb-3" style={{ background: 'var(--bg)', color: 'var(--ink)' }} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})} placeholder="Первый шаг" />
      <label className="text-[12px] font-bold">Описание</label><textarea className="w-full rounded-xl p-2.5 mt-1 mb-3" style={{ background: 'var(--bg)', color: 'var(--ink)' }} value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})} placeholder="Пройди свой первый урок" />
      <label className="text-[12px] font-bold">Иконка (Lucide)</label><input className="w-full rounded-xl p-2.5 mt-1 mb-3" style={{ background: 'var(--bg)', color: 'var(--ink)' }} value={draft.icon} onChange={e=>setDraft({...draft,icon:e.target.value})} />
      <label className="text-[12px] font-bold">Условие</label><select className="w-full rounded-xl p-2.5 mt-1 mb-3" style={{ background: 'var(--bg)', color: 'var(--ink)' }} value={draft.condition} onChange={e=>setDraft({...draft,condition:e.target.value})}><option value="lessonsCompleted>=1">Пройти первый урок</option><option value="streak>=3">Стрик 3 дня</option><option value="streak>=7">Стрик 7 дней</option><option value="sectionCompleted">Завершить раздел</option><option value="leagueUp">Повышение лиги</option></select>
      <button className="w-full rounded-xl py-2.5 font-bold text-white" style={{ background: 'var(--primary)' }} onClick={() => { if (!draft.name.trim()) { setMessage('Укажи название достижения'); return } const next=[...items,{...draft,id:`custom-${Date.now()}`}]; save(next); setDraft({name:'',description:'',icon:'Trophy',condition:'lessonsCompleted>=1'}) }}>Добавить достижение</button>
      {message && <p className="text-[12px] mt-2" style={{ color: 'var(--ink-soft)' }}>{message}</p>}
    </div>
    {items.map((item,i)=><div key={item.id} className="rounded-xl p-3 flex items-center gap-2" style={{ background:'var(--surface)' }}><div className="flex-1"><p className="font-bold text-[13px]">{item.name}</p><p className="text-[11px]" style={{color:'var(--ink-soft)'}}>{item.description} · {item.condition}</p></div><button onClick={()=>save(items.filter((_,j)=>i!==j))} className="text-[12px] font-bold" style={{color:'var(--coral)'}}>Удалить</button></div>)}
    <p className="text-[11px]" style={{color:'var(--ink-faint)'}}>Важно: сейчас пользовательские достижения сохраняются локально в браузере менеджера; для общего доступа всем ученикам нужно перенести их в серверное хранилище.</p>
  </div>
}

function UsersTab({ email, password }) {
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
  const [name, setName] = useState(user.name || '')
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

        <p className="text-[11px] font-bold mb-1.5" style={{ color: 'var(--ink-faint)' }}>Подписка</p>
        <p className="text-[11.5px] mb-4" style={{ color: 'var(--ink-faint)' }}>Тариф назначается отдельно для каждого открытого предмета и может иметь срок окончания.</p>

        <p className="text-[11px] font-bold mb-1.5" style={{ color: 'var(--ink-faint)' }}>Доступ к предметам</p>
        <p className="text-[11.5px] mb-2" style={{ color: 'var(--ink-faint)' }}>
          Отмеченные предметы видны ученику на дороге уроков; прогресс по закрытому предмету не удаляется — его
          можно открыть обратно в любой момент.
        </p>
        <div className="flex flex-col gap-1.5 mb-5">
          {subjects.map((s) => {
            const checked = openSubjectIds.includes(s.id)
            const sub = subjectSubscriptions[s.id] || { tier: 'free' }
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
                {checked && (
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    <select
                      value={sub.tier || 'free'}
                      onChange={(e) => updateSubjectSubscription(s.id, { tier: e.target.value, ...(e.target.value === 'free' ? { expiresAt: undefined } : {}) })}
                      className="px-2.5 py-2 rounded-lg border text-[12px] font-semibold"
                      style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
                    >
                      {SUBSCRIPTION_TIERS.map((tier) => <option key={tier} value={tier}>{SUBSCRIPTION_LABELS[tier]}</option>)}
                    </select>
                    <input
                      type="date"
                      value={sub.expiresAt || ''}
                      disabled={sub.tier !== 'fan'}
                      onChange={(e) => updateSubjectSubscription(s.id, { expiresAt: e.target.value })}
                      className="px-2.5 py-2 rounded-lg border text-[12px] font-semibold disabled:opacity-40"
                      style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
                    />
                  </div>
                )}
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

function ContentTab({ email, password }) {
  const [subject, setSubject] = useState('physics')
  const [extraSubjects, setExtraSubjects] = useState(() => { try { return JSON.parse(localStorage.getItem('eduquest-extra-subjects') || '[]') } catch { return [] } })
  const [kind, setKind] = useState('course')
  const [data, setData] = useState(null) // распарсенный документ — редактируется формой
  const [rawMode, setRawMode] = useState(false)
  const [rawText, setRawText] = useState('')
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState(null) // null | 'loaded' | 'saved' | 'error'
  const [message, setMessage] = useState('')
  const [dirty, setDirty] = useState(false)
  const fileInputRef = useRef(null)

  const load = async (s, k) => {
    setLoading(true)
    setStatus(null)
    try {
      const res = await api.adminGetContent(email, password, s, k)
      setData(res.data)
      setRawText(JSON.stringify(res.data, null, 2))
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

  // Загрузка готового JSON-файла с компьютера — заменяет текущее
  // содержимое (в обоих режимах — и в форме, и в сыром JSON), проверка на
  // корректность синтаксиса та же, что и при сохранении
  const handleFileUpload = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result)
        setData(parsed)
        setRawText(JSON.stringify(parsed, null, 2))
        setStatus('loaded')
        setDirty(false)
        setMessage('')
      } catch {
        setStatus('error')
        setMessage('Файл не похож на корректный JSON')
      }
    }
    reader.readAsText(file)
    e.target.value = '' // чтобы можно было загрузить тот же файл повторно
  }

  const save = async () => {
    let payload = data
    if (rawMode) {
      try {
        payload = JSON.parse(rawText)
      } catch {
        setStatus('error')
        setMessage('Это не корректный JSON — проверьте синтаксис (запятые, кавычки, скобки)')
        return
      }
    }
    setLoading(true)
    try {
      await api.adminSaveContent(email, password, subject, kind, payload)
      setData(payload)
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
          onClick={() => {
            const name = window.prompt('Название нового предмета')
            if (!name?.trim()) return
            const id = name.trim().toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `subject-${Date.now()}`
            if ([...subjects, ...extraSubjects].some((item) => item.id === id)) { window.alert('Предмет с таким идентификатором уже существует'); return }
            const next = [...extraSubjects, { id, name: name.trim(), icon: 'BookOpen', color: '#4F5DFF' }]
            setExtraSubjects(next)
            try { localStorage.setItem('eduquest-extra-subjects', JSON.stringify(next)) } catch {}
            setSubject(id)
            const blank = kind === 'course' ? { subject: id, sections: [] } : kind === 'flashcards' ? { subject: id, topics: [] } : kind === 'theory' ? { subject: id, sections: [] } : { subject: id, tests: [] }
            setData(blank)
            setRawText(JSON.stringify(blank, null, 2))
            setRawMode(false)
            setDirty(true)
            setStatus('loaded')
            setMessage(`Создан пустой предмет «${name.trim()}». Нажмите «Сохранить», чтобы записать выбранный тип контента в базу.`)
          }}
          className="px-3 py-2 rounded-xl text-[12px] font-bold flex items-center gap-1.5"
          style={{ background: 'var(--primary)', color: '#fff' }}
        ><Icon name="Plus" size={14} /> Добавить предмет</button>
      </div>
      <div className="flex gap-2 mb-3">
        <select
          value={subject}
          onChange={(e) => { setSubject(e.target.value); setData(null); setRawMode(false); setStatus(null); setDirty(false) }}
          className="flex-1 px-3 py-2.5 rounded-xl border-2 font-semibold text-[13px]"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
        >
          {[...subjects, ...extraSubjects].map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select
          value={kind}
          onChange={(e) => { setKind(e.target.value); setData(null); setRawMode(false); setStatus(null); setDirty(false) }}
          className="flex-1 px-3 py-2.5 rounded-xl border-2 font-semibold text-[13px]"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
        >
          {CONTENT_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
        </select>
      </div>

      <div className="flex gap-2 mb-3">
        <button
          onClick={() => load(subject, kind)}
          disabled={loading}
          className="flex-1 py-2.5 rounded-xl font-bold text-[13px]"
          style={{ background: 'var(--surface-muted)', color: 'var(--ink)' }}
        >
          {loading ? 'Загружаю…' : data ? 'Загрузить заново (отменит несохранённые правки)' : 'Загрузить из базы'}
        </button>
        <button
          onClick={() => fileInputRef.current?.click()}
          className="px-4 py-2.5 rounded-xl font-bold text-[13px] flex items-center gap-1.5"
          style={{ background: 'var(--surface-muted)', color: 'var(--primary)' }}
        >
          <Icon name="FileCheck" size={14} /> JSON-файл
        </button>
      </div>

      {data !== null && (
        <>
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[12px] font-bold" style={{ color: 'var(--ink-soft)' }}>
              {CONTENT_KINDS.find((k) => k.id === kind)?.label} · {[...subjects, ...extraSubjects].find((s) => s.id === subject)?.name} {dirty && <span style={{ color: 'var(--coral)' }}>· есть несохранённые изменения</span>}
            </span>
            <button
              onClick={toggleRaw}
              className="text-[11.5px] font-bold px-2.5 py-1.5 rounded-lg"
              style={{ background: 'var(--surface-muted)', color: 'var(--primary)' }}
            >
              {rawMode ? '← К редактору' : 'Сырой JSON'}
            </button>
          </div>

          {rawMode ? (
            <textarea
              value={rawText}
              onChange={(e) => { setRawText(e.target.value); setDirty(true); setStatus(null) }}
              spellCheck={false}
              className="w-full rounded-2xl border-2 p-3 font-mono text-[11.5px] leading-snug outline-none mb-3"
              style={{ borderColor: 'var(--border)', background: 'var(--surface)', height: 420 }}
            />
          ) : (
            <div className="mb-3 max-h-[520px] overflow-y-auto pr-0.5">
              {Editor && <Editor data={data} onChange={(next) => { setData(next); setDirty(true); setStatus(null) }} subject={subject} email={email} password={password} />}
            </div>
          )}

          {status === 'error' && <p className="text-[12.5px] font-semibold mb-2" style={{ color: 'var(--coral)' }}>{message}</p>}
          {status === 'saved' && <p className="text-[12.5px] font-semibold mb-2" style={{ color: 'var(--mint)' }}>{message}</p>}
          <button
            onClick={save}
            disabled={loading}
            className="w-full py-3 rounded-2xl font-bold text-white"
            style={{ background: 'var(--primary)' }}
          >
            {loading ? 'Сохраняю…' : 'Сохранить'}
          </button>
        </>
      )}
    </div>
  )
}
