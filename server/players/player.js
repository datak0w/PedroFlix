import { EventEmitter } from 'node:events'
import { MpvPlayer } from './mpv.js'
import { PORT, pickLanIpFor } from '../config.js'
import { mimeFor } from '../media-utils.js'

const clamp = (v, min, max) => Math.max(min, Math.min(max, Number(v) || 0))
const isNum = (v) => typeof v === 'number' && Number.isFinite(v)

const EMPTY_STATE = {
  target: null,
  torrentId: null,
  fileIndex: null,
  title: null,
  fileName: null,
  mediaUrl: null,
  hlsUrl: null,
  useHls: false,
  paused: true,
  position: 0,
  duration: 0,
  volume: 100,
  muted: false,
  status: 'idle',
  renderer: null,
  tv: null,
  error: null,
  audioTrack: null,
  subtitleTrack: 'off',
  audioTracks: [],
  subtitleTracks: [],
  tracksLoading: false,
  tracksError: null,
  updatedAt: Date.now()
}

export class PlayerManager extends EventEmitter {
  constructor ({ torrents, tv, tracks = null, store = null }) {
    super()
    this.torrents = torrents
    this.tv = tv
    this.tracks = tracks
    this.store = store
    this._tracksSeq = 0
    this._progressSaveTimer = null
    this.state = { ...EMPTY_STATE }
    this.rendererSocketId = null
    this._rendererGraceTimer = null
    this._sendToSocket = null
    this.local = new MpvPlayer()

    this.local.on('state', (s) => {
      if (this.state.target !== 'local') return
      const next = {}
      if (s.status) next.status = s.status === 'idle' ? 'stopped' : s.status
      if (typeof s.paused === 'boolean') next.paused = s.paused
      if (isNum(s.position)) next.position = Math.max(0, s.position)
      if (isNum(s.duration) && s.duration >= 0) next.duration = s.duration
      if (isNum(s.volume)) next.volume = clamp(s.volume, 0, 100)
      if (typeof s.muted === 'boolean') next.muted = s.muted
      next.error = null
      this._set(next)
    })

    this.tv.on('state', (s) => {
      if (this.state.target !== 'tv') return
      const next = {
        status: s.status || this.state.status,
        paused: !!s.paused,
        position: isNum(s.position) ? Math.max(0, s.position) : this.state.position,
        duration: isNum(s.duration) && s.duration > 0 ? s.duration : this.state.duration,
        volume: isNum(s.volume) ? clamp(s.volume, 0, 100) : this.state.volume,
        muted: typeof s.muted === 'boolean' ? s.muted : this.state.muted,
        error: null
      }
      this._set(next)
    })

    this.tv.on('error', (err) => {
      if (this.state.target !== 'tv') return
      this._set({ status: 'error', paused: true, error: err.message })
    })

    this.tv.on('devices', (list) => {
      this.emit('tvs', list)
    })
  }

  setSocketSender (fn) {
    this._sendToSocket = fn
  }

  _set (patch) {
    this.state = { ...this.state, ...patch, updatedAt: Date.now() }
    this._trackProgress()
    this.emit('state', this.getState())
  }

  settings () {
    return this.store?.data?.settings || {}
  }

  notifySettings () {
    this.emit('state', this.getState())
  }

  _progressMap () {
    if (!this.store) return null
    const s = this.store.data.settings
    if (!s.playbackProgress || typeof s.playbackProgress !== 'object') s.playbackProgress = {}
    return s.playbackProgress
  }

  _progressKey (id, idx) {
    return `${String(id).toLowerCase()}:${Number(idx)}`
  }

  getSavedProgress (id, idx) {
    const map = this._progressMap()
    if (!map) return null
    const entry = map[this._progressKey(id, idx)]
    return entry && isNum(entry.position) && entry.position > 1 ? entry : null
  }

  clearAllProgress () {
    if (this.store) {
      this.store.data.settings.playbackProgress = {}
      this.store.save()
    }
    if (this.state.torrentId && this.state.status === 'stopped') {
      this._set({ position: 0 })
    }
  }

