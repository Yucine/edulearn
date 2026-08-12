import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../utils/api'
import { SUBSCRIPTION_LABELS } from '../utils/subscription'
import subjects from '../data/subjects.json'
import Icon from '../components/Icon'
import JsonTreeEditor from '../components/admin/JsonTreeEditor'

const CONTENT_KINDS = [
  { id: 'course', label: 'Уроки' },
  { id: 'flashcards', label: 'Карточки' },
  { id: 'theory', label: 'Теория' },
  { id: 'tests', label: 'Тесты' },
]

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
  const [tab, setTab] = useState('users') // 'users' | 'content'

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
          onClick={() => setTab('content')}
          className="flex-1 py-2.5 rounded-xl font-bold text-[13px]"
          style={{ background: tab === 'content' ? 'var(--primary)' : 'var(--surface-muted)', color: tab === 'content' ? '#fff' : 'var(--ink-soft)' }}
        >
          Контент
        </button>
      </div>

      {tab === 'users' && <UsersTab email={email} password={password} />}
      {tab === 'content' && <ContentTab email={email} password={password} />}
    </div>
  )
}

function UsersTab({ email, password }) {
  const [users, setUsers] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.adminUsers(email, password).then((res) => setUsers(res.users)).catch((e) => setError(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (error) return <p className="text-[13px] font-semibold" style={{ color: 'var(--coral)' }}>{error}</p>
  if (!users) return <p className="text-[13px]" style={{ color: 'var(--ink-soft)' }}>Загрузка…</p>

  if (users.length === 0) {
    return (
      <div className="rounded-2xl p-6 text-center" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
        <p className="text-[13px]" style={{ color: 'var(--ink-soft)' }}>Пока никто не зарегистрировался</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-[12.5px] mb-1" style={{ color: 'var(--ink-soft)' }}>{users.length} пользователей в базе</p>
      {users.map((u) => {
        const subjectMeta = subjects.find((s) => s.id === u.subject)
        return (
          <div key={u.telegramId} className="rounded-2xl p-3.5" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
            <div className="flex items-center justify-between mb-1.5">
              <p className="font-bold text-[14px]">{u.name || 'Ученик'}</p>
              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full" style={{ background: 'var(--surface-muted)', color: 'var(--ink-soft)' }}>
                {SUBSCRIPTION_LABELS[u.subscription] || u.subscription || 'бесплатная'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px]" style={{ color: 'var(--ink-faint)' }}>
              {u.telegramUsername && <span>@{u.telegramUsername}</span>}
              <span className="flex items-center gap-1"><Icon name="Star" size={12} /> {u.points}</span>
              <span className="flex items-center gap-1"><Icon name="Flame" size={12} /> {u.streak}</span>
              <span className="flex items-center gap-1"><Icon name="Gem" size={12} /> {u.gems}</span>
              <span className="flex items-center gap-1"><Icon name="Trophy" size={12} /> {u.lessonsCompleted} уроков</span>
              {subjectMeta && <span className="flex items-center gap-1"><Icon name={subjectMeta.icon} size={12} /> {subjectMeta.name}</span>}
              <span>обновлён {new Date(u.updatedAt).toLocaleString('ru-RU')}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function ContentTab({ email, password }) {
  const [subject, setSubject] = useState('physics')
  const [kind, setKind] = useState('course')
  const [data, setData] = useState(null) // распарсенный документ — редактируется деревом
  const [rawMode, setRawMode] = useState(false)
  const [rawText, setRawText] = useState('')
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState(null) // null | 'loaded' | 'saved' | 'error'
  const [message, setMessage] = useState('')

  const load = async (s, k) => {
    setLoading(true)
    setStatus(null)
    try {
      const res = await api.adminGetContent(email, password, s, k)
      setData(res.data)
      setRawText(JSON.stringify(res.data, null, 2))
      setStatus('loaded')
    } catch (e) {
      setMessage(e.message)
      setStatus('error')
      setData(null)
    } finally {
      setLoading(false)
    }
  }

  // При переключении в режим "Сырой JSON" синхронизируем текст с деревом,
  // и наоборот — при возврате из сырого JSON в дерево, парсим текст обратно
  const toggleRaw = () => {
    if (!rawMode) {
      setRawText(JSON.stringify(data, null, 2))
      setRawMode(true)
    } else {
      try {
        const parsed = JSON.parse(rawText)
        setData(parsed)
        setRawMode(false)
        setStatus(null)
      } catch {
        setStatus('error')
        setMessage('Это не корректный JSON — проверьте синтаксис (запятые, кавычки, скобки), прежде чем вернуться к дереву')
      }
    }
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
      setStatus('saved')
      setMessage('Сохранено — приложение ученика подхватит изменения при следующем открытии раздела')
    } catch (e) {
      setStatus('error')
      setMessage(e.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <div className="rounded-2xl p-3.5 mb-4 flex items-start gap-2.5" style={{ background: 'var(--surface-muted)' }}>
        <Icon name="Info" size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--ink-soft)' }} />
        <p className="text-[12px]" style={{ color: 'var(--ink-soft)' }}>
          Разделы ниже разворачиваются по клику. У каждого урока/карточки/заметки — кнопки «дублировать» и «удалить»,
          внизу списка — «Добавить». Для точечной правки формул/JSON есть режим «Сырой JSON».
        </p>
      </div>

      <div className="flex gap-2 mb-3">
        <select
          value={subject}
          onChange={(e) => { setSubject(e.target.value); setData(null); setRawMode(false); setStatus(null) }}
          className="flex-1 px-3 py-2.5 rounded-xl border-2 font-semibold text-[13px]"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
        >
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select
          value={kind}
          onChange={(e) => { setKind(e.target.value); setData(null); setRawMode(false); setStatus(null) }}
          className="flex-1 px-3 py-2.5 rounded-xl border-2 font-semibold text-[13px]"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
        >
          {CONTENT_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
        </select>
      </div>

      <button
        onClick={() => load(subject, kind)}
        disabled={loading}
        className="w-full mb-3 py-2.5 rounded-xl font-bold text-[13px]"
        style={{ background: 'var(--surface-muted)', color: 'var(--ink)' }}
      >
        {loading ? 'Загружаю…' : data ? 'Загрузить заново (отменит несохранённые правки)' : 'Загрузить'}
      </button>

      {data !== null && (
        <>
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[12px] font-bold" style={{ color: 'var(--ink-soft)' }}>
              {CONTENT_KINDS.find((k) => k.id === kind)?.label} · {subjects.find((s) => s.id === subject)?.name}
            </span>
            <button
              onClick={toggleRaw}
              className="text-[11.5px] font-bold px-2.5 py-1.5 rounded-lg"
              style={{ background: 'var(--surface-muted)', color: 'var(--primary)' }}
            >
              {rawMode ? '← К дереву' : 'Сырой JSON'}
            </button>
          </div>

          {rawMode ? (
            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              spellCheck={false}
              className="w-full rounded-2xl border-2 p-3 font-mono text-[11.5px] leading-snug outline-none mb-3"
              style={{ borderColor: 'var(--border)', background: 'var(--surface)', height: 420 }}
            />
          ) : (
            <div className="mb-3 max-h-[520px] overflow-y-auto pr-0.5">
              <JsonTreeEditor value={data} onChange={setData} />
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
