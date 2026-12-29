import { useCallback, useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import { Icon, Spinner } from '../lib/icons.jsx'
import { playerStatusInfo } from '../lib/format.js'

function RemoteButton ({ icon, label, onClick, busy, disabled, title, className = '' }) {
  return (
    <button
      className={`rk-btn ${className}`}
      onClick={onClick}
      disabled={disabled || busy}
      title={title || label}
      aria-label={title || label}
    >
      {busy ? <Spinner size={16} /> : <Icon name={icon} size={18} />}
      <span>{label}</span>
    </button>
  )
}

export function TvPage ({ tvs, player, info, device, socket, addToast, navigate, command, connected }) {
  const [discovering, setDiscovering] = useState(false)
  const [manualIp, setManualIp] = useState('')
  const [addingIp, setAddingIp] = useState(false)
  const [keyBusy, setKeyBusy] = useState(null)

  const preferred = tvs.find((t) => t.preferred) || tvs[0] || null

  const discover = useCallback((notify = true) => {
    setDiscovering(true)
    socket.emit('tv:discover', { timeoutMs: 2400 }, (res) => {
      setDiscovering(false)
      if (res?.error) {
        addToast(res.error, 'error', 8000)
        return
      }
      if (!notify) return
      const list = res?.devices || []
      if (!list.length) addToast('No se encontraron TVs. Comprueba que la TV está encendida y en la misma red WiFi.', 'info', 6000)
      else addToast(`${list.length} TV${list.length > 1 ? 's' : ''} encontrada${list.length > 1 ? 's' : ''}`, 'success')
    })
  }, [socket, addToast])

  useEffect(() => {
    const t = setTimeout(() => discover(false), 200)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const addManual = async (e) => {
    e.preventDefault()
    const ip = manualIp.trim()
    if (!ip) return
    setAddingIp(true)
    try {
      const out = await api.tvManual(ip)
      const count = out?.devices?.length || 0
      setManualIp('')
      addToast(count ? `TV añadida (${count} dispositivo${count > 1 ? 's' : ''})` : 'TV añadida', 'success')
    } catch (err) {
      addToast(err.message, 'error', 8000)
    } finally {
      setAddingIp(false)
    }
  }

  const setPreferred = (tvId) => {
    socket.emit('tv:preferred', { tvId }, (res) => {
      if (res?.error) addToast(res.error, 'error', 6000)
      else addToast('TV preferida actualizada', 'success')
    })
  }

  const sendKey = (key) => {
    if (!preferred) {
      addToast('Primero busca y selecciona una Samsung TV', 'info')
      return
    }
    setKeyBusy(key)
    socket.emit('tv:key', { key, tvId: preferred.id }, (res) => {
      setKeyBusy(null)
      if (res?.error) addToast(res.error, 'error', 9000)
    })
  }

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text)
      addToast('URL copiada al portapapeles', 'success')
    } catch {
      addToast('No se pudo copiar', 'error')
    }
  }

  const keyBusyIs = (key) => keyBusy === key
  const remoteDisabled = !preferred
  const tvPlaying = player.torrentId && player.target === 'tv'
  const pStatus = playerStatusInfo(player.status)
  const progress = player.duration > 0 ? Math.min(100, (player.position / player.duration) * 100) : 0

  return (
    <div className="page tv-page">
      <header className="page-head">
        <div>
          <div className="eyebrow"><Icon name="tv" size={13} /> Salón</div>
          <h1>Samsung TV</h1>
          <p className="page-sub">Envía la reproducción a tu televisor y usa el móvil como mando. La TV y el ordenador deben estar en la misma red WiFi.</p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => discover(true)} disabled={discovering}>
          {discovering ? <Spinner size={15} /> : <Icon name="refresh" size={15} />}
          <span>{discovering ? 'Buscando…' : 'Buscar TVs'}</span>
        </button>
      </header>

      <div className="tv-layout">
        <div className="tv-col">
          <section className="card">
            <div className="card-head">
              <div>
                <h2>Televisores detectados</h2>
                <p className="card-sub">DLNA / AllShare · {tvs.length} encontrada{tvs.length === 1 ? '' : 's'}</p>
              </div>
            </div>

            {tvs.length === 0 ? (
              <div className="tv-empty">
                <span className="empty-ico small"><Icon name="tv" size={24} /></span>
                <div>
                  <strong>No hay TVs detectadas</strong>
                  <p className="muted">Enciende la TV Samsung, conecta el ordenador y la TV a la misma WiFi y pulsa «Buscar TVs». Si tu router bloquea SSDP, añade la IP de la TV manualmente.</p>
                </div>
              </div>
            ) : (
              <ul className="tv-list">
                {tvs.map((tv) => (
                  <li key={tv.id} className={`tv-item ${tv.preferred ? 'preferred' : ''}`}>
                    <span className="tv-ico"><Icon name="tv" size={20} /></span>
                    <div className="tv-info">
                      <strong>{tv.name}</strong>
                      <span className="muted small">{tv.model ? `${tv.model} · ` : ''}{tv.host}</span>
                      <div className="tv-tags">
                        {tv.hasAvTransport ? <span className="badge status-ok">DLNA</span> : <span className="badge status-warn">Solo mando</span>}
                        {tv.samsung && <span className="badge ghost">Samsung</span>}
                        {tv.playing && <span className="badge status-info">Reproduciendo</span>}
                        {tv.preferred && <span className="badge status-info">Preferida</span>}
                      </div>
                    </div>
                    {!tv.preferred && (
                      <button className="btn btn-ghost btn-xs" onClick={() => setPreferred(tv.id)}>Usar esta TV</button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <form className="manual-form" onSubmit={addManual}>
              <input
                type="text"
                inputMode="decimal"
                value={manualIp}
                onChange={(e) => setManualIp(e.target.value)}
                placeholder="IP de la TV (ej. 192.168.1.50)"
                autoComplete="off"
                spellCheck="false"
                aria-label="Dirección IP de la TV"
              />
              <button className="btn btn-ghost btn-sm" type="submit" disabled={addingIp || !manualIp.trim()}>
                {addingIp ? <Spinner size={15} /> : <Icon name="plus" size={15} />}
                <span>Añadir por IP</span>
              </button>
            </form>
            <p className="hint">Si no aparece en la lista, mira la IP en los ajustes de red de la TV y añádela aquí. Algunos modelos Samsung usan DLNA en el puerto 9197 y el mando en el 8001.</p>
          </section>

          {tvPlaying && (
            <section className="card now-tv-card">
              <div className="card-head">
                <div>
                  <h2>En la TV ahora</h2>
                  <p className="card-sub">{player.tv?.name || preferred?.name || 'Samsung TV'}</p>
                </div>
                <span className={`badge status-${pStatus.tone}`}>{pStatus.label}</span>
              </div>
              <div className="now-tv-body">
                <strong className="now-tv-title">{player.title}</strong>
                {player.fileName && player.fileName !== player.title && <span className="muted small ellipsis">{player.fileName}</span>}
                <div className="mini-progress"><span style={{ width: `${progress}%` }} /></div>
                <div className="now-tv-actions">
                  <button className="btn btn-primary btn-sm" onClick={() => navigate('reproductor')}>
                    <Icon name="play" size={15} />
                    <span>Abrir reproductor</span>
                  </button>
                  <button className="btn btn-ghost btn-sm" onClick={() => command('stop')}>
                    <Icon name="stop" size={14} />
                    <span>Detener</span>
                  </button>
                </div>
              </div>
            </section>
          )}

          <section className="card remote-panel">
            <div className="card-head">
              <div>
                <h2>Mando Samsung</h2>
                <p className="card-sub">{preferred ? `Controlando ${preferred.name}` : 'Selecciona una Samsung TV'}</p>
              </div>
              <span className="badge ghost"><Icon name="wifi" size={12} /> Tizen</span>
            </div>

            {preferred && !preferred.samsung && (
              <p className="hint warn"><Icon name="info" size={14} /> El mando WebSocket está pensado para Samsung Tizen. En otras TVs puede no responder.</p>
            )}

            <div className="remote-layout">
              <div className="dpad" role="group" aria-label="Cruceta">
                <button className="rk-btn dpad-btn" style={{ gridArea: 'up' }} onClick={() => sendKey('KEY_UP')} disabled={remoteDisabled || keyBusyIs('KEY_UP')} aria-label="Arriba">
                  {keyBusyIs('KEY_UP') ? <Spinner size={16} /> : <Icon name="arrowUp" size={20} />}
                </button>
                <button className="rk-btn dpad-btn" style={{ gridArea: 'left' }} onClick={() => sendKey('KEY_LEFT')} disabled={remoteDisabled || keyBusyIs('KEY_LEFT')} aria-label="Izquierda">
                  {keyBusyIs('KEY_LEFT') ? <Spinner size={16} /> : <Icon name="arrowLeft" size={20} />}
                </button>
                <button className="rk-btn dpad-btn ok" style={{ gridArea: 'ok' }} onClick={() => sendKey('KEY_ENTER')} disabled={remoteDisabled || keyBusyIs('KEY_ENTER')} aria-label="OK">
                  {keyBusyIs('KEY_ENTER') ? <Spinner size={16} /> : <Icon name="ok" size={22} />}
                </button>
                <button className="rk-btn dpad-btn" style={{ gridArea: 'right' }} onClick={() => sendKey('KEY_RIGHT')} disabled={remoteDisabled || keyBusyIs('KEY_RIGHT')} aria-label="Derecha">
                  {keyBusyIs('KEY_RIGHT') ? <Spinner size={16} /> : <Icon name="arrowRight" size={20} />}
                </button>
                <button className="rk-btn dpad-btn" style={{ gridArea: 'down' }} onClick={() => sendKey('KEY_DOWN')} disabled={remoteDisabled || keyBusyIs('KEY_DOWN')} aria-label="Abajo">
                  {keyBusyIs('KEY_DOWN') ? <Spinner size={16} /> : <Icon name="arrowDown" size={20} />}
                </button>
              </div>

              <div className="remote-keys">
                <RemoteButton icon="home" label="Inicio" onClick={() => sendKey('KEY_HOME')} busy={keyBusyIs('KEY_HOME')} disabled={remoteDisabled} />
                <RemoteButton icon="back" label="Volver" onClick={() => sendKey('KEY_BACK')} busy={keyBusyIs('KEY_BACK')} disabled={remoteDisabled} />
                <RemoteButton icon="play" label="Play" onClick={() => sendKey('KEY_PLAY')} busy={keyBusyIs('KEY_PLAY')} disabled={remoteDisabled} />
                <RemoteButton icon="pause" label="Pausa" onClick={() => sendKey('KEY_PAUSE')} busy={keyBusyIs('KEY_PAUSE')} disabled={remoteDisabled} />
                <RemoteButton icon="stop" label="Stop" onClick={() => sendKey('KEY_STOP')} busy={keyBusyIs('KEY_STOP')} disabled={remoteDisabled} />
                <RemoteButton icon="rewind" label="-10 s" onClick={() => sendKey('KEY_REW')} busy={keyBusyIs('KEY_REW')} disabled={remoteDisabled} />
                <RemoteButton icon="fastForward" label="+10 s" onClick={() => sendKey('KEY_FF')} busy={keyBusyIs('KEY_FF')} disabled={remoteDisabled} />
                <RemoteButton icon="source" label="Fuente" onClick={() => sendKey('KEY_SOURCE')} busy={keyBusyIs('KEY_SOURCE')} disabled={remoteDisabled} />
              </div>
            </div>

            <div className="remote-vol">
              <button className="rk-btn wide" onClick={() => sendKey('KEY_VOLDOWN')} disabled={remoteDisabled || keyBusyIs('KEY_VOLDOWN')} aria-label="Bajar volumen">
                {keyBusyIs('KEY_VOLDOWN') ? <Spinner size={16} /> : <Icon name="volume" size={17} />}
                <span>Vol −</span>
              </button>
              <button className="rk-btn wide" onClick={() => sendKey('KEY_MUTE')} disabled={remoteDisabled || keyBusyIs('KEY_MUTE')} aria-label="Silenciar">
                {keyBusyIs('KEY_MUTE') ? <Spinner size={16} /> : <Icon name="mute" size={17} />}
                <span>Silencio</span>
              </button>
              <button className="rk-btn wide" onClick={() => sendKey('KEY_VOLUP')} disabled={remoteDisabled || keyBusyIs('KEY_VOLUP')} aria-label="Subir volumen">
                {keyBusyIs('KEY_VOLUP') ? <Spinner size={16} /> : <Icon name="volume" size={17} />}
                <span>Vol +</span>
              </button>
            </div>
            <button className="rk-btn wide" onClick={() => sendKey('KEY_POWER')} disabled={remoteDisabled || keyBusyIs('KEY_POWER')}>
              {keyBusyIs('KEY_POWER') ? <Spinner size={16} /> : <Icon name="power" size={17} />}
              <span>Encender / apagar TV</span>
            </button>

            <p className="hint">
              La primera vez que uses el mando, la Samsung puede mostrar un aviso para permitir la conexión «PedroFlix». Acéptalo en la TV y vuelve a pulsar el botón. El permiso se guarda para la próxima vez.
            </p>
          </section>
        </div>

        <div className="tv-col side">
          <section className="card qr-card hide-mobile">
            <div className="card-head">
              <div>
                <h2>Control desde el móvil</h2>
                <p className="card-sub">Escanea con la cámara</p>
              </div>
              <span className="qr-mini-ico"><Icon name="qr" size={18} /></span>
            </div>
            {info?.qr ? (
              <img className="qr-img" src={info.qr} alt="Código QR para abrir PedroFlix en el móvil" />
            ) : (
              <div className="qr-placeholder"><Spinner size={26} /></div>
            )}
            <div className="url-list">
              {(info?.urls || []).slice(0, 3).map((u, i) => (
                <button key={u} className={`url-row ${i === 0 ? 'primary' : ''}`} onClick={() => copy(u)} title="Copiar URL">
                  <span>{u}</span>
                  <Icon name="copy" size={14} />
                </button>
              ))}
            </div>
            <p className="hint">Abre esa dirección en el móvil o en otro ordenador de la misma WiFi: verás las descargas, el reproductor y este mismo mando.</p>
          </section>

          <section className="card system-card">
            <div className="card-head">
              <div>
                <h2>Sistema</h2>
                <p className="card-sub">PedroFlix{info?.version ? ` v${info.version}` : ''} · {connected ? 'en línea' : 'sin conexión'}</p>
              </div>
            </div>
            <div className="sys-list">
              <div className="sys-row">
                <span><Icon name="monitor" size={15} /> mpv (reproducción local)</span>
                <span className={`badge ${info?.hasMpv ? 'status-ok' : 'status-warn'}`}>{info?.hasMpv ? 'Disponible' : 'No instalado'}</span>
              </div>
              <div className="sys-row">
                <span><Icon name="film" size={15} /> ffmpeg (HLS / transcodificación)</span>
                <span className={`badge ${info?.hasFfmpeg ? 'status-ok' : 'status-warn'}`}>{info?.hasFfmpeg ? 'Disponible' : 'No instalado'}</span>
              </div>
              <div className="sys-row">
                <span><Icon name="hardDrive" size={15} /> Carpeta de descargas</span>
                <span className="mono ellipsis" title={info?.downloadsDir}>{info?.downloadsDir || '—'}</span>
              </div>
              <div className="sys-row">
                <span><Icon name="wifi" size={15} /> Este dispositivo</span>
                <span className="muted">{device.name}</span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