  _deleteProgress (id, idx) {
    const map = this._progressMap()
    if (!map) return
    const key = this._progressKey(id, idx)
    if (key in map) {
      delete map[key]
      this._scheduleProgressSave()
    }
  }

  _trackProgress () {
    const s = this.state
    if (s.torrentId == null || s.fileIndex == null) return
    const map = this._progressMap()
    if (!map) return
    const pos = Number(s.position) || 0
    const dur = Number(s.duration) || 0
    const key = this._progressKey(s.torrentId, s.fileIndex)
    if (dur > 0 && pos >= dur - 1.5) {
      if (key in map) {
        delete map[key]
        this._scheduleProgressSave()
      }
      return
    }
    if (pos <= 1) return
    map[key] = { position: pos, duration: dur, updatedAt: Date.now() }
    this._scheduleProgressSave()
  }

  _scheduleProgressSave () {
    if (!this.store || this._progressSaveTimer) return
    this._progressSaveTimer = setTimeout(() => {
      this._progressSaveTimer = null
      try { this.store.save() } catch {}
    }, 2000)
    this._progressSaveTimer.unref?.()
  }

  getState () {
    const s = this.state
    return {
      target: s.target,
      torrentId: s.torrentId,
      fileIndex: s.fileIndex,
      title: s.title,
      fileName: s.fileName,
      mediaUrl: s.mediaUrl,
      hlsUrl: s.hlsUrl,
      useHls: s.useHls,
      paused: s.paused,
      position: s.position,
      duration: s.duration,
      volume: s.volume,
      muted: s.muted,
      status: s.status,
      error: s.error,
      audioTrack: s.audioTrack ?? null,
      subtitleTrack: s.subtitleTrack || 'off',
      audioTracks: s.audioTracks || [],
      subtitleTracks: s.subtitleTracks || [],
      tracksLoading: !!s.tracksLoading,
      tracksError: s.tracksError || null,
      updatedAt: s.updatedAt,
      renderer: s.renderer
        ? { deviceId: s.renderer.deviceId, name: s.renderer.name, connected: !!this.rendererSocketId && s.renderer.socketId === this.rendererSocketId }
        : null,
      tv: s.tv ? { id: s.tv.id, name: s.tv.name, host: s.tv.host } : null
    }
  }

  _sendRenderer (command) {
    if (this.rendererSocketId && this._sendToSocket) {
      this._sendToSocket(this.rendererSocketId, command)
    }
  }

  _releaseRenderer () {
    this._sendRenderer({ type: 'release' })
    this.rendererSocketId = null
    if (this.state.renderer) this.state.renderer.socketId = null
  }

  _clearGrace () {
    if (this._rendererGraceTimer) {
      clearTimeout(this._rendererGraceTimer)
      this._rendererGraceTimer = null
    }
  }

