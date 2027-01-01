import { useEffect } from 'react'
import { Icon, Spinner } from '../lib/icons.jsx'
import { CATEGORY_LABELS, downloadStatusInfo, formatBytes, providerLabel } from '../lib/format.js'
import { useArtwork } from '../lib/artwork.js'
import { Poster } from './Poster.jsx'
import { LangFlags } from './LangFlags.jsx'

export function TitleModal ({ group, downloadsByHash, playOrAdd, addOnly, copyMagnet, busy, navigate, onClose }) {
  const art = useArtwork({ title: group.title, year: group.year, category: group.category, details: true })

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

  const bg = art?.backdrop || art?.poster || null
  const loadingOverview = !art || (!art.overview && !art.detailsLoaded)
  const rating = art?.rating != null ? Number(art.rating).toFixed(1) : null
  const year = art?.year || group.year

  return (
    <div className="modal-backdrop detail-backdrop" onClick={onClose}>
      <div className="detail-modal" role="dialog" aria-modal="true" aria-label={group.title} onClick={(e) => e.stopPropagation()}>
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
              <Poster art={art} title={group.title} category={group.category} />
            </div>
            <div className="detail-info">
              <div className="eyebrow"><span className="pf-bar" /> {CATEGORY_LABELS[group.category] || 'Contenido'}</div>
              <h2>{art?.title && art.title.length > group.title.length && art.title.toLowerCase().includes(group.title.toLowerCase()) ? art.title : group.title}</h2>
              <div className="detail-meta">
                {year ? <span>{year}</span> : null}
                {rating ? <span className="detail-rating"><Icon name="star" size={13} /> {rating}</span> : null}
                <span>{group.releases.length} {group.releases.length === 1 ? 'versión' : 'versiones'}</span>
                {art?.genres?.slice(0, 3).map((g) => <span key={g} className="badge ghost">{g}</span>)}
              </div>
              {art?.cast ? <p className="detail-cast">{art.cast}</p> : null}
              {loadingOverview ? (
                <div className="detail-overview-loading" aria-hidden="true">
                  <span className="skeleton-text" />
                  <span className="skeleton-text short" />
                </div>
              ) : art?.overview ? (
                <p className="detail-overview">{art.overview}</p>
              ) : null}
            </div>
          </div>
        </div>

        <div className="detail-releases">
          <div className="detail-releases-head">
            <h3>Versiones disponibles</h3>
            <span className="muted small">Elige una fuente para reproducir o descargar</span>
          </div>
          <ul className="release-list">
            {group.releases.map((r) => {
              const rec = downloadsByHash.get(r.infoHash)
              const status = rec ? downloadStatusInfo(rec.status) : null
              const isBusy = busy?.hash === r.infoHash
              const target = isBusy ? busy.target : null
              const progress = rec ? Math.round((rec.progress || 0) * 100) : 0
              const payload = { ...r, category: group.category }
              return (
                <li className="release-row" key={r.id}>
                  <div className="release-main">
                    <div className="release-name" title={r.name}>{r.name}</div>
                    <div className="release-meta">
                      <span><Icon name="hardDrive" size={13} /> {formatBytes(r.size)}</span>
                      <span className="seed"><Icon name="seed" size={13} /> {r.seeders}</span>
                      <span className="leech">↓ {r.leechers}</span>
                      <span>{providerLabel(r.provider)}</span>
                      <LangFlags codes={r.languages} />
                      {r.season ? <span>S{r.season}{r.episode ? `E${String(r.episode).padStart(2, '0')}` : ''}</span> : null}
                      {rec && (
                        <span className={`badge status-${status.tone}`}>
                          {rec.status === 'downloading' && <span className="badge-dot" />}
                          {status.label}
                        </span>
                      )}
                    </div>
                    {rec && !rec.completed && (
                      <div className="mini-progress"><span style={{ width: `${progress}%` }} /></div>
                    )}
                  </div>
                  <div className="release-actions">
                    <button className="btn btn-primary btn-sm" onClick={() => playOrAdd(payload, 'web')} disabled={isBusy} title="Reproducir en este dispositivo">
                      {target === 'web' ? <Spinner size={14} /> : <Icon name="play" size={14} />}
                      <span>{target === 'web' ? 'Preparando…' : 'Ver aquí'}</span>
                    </button>
                    <button className="btn btn-ghost btn-sm" onClick={() => playOrAdd(payload, 'tv')} disabled={isBusy} title="Enviar a la TV">
                      {target === 'tv' ? <Spinner size={14} /> : <Icon name="tv" size={14} />}
                      <span>TV</span>
                    </button>
                    <button className="icon-btn" onClick={() => playOrAdd(payload, 'local')} disabled={isBusy} title="Reproducir en el ordenador (mpv)" aria-label="Reproducir en el ordenador">
                      {target === 'local' ? <Spinner size={14} /> : <Icon name="monitor" size={16} />}
                    </button>
                    {rec ? (
                      <button className="btn btn-ghost btn-sm" onClick={() => { onClose(); navigate('descargas') }} title="Abrir en descargas">
                        <Icon name="download" size={14} />
                        <span className="hide-sm">Abrir</span>
                      </button>
                    ) : (
                      <button className="btn btn-ghost btn-sm" onClick={() => addOnly(payload)} disabled={isBusy} title="Añadir a descargas">
                        {target === 'add' ? <Spinner size={14} /> : <Icon name="download" size={14} />}
                        <span>Descargar</span>
                      </button>
                    )}
                    <button className="icon-btn" onClick={() => copyMagnet(r)} title="Copiar enlace magnet" aria-label="Copiar enlace magnet">
                      <Icon name="copy" size={15} />
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </div>
  )
}
