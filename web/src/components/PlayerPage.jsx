import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Hls from 'hls.js'
import { Icon, Spinner, Logo } from '../lib/icons.jsx'
import { Controls } from './Controls.jsx'
import { playerStatusInfo, targetLabel } from '../lib/format.js'
import { useArtwork } from '../lib/artwork.js'
import { Poster } from './Poster.jsx'
import { PrePlayIntro } from './PrePlayIntro.jsx'
import { PlayerOptions } from './PlayerOptions.jsx'

const clampNum = (v, min, max) => Math.max(min, Math.min(max, Number(v) || 0))

function TargetSwitch ({ player, busy, onSelect, deviceId }) {
  const items = [
    { id: 'web', label: 'Este dispositivo', short: 'Aquí', icon: 'play' },
    { id: 'local', label: 'Ordenador · mpv', short: 'PC', icon: 'monitor' },
    { id: 'tv', label: 'Samsung TV', short: 'TV', icon: 'tv' }
  ]
  const localActive = player.target === 'web'
    ? (!!player.renderer && player.renderer.deviceId === deviceId)
    : player.target === null
  return (
    <div className="target-switch" role="group" aria-label="Reproducir en">
      {items.map((it) => {
        const active = it.id === 'web' ? localActive : player.target === it.id
        return (
        <button
          key={it.id}
          className={`target-btn ${active ? 'active' : ''}`}
          onClick={() => onSelect(it.id)}
          disabled={!!busy || active}
          title={it.label}
        >
          {busy === it.id ? <Spinner size={15} /> : <Icon name={it.icon} size={15} />}
          <span className="target-full">{it.label}</span>
          <span className="target-short">{it.short}</span>
        </button>
        )
      })}
    </div>
  )
}