  async play ({ torrentId, fileIndex, target = 'web', useHls = false, tvId = null, deviceId = null, deviceName = 'Dispositivo', startTime = null } = {}) {
    if (!torrentId) throw new Error('Falta el torrent a reproducir')
    const rec = this.torrents._record(torrentId)
    if (!rec) throw new Error('Descarga no encontrada')

    const idx = (fileIndex === undefined || fileIndex === null || fileIndex === '') ? rec.primaryFile : Number(fileIndex)
    if (idx == null) throw new Error('Obteniendo metadatos del torrent, espera unos segundos y vuelve a intentarlo')

    const prep = this.torrents.prepareForPlay(rec.infoHash, idx)
    const index = prep.index
    const fileName = prep.meta?.name || prep.file.name
    const title = rec.name || fileName
    const id = rec.infoHash
    const mediaUrl = `/stream/${id}/${index}/${encodeURIComponent(fileName)}`
    const hlsUrl = `/hls/${id}/${index}/index.m3u8`

    const sameMedia = this.state.torrentId === id && this.state.fileIndex === index
    const keepAudio = sameMedia ? (this.state.audioTrack ?? null) : null
    const keepSubtitle = sameMedia ? (this.state.subtitleTrack || 'off') : 'off'

    let start = startTime
    if (start == null) {
      if (sameMedia) {
        start = this.state.position || 0
        if (this.state.duration > 0 && start >= this.state.duration - 1.5) start = 0
      } else if (this.settings().autoResume !== false) {
        const saved = this.getSavedProgress(id, index)
        start = saved ? saved.position : 0
        if (saved && saved.duration > 0 && start >= saved.duration - 15) start = 0
      } else {
        start = 0
      }
    }
    start = Math.max(0, Number(start) || 0)

    if (target === 'web') {
      await this._switchAwayFrom(['local', 'tv'])
      const prevRenderer = this.state.renderer
      const sameDevice = prevRenderer && deviceId && prevRenderer.deviceId === deviceId
      if (!sameDevice || !sameMedia) {
        this._releaseRenderer()
      }
      this._clearGrace()
      this.state = {
        ...this.state,
        target: 'web',
        torrentId: id,
        fileIndex: index,
        title,
        fileName,
        mediaUrl,
        hlsUrl,
        useHls: !!(useHls || keepAudio),
        audioTrack: keepAudio,
        subtitleTrack: keepSubtitle,
        audioTracks: sameMedia ? (this.state.audioTracks || []) : [],
        subtitleTracks: sameMedia ? (this.state.subtitleTracks || []) : [],
        tracksLoading: false,
        tracksError: null,
        paused: false,
        position: start,
        duration: (sameMedia && this.state.duration) || 0,
        volume: sameMedia ? this.state.volume : 100,
        muted: false,
        status: 'loading',
        renderer: sameDevice
          ? { deviceId, name: deviceName || prevRenderer.name, socketId: this.state.renderer?.socketId || null }
          : { deviceId: deviceId || null, name: deviceName || 'Navegador', socketId: null },
        tv: null,
        error: null,
        updatedAt: Date.now()
      }
      this._set({})
      this._loadTracks(id, index, !sameMedia).catch(() => {})
      return this.getState()
    }

    if (target === 'local') {
      this._releaseRenderer()
      this._clearGrace()
      if (this.state.target === 'tv') {
        try {
          await this.tv.command('stop')
        } catch {}
      }
      this._set({
        target: 'local',
        torrentId: id,
        fileIndex: index,
        title,
        fileName,
        mediaUrl,
        hlsUrl,
        useHls: false,
        audioTrack: keepAudio,
        subtitleTrack: keepSubtitle,
        audioTracks: sameMedia ? (this.state.audioTracks || []) : [],
        subtitleTracks: sameMedia ? (this.state.subtitleTracks || []) : [],
        tracksLoading: false,
        tracksError: null,
        paused: false,
        position: start,
        duration: 0,
        muted: false,
        status: 'loading',
        renderer: null,
        tv: null,
        error: null
      })
      const url = `http://127.0.0.1:${PORT}${mediaUrl}`
      try {
        await this.local.play(url, { title: fileName || title, startTime: start })
      } catch (err) {
        this._set({ status: 'error', paused: true, error: err.message })
        throw err
      }
      this._set({ status: 'playing', paused: false, error: null })
      if (sameMedia && keepAudio) {
        const audio = (this.state.audioTracks || []).find((t) => t.id === keepAudio)
        try { await this._applyMpvAudio(audio || null) } catch {}
      }
      if (sameMedia && keepSubtitle && keepSubtitle !== 'off') {
        const sub = (this.state.subtitleTracks || []).find((t) => t.id === keepSubtitle)
        try { await this._applyMpvSubtitle(sub || null) } catch {}
      }
      this._loadTracks(id, index, !sameMedia).catch(() => {})
      return this.getState()
    }

    if (target === 'tv') {
      this._releaseRenderer()
      this._clearGrace()
      if (this.state.target === 'local') {
        try {
          await this.local.stop()
        } catch {}
      }
      const device = await this.tv.ensureDevice(tvId || null)
      const lanIp = pickLanIpFor(device.host)
      const useHlsBool = !!(useHls || keepAudio)
      const tvPath = useHlsBool
        ? (keepAudio != null ? hlsUrl.replace(/\/index\.m3u8$/, `/a/${encodeURIComponent(keepAudio)}/index.m3u8`) : hlsUrl)
        : mediaUrl
      const url = `http://${lanIp}:${PORT}${tvPath}`
      const mime = useHlsBool ? 'application/vnd.apple.mpegurl' : mimeFor(fileName)
      this._set({
        target: 'tv',
        torrentId: id,
        fileIndex: index,
        title,
        fileName,
        mediaUrl,
        hlsUrl,
        useHls: useHlsBool,
        audioTrack: keepAudio,
        subtitleTrack: 'off',
        audioTracks: sameMedia ? (this.state.audioTracks || []) : [],
        subtitleTracks: sameMedia ? (this.state.subtitleTracks || []) : [],
        tracksLoading: false,
        tracksError: null,
        paused: false,
        position: start,
        duration: 0,
        volume: this.state.volume ?? 50,
        muted: false,
        status: 'loading',
        renderer: null,
        tv: { id: device.id, name: device.name, host: device.host },
        error: null
      })
      try {
        await this.tv.play(device, { url, title: fileName || title, mime })
        if (start > 1) {
          setTimeout(() => {
            this.tv.command('seek', { position: start }).catch(() => {})
          }, 1500)
        }
      } catch (err) {
        this._set({ status: 'error', paused: true, error: err.message })
        throw err
      }
      this._loadTracks(id, index, !sameMedia).catch(() => {})
      return this.getState()
    }

    throw new Error(`Destino de reproducción desconocido: ${target}`)
  }

