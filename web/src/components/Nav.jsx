import { Icon, Logo } from '../lib/icons.jsx'

const TABS = [
  { id: 'buscar', label: 'Inicio', icon: 'home' },
  { id: 'descargas', label: 'Descargas', icon: 'download' },
  { id: 'reproductor', label: 'Reproductor', icon: 'play' },
  { id: 'tv', label: 'TV', icon: 'tv' }
]

const MOBILE_TABS = [...TABS, { id: 'ajustes', label: 'Ajustes', icon: 'settings' }]

export function Nav ({ page, navigate, player, downloads, connected, onQr }) {
  const activeDownloads = downloads.filter((d) => ['downloading', 'metadata', 'searching'].includes(d.status)).length
  const playing = ['playing', 'paused', 'loading'].includes(player.status)

  return (
    <>
      <header className="topbar">
        <a className="brand" href="#/buscar" onClick={(e) => { e.preventDefault(); navigate('buscar') }} aria-label="PedroFlix - Inicio">
          <Logo />
        </a>

        <nav className="nav-desktop" aria-label="Navegación principal">
          {TABS.map((t) => (
            <button
              key={t.id}
              className={`nav-tab ${page === t.id ? 'active' : ''}`}
              onClick={() => navigate(t.id)}
            >
              <Icon name={t.icon} size={17} />
              <span>{t.label}</span>
              {t.id === 'descargas' && activeDownloads > 0 && <span className="tab-badge">{activeDownloads}</span>}
              {t.id === 'reproductor' && playing && <span className={`tab-live ${player.status === 'playing' ? 'on' : ''}`} />}
            </button>
          ))}
        </nav>

        <div className="topbar-actions">
          <span className={`conn ${connected ? 'on' : 'off'}`} title={connected ? 'Conectado al servidor' : 'Reconectando…'}>
            <span className="conn-dot" />
            <span className="conn-label">{connected ? 'En línea' : 'Sin conexión'}</span>
          </span>
          <button
            className={`btn btn-ghost btn-sm top-settings ${page === 'ajustes' ? 'active' : ''}`}
            onClick={() => navigate('ajustes')}
            title="Ajustes"
            aria-label="Ajustes"
          >
            <Icon name="settings" size={18} />
          </button>
          <button className="btn btn-ghost btn-sm qr-btn" onClick={onQr} title="Conectar el móvil por QR">
            <Icon name="qr" size={17} />
            <span>Conectar móvil</span>
          </button>
        </div>
      </header>

      <nav className="nav-mobile" aria-label="Navegación principal">
        {MOBILE_TABS.map((t) => (
          <button
            key={t.id}
            className={`mnav-tab ${page === t.id ? 'active' : ''}`}
            onClick={() => navigate(t.id)}
          >
            <span className="mnav-icon">
              <Icon name={t.icon} size={21} />
              {t.id === 'descargas' && activeDownloads > 0 && <span className="tab-badge">{activeDownloads}</span>}
              {t.id === 'reproductor' && playing && <span className={`tab-live ${player.status === 'playing' ? 'on' : ''}`} />}
            </span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </>
  )
}
