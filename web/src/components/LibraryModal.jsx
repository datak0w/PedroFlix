import { useEffect, useMemo, useState } from 'react'
import { Icon, Spinner } from '../lib/icons.jsx'
import {
  CATEGORY_LABELS,
  downloadStatusInfo,
  formatBytes,
  providerLabel,
  timeAgo
} from '../lib/format.js'
import { useArtwork } from '../lib/artwork.js'
import { Poster } from './Poster.jsx'
import { LangFlags } from './LangFlags.jsx'

function fileRank (download, f) {
  if (f.index === download.primaryFile) return 0
  if (f.video) return 1
  if (f.audio) return 2
  return 3
}

export function LibraryModal ({ download, player, play, navigate, addToast, onClose }) {
  const [busy, setBusy] = useState(null)
  const art = useArtwork({
    name: download.name,
    category: download.category,
    details: true
  })

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  const status = downloadStatusInfo(download.status)
  const pct = Math.round((download.progress || 0) * 100)
  const year = art?.year || download.year || null
  const title = art?.title || download.cleanTitle || download.name
  const bg = art?.backdrop || art?.poster || null
  const playingHere = player?.torrentId === download.id && ['playing', 'loading', 'paused'].includes(player?.status)
  const playable = useMemo(() => {
    const files = download.files || []
    const list = files.filter((f) => f.playable && !f.sample)
    const pool = list.length ? list : files.filter((f) => f.playable)
    return [...pool].sort((a, b) => fileRank(download, a) - fileRank(download, b) || b.length - a.length)
  }, [download])
  const primaryIndex = download.primaryFile ?? playable[0]?.index ?? null

  const playFile = async (target, fileIndex = primaryIndex) => {
    if (fileIndex == null) {
      addToast('Obteniendo metadatos del torrent… inténtalo en unos segundos', 'info', 4000)
      return
    }
    const key = `${target}:${fileIndex}`
    setBusy(key)
    try {
      const res = await play({ torrentId: download.id, fileIndex, target })
      if (res?.ok) {
        onClose()
        navigate('reproductor')
        addToast(
          target === 'web' ? 'Reproduciendo en este dispositivo' : target === 'tv' ? 'Enviando a la TV…' : 'Reproduciendo en el ordenador',
          'success'
        )
      }
    } catch (err) {
      addToast(err.message || 'No se pudo iniciar la reproducción', 'error', 7000)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="modal-backdrop detail-backdrop" onClick={onClose}>
      <div className="detail-modal library-modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <button className="detail-close icon-btn" onClick={onClose} aria-label="Cerrar">
          <Icon name="close" size={22} />
        </button>

        <div className="detail-hero">
          <div
            className={`detail-bg ${art?.backdrop ? '' : 'is-poster'}`}
            style={bg ? { backgroundImage: `url(${bg})` } : undefined}
            aria-hidden="true"
          />
          <div className="detail-hero-content">
            <div className="detail-poster">
              <Poster art={art} title={title} category={download.category} />
            </div>
            <div className="detail-info">
              <div className="eyebrow"><span className="pf-bar" /> En tu biblioteca · {CATEGORY_LABELS[download.category] || 'Contenido'}</div>
              <h2>{title}</h2>
              <div className="detail-meta">
                {year ? <span>{year}</span> : null}
                {art?.rating ? <span className="detail-rating"><Icon name="star" size={13} /> {Number(art.rating).toFixed(1)}</span> : null}
                <span className={`badge status-${status.tone}`}>
                  {['downloading', 'metadata', 'searching'].includes(download.status) && <span className="badge-dot" />}
                  {download.completed ? 'Listo para ver' : status.label}
                </span>
                <span>{formatBytes(download.size || 0)}</span>
                <span>{providerLabel(download.provider)}</span>
                <LangFlags codes={download.languages} />
                {download.addedAt ? <span>{timeAgo(download.addedAt)}</span> : null}
                {playingHere && <span className="badge status-active">En reproducción</span>}
              </div>
              {download.error && <p className="dl-error"><Icon name="alert" size={14} /> {download.error}</p>}
              {!download.completed && (
                <div className="library-progress">
                  <div className="progress"><span style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} /></div>
                  <span>{pct}%{download.status === 'downloading' ? ` · ${formatBytes(download.downloaded || 0)} / ${formatBytes(download.size || 0)}` : ''}</span>
                </div>
              )}
              {art?.overview ? (
                <p className="detail-overview">{art.overview}</p>
              ) : (
                <p className="detail-overview muted">{download.name}</p>
              )}
              {art?.cast ? <p className="detail-cast">{art.cast}</p> : null}
            </div>
          </div>
        </div>

        <div className="detail-releases library-body">
          <div className="library-actions">
            <button
              className="btn btn-primary btn-lg"
              onClick={() => playFile('web')}
              disabled={!!busy || primaryIndex == null}
              title="Reproducir en este dispositivo"
            >
              {busy === `web:${primaryIndex}` ? <Spinner size={18} /> : <Icon name="play" size={18} />}
              <span>Reproducir aquí</span>
            </button>
            <button
              className="btn btn-ghost btn-lg"
              onClick={() => playFile('tv')}
              disabled={!!busy || primaryIndex == null}
              title="Enviar a la TV"
            >
              {busy === `tv:${primaryIndex}` ? <Spinner size={18} /> : <Icon name="tv" size={18} />}
              <span>Enviar a TV</span>
            </button>
            <button
              className="btn btn-ghost btn-lg"
              onClick={() => playFile('local')}
              disabled={!!busy || primaryIndex == null}
              title="Reproducir en el ordenador (mpv)"
            >
              {busy === `local:${primaryIndex}` ? <Spinner size={18} /> : <Icon name="monitor" size={18} />}
              <span>En PC (mpv)</span>
            </button>
          </div>

          <div className="detail-releases-head library-files-head">
            <h3>Archivos</h3>
            <span className="muted small">
              {playable.length > 0
                ? `${playable.length} archivo${playable.length === 1 ? '' : 's'} reproducible${playable.length === 1 ? '' : 's'}`
                : 'Obteniendo metadatos del torrent…'}
            </span>
          </div>

          {playable.length > 0 ? (
            <ul className="release-list">
              {playable.map((f) => {
                const isPrimary = f.index === primaryIndex
                const key = (target) => `${target}:${f.index}`
                return (
                  <li className="release-row" key={f.index}>
                    <div className="release-main">
                      <div className="release-name" title={f.name}>
                        {f.name}
                        {isPrimary && <span className="tag-primary">Principal</span>}
                      </div>
                      <div className="release-meta">
                        <span><Icon name={f.video ? 'film' : 'music'} size={13} /> {formatBytes(f.length)}</span>
                        {f.video ? <span>Vídeo</span> : <span>Audio</span>}
                        {isPrimary ? <span className="badge ghost">Se reproduce por defecto</span> : null}
                      </div>
                    </div>
                    <div className="release-actions">
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => playFile('web', f.index)}
                        disabled={!!busy}
                        title="Reproducir en este dispositivo"
                      >
                        {busy === key('web') ? <Spinner size={14} /> : <Icon name="play" size={14} />}
                        <span className="hide-sm">Aquí</span>
                      </button>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => playFile('tv', f.index)}
                        disabled={!!busy}
                        title="Enviar a la TV"
                      >
                        {busy === key('tv') ? <Spinner size={14} /> : <Icon name="tv" size={14} />}
                        <span>TV</span>
                      </button>
                      <button
                        className="icon-btn"
                        onClick={() => playFile('local', f.index)}
                        disabled={!!busy}
                        title="Reproducir en el ordenador (mpv)"
                        aria-label="Reproducir en el ordenador"
                      >
                        {busy === key('local') ? <Spinner size={14} /> : <Icon name="monitor" size={16} />}
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="dl-waiting"><Spinner size={16} /><span>Obteniendo metadatos del torrent…</span></div>
          )}

          <div className="library-footer">
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => { onClose(); navigate('descargas') }}
              title="Abrir en Descargas"
            >
              <Icon name="download" size={15} />
              <span>Gestionar en Descargas</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