  async _switchAwayFrom (targets) {
    if (!targets.includes(this.state.target)) return
    if (this.state.target === 'local') {
      try {
        await this.local.stop()
      } catch {}
    } else if (this.state.target === 'tv') {
      try {
        await this.tv.command('stop')
      } catch {}
    }
  }

  registerRenderer (socketId, deviceId, deviceName) {
    if (this.state.target !== 'web') throw new Error('No hay reproducción web activa')
    if (!this.state.mediaUrl) throw new Error('No hay contenido cargado')
    const desired = this.state.renderer?.deviceId
    if (desired && deviceId && desired !== deviceId) {
      throw new Error('Otra pantalla está reproduciendo este contenido')
    }
    this._clearGrace()
    if (this.rendererSocketId && this.rendererSocketId !== socketId) {
      if (this._sendToSocket) this._sendToSocket(this.rendererSocketId, { type: 'release' })
    }
    this.rendererSocketId = socketId
    this.state = {
      ...this.state,
      renderer: { deviceId: deviceId || desired || null, name: deviceName || this.state.renderer?.name || 'Navegador', socketId },
      error: null,
      updatedAt: Date.now()
    }
    this.emit('state', this.getState())
    return this.getState()
  }

  releaseRenderer (socketId) {
    if (socketId !== this.rendererSocketId) return
    this._clearGrace()
    this.rendererSocketId = null
    if (this.state.renderer) this.state.renderer.socketId = null
    if (this.state.target === 'web') {
      this._set({ status: 'stopped', paused: true })
    } else {
      this.emit('state', this.getState())
    }
  }

  rendererDisconnected (socketId) {
    if (socketId !== this.rendererSocketId) return
    this.rendererSocketId = null
    if (this.state.renderer) this.state.renderer.socketId = null
    this.emit('state', this.getState())
    this._clearGrace()
    this._rendererGraceTimer = setTimeout(() => {
      this._rendererGraceTimer = null
      if (!this.rendererSocketId && this.state.target === 'web') {
        this._set({ status: 'stopped', paused: true })
      }
    }, 15000)
    this._rendererGraceTimer.unref?.()
  }

