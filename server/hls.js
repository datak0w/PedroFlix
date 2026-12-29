import { EventEmitter } from 'node:events'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { HLS_DIR, PORT } from './config.js'

export class HlsManager extends EventEmitter {
  constructor (torrents) {
    super()
    this.torrents = torrents
    this.sessions = new Map()
    try {
      for (const entry of fs.readdirSync(HLS_DIR)) {
        fs.rmSync(path.join(HLS_DIR, entry), { recursive: true, force: true })
      }
    } catch {}
    this._cleanup = setInterval(() => this._sweep(), 30000)
    this._cleanup.unref?.()
  }

  _key (id, index, audio = null) {
    return `${String(id).toLowerCase()}:${Number(index)}:${audio == null ? '' : audio}`
  }

  _sweep () {
    const now = Date.now()
    for (const [key, s] of this.sessions) {
      const idle = now - s.lastAccess
      const exited = s.proc && s.proc.exitCode !== null
      if ((exited && idle > 30000) || idle > 180000) {
        this._kill(key)
      }
    }
    try {
      const active = new Set([...this.sessions.values()].map((s) => path.basename(s.dir)))
      for (const entry of fs.readdirSync(HLS_DIR)) {
        if (!active.has(entry)) {
          fs.rmSync(path.join(HLS_DIR, entry), { recursive: true, force: true })
        }
      }
    } catch {}
  }

  _kill (key) {
    const s = this.sessions.get(key)
    if (!s) return
    this.sessions.delete(key)
    try {
      if (s.proc && s.proc.exitCode === null) s.proc.kill('SIGKILL')
    } catch {}
    setTimeout(() => {
      try {
        fs.rmSync(s.dir, { recursive: true, force: true })
      } catch {}
    }, 300).unref?.()
  }

  _start (id, index, audio = null) {
    const audioStream = audio == null || audio === '' ? null : Number(audio)
    const key = this._key(id, index, audioStream)
    const existing = this.sessions.get(key)
    if (existing && (existing.proc.exitCode === null || (existing.ready && !existing.error))) {
      existing.lastAccess = Date.now()
      return existing
    }

    let prep
    try {
      prep = this.torrents.prepareForPlay(id, index)
    } catch (err) {
      throw err
    }
    const rec = this.torrents._record(id)
    const meta = prep.meta
    const isAudioOnly = !!(meta?.audio && !meta?.video)
    const dirName = `${String(id).toLowerCase()}-${Number(index)}${audioStream == null ? '' : `-a${audioStream}`}`
    const dir = path.join(HLS_DIR, dirName)
    fs.rmSync(dir, { recursive: true, force: true })
    fs.mkdirSync(dir, { recursive: true })

    const input = `http://127.0.0.1:${PORT}/stream/${String(id).toLowerCase()}/${Number(index)}/source`
    const args = [
      '-hide_banner', '-loglevel', 'error', '-nostdin',
      '-i', input
    ]
    const audioMap = audioStream == null ? ['-map', '0:a:0?'] : ['-map', `0:${audioStream}?`]
    if (isAudioOnly) {
      args.push('-vn', ...audioMap, '-c:a', 'aac', '-b:a', '192k', '-ac', '2')
    } else {
      args.push(
        '-map', '0:v:0?', ...audioMap,
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p',
        '-force_key_frames', 'expr:gte(t,n_forced*4)',
        '-c:a', 'aac', '-b:a', '160k', '-ac', '2'
      )
    }
    args.push(
      '-f', 'hls',
      '-hls_time', '4',
      '-hls_list_size', '0',
      '-hls_playlist_type', 'event',
      '-hls_flags', 'independent_segments+temp_file',
      '-hls_segment_filename', path.join(dir, 'seg_%05d.ts'),
      path.join(dir, 'index.m3u8')
    )

    const proc = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] })
    const session = {
      key,
      id: String(id).toLowerCase(),
      index: Number(index),
      audio: audioStream,
      dir,
      proc,
      lastAccess: Date.now(),
      ready: false,
      error: null,
      stderr: '',
      playlist: path.join(dir, 'index.m3u8')
    }
    proc.stderr.on('data', (chunk) => {
      session.stderr = (session.stderr + chunk.toString()).slice(-4000)
    })
    proc.on('error', (err) => {
      session.error = err.code === 'ENOENT' ? 'ffmpeg no está instalado en el servidor' : err.message
    })
    proc.on('exit', (code, signal) => {
      if (code && code !== 0 && !session.ready) {
        session.error = session.error || session.stderr.trim().split('\n').slice(-1)[0] || `ffmpeg terminó con código ${code}`
      }
      if (code && code !== 0) {
        session.error = session.error || session.stderr.trim().split('\n').slice(-1)[0] || `ffmpeg terminó con código ${code}`
      }
    })
    this.sessions.set(key, session)
    this.emit('update')
    return session
  }

  async _waitForPlaylist (session, timeoutMs = 60000) {
    const started = Date.now()
    while (Date.now() - started < timeoutMs) {
      if (session.error) throw new Error(session.error)
      try {
        const text = fs.readFileSync(session.playlist, 'utf8')
        if (text.includes('#EXTINF') && text.includes('.ts')) {
          session.ready = true
          return session
        }
      } catch {}
      if (session.proc.exitCode !== null && !session.ready) {
        throw new Error(session.error || 'ffmpeg terminó antes de generar el vídeo')
      }
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
    session.error = 'La transcodificación está tardando demasiado (¿el torrent tiene suficientes seeds?)'
    try {
      session.proc.kill('SIGKILL')
    } catch {}
    this.sessions.delete(session.key)
    throw new Error(session.error)
  }

  async getPlaylist (id, index, audio = null) {
    const audioStream = audio == null || audio === '' ? null : Number(audio)
    const session = this._start(id, index, audioStream)
    session.lastAccess = Date.now()
    await this._waitForPlaylist(session)
    session.lastAccess = Date.now()
    return session
  }

  getSegment (id, index, seg, audio = null) {
    const audioStream = audio == null || audio === '' ? null : Number(audio)
    const key = this._key(id, index, audioStream)
    const session = this.sessions.get(key)
    if (!session) return null
    if (!/^seg_\d+\.ts$/.test(seg)) return null
    session.lastAccess = Date.now()
    const filePath = path.join(session.dir, seg)
    return { session, filePath }
  }

  touch (id, index, audio = null) {
    const s = this.sessions.get(this._key(id, index, audio))
    if (s) s.lastAccess = Date.now()
  }

  destroy () {
    clearInterval(this._cleanup)
    for (const key of [...this.sessions.keys()]) this._kill(key)
  }
}
