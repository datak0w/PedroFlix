import { Icon } from '../lib/icons.jsx'
import { playerStatusInfo, targetLabel } from '../lib/format.js'

export function NowPlayingBar ({ player, command, navigate, hidden }) {
  if (hidden || !player.torrentId || player.status === 'idle' || player.status === 'stopped') return null
  const info = playerStatusInfo(player.status)
  const playing = !player.paused && player.status !== 'stopped' && player.status !== 'error'
  const pct = player.duration > 0 ? Math.min(100, (player.position / player.duration) * 100) : 0

  return (
    <div className="now-bar" role="region" aria-label="Reproducción actual">
      <div className="now-progress"><span style={{ width: `${pct}%` }} /></div>
      <button className="now-main" onClick={() => navigate('reproductor')} title="Abrir reproductor">
        <span className={`now-icon ${playing ? 'pulse' : ''}`}>
          <Icon name={player.target === 'tv' ? 'tv' : player.target === 'local' ? 'monitor' : 'play'} size={18} />
        </span>
        <span className="now-text">
          <strong>{player.title || player.fileName}</strong>
          <small><span className={`dot-tone ${info.tone}`} /> {info.label} · {targetLabel(player.target, player)}</small>
        </span>
      </button>
      <div className="now-actions">
        <button
          className="ctrl-btn primary sm"
          onClick={(e) => { e.stopPropagation(); command('toggle') }}
          aria-label={playing ? 'Pausar' : 'Reproducir'}
          title={playing ? 'Pausar' : 'Reproducir'}
        >
          <Icon name={playing ? 'pause' : 'play'} size={18} />
        </button>
        <button className="ctrl-btn sm" onClick={() => navigate('reproductor')} title="Abrir reproductor" aria-label="Abrir reproductor">
          <Icon name="expand" size={17} />
        </button>
      </div>
    </div>
  )
}
