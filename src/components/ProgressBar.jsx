export default function ProgressBar({ label, value, total = 100, className = '' }) {
  const max = total > 0 ? total : 1
  return <progress className={className} aria-label={label} value={Math.min(max, Math.max(0, value || 0))} max={max}/>
}
