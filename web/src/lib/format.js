export function formatBytes (bytes, decimals = 1) {
  const n = Number(bytes)
  if (!Number.isFinite(n) || n <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024)))
  const value = n / 1024 ** i
  return `${value.toFixed(i === 0 ? 0 : decimals)} ${units[i]}`
}

export function formatSpeed (bytesPerSecond) {
  if (!bytesPerSecond || bytesPerSecond <= 0) return '0 B/s'
  return `${formatBytes(bytesPerSecond)}/s`
}

export function formatDuration (seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

export function formatEta (ms) {
  if (ms == null || !Number.isFinite(ms)) return '—'
  const sec = Math.max(0, Math.round(ms / 1000))
  if (sec < 60) return `${sec} s`
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  return `${h} h ${String(min % 60).padStart(2, '0')} min`
}

export function timeAgo (ts) {
  if (!ts) return ''
  const diff = Date.now() - ts
  if (diff < 60000) return 'hace un momento'
  const min = Math.floor(diff / 60000)
  if (min < 60) return `hace ${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `hace ${h} h`
  const d = Math.floor(h / 24)
  if (d < 30) return `hace ${d} d`
  const mo = Math.floor(d / 30)
  if (mo < 12) return `hace ${mo} mes${mo > 1 ? 'es' : ''}`
  return `hace ${Math.floor(mo / 12)} año${Math.floor(mo / 12) > 1 ? 's' : ''}`
}

export const CATEGORY_LABELS = {
  all: 'Todo',
  movie: 'Películas',
  tv: 'Series',
  anime: 'Anime',
  audio: 'Audio',
  other: 'Otros'
}

export const DOWNLOAD_STATUS = {
  metadata: { label: 'Obteniendo metadatos', tone: 'info' },
  downloading: { label: 'Descargando', tone: 'active' },
  searching: { label: 'Buscando pares', tone: 'info' },
  paused: { label: 'En pausa', tone: 'warn' },
  completed: { label: 'Completado', tone: 'ok' },
  error: { label: 'Error', tone: 'danger' },
  stopped: { label: 'Detenido', tone: 'muted' }
}

export const PLAYER_STATUS = {
  idle: { label: 'Sin reproducción', tone: 'muted' },
  loading: { label: 'Cargando', tone: 'info' },
  playing: { label: 'Reproduciendo', tone: 'ok' },
  paused: { label: 'En pausa', tone: 'warn' },
  stopped: { label: 'Detenido', tone: 'muted' },
  error: { label: 'Error', tone: 'danger' }
}

export function downloadStatusInfo (status) {
  return DOWNLOAD_STATUS[status] || { label: status || '—', tone: 'muted' }
}

export function playerStatusInfo (status) {
  return PLAYER_STATUS[status] || { label: status || '—', tone: 'muted' }
}

export function targetLabel (target, player) {
  if (target === 'local') return 'Este ordenador (mpv)'
  if (target === 'tv') return player?.tv?.name ? `TV · ${player.tv.name}` : 'Samsung TV'
  if (target === 'web') {
    if (player?.renderer?.connected) return `Navegador · ${player.renderer.name}`
    return player?.renderer?.name ? `Esperando a ${player.renderer.name}…` : 'Navegador'
  }
  return '—'
}

export function providerLabel (id) {
  const map = { apibay: 'TPB', 'torrents-csv': 'Torrents CSV', nyaa: 'Nyaa', manual: 'Magnet' }
  return map[id] || id
}