  rendererState (socketId, patch = {}) {
    if (socketId !== this.rendererSocketId || this.state.target !== 'web') return
    const next = {}
    if (isNum(patch.position)) next.position = Math.max(0, patch.position)
    if (isNum(patch.duration) && patch.duration >= 0) next.duration = patch.duration
    if (typeof patch.paused === 'boolean') next.paused = patch.paused
    if (typeof patch.muted === 'boolean') next.muted = patch.muted
    if (isNum(patch.volume)) next.volume = clamp(patch.volume, 0, 100)
    if (typeof patch.status === 'string') {
      const status = patch.status === 'buffering' ? 'loading' : patch.status
      if (['playing', 'paused', 'loading', 'stopped', 'error'].includes(status)) next.status = status
    }
    next.error = null
    this._set(next)
  }

  async _loadTracks (id, index, reset = true) {
    if (!this.tracks) return
    const seq = ++this._tracksSeq
    const external = this.tracks.getExternalSubtitles(id, index)
    if (reset) {
      this._set({ audioTracks: [], subtitleTracks: external, tracksLoading: true, tracksError: null })
    } else {
      this._set({ tracksLoading: true })
    }
    try {
      const probed = await this.tracks.probe(id, index)
      if (seq !== this._tracksSeq) return
      if (this.state.torrentId !== String(id).toLowerCase() || this.state.fileIndex !== Number(index)) return
      const subtitles = [...external, ...(probed.subtitles || [])]
      // Si la pista seleccionada ya no existe, volver a valores por defecto
      const patch = {
        audioTracks: probed.audio || [],
        subtitleTracks: subtitles,
        tracksLoading: false,
        tracksError: probed.error || null
      }
      if (this.state.audioTrack && !(patch.audioTracks || []).some((t) => t.id === this.state.audioTrack)) {
        patch.audioTrack = null
      }
      if (this.state.subtitleTrack && this.state.subtitleTrack !== 'off' && !subtitles.some((t) => t.id === this.state.subtitleTrack)) {
        patch.subtitleTrack = 'off'
      }
      this._set(patch)
      if (reset) this._applyPreferredTracks(patch.audioTracks, subtitles).catch(() => {})
    } catch (err) {
      if (seq !== this._tracksSeq) return
      if (this.state.torrentId !== String(id).toLowerCase() || this.state.fileIndex !== Number(index)) return
      this._set({ subtitleTracks: external, tracksLoading: false, tracksError: err.message || 'No se pudieron analizar las pistas' })
    }
  }

  _langMatch (tracks, lang) {
    if (!lang || !Array.isArray(tracks)) return null
    const target = String(lang).toLowerCase()
    return tracks.find((t) => String(t.language || '').toLowerCase() === target) ||
      tracks.find((t) => String(t.language || '').toLowerCase().slice(0, 2) === target.slice(0, 2)) ||
      null
  }

  async _applyPreferredTracks (audioTracks, subtitleTracks) {
    const settings = this.settings()
    const audioLang = settings.preferredAudioLang
    const subLang = settings.preferredSubtitleLang
    const id = this.state.torrentId
    const index = this.state.fileIndex
    if (!id || index == null) return
    const same = () => this.state.torrentId === id && this.state.fileIndex === index

    if (audioLang && audioLang !== 'auto') {
      const audio = audioTracks || []
      const match = this._langMatch(audio, audioLang)
      const defaultTrack = audio.find((t) => t.default) || audio[0]
      if (match && match.id !== defaultTrack?.id && same()) {
        if (this.state.target === 'web') {
          this._set({ audioTrack: match.id, useHls: true, status: 'loading' })
        } else if (this.state.target === 'local') {
          this._set({ audioTrack: match.id })
          try { await this._applyMpvAudio(match) } catch {}
        } else if (this.state.target === 'tv') {
          this._set({ audioTrack: match.id, useHls: true, status: 'loading' })
          try {
            await this._replayTv()
            this._set({ status: 'playing', paused: false })
          } catch {}
        }
      }
    }

    if (subLang && subLang !== 'off' && this.state.target !== 'tv') {
      const subs = subtitleTracks || []
      const match = this._langMatch(subs, subLang)
      if (match && match.textBased !== false && same()) {
        if (this.state.target === 'local') {
          try { await this._applyMpvSubtitle(match) } catch {}
        }
        this._set({ subtitleTrack: match.id })
      }
    }
  }

