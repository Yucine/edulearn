export default function TaskImage({ task }) {
  if (!task?.image) return null
  return (
    <div className="mb-4 rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--border)', background: 'var(--surface-muted)' }}>
      <img
        src={task.image}
        alt={task.imageAlt || 'Иллюстрация к заданию'}
        loading="lazy"
        className="block w-full max-h-[360px] object-contain"
        onError={(e) => { e.currentTarget.parentElement.hidden = true }}
      />
    </div>
  )
}