export function PlayerPage ({ active, player, downloads = [], socket, device, addToast, play, command, navigate, connected, settings }) {
  const videoRef = useRef(null)
  const stageRef = useRef(null)
  const hlsRef = useRef(null)
  const loadedKeyRef = useRef(null)
  const mediaReadyRef = useRef(false)
  const claimedSocketRef = useRef(null)
  const ignoreReportsUntilRef = useRef(0)
  const introActiveRef = useRef(false)
  const introHoldRef = useRef(false)
  const introShownMediaRef = useRef(null)
  const pendingSeekRef = useRef(null)
  const pendingSeekUntilRef = useRef(0)
  const subtitleElRef = useRef(null)
  const subtitleBlobRef = useRef(null)
  const subtitleSeqRef = useRef(0)
  const playerRef = useRef(player)
  const isRendererRef = useRef(false)
  playerRef.current = player

  const [mediaReady, setMediaReady] = useState(false)
  const [needsGesture, setNeedsGesture] = useState(false)
  const [mediaError, setMediaError] = useState(null)
  const [claimError, setClaimError] = useState(null)
  const [busyTarget, setBusyTarget] = useState(null)
  const [introData, setIntroData] = useState(null)
  const [subtitleText, setSubtitleText] = useState('')
  const [optionsOpen, setOptionsOpen] = useState(false)
  const [audioBusy, setAudioBusy] = useState(false)
  const [subtitleBusy, setSubtitleBusy] = useState(false)
  const [ccSize, setCcSize] = useState(() => {
    try {
      const v = localStorage.getItem('pedroflix:ccSize')
      return ['sm', 'md', 'lg'].includes(v) ? v : 'md'
    } catch {
      return 'md'
    }
  })

  const isWeb = player.target === 'web'
  const isRenderer = isWeb && !!player.renderer && player.renderer.deviceId === device.id && !!player.torrentId
  isRendererRef.current = isRenderer
  const isIdle = !player.torrentId || player.target === null || player.status === 'idle'
  const currentRec = useMemo(() => downloads.find((d) => d.id === player.torrentId) || null, [downloads, player.torrentId])
  const art = useArtwork({
    name: currentRec?.name || player.title || undefined,
    category: currentRec?.category || 'movie',
    enabled: !!player.torrentId && !isIdle
  })

  useEffect(() => {
    if (isIdle) setOptionsOpen(false)
  }, [isIdle])

  useEffect(() => {
    const size = settings?.ccSize
    if (size && ['sm', 'md', 'lg'].includes(size)) {
      setCcSize(size)
      try { localStorage.setItem('pedroflix:ccSize', size) } catch {}
    }
  }, [settings?.ccSize])

  const changeCcSize = useCallback((size) => {
    if (!['sm', 'md', 'lg'].includes(size)) return
    setCcSize(size)
    try { localStorage.setItem('pedroflix:ccSize', size) } catch {}
  }, [])

  const reportState = useCallback(() => {
    const video = videoRef.current
    if (!video || !isRendererRef.current) return
    if (claimedSocketRef.current !== socket.id) return
    if (introActiveRef.current) return
    if (Date.now() < ignoreReportsUntilRef.current) return
    if (!mediaReadyRef.current && !video.error) return
    const duration = Number.isFinite(video.duration) ? video.duration : 0
    let position = Number.isFinite(video.currentTime) ? video.currentTime : 0
    const target = pendingSeekRef.current
    if (target != null) {
      if (Math.abs(position - target) <= 2) {
        pendingSeekRef.current = null
      } else if (Date.now() < pendingSeekUntilRef.current) {
        return
      } else {
        pendingSeekRef.current = null
      }
    }
    const ended = video.ended || (duration > 0 && position >= duration - 0.15 && video.paused)
    let status = 'playing'
    if (video.error) status = 'error'
    else if (video.paused) status = ended ? 'stopped' : 'paused'
    else if (video.readyState < 3 || video.seeking) status = 'loading'
    socket.emit('player:state', {
      position,
      duration,
      paused: video.paused,
      volume: Math.round((video.volume || 0) * 100),
      muted: !!video.muted,
      status
    })
  }, [socket])

  const attemptPlay = useCallback(() => {
    const video = videoRef.current
    if (!video || introHoldRef.current) return
    try {
      const p = video.play()
      if (p && typeof p.catch === 'function') {
        p.catch((err) => {
          if (err?.name === 'NotAllowedError') {
            setNeedsGesture(true)
          }
        })
      }
    } catch {
      setNeedsGesture(true)
    }
  }, [])

  const releaseMedia = useCallback(() => {
    if (hlsRef.current) {
      try { hlsRef.current.destroy() } catch {}
      hlsRef.current = null
    }
    loadedKeyRef.current = null
    mediaReadyRef.current = false
    introActiveRef.current = false
    introHoldRef.current = false
    introShownMediaRef.current = null
    ignoreReportsUntilRef.current = 0
    setIntroData(null)
    setMediaReady(false)
    setNeedsGesture(false)
    setMediaError(null)
    const video = videoRef.current
    if (video) {
      try { video.pause() } catch {}
      try { video.removeAttribute('src'); video.load() } catch {}
    }
  }, [])

  const loadMedia = useCallback((key) => {
    const video = videoRef.current
    const p = playerRef.current
    if (!video || !p.mediaUrl) return
    if (hlsRef.current) {
      try { hlsRef.current.destroy() } catch {}
      hlsRef.current = null
    }
    loadedKeyRef.current = key
    mediaReadyRef.current = false
    setMediaError(null)
    setNeedsGesture(false)
    setMediaReady(false)
    try {
      video.volume = clampNum((Number(p.volume) || 0) / 100, 0, 1)
      video.muted = !!p.muted
    } catch {}

    const mediaId = `${p.torrentId}:${p.fileIndex}`
    const reducedMotion = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const wantsPlay = !p.paused && p.status !== 'stopped' && p.status !== 'error'
    const shouldIntro = wantsPlay && (Number(p.position) || 0) < 3 && introShownMediaRef.current !== mediaId && !reducedMotion
    if (shouldIntro) {
      introShownMediaRef.current = mediaId
      introActiveRef.current = true
      introHoldRef.current = true
      setIntroData({ id: `${mediaId}:${Date.now()}`, muted: !!p.muted, volume: Number(p.volume) || 100 })
    }

    const useHls = !!p.useHls
    let url = useHls ? p.hlsUrl : p.mediaUrl
    if (useHls && p.audioTrack != null && url) {
      url = url.replace(/\/index\.m3u8$/, `/a/${encodeURIComponent(p.audioTrack)}/index.m3u8`)
    }
    if (!url) return

    if (useHls && Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true, backBufferLength: 60 })
      hlsRef.current = hls
      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (!data?.fatal) return
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          try { hls.recoverMediaError(); return } catch {}
        }
        const code = data.response?.code
        const message = code === 500
          ? 'La transcodificación falló. Comprueba que ffmpeg está instalado en el ordenador o inténtalo sin HLS.'
          : 'No se pudo reproducir el vídeo con transcodificación (HLS). Prueba a desactivar HLS.'
        setMediaError(message)
      })
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        const cur = playerRef.current
        if (loadedKeyRef.current === key && !cur.paused && cur.status !== 'stopped' && !introHoldRef.current) attemptPlay()
      })
      hls.loadSource(url)
      hls.attachMedia(video)
    } else {
      video.src = url
      video.load()
    }
  }, [attemptPlay])

  const handleLoadedMetadata = useCallback(() => {
    const video = videoRef.current
    const p = playerRef.current
    if (!video || !isRendererRef.current || !loadedKeyRef.current) return
    mediaReadyRef.current = true
    setMediaReady(true)
    const pos = Number(p.position) || 0
    if (pos > 0.5 && Number.isFinite(video.duration) && pos < video.duration - 1 && Math.abs(video.currentTime - pos) > 1.5) {
      pendingSeekRef.current = pos
      pendingSeekUntilRef.current = Date.now() + 5000
      try { video.currentTime = pos } catch { pendingSeekRef.current = null }
    }
    if (!p.paused && p.status !== 'stopped' && !introHoldRef.current) attemptPlay()
  }, [attemptPlay])

  const finishIntro = useCallback(() => {
    setIntroData(null)
    introActiveRef.current = false
    introHoldRef.current = false
    ignoreReportsUntilRef.current = 0
    const p = playerRef.current
    if (!p.paused && p.status !== 'stopped' && p.status !== 'error') attemptPlay()
    setTimeout(() => reportState(), 90)
  }, [attemptPlay, reportState])

  const cancelIntro = useCallback(() => {
    if (!introActiveRef.current && !introHoldRef.current) return
    introActiveRef.current = false
    introHoldRef.current = false
    setIntroData(null)
  }, [])

  const startPlayback = useCallback(() => {
    setNeedsGesture(false)
    const video = videoRef.current
    if (!video) return
    try {
      const p = video.play()
      if (p && typeof p.then === 'function') {
        p.then(() => {
          ignoreReportsUntilRef.current = 0
          reportState()
        }).catch((err) => {
          if (err?.name === 'NotAllowedError') setNeedsGesture(true)
        })
      }
    } catch {
      setNeedsGesture(true)
    }
  }, [reportState])

  const handleDuration = useCallback(() => reportState(), [reportState])

  const handlePlaying = useCallback(() => {
    mediaReadyRef.current = true
    setMediaReady(true)
    setNeedsGesture(false)
    setMediaError(null)
    if (!pendingSeekRef.current) ignoreReportsUntilRef.current = 0
    reportState()
  }, [reportState])

  const handleVideoError = useCallback(() => {
    const video = videoRef.current
    if (!video || !video.error || !loadedKeyRef.current || !isRendererRef.current) return
    const code = video.error.code
    setMediaError(
      code === 4
        ? 'El navegador no puede reproducir este archivo. Prueba a activar la transcodificación (HLS).'
        : 'No se pudo cargar el vídeo. Comprueba la conexión y vuelve a intentarlo.'
    )
    reportState()
  }, [reportState])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    const seq = ++subtitleSeqRef.current
    let cueTimer = null
    let activeTrack = null
    let onCueChange = null
    const clearTrack = () => {
      if (cueTimer) { clearInterval(cueTimer); cueTimer = null }
      if (activeTrack && onCueChange) {
        try { activeTrack.removeEventListener('cuechange', onCueChange) } catch {}
      }
      activeTrack = null
      onCueChange = null
      if (subtitleElRef.current) {
        try { subtitleElRef.current.remove() } catch {}
        subtitleElRef.current = null
      }
      if (subtitleBlobRef.current) {
        try { URL.revokeObjectURL(subtitleBlobRef.current) } catch {}
        subtitleBlobRef.current = null
      }
      setSubtitleText('')
    }
    clearTrack()
    const subId = player.subtitleTrack
    if (!isRenderer || !subId || subId === 'off' || !player.torrentId) return clearTrack
    let url = ''
    if (subId.startsWith('external:')) {
      url = `/api/subtitles/${player.torrentId}/external/${subId.slice('external:'.length)}`
    } else if (subId.startsWith('embedded:')) {
      url = `/api/subtitles/${player.torrentId}/embedded/${player.fileIndex}/${subId.slice('embedded:'.length)}`
    } else {
      return clearTrack
    }
    let cancelled = false

    const readCues = () => {
      try {
        const track = activeTrack
        const cues = track?.activeCues
        let text = ''
        if (cues && cues.length) {
          text = [...cues]
            .map((c) => String(c.text || '').replace(/<[^>]+>/g, '').replace(/\{\\[^}]*\}/g, '').trim())
            .filter(Boolean)
            .join('\n')
        }
        setSubtitleText((prev) => (prev === text ? prev : text))
      } catch {}
    }

    ;(async () => {
      try {
        const res = await fetch(url)
        const text = await res.text()
        if (cancelled || seq !== subtitleSeqRef.current || !isRendererRef.current) return
        if (!res.ok) {
          let msg = 'No se pudieron cargar los subtítulos'
          try { msg = JSON.parse(text).error || msg } catch {}
          throw new Error(msg)
        }
        const trackMeta = (playerRef.current.subtitleTracks || []).find((t) => t.id === subId)
        const label = trackMeta?.languageLabel || 'Subtítulos'
        const lang = (trackMeta?.language || 'und').slice(0, 3)
        const blobUrl = URL.createObjectURL(new Blob([text], { type: 'text/vtt' }))
        subtitleBlobRef.current = blobUrl
        const el = document.createElement('track')
        el.kind = 'subtitles'
        el.label = label
        el.srclang = lang
        el.default = false
        el.src = blobUrl
        const activate = () => {
          const track = el.track
          if (!track) return
          activeTrack = track
          try { track.mode = 'hidden' } catch {}
          if (!onCueChange) {
            onCueChange = () => readCues()
            try { track.addEventListener('cuechange', onCueChange) } catch {}
          }
          readCues()
          if (!cueTimer) cueTimer = setInterval(readCues, 250)
        }
        el.addEventListener('load', activate)
        video.appendChild(el)
        subtitleElRef.current = el
        activate()
        setTimeout(activate, 150)
      } catch (err) {
        if (cancelled || seq !== subtitleSeqRef.current) return
        addToast(err.message || 'No se pudieron cargar los subtítulos', 'error', 6500)
        command('setSubtitle', { trackId: 'off' })
      }
    })()

    return () => {
      cancelled = true
      clearTrack()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRenderer, player.subtitleTrack, player.torrentId, player.fileIndex, player.useHls, player.audioTrack, addToast, command])

  const claimRenderer = useCallback(() => {
    socket.emit('player:claim', {}, (res) => {
      if (res?.ok) {
        claimedSocketRef.current = socket.id
        setClaimError(null)
        setTimeout(() => reportState(), 60)
      } else {
        setClaimError(res?.error || 'No se pudo activar este reproductor')
      }
    })
  }, [socket, reportState])

  useEffect(() => {
    if (!isWeb || !player.mediaUrl || !player.renderer) return
    if (player.renderer.deviceId !== device.id) return
    if (player.renderer.connected && claimedSocketRef.current === socket.id) return
    if (!connected) return
    claimRenderer()
  }, [isWeb, player.mediaUrl, player.renderer?.deviceId, player.renderer?.connected, player.torrentId, player.fileIndex, player.useHls, device.id, socket, connected, claimRenderer])

  useEffect(() => {
    if (!isRenderer) {
      if (loadedKeyRef.current) releaseMedia()
      return
    }
    if (!player.mediaUrl) return
    const key = `${player.torrentId}:${player.fileIndex}:${player.useHls ? 'hls' : 'direct'}:${player.useHls ? (player.audioTrack || '') : ''}`
    if (loadedKeyRef.current === key) return
    loadMedia(key)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRenderer, player.mediaUrl, player.torrentId, player.fileIndex, player.useHls, player.audioTrack, loadMedia, releaseMedia])

  useEffect(() => {
    const handler = (cmd) => {
      if (!cmd?.type) return
      if (cmd.type === 'release') {
        claimedSocketRef.current = null
        releaseMedia()
        return
      }
      if (cmd.type === 'stop') cancelIntro()
      const video = videoRef.current
      if (!video) return
      ignoreReportsUntilRef.current = Date.now() + 450
      switch (cmd.type) {
        case 'pause':
          try { video.pause() } catch {}
          break
        case 'play':
          if (cmd.restart || video.ended || (Number.isFinite(video.duration) && video.duration > 0 && video.currentTime >= video.duration - 0.25)) {
            try { video.currentTime = 0 } catch {}
          }
          attemptPlay()
          break
        case 'stop':
          try { video.pause() } catch {}
          break
        case 'seek': {
          const max = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : Number.MAX_SAFE_INTEGER
          try { video.currentTime = clampNum(cmd.position, 0, max) } catch {}
          break
        }
        case 'volume':
          try { video.volume = clampNum((Number(cmd.volume) || 0) / 100, 0, 1) } catch {}
          break
        case 'mute':
          try { video.muted = !!cmd.muted } catch {}
          break
        default:
          break
      }
      setTimeout(() => {
        ignoreReportsUntilRef.current = 0
        reportState()
      }, 500)
    }
    socket.on('player:command', handler)
    return () => socket.off('player:command', handler)
  }, [socket, releaseMedia, attemptPlay, reportState, cancelIntro])

  useEffect(() => {
    const video = videoRef.current
    if (!video || !isRenderer || !mediaReady) return
    if (introActiveRef.current || introHoldRef.current) return
    if (Date.now() < ignoreReportsUntilRef.current) return
    if (player.status === 'stopped') {
      if (!video.paused) {
        try { video.pause() } catch {}
      }
      return
    }
    if (player.paused && !video.paused) {
      try { video.pause() } catch {}
    } else if (!player.paused && video.paused && !needsGesture && player.status !== 'error') {
      attemptPlay()
    }
  }, [player.paused, player.status, isRenderer, mediaReady, needsGesture, attemptPlay])

  useEffect(() => {
    const video = videoRef.current
    if (!video || !isRenderer) return
    const vol = clampNum((Number(player.volume) || 0) / 100, 0, 1)
    if (Math.abs(video.volume - vol) > 0.005) {
      try { video.volume = vol } catch {}
    }
    if (video.muted !== !!player.muted) {
      try { video.muted = !!player.muted } catch {}
    }
  }, [player.volume, player.muted, isRenderer])

  useEffect(() => {
    if (!isRenderer) return
    const id = setInterval(() => reportState(), 500)
    return () => clearInterval(id)
  }, [isRenderer, reportState])

  const toggleFullscreen = useCallback(() => {
    const el = stageRef.current
    const video = videoRef.current
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {})
      return
    }
    if (el?.requestFullscreen) {
      el.requestFullscreen().catch(() => {})
    } else if (video?.webkitEnterFullscreen) {
      video.webkitEnterFullscreen()
    }
  }, [])

  const retryMedia = useCallback(() => {
    setMediaError(null)
    setNeedsGesture(false)
    const p = playerRef.current
    const key = `${p.torrentId}:${p.fileIndex}:${p.useHls ? 'hls' : 'direct'}`
    loadedKeyRef.current = null
    loadMedia(key)
  }, [loadMedia])

  const switchTarget = async (target, force = false) => {
    if (!player.torrentId) return
    if (target === player.target && !force) return
    setBusyTarget(target)
    try {
      const res = await play({
        torrentId: player.torrentId,
        fileIndex: player.fileIndex,
        target,
        useHls: target === 'local' ? false : !!player.useHls
      })
      if (res?.ok) {
        addToast(
          target === 'web' ? 'Reproduciendo en este dispositivo' : target === 'tv' ? 'Enviado a la Samsung TV' : 'Reproduciendo en el ordenador',
          'success'
        )
      }
    } finally {
      setBusyTarget(null)
    }
  }

  useEffect(() => {
    if (!active) return
    const onKey = (e) => {
      const tag = (e.target?.tagName || '').toUpperCase()
      if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(tag) || e.target?.isContentEditable) return
      const p = playerRef.current
      if (!p.torrentId) return
      if (e.code === 'Space' || e.key === 'k' || e.key === 'K') {
        e.preventDefault()
        command('toggle')
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        command('seekBy', { delta: -10 })
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        command('seekBy', { delta: 10 })
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        command('volume', { value: Math.min(100, (Number(p.volume) || 0) + 5) })
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        command('volume', { value: Math.max(0, (Number(p.volume) || 0) - 5) })
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen()
      } else if (e.key === 'm' || e.key === 'M') {
        command('mute', { muted: !p.muted })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, command, toggleFullscreen])

  useEffect(() => () => {
    if (hlsRef.current) {
      try { hlsRef.current.destroy() } catch {}
    }
  }, [])

  const selectAudio = async (trackId) => {
    const p = playerRef.current
    const tracks = p.audioTracks || []
    const defaultTrack = tracks.find((t) => t.default) || tracks[0]
    const next = (!trackId || trackId === defaultTrack?.id) ? null : String(trackId)
    if (next === (p.audioTrack ?? null)) return
    const willReload = p.target !== 'local' && (p.useHls || next !== null)
    setAudioBusy(true)
    try {
      const res = await command('setAudio', { trackId })
      if (res?.ok) {
        addToast(
          willReload ? 'Pista de audio cambiada · reiniciando reproducción…' : 'Pista de audio cambiada',
          willReload ? 'info' : 'success',
          willReload ? 3500 : 2500
        )
      }
    } finally {
      setAudioBusy(false)
    }
  }

  const selectSubtitle = async (trackId) => {
    setSubtitleBusy(true)
    try {
      await command('setSubtitle', { trackId })
    } finally {
      setSubtitleBusy(false)
    }
  }

  const retryTracks = () => {
    command('reloadTracks')
  }

  if (isIdle) {
    return (
      <div className="page player-page">
        <div className="empty-player">
          <Logo />
          <div className="orb"><Icon name="play" size={34} /></div>
          <h1>Nada en reproducción</h1>
          <p>Elige una película o episodio en <strong>Descargas</strong> y decide dónde verlo: este dispositivo, el ordenador o la Samsung TV. También puedes cambiar de pantalla en cualquier momento.</p>
          <div className="empty-actions">
            <button className="btn btn-primary" onClick={() => navigate('descargas')}>
              <Icon name="download" size={17} />
              <span>Ir a descargas</span>
            </button>
            <button className="btn btn-ghost" onClick={() => navigate('buscar')}>
              <Icon name="search" size={17} />
              <span>Buscar torrents</span>
            </button>
          </div>
        </div>
      </div>
    )
  }

  const statusInfo = playerStatusInfo(player.status)
  const whereText = targetLabel(player.target, player)
  const targetIcon = player.target === 'tv' ? 'tv' : player.target === 'local' ? 'monitor' : 'play'
  const playing = !player.paused && player.status !== 'stopped' && player.status !== 'error'

  return (
    <div className="page player-page">
      <header className="page-head player-head">
        <div className="player-title-wrap">
          <div className="eyebrow"><Icon name="play" size={12} /> Reproductor</div>
          <h1 className="player-title">{player.title || 'Reproduciendo'}</h1>
          <div className="player-sub">
            <span className={`badge status-${statusInfo.tone}`}>
              {player.status === 'playing' && <span className="badge-dot" />}
              {statusInfo.label}
            </span>
            <span className="player-where"><Icon name={targetIcon} size={14} /> {whereText}</span>
            {player.fileName && player.fileName !== player.title && (
              <span className="player-file ellipsis" title={player.fileName}>{player.fileName}</span>
            )}
          </div>
        </div>
        <TargetSwitch player={player} busy={busyTarget} onSelect={(t) => switchTarget(t)} deviceId={device.id} />
      </header>

      {isRenderer ? (
        <>
          <div className={`stage ${playing ? 'is-playing' : ''}`} ref={stageRef}>
            <video
              ref={videoRef}
              className="video"
              playsInline
              preload="auto"
              onClick={() => {
                if (needsGesture) startPlayback()
                else if (mediaReady && !mediaError) command('toggle')
              }}
              onLoadedMetadata={handleLoadedMetadata}
              onDurationChange={handleDuration}
              onPlay={handleDuration}
              onPause={handleDuration}
              onPlaying={handlePlaying}
              onEnded={handleDuration}
              onWaiting={handleDuration}
              onSeeking={handleDuration}
              onSeeked={handleDuration}
              onError={handleVideoError}
            />

            {subtitleText && !introData && (
              <div className={`subtitle-overlay cc-${ccSize}`} aria-live="off">
                {subtitleText.split('\n').map((line, i) => (
                  <span key={i}>{line || '\u00a0'}</span>
                ))}
              </div>
            )}

            {claimError && (
              <div className="stage-overlay error">
                <Icon name="alert" size={30} />
                <p>{claimError}</p>
                <div className="overlay-actions">
                  <button className="btn btn-primary btn-sm" onClick={claimRenderer}>
                    <Icon name="refresh" size={15} />
                    <span>Reintentar</span>
                  </button>
                </div>
              </div>
            )}

            {!claimError && mediaError && (
              <div className="stage-overlay error">
                <Icon name="alert" size={30} />
                <p>{mediaError}</p>
                <div className="overlay-actions">
                  <button className="btn btn-primary btn-sm" onClick={retryMedia}>
                    <Icon name="refresh" size={15} />
                    <span>Reintentar</span>
                  </button>
                  {player.useHls ? (
                    <button className="btn btn-ghost btn-sm" onClick={() => command('setUseHls', { useHls: false })}>
                      Reproducir sin HLS
                    </button>
                  ) : (
                    <button className="btn btn-ghost btn-sm" onClick={() => command('setUseHls', { useHls: true })}>
                      Probar con transcodificación
                    </button>
                  )}
                </div>
              </div>
            )}

            {!claimError && !mediaError && needsGesture && (
              <div className="stage-overlay gesture" onClick={startPlayback} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') startPlayback() }}>
                <span className="big-play"><Icon name="play" size={34} /></span>
                <p>Toca para reproducir</p>
              </div>
            )}

            {!claimError && !mediaError && !needsGesture && (
              <>
                {(!mediaReady || (!player.paused && player.status === 'loading')) && (
                  <div className="stage-overlay loading">
                    <Spinner size={34} />
                    <p>{player.useHls ? 'Transcodificando en directo…' : 'Cargando vídeo…'}</p>
                  </div>
                )}
                {mediaReady && (player.paused || player.status === 'stopped') && (
                  <button className="center-play" onClick={() => command('toggle')} aria-label="Reproducir">
                    <Icon name="play" size={34} />
                  </button>
                )}
              </>
            )}

            <div className="stage-controls">
              <Controls player={player} command={command} isRenderer onFullscreen={toggleFullscreen} onOpenOptions={() => setOptionsOpen(true)} showHls />
            </div>
          </div>

          <div className="player-foot">
            <div className="info-chip">
              <span className="info-ico"><Icon name="film" size={16} /></span>
              <span className="info-text">
                <span className="info-label">Torrent</span>
                <span className="info-value ellipsis" title={player.title}>{player.title}</span>
              </span>
            </div>
            <div className="info-chip">
              <span className="info-ico"><Icon name="layers" size={16} /></span>
              <span className="info-text">
                <span className="info-label">Archivo</span>
                <span className="info-value ellipsis" title={player.fileName}>{player.fileName}</span>
              </span>
            </div>
            <div className="foot-actions">
              {player.useHls && <span className="badge status-info">Transcodificación HLS</span>}
              <button className="btn btn-ghost btn-sm" onClick={() => navigate('descargas')}>
                <Icon name="download" size={15} />
                <span>Descargas</span>
              </button>
              <button className="btn btn-ghost btn-sm danger-text" onClick={() => command('stop')}>
                <Icon name="stop" size={14} />
                <span>Detener</span>
              </button>
            </div>
          </div>
          <p className="hint center hotkeys-hint">
            Atajos: <kbd>Espacio</kbd> play/pausa · <kbd>←</kbd> <kbd>→</kbd> ±10 s · <kbd>F</kbd> pantalla completa · <kbd>M</kbd> silencio
          </p>
        </>
      ) : (
        <>
          <div className={`remote-stage target-${player.target} ${art?.poster ? 'has-art' : ''}`}>
            <div
              className={`remote-backdrop ${art?.backdrop ? '' : 'is-poster'}`}
              style={art?.backdrop || art?.poster ? { backgroundImage: `url(${art.backdrop || art.poster})` } : undefined}
              aria-hidden="true"
            />
            <div className="remote-glow" aria-hidden="true" />
            {art?.poster ? (
              <div className={`remote-poster ${playing ? 'pulse-soft' : ''}`}>
                <Poster art={art} title={player.title} category={currentRec?.category} />
                <span className="remote-poster-badge"><Icon name={player.target === 'tv' ? 'tv' : player.target === 'local' ? 'monitor' : 'cast'} size={14} /></span>
              </div>
            ) : (
              <div className={`remote-orb ${playing ? 'pulse' : ''}`}>
                <Icon name={player.target === 'tv' ? 'tv' : player.target === 'local' ? 'monitor' : 'cast'} size={42} />
              </div>
            )}
            <div className="remote-title">
              {player.target === 'web' ? 'Reproduciendo en otra pantalla' : player.target === 'tv' ? 'Reproduciendo en la TV' : 'Reproduciendo en el ordenador'}
            </div>
            <h2>{player.title}</h2>
            {player.fileName && player.fileName !== player.title && <p className="remote-file">{player.fileName}</p>}
            <p className="remote-where"><Icon name={targetIcon} size={15} /> {whereText}</p>
            {player.target === 'web' && !player.renderer?.connected && (
              <p className="hint">Esperando a que <strong>{player.renderer?.name || 'el dispositivo'}</strong> abra el reproductor…</p>
            )}
            {player.error && (
              <div className="error-banner" role="alert">
                <Icon name="alert" size={17} />
                <span>{player.error}</span>
              </div>
            )}
          </div>

          <div className="remote-controls card">
            <Controls player={player} command={command} onOpenOptions={() => setOptionsOpen(true)} showHls={player.target !== 'local'} />
          </div>

          <div className="remote-actions">
            {player.target === 'web' && (
              <button className="btn btn-primary" onClick={() => switchTarget('web', true)} disabled={!!busyTarget}>
                {busyTarget === 'web' ? <Spinner size={16} /> : <Icon name="play" size={16} />}
                <span>Reproducir aquí</span>
              </button>
            )}
            <button className="btn btn-ghost" onClick={() => command('stop')}>
              <Icon name="stop" size={15} />
              <span>Detener</span>
            </button>
          </div>

          {player.target === 'local' && (
            <p className="hint center">Se está reproduciendo en la ventana de mpv del ordenador. Puedes controlarlo desde aquí o desde el móvil.</p>
          )}
          {player.target === 'tv' && (
            <p className="hint center">
              Usa el mando de la pestaña{' '}
              <button className="link-btn" onClick={() => navigate('tv')}>TV</button>{' '}
              para navegar por los menús de la Samsung.
            </p>
          )}
        </>
      )}

      {introData && (
        <PrePlayIntro
          key={introData.id}
          playId={introData.id}
          muted={introData.muted}
          volume={introData.volume}
          onDone={finishIntro}
        />
      )}

      {optionsOpen && !isIdle && (
        <PlayerOptions
          player={player}
          onClose={() => setOptionsOpen(false)}
          onSelectAudio={selectAudio}
          onSelectSubtitle={selectSubtitle}
          onRetryTracks={retryTracks}
          audioBusy={audioBusy}
          subtitleBusy={subtitleBusy}
          ccSize={ccSize}
          onCcSizeChange={changeCcSize}
        />
      )}
    </div>
  )
}
