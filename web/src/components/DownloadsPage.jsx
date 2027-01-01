import { useMemo, useState } from 'react'
import { api } from '../lib/api.js'
import { Icon, Spinner } from '../lib/icons.jsx'
import {
  CATEGORY_LABELS,
  downloadStatusInfo,
  formatBytes,
  formatEta,
  formatSpeed,
  providerLabel
} from '../lib/format.js'
import { useArtwork } from '../lib/artwork.js'
import { useInView } from '../lib/useInView.js'
import { Poster } from './Poster.jsx'
import { LangFlags } from './LangFlags.jsx'

function fileRank (d, f) {
  if (f.index === d.primaryFile) return 0
  if (f.playable && !f.sample) return f.video ? 1 : 2
  if (f.playable) return 3
  return 4
}

function Stat ({ icon, label, value, accent }) {
  return (
    <div className="stat">
      <span className="stat-ico"><Icon name={icon} size={15} /></span>
      <span className="stat-text">
        <span className="stat-label">{label}</span>
        <span className={`stat-value ${accent ? 'accent' : ''}`}>{value}</span>
      </span>
    </div>
  )
}

function DownloadCard ({
  d,
  player,
  busy,
  expanded,
  onToggleExpand,
  onTogglePause,
  onAskRemove,
  playFile,
  playingKey,
  navigate
}) {
  const [artRef, inView] = useInView('350px')
  const art = useArtwork({ name: d.name, category: d.category, enabled: inView })

  const status = downloadStatusInfo(d.status)
  const sortedFiles = [...(d.files || [])].sort((a, b) => fileRank(d, a) - fileRank(d, b) || b.length - a.length)
  const isExpanded = !!expanded
  const visibleFiles = isExpanded || !d.primaryFile ? sortedFiles : sortedFiles.filter((f) => f.index === d.primaryFile)
  const pct = Math.round((d.progress || 0) * 100)
  const playingHere = player.torrentId === d.id && ['playing', 'loading', 'paused'].includes(player.status)
  const removeBusy = !!busy[`${d.id}:remove`]
  const pauseBusy = !!busy[`${d.id}:pause`]

  return (
    <article ref={artRef} className={`dl-card ${d.completed ? 'is-done' : ''}`}>
      <div className="dl-poster">
        <Poster art={inView ? art : undefined} title={d.name} category={d.category} />
        {playingHere && <span className="dl-poster-live"><Icon name="play" size={13} /></span>}
      </div>

      <div className="dl-main">
        <div className="dl-head">
          <div className="dl-title-wrap">
            <div className="dl-badges">
              <span className={`badge status-${status.tone}`}>
                {['downloading', 'metadata', 'searching'].includes(d.status) && <span className="badge-dot" />}
                {status.label}
              </span>
              <span className="badge ghost">{CATEGORY_LABELS[d.category] || 'Otros'}</span>
              <span className="badge ghost">{providerLabel(d.provider)}</span>
              <LangFlags codes={d.languages} />
              {playingHere && (
                <button className="badge status-active badge-btn" onClick={() => navigate('reproductor')}>
                  <Icon name="play" size={11} /> En reproducción
                </button>
              )}
            </div>
            <h3 className="dl-title" title={d.name}>{d.name}</h3>
            {d.error && <p className="dl-error"><Icon name="alert" size={14} /> {d.error}</p>}
          </div>
          <div className="dl-head-actions">
            {!d.completed && d.files?.length > 0 && (
              <button
                className="icon-btn"
                onClick={() => onTogglePause(d)}
                disabled={pauseBusy}
                title={d.paused ? 'Reanudar descarga' : 'Pausar descarga'}
                aria-label={d.paused ? 'Reanudar descarga' : 'Pausar descarga'}
              >
                {pauseBusy ? <Spinner size={16} /> : <Icon name={d.paused ? 'play' : 'pause'} size={17} />}
              </button>
            )}
            <button
              className="icon-btn danger"
              onClick={() => onAskRemove(d)}
              disabled={removeBusy}
              title="Eliminar descarga"
              aria-label="Eliminar descarga"
            >
              {removeBusy ? <Spinner size={16} /> : <Icon name="trash" size={17} />}
            </button>
          </div>
        </div>

        {d.status === 'metadata' && !d.files?.length ? (
          <div className="dl-waiting"><Spinner size={16} /><span>Obteniendo metadatos del torrent…</span></div>
        ) : (
          <>
            <div className="dl-progress-row">
              <div className="progress">
                <span className={d.completed ? 'grad-ok' : ''} style={{ width: `${Math.min(100, Math.max(0, (d.progress || 0) * 100))}%` }} />
              </div>
              <span className="dl-percent">{d.completed ? '100%' : `${pct}%`}</span>
            </div>
            <div className="dl-stats">
              <Stat icon="hardDrive" label="Tamaño" value={d.completed ? formatBytes(d.size) : `${formatBytes(d.downloaded)} / ${formatBytes(d.size)}`} />
              <Stat icon="download" label="Velocidad" value={d.status === 'downloading' ? formatSpeed(d.speed) : '—'} accent={d.status === 'downloading' && d.speed > 0} />
              <Stat icon="seed" label="Pares / ratio" value={`${d.peers || 0} · ${(d.ratio || 0).toFixed(2)}`} />
              <Stat icon="clock" label={d.completed ? 'Estado' : 'Restante'} value={d.completed ? 'Listo para ver' : d.status === 'downloading' ? formatEta(d.eta) : '—'} />
            </div>
          </>
        )}

        {d.files?.length > 0 && (
          <div className="dl-files">
            {d.files.length > 1 && (
              <button className="files-toggle" onClick={onToggleExpand}>
                <Icon name="layers" size={15} />
                <span>{isExpanded ? 'Ocultar archivos' : `Ver los ${d.files.length} archivos`}</span>
                <Icon name="chevronDown" size={15} className={isExpanded ? 'rot' : ''} />
              </button>
            )}
            <ul className="file-list">
              {visibleFiles.map((f) => {
                const canPlay = f.playable
                const pKey = (target) => `${d.id}:${f.index}:${target}`
                return (
                  <li key={f.index} className={`file-row ${f.index === d.primaryFile ? 'primary' : ''}`}>
                    <span className={`file-ico ${f.video ? 'is-video' : f.audio ? 'is-audio' : ''}`}>
                      <Icon name={f.video ? 'film' : f.audio ? 'music' : f.subtitle ? 'subtitles' : 'layers'} size={16} />
                    </span>
                    <span className="file-name">
                      <span className="file-label" title={f.name}>{f.name}</span>
                      <span className="file-size">
                        {formatBytes(f.length)}
                        {f.index === d.primaryFile && <span className="tag-primary">Principal</span>}
                        {f.sample && <span className="tag-soft">muestra</span>}
                        {f.subtitle && <span className="tag-soft">subtítulos</span>}
                      </span>
                    </span>
                    {canPlay && (
                      <span className="file-actions">
                        <button
                          className="btn btn-primary btn-xs"
                          onClick={() => playFile(d, f, 'web')}
                          disabled={!!playingKey}
                          title="Reproducir en este dispositivo"
                        >
                          {playingKey === pKey('web') ? <Spinner size={13} /> : <Icon name="play" size={13} />}
                          <span>Aquí</span>
                        </button>
                        <button
                          className="btn btn-ghost btn-xs"
                          onClick={() => playFile(d, f, 'local')}
                          disabled={!!playingKey}
                          title="Reproducir en este ordenador (mpv)"
                        >
                          {playingKey === pKey('local') ? <Spinner size={13} /> : <Icon name="monitor" size={13} />}
                          <span>PC</span>
                        </button>
                        <button
                          className="btn btn-ghost btn-xs"
                          onClick={() => playFile(d, f, 'tv')}
                          disabled={!!playingKey}
                          title="Reproducir en la Samsung TV"
                        >
                          {playingKey === pKey('tv') ? <Spinner size={13} /> : <Icon name="tv" size={13} />}
                          <span>TV</span>
                        </button>
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>
    </article>
  )
}

export function DownloadsPage ({ downloads, player, play, command, navigate, addToast }) {
  const [expanded, setExpanded] = useState({})
  const [confirm, setConfirm] = useState(null)
  const [deleteData, setDeleteData] = useState(false)
  const [busy, setBusy] = useState({})
  const [playingKey, setPlayingKey] = useState(null)

  const activeCount = downloads.filter((d) => ['downloading', 'metadata', 'searching'].includes(d.status)).length
  const totalSpeed = useMemo(
    () => downloads.reduce((sum, d) => sum + (d.status === 'downloading' ? (d.speed || 0) : 0), 0),
    [downloads]
  )

  const setBusyKey = (key, on) => {
    setBusy((prev) => {
      const next = { ...prev }
      if (on) next[key] = true
      else delete next[key]
      return next
    })
  }

  const togglePause = async (d) => {
    const key = `${d.id}:pause`
    setBusyKey(key, true)
    try {
      if (d.paused) await api.resume(d.id)
      else await api.pause(d.id)
    } catch (err) {
      addToast(err.message, 'error')
    } finally {
      setBusyKey(key, false)
    }
  }

  const askRemove = (d) => {
    setDeleteData(false)
    setConfirm(d)
  }

  const doRemove = async () => {
    const d = confirm
    if (!d) return
    setConfirm(null)
    const key = `${d.id}:remove`
    setBusyKey(key, true)
    try {
      if (player.torrentId === d.id) {
        await command('stop')
      }
      await api.remove(d.id, deleteData)
      addToast(deleteData ? 'Descarga y archivos eliminados' : 'Descarga quitada de la lista', 'success')
    } catch (err) {
      addToast(err.message, 'error', 7000)
    } finally {
      setBusyKey(key, false)
    }
  }

  const playFile = async (d, file, target) => {
    const key = `${d.id}:${file.index}:${target}`
    setPlayingKey(key)
    try {
      const res = await play({ torrentId: d.id, fileIndex: file.index, target })
      if (res?.ok) {
        navigate('reproductor')
        addToast(
          target === 'web' ? 'Reproduciendo en este dispositivo' : target === 'tv' ? 'Enviando a la Samsung TV…' : 'Reproduciendo en el ordenador',
          'success'
        )
      }
    } finally {
      setPlayingKey(null)
    }
  }

  return (
    <div className="page downloads-page">
      <header className="page-head">
        <div>
          <div className="eyebrow"><span className="pf-bar" /> <Icon name="download" size={13} /> Mi biblioteca</div>
          <h1>Descargas</h1>
          <p className="page-sub">
            {downloads.length} título{downloads.length === 1 ? '' : 's'}
            {activeCount > 0 ? ` · ${activeCount} activo${activeCount === 1 ? '' : 's'}` : ''}
            {totalSpeed > 0 ? ` · ${formatSpeed(totalSpeed)}` : ''}
          </p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => navigate('buscar')}>
          <Icon name="plus" size={16} />
          <span>Buscar títulos</span>
        </button>
      </header>

      {downloads.length === 0 && (
        <div className="empty-state">
          <span className="empty-ico"><Icon name="download" size={28} /></span>
          <h2>Aún no tienes descargas</h2>
          <p>Busca algo que te guste y pulsa «Ver aquí» para empezar a reproducirlo mientras se descarga.</p>
          <button className="btn btn-primary" onClick={() => navigate('buscar')}>
            <Icon name="search" size={17} />
            <span>Explorar PedroFlix</span>
          </button>
        </div>
      )}

      <div className="downloads-list">
        {downloads.map((d) => (
          <DownloadCard
            key={d.id}
            d={d}
            player={player}
            busy={busy}
            expanded={!!expanded[d.id]}
            onToggleExpand={() => setExpanded((e) => ({ ...e, [d.id]: !e[d.id] }))}
            onTogglePause={togglePause}
            onAskRemove={askRemove}
            playFile={playFile}
            playingKey={playingKey}
            navigate={navigate}
          />
        ))}
      </div>

      {confirm && (
        <div className="modal-backdrop" onClick={() => setConfirm(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Eliminar descarga">
            <div className="eyebrow"><Icon name="trash" size={13} /> Eliminar</div>
            <h2>¿Quitar esta descarga?</h2>
            <p className="muted modal-target">{confirm.name}</p>
            <label className="check-row">
              <input type="checkbox" checked={deleteData} onChange={(e) => setDeleteData(e.target.checked)} />
              <span>Eliminar también los archivos del disco ({formatBytes(confirm.downloaded)})</span>
            </label>
            {!deleteData && !confirm.completed && (
              <p className="hint">Si no eliminas los archivos, los datos parciales se conservarán en la carpeta de descargas.</p>
            )}
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setConfirm(null)}>Cancelar</button>
              <button className="btn btn-danger" onClick={doRemove}>
                <Icon name="trash" size={16} />
                <span>Eliminar</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