  _tvUrlFor (device, audioTrack = this.state.audioTrack) {
    const lanIp = pickLanIpFor(device.host)
    if (!this.state.useHls) return `http://${lanIp}:${PORT}${this.state.mediaUrl}`
    let pathName = this.state.hlsUrl || ''
    if (audioTrack != null) pathName = pathName.replace(/\/index\.m3u8$/, `/a/${encodeURIComponent(audioTrack)}/index.m3u8`)
    return `http://${lanIp}:${PORT}${pathName}`
  }

  async _applyMpvAudio (track) {
    if (!this.local.current) return
    if (!track) {
      await this.local.setAudio('auto')
      return
    }
    const list = await this.local.getTracks()
    const audio = list.filter((t) => t.type === 'audio' && !t.external)
    const mpvTrack = audio[track.ordinal] ||
      audio.find((t) => (t.lang || '').toLowerCase() === (track.language || '').toLowerCase())
    if (mpvTrack) await this.local.setAudio(mpvTrack.id)
    else await this.local.setAudio(track.ordinal + 1)
  }

  async _applyMpvSubtitle (track) {
    if (!this.local.current) return
    if (!track) {
      await this.local.setSubtitle('no')
      return
    }
    if (track.kind === 'embedded') {
      const list = await this.local.getTracks()
      const subs = list.filter((t) => t.type === 'subtitle' && !t.external)
      const mpvTrack = subs[track.ordinal] ||
        subs.find((t) => (t.lang || '').toLowerCase() === (track.language || '').toLowerCase())
      if (!mpvTrack) throw new Error('No se encontró la pista de subtítulos en mpv')
      await this.local.setSubtitle(mpvTrack.id)
    } else if (track.kind === 'external') {
      const fname = encodeURIComponent(track.title || track.label || 'subtitles.srt')
      const url = `http://127.0.0.1:${PORT}/stream/${this.state.torrentId}/${track.fileIndex}/${fname}`
      await this.local.addSubtitle(url, track.label || track.title || 'Subtítulos')
    }
  }

  async _replayLocal () {
    const rec = this.torrents._record(this.state.torrentId)
    if (!rec) throw new Error('Descarga no encontrada')
    this.torrents.prepareForPlay(rec.infoHash, this.state.fileIndex)
    const url = `http://127.0.0.1:${PORT}${this.state.mediaUrl}`
    await this.local.play(url, { title: this.state.fileName || this.state.title, startTime: this.state.position || 0 })
    this._set({ status: 'playing', paused: false, error: null })
    if (this.state.audioTrack) {
      const audio = (this.state.audioTracks || []).find((t) => t.id === this.state.audioTrack)
      try { await this._applyMpvAudio(audio || null) } catch {}
    }
    if (this.state.subtitleTrack && this.state.subtitleTrack !== 'off') {
      const sub = (this.state.subtitleTracks || []).find((t) => t.id === this.state.subtitleTrack)
      try { await this._applyMpvSubtitle(sub || null) } catch {}
    }
  }

  async _replayTv () {
    const device = await this.tv.ensureDevice(this.state.tv?.id || null)
    const url = this._tvUrlFor(device)
    const mime = this.state.useHls ? 'application/vnd.apple.mpegurl' : mimeFor(this.state.fileName || '')
    this._set({ tv: { id: device.id, name: device.name, host: device.host } })
    await this.tv.play(device, { url, title: this.state.fileName || this.state.title, mime })
  }

