import { Icon } from '../lib/icons.jsx'

export function Toasts ({ toasts, onDismiss }) {
  if (!toasts.length) return null
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.type || 'info'}`}>
          <Icon name={t.type === 'error' ? 'alert' : t.type === 'success' ? 'check' : 'info'} size={17} />
          <span>{t.message}</span>
          <button className="toast-close" onClick={() => onDismiss(t.id)} aria-label="Cerrar aviso">
            <Icon name="close" size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}
