export default function Button({ variant = 'primary', busy = false, disabled, className = '', children, ...props }) {
  return (
    <button type="button" className={`action action-${variant} ${className}`} aria-busy={busy || undefined} disabled={disabled || busy} {...props}>
      {busy && <span className="button-spinner" aria-hidden="true" />}
      {children}
    </button>
  )
}
