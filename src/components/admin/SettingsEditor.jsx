import { useEffect, useState } from 'react'
import { api } from '../../utils/api'
import { useAppStore } from '../../store/useAppStore'
import { getAllAchievements } from '../../utils/allAchievements'
import defaults from '../../data/achievements.json'

const messages = {
  welcome: 'Приветствие по команде /start',
  supportReceived: 'Обращение об оплате принято',
  supportHelp: 'Инструкция по команде /paysupport',
  streakLost: 'Серия прервалась · {streak} подставляет число дней',
}
const icons = ['Footprints', 'Flame', 'Trophy', 'TrendingUp', 'BookOpen', 'Star', 'Gem', 'Layers', 'Target', 'FileCheck', 'Sparkles', 'Award']
const field = 'block w-full mt-1 p-2 rounded-xl border bg-[var(--surface)] border-[var(--border)]'
const generated = getAllAchievements([])

function AchievementFields({ catalog, setCatalog }) {
  const [selected, setSelected] = useState(catalog[0]?.id || generated[0]?.id)
  const list = getAllAchievements(catalog)
  const item = list.find((entry) => entry.id === selected)
  function change(key, value) {
    const saved = catalog.find((entry) => entry.id === selected)
    const next = { ...(saved || { id: selected, name: item.name, description: item.description, icon: item.icon, condition: 'generated' }), [key]: value }
    setCatalog(saved ? catalog.map((entry) => entry.id === selected ? next : entry) : [...catalog, next])
  }
  function add() {
    const id = 'ach-' + crypto.randomUUID()
    setCatalog([...catalog, { id, name: 'Новое достижение', description: '', icon: 'Star', condition: defaults[0].condition }])
    setSelected(id)
  }
  return <div className="space-y-3">
    <label className="block">Достижение
      <select className={field} value={selected || ''} onChange={(e) => setSelected(e.target.value)}>
        {['Общие', 'Карточки', 'Тесты'].map((group) => <optgroup key={group} label={group}>
          {list.filter((entry) => entry.category === group).map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </optgroup>)}
      </select>
    </label>
    {item && <>
      <label className="block">Название<input className={field} maxLength={100} value={item.name} onChange={(e) => change('name', e.target.value)} /></label>
      <label className="block">Описание<textarea className={field} maxLength={400} value={item.description} onChange={(e) => change('description', e.target.value)} /></label>
      <label className="block">Значок<select className={field} value={item.icon} onChange={(e) => change('icon', e.target.value)}>
        {icons.map((icon) => <option key={icon}>{icon}</option>)}
      </select></label>
      {item.category === 'Общие' && <label className="block">Условие получения<select className={field} value={item.condition} onChange={(e) => change('condition', e.target.value)}>
        {defaults.map((entry) => <option key={entry.condition} value={entry.condition}>{entry.description}</option>)}
      </select></label>}
    </>}
    <button type="button" className="font-bold" onClick={add}>+ Добавить достижение</button>
  </div>
}

export default function SettingsEditor({ kind, email, password, setDirty }) {
  const [record, setRecord] = useState(null)
  const [draft, setDraft] = useState(null)
  const [status, setStatus] = useState('')
  const [messageKey, setMessageKey] = useState('welcome')
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    let active = true
    api.managerSettings(email, password, kind).then((result) => {
      if (active) { setRecord(result); setDraft(result.value) }
    }).catch((error) => { if (active) setStatus(error.message) })
    return () => { active = false }
  }, [email, password, kind])
  async function save() {
    setSaving(true)
    try {
      const { revision } = await api.managerSettings(email, password, kind, { value: draft, revision: record.revision })
      setRecord({ value: draft, revision })
      setDirty(false)
      if (kind === 'achievements') useAppStore.setState({ achievementCatalog: draft })
      setStatus('Изменения сохранены')
    } catch (error) { setStatus(error.message) }
    finally { setSaving(false) }
  }
  function edit(value) { setStatus(''); setDirty(true); setDraft(value) }
  if (!record) return <p role="status">{status || 'Загрузка…'}</p>
  return <fieldset disabled={saving} className="space-y-4 min-w-0">
    {kind === 'achievements' ? <AchievementFields catalog={draft} setCatalog={edit} /> :
      <div className="space-y-4">
        <label className="block text-sm font-semibold">Сообщение
          <select className={field} value={messageKey} onChange={(e) => setMessageKey(e.target.value)}>
            {[['Команды и поддержка', ['welcome', 'supportHelp', 'supportReceived']], ['Серия занятий', ['streakLost']], ['Напоминания', Object.keys(draft).filter((key) => key.startsWith('reminder'))]].map(([group, keys]) =>
              <optgroup key={group} label={group}>{keys.map((key) => <option key={key} value={key}>{messages[key] || 'Напоминание ' + key.replace('reminder', '')}</option>)}</optgroup>
            )}
          </select>
        </label>
        <label className="block text-sm font-semibold">Текст сообщения
          <textarea className={field} rows={5} maxLength={messageKey.startsWith('reminder') ? 1024 : 4000} value={draft[messageKey]} onChange={(e) => edit({ ...draft, [messageKey]: e.target.value })} />
        </label>
        <div className="rounded-xl bg-[var(--surface-muted)] p-4">
          <h3 className="mb-2 text-sm font-semibold">Предпросмотр сообщения</h3>
          <p className="whitespace-pre-wrap break-words rounded-xl bg-[var(--surface)] p-3">{(draft[messageKey] || '').replaceAll('{streak}', '7')}</p>
        </div>
      </div>}
    <button type="button" onClick={save} disabled={draft === record.value} className="rounded-xl bg-[var(--primary)] text-white font-bold px-5 py-2 disabled:opacity-40">
      {saving ? 'Сохранение…' : 'Сохранить'}
    </button>
    <p role="status">{status}</p>
  </fieldset>
}