  async command (type, payload = {}) {
    const target = this.state.target
    if (!target || !this.state.torrentId) throw new Error('Nada en reproducción')

    if (type === 'setUseHls') {
      const useHls = !!payload.useHls
      if (useHls === this.state.useHls) return this.getState()
      const audioTrack = useHls ? (this.state.audioTrack ?? null) : null
      if (target === 'tv') {
        this._set({ useHls, audioTrack, status: 'loading', position: 0, error: null })
        try {
          await this._replayTv()
        } catch (err) {
          this._set({ status: 'error', paused: true, error: err.message })
          throw err
        }
      } else {
        this._set({ useHls, audioTrack, paused: false, status: 'loading', position: 0 })
      }
      return this.getState()
    }

    if (type === 'reloadTracks') {
      await this._loadTracks(this.state.torrentId, this.state.fileIndex, true)
      return this.getState()
    }

    if (type === 'setAudio') {
      const audioTracks = this.state.audioTracks || []
      if (!audioTracks.length) throw new Error('Analizando las pistas de audio, espera un momento')
      const requested = payload.trackId == null || payload.trackId === '' ? null : String(payload.trackId)
      if (requested !== null && !audioTracks.some((t) => t.id === requested)) {
        throw new Error('Pista de audio no disponible')
      }
      const defaultTrack = audioTracks.find((t) => t.default) || audioTracks[0]
      const nextAudio = (!requested || requested === defaultTrack.id) ? null : requested
      if (nextAudio === (this.state.audioTrack ?? null)) return this.getState()
      const wasPaused = !!this.state.paused

      if (target === 'local') {
        const track = nextAudio === null ? null : audioTracks.find((t) => t.id === nextAudio)
        this._set({ audioTrack: nextAudio })
        await this._applyMpvAudio(track || null)
        return this.getState()
      }
      if (target === 'web') {
        const needsReload = this.state.useHls || nextAudio !== null
        if (needsReload) {
          this._set({ audioTrack: nextAudio, useHls: true, position: 0, paused: wasPaused, status: 'loading', error: null })
        } else {
          this._set({ audioTrack: nextAudio })
        }
        return this.getState()
      }
      if (target === 'tv') {
        const needsHls = this.state.useHls || nextAudio !== null
        this._set({ audioTrack: nextAudio, useHls: needsHls, position: 0, paused: false, status: 'loading', error: null })
        try {
          await this._replayTv()
          if (wasPaused) {
            try { await this.tv.command('pause') } catch {}
            this._set({ paused: true, status: 'paused' })
          }
        } catch (err) {
          this._set({ status: 'error', paused: true, error: err.message })
          throw err
        }
        return this.getState()
      }
      return this.getState()
    }

    if (type === 'setSubtitle') {
      const requested = payload.trackId == null || payload.trackId === '' || payload.trackId === 'off'
        ? 'off'
        : String(payload.trackId)
      if (target === 'tv' && requested !== 'off') {
        throw new Error('Los subtítulos no están disponibles en la TV (DLNA). Actívalos en este dispositivo o en el PC (mpv).')
      }
      const subtitleTracks = this.state.subtitleTracks || []
      const track = requested === 'off' ? null : subtitleTracks.find((t) => t.id === requested)
      if (requested !== 'off' && !track) throw new Error('Subtítulo no disponible')
      if (requested !== 'off' && target === 'web' && track && !track.textBased) {
        throw new Error('Este subtítulo es de imagen y no se puede mostrar en el navegador. Prueba en el PC con mpv.')
      }
      if (requested === (this.state.subtitleTrack || 'off')) return this.getState()
      if (target === 'local') {
        try {
          await this._applyMpvSubtitle(track)
        } catch (err) {
          throw new Error(`mpv no pudo cambiar el subtítulo: ${err.message}`)
        }
      }
      this._set({ subtitleTrack: requested })
      return this.getState()
    }

    if (type === 'stop') {
      if (target === 'local') {
        await this.local.stop()
      } else if (target === 'tv') {
        try {
          await this.tv.command('stop')
        } catch {}
      } else if (target === 'web') {
        this._sendRenderer({ type: 'stop' })
      }
      this._set({ status: 'stopped', paused: true })
      return this.getState()
    }

    if (type === 'toggle') {
      const stopped = this.state.status === 'stopped'
      const playing = !this.state.paused && this.state.status !== 'stopped'
      if (stopped) {
        const atEnd = this.state.duration > 0 && this.state.position >= this.state.duration - 1
        if (atEnd) this._set({ position: 0 })
        if (target === 'local') {
          await this._replayLocal()
        } else if (target === 'tv') {
          await this._replayTv()
        } else {
          this._set({ paused: false, status: 'playing' })
          this._sendRenderer({ type: 'play', restart: atEnd })
        }
        return this.getState()
      }
      return this.command(playing ? 'pause' : 'play', payload)
    }

    if (type === 'play') {
      if (target === 'local') {
        if (!this.local.current) {
          await this._replayLocal()
        } else {
          await this.local.resume()
          this._set({ paused: false, status: 'playing' })
        }
      } else if (target === 'tv') {
        if (!this.tv.active) {
          await this._replayTv()
        } else {
          await this.tv.command('play')
          this._set({ paused: false, status: 'playing' })
        }
      } else {
        const atEnd = this.state.duration > 0 && this.state.position >= this.state.duration - 1
        if (atEnd) this._set({ position: 0 })
        this._sendRenderer({ type: 'play', restart: atEnd })
        this._set({ paused: false, status: 'playing' })
      }
      return this.getState()
    }

    if (type === 'pause') {
      if (target === 'local') {
        await this.local.pause()
        this._set({ paused: true, status: 'paused' })
      } else if (target === 'tv') {
        await this.tv.command('pause')
        this._set({ paused: true, status: 'paused' })
      } else {
        this._sendRenderer({ type: 'pause' })
        this._set({ paused: true, status: 'paused' })
      }
      return this.getState()
    }

    if (type === 'seek') {
      const max = this.state.duration > 0 ? this.state.duration : Infinity
      const pos = clamp(payload.position, 0, max)
      if (target === 'local') {
        await this.local.seek(pos)
      } else if (target === 'tv') {
        await this.tv.command('seek', { position: pos })
      } else {
        this._sendRenderer({ type: 'seek', position: pos })
      }
      this._set({ position: pos })
      return this.getState()
    }

    if (type === 'seekBy') {
      const max = this.state.duration > 0 ? this.state.duration : Infinity
      const pos = clamp((this.state.position || 0) + (Number(payload.delta) || 0), 0, max)
      return this.command('seek', { position: pos })
    }

    if (type === 'volume') {
      const vol = clamp(payload.value, 0, 100)
      if (target === 'local') {
        await this.local.setVolume(vol)
      } else if (target === 'tv') {
        await this.tv.command('volume', { value: vol })
      } else {
        this._sendRenderer({ type: 'volume', volume: vol })
      }
      this._set({ volume: vol })
      return this.getState()
    }

    if (type === 'mute') {
      const muted = payload.muted !== undefined ? !!payload.muted : !this.state.muted
      if (target === 'local') {
        await this.local.setMuted(muted)
      } else if (target === 'tv') {
        await this.tv.command('mute')
      } else {
        this._sendRenderer({ type: 'mute', muted })
      }
      this._set({ muted })
      return this.getState()
    }

    throw new Error(`Comando no soportado: ${type}`)
  }

  async clearForTorrent (torrentId) {
    const id = String(torrentId || '').toLowerCase()
    if (id) {
      const map = this._progressMap()
      if (map) {
        let changed = false
        for (const key of Object.keys(map)) {
          if (key.startsWith(`${id}:`)) {
            delete map[key]
            changed = true
          }
        }
        if (changed) this._scheduleProgressSave()
      }
    }
    if (!torrentId || this.state.torrentId !== id) return false
    this._tracksSeq++
    const target = this.state.target
    try {
      if (target === 'local') await this.local.stop()
      else if (target === 'tv') await this.tv.command('stop')
      else if (target === 'web') this._releaseRenderer()
    } catch {}
    this._clearGrace()
    if (this.rendererSocketId) {
      if (this._sendToSocket) this._sendToSocket(this.rendererSocketId, { type: 'release' })
      this.rendererSocketId = null
    }
    this.state = { ...EMPTY_STATE, updatedAt: Date.now() }
    this.emit('state', this.getState())
    return true
  }

  destroy () {
    this._clearGrace()
    this.local.destroy()
  }
}
