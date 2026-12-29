import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon, Spinner } from '../lib/icons.jsx'

const CC_SIZES = [
  { id: 'sm', label: 'Pequeño' },
  { id: 'md', label: 'Mediano' },
  { id: 'lg', label: 'Grande' }
]

export function PlayerOptions ({
  player,
  onClose,
  onSelectAudio,
  onSelectSubtitle,
  onRetryTracks,
  audioBusy,
  subtitleBusy,
  ccSize,
  onCcSizeChange
}) {
  const [portalNode, setPortalNode] = useState(() => (typeof document !== 'undefined' ? (document.fullscreenElement || document.body) : null))

  useEffect(() => {
    const update = () => setPortalNode(document.fullscreenElement || document.body)
    update()
    document.addEventListener('fullscreenchange', update)
    document.addEventListener('webkitfullscreenchange', update)
    return () => {
      document.removeEventListener('fullscreenchange', update)
      document.removeEventListener('webkitfullscreenchange', update)
    }
  }, [])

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

  const audioTracks = player.audioTracks || []
  const subtitleTracks = player.subtitleTracks || []
  const defaultAudio = audioTracks.find((t) => t.default) || audioTracks[0] || null
  const selectedAudio = player.audioTrack ?? defaultAudio?.id ?? null
  const selectedSubtitle = player.subtitleTrack || 'off'
  const isTv = player.target === 'tv'
  const loading = !!player.tracksLoading
  const error = player.tracksError

  if (!portalNode) return null

  return createPortal(
    <div className="modal-backdrop options-backdrop" onClick={onClose}>
      <div className="options-modal" role="dialog" aria-modal="true" aria-label="Opciones de audio y subtítulos" onClick={(e) => e.stopPropagation()}>
        <div className="options-head">
          <div className="options-head-text">
            <div className="eyebrow"><span className="pf-bar" /> Opciones del reproductor</div>
            <h2>Audio y subtítulos</h2>
            <p className="options-file ellipsis" title={player.title || player.fileName}>{player.title || player.fileName}</p>
          </div>
          <button className="icon-btn options-close" onClick={onClose} aria-label="Cerrar">
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="options-body">
          {isTv && (
            <p className="options-note">
              <Icon name="tv" size={15} />
              <span>En la TV (DLNA) los subtítulos no están disponibles y cambiar de audio reinicia la reproducción mediante transcodificación.</span>
            </p>
          )}

          <section className="options-section">
            <div className="options-section-head">
              <span className="options-ico"><Icon name="volume" size={16} /></span>
              <div>
                <h3>Audio</h3>
                <p>
                  {loading
                    ? 'Analizando pistas…'
                    : audioTracks.length
                      ? `${audioTracks.length} pista${audioTracks.length > 1 ? 's' : ''} detectada${audioTracks.length > 1 ? 's' : ''}`
                      : 'Sin pistas detectadas'}
                </p>
              </div>
              {audioBusy && <Spinner size={16} />}
            </div>

            {audioTracks.length === 0 && loading && (
              <div className="options-loading"><Spinner size={16} /><span>Leyendo pistas del archivo…</span></div>
            )}
            {audioTracks.length === 0 && !loading && (
              <p className="options-empty">No se han detectado pistas de audio{error ? ' (no se pudo analizar el archivo)' : ''}.</p>
            )}

            {audioTracks.length > 0 && (
              <div className="opt-list" role="radiogroup" aria-label="Pista de audio">
                {audioTracks.map((t) => {
                  const active = selectedAudio === t.id
                  const desc = [t.codec ? String(t.codec).toUpperCase() : '', t.channelLabel].filter(Boolean).join(' · ')
                  return (
                    <button
                      key={t.id}
                      type="button"
                      className={`opt-row ${active ? 'active' : ''}`}
                      role="radio"
                      aria-checked={active}
                      disabled={audioBusy}
                      onClick={() => { if (!active) onSelectAudio(t.id) }}
                    >
                      <span className="opt-radio">{active && <span />}</span>
                      <span className="opt-main">
                        <span className="opt-title">
                          {t.languageLabel || 'Idioma desconocido'}
                          {t.default && <span className="opt-tag">Predeterminada</span>}
                          {t.title && <span className="opt-extra">· {t.title}</span>}
                        </span>
                        <span className="opt-desc">{desc || 'Pista de audio'}</span>
                      </span>
                      {active && <Icon name="check" size={16} />}
                    </button>
                  )
                })}
              </div>
            )}

            {audioTracks.length > 1 && !isTv && player.target !== 'local' && (
              <p className="options-note small">
                <Icon name="info" size={13} />
                <span>Cambiar de audio en el navegador usa transcodificación y reinicia la reproducción desde el principio.</span>
              </p>
            )}
          </section>

          <section className="options-section">
            <div className="options-section-head">
              <span className="options-ico"><Icon name="subtitles" size={16} /></span>
              <div>
                <h3>Subtítulos</h3>
                <p>{subtitleTracks.length ? `${subtitleTracks.length} disponible${subtitleTracks.length === 1 ? '' : 's'}` : 'No se encontraron subtítulos'}</p>
              </div>
              {subtitleBusy && <Spinner size={16} />}
            </div>

            <div className="opt-list" role="radiogroup" aria-label="Subtítulos">
              <button
                type="button"
                className={`opt-row ${selectedSubtitle === 'off' ? 'active' : ''}`}
                role="radio"
                aria-checked={selectedSubtitle === 'off'}
                disabled={subtitleBusy || isTv}
                onClick={() => { if (selectedSubtitle !== 'off') onSelectSubtitle('off') }}
              >
                <span className="opt-radio">{selectedSubtitle === 'off' && <span />}</span>
                <span className="opt-main">
                  <span className="opt-title">Desactivados</span>
                  <span className="opt-desc">Sin subtítulos</span>
                </span>
                {selectedSubtitle === 'off' && <Icon name="check" size={16} />}
              </button>

              {subtitleTracks.map((t) => {
                const active = selectedSubtitle === t.id
                const disabled = subtitleBusy || isTv || !t.textBased
                const descParts = []
                if (t.kind === 'external') {
                  descParts.push(t.title || t.label || 'Archivo externo')
                } else {
                  if (t.codec) descParts.push(String(t.codec).toUpperCase())
                  if (t.title) descParts.push(t.title)
                  if (t.default) descParts.push('predeterminado')
                  if (!t.textBased) descParts.push('imagen, no disponible en navegador')
                }
                return (
                  <button
                    key={t.id}
                    type="button"
                    className={`opt-row ${active ? 'active' : ''} ${!t.textBased ? 'is-disabled' : ''}`}
                    role="radio"
                    aria-checked={active}
                    disabled={disabled}
                    onClick={() => { if (!active && t.textBased) onSelectSubtitle(t.id) }}
                    title={t.title || t.label}
                  >
                    <span className="opt-radio">{active && <span />}</span>
                    <span className="opt-main">
                      <span className="opt-title">
                        {t.languageLabel || 'Subtítulos'}
                        {t.forced && <span className="opt-tag">Forzados</span>}
                        {t.kind === 'external' && <span className="opt-tag soft">Archivo</span>}
                        {t.kind === 'embedded' && <span className="opt-tag soft">Incrustado</span>}
                      </span>
                      <span className="opt-desc">{descParts.filter(Boolean).join(' · ') || 'Subtítulos'}</span>
                    </span>
                    {active && <Icon name="check" size={16} />}
                  </button>
                )
              })}
            </div>

            {isTv && (
              <p className="options-note">
                <Icon name="info" size={14} />
                <span>Los subtítulos no están disponibles al reproducir en la TV. Puedes activarlos en este dispositivo o en el PC (mpv).</span>
              </p>
            )}

            {!isTv && subtitleTracks.length > 0 && (
              <div className="options-cc-size">
                <span>Tamaño de subtítulos</span>
                <div className="seg-control">
                  {CC_SIZES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className={ccSize === s.id ? 'active' : ''}
                      onClick={() => onCcSizeChange(s.id)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {loading && (
            <div className="options-loading"><Spinner size={16} /><span>Analizando pistas de audio y subtítulos…</span></div>
          )}

          {error && (
            <div className="options-error">
              <Icon name="alert" size={15} />
              <span>{error}</span>
              <button className="btn btn-ghost btn-xs" onClick={onRetryTracks}>Reintentar</button>
            </div>
          )}

          {!loading && !error && audioTracks.length === 1 && subtitleTracks.length === 0 && (
            <p className="options-note">
              <Icon name="info" size={14} />
              <span>Este archivo solo tiene una pista de audio y no incluye subtítulos.</span>
            </p>
          )}
        </div>
      </div>
    </div>,
    portalNode
  )
}
