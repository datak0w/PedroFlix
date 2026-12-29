import { Icon, Spinner } from '../lib/icons.jsx'

export function QrModal ({ info, device, onClose, addToast }) {
  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text)
      addToast('URL copiada al portapapeles', 'success')
    } catch {
      addToast('No se pudo copiar automáticamente', 'error')
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal qr-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Conectar móvil">
        <button className="modal-close icon-btn" onClick={onClose} aria-label="Cerrar">
          <Icon name="close" />
        </button>
        <div className="eyebrow"><Icon name="qr" size={13} /> Control remoto</div>
        <h2>Conecta tu móvil a PedroFlix</h2>
        <p className="muted">Abre esta dirección en el móvil conectado a la misma WiFi. Desde ahí podrás buscar, descargar y controlar la reproducción en cualquier pantalla.</p>
        <div className="qr-box">
          {info?.qr ? <img src={info.qr} alt="Código QR con la dirección de PedroFlix en la red local" /> : <Spinner size={28} />}
        </div>
        <div className="url-list">
          {(info?.urls || []).map((u, i) => (
            <button key={u} className={`url-row ${i === 0 ? 'primary' : ''}`} onClick={() => copy(u)} title="Copiar URL">
              <span>{u}</span>
              <Icon name="copy" size={15} />
            </button>
          ))}
        </div>
        {info && !info.hasMpv && (
          <p className="hint warn"><Icon name="info" size={14} /> mpv no está instalado en el ordenador: la reproducción local no estará disponible.</p>
        )}
        <p className="hint">Este dispositivo: <strong>{device.name}</strong></p>
      </div>
    </div>
  )
}
