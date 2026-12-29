import { useState } from 'react'
import { Icon } from '../lib/icons.jsx'
import { formatDuration } from '../lib/format.js'

export function Controls ({ player, command, showHls = true, isRenderer = false, onFullscreen = null, onOpenOptions = null }) {
  const [drag, setDrag] = useState(null)
  const duration = Number(player.duration) || 0
  const livePos = Math.max(0, Math.min(duration || Number.MAX_SAFE_INTEGER, Number(player.position) || 0))
  const pos = drag != null ? drag : livePos
  const playing = !player.paused && player.status !== 'stopped' && player.status !== 'error'
  const disabledSeek = !player.torrentId || duration <= 0

  const commitSeek = () => {
    if (drag == null) return
    const value = drag
    setDrag(null)
    command('seek', { position: value })
  }

  return (
    <div className="controls">
      <div className="seek-row">
        <span className="time">{formatDuration(pos)}{duration > 0 ? ` / ${formatDuration(duration)}` : ''}</span>
        <input
          className="range seek"
          type="range"
          min="0"
          max={duration > 0 ? duration : 1}
          step="0.1"
          value={duration > 0 ? Math.min(duration, pos) : 0}
          style={{ '--pct': `${duration > 0 ? Math.min(100, (pos / duration) * 100) : 0}%` }}
          disabled={disabledSeek}
          onChange={(e) => setDrag(Number(e.target.value))}
          onPointerUp={commitSeek}
          onPointerCancel={() => setDrag(null)}
          onKeyUp={(e) => {
            if (['ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown'].includes(e.key)) commitSeek()
          }}
          aria-label="Posición de reproducción"
        />
      </div>
      <div className="controls-row">
        <div className="controls-group">
          <button className="ctrl-btn" onClick={() => command('seekBy', { delta: -10 })} disabled={disabledSeek} title="Retroceder 10 s" aria-label="Retroceder 10 segundos">
            <Icon name="rewind" size={18} />
          </button>
          <button className="ctrl-btn primary" onClick={() => command('toggle')} title={playing ? 'Pausar' : 'Reproducir'} aria-label={playing ? 'Pausar' : 'Reproducir'}>
            <Icon name={playing ? 'pause' : 'play'} size={22} />
          </button>
          <button className="ctrl-btn" onClick={() => command('seekBy', { delta: 10 })} disabled={disabledSeek} title="Avanzar 10 s" aria-label="Avanzar 10 segundos">
            <Icon name="fastForward" size={18} />
          </button>
        </div>
        <div className="controls-group grow">
          <button className="ctrl-btn" onClick={() => command('mute', { muted: !player.muted })} title={player.muted ? 'Activar sonido' : 'Silenciar'} aria-label="Silenciar">
            <Icon name={player.muted || Number(player.volume) === 0 ? 'mute' : 'volume'} size={18} />
          </button>
          <input
            className="range volume"
            type="range"
            min="0"
            max="100"
            step="1"
            value={Math.round(Number(player.volume) || 0)}
            style={{ '--pct': `${Math.max(0, Math.min(100, Number(player.volume) || 0))}%` }}
            onChange={(e) => command('volume', { value: Number(e.target.value) })}
            aria-label="Volumen"
          />
          {showHls && player.target !== 'local' && (
            <button
              className={`pill-toggle ${player.useHls ? 'active' : ''}`}
              onClick={() => command('setUseHls', { useHls: !player.useHls })}
              title="Transcodificar en directo con ffmpeg (para códecs no compatibles con el navegador o la TV)"
            >
              HLS
            </button>
          )}
          {onOpenOptions && (
            <button
              className={`ctrl-btn ${player.subtitleTrack && player.subtitleTrack !== 'off' ? 'opt-active' : ''}`}
              onClick={onOpenOptions}
              title="Opciones de audio y subtítulos"
              aria-label="Opciones de audio y subtítulos"
            >
              <Icon name="sliders" size={17} />
            </button>
          )}
          <button className="ctrl-btn" onClick={() => command('stop')} title="Detener" aria-label="Detener">
            <Icon name="stop" size={16} />
          </button>
          {isRenderer && onFullscreen && (
            <button className="ctrl-btn" onClick={onFullscreen} title="Pantalla completa" aria-label="Pantalla completa">
              <Icon name="expand" size={18} />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
