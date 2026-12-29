import { EventEmitter } from 'node:events'
import { spawn, spawnSync } from 'node:child_process'
import net from 'node:net'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const clamp = (v, min, max) => Math.max(min, Math.min(max, Number(v) || 0))

export class MpvPlayer extends EventEmitter {
  constructor () {
    super()
    this.proc = null
    this.sock = null
    this.socketPath = null
    this.ready = false
    this.current = null
    this.volume = 100
    this._buf = ''
    this._reqId = 1
    this._pending = new Map()
    this._starting = null
    this._pollTimer = null
    this._polling = false
    this._lastStatus = null
    this._available = null
    this._killTimer = null
    this._lastError = null
  }

  available () {
    if (this._available !== null) return this._available
    try {
      const out = spawnSync('mpv', ['--version'], { stdio: 'ignore' })
      this._available = out.status === 0
    } catch {
      this._available = false
    }
    return this._available
  }

  async _ensureStarted () {
    if (this.ready && this.proc && !this.proc.killed) return
    if (this._starting) return this._starting
    this._starting = this._start()
    try {
      await this._starting
    } finally {
      this._starting = null
    }
  }

  async _start () {
    if (!this.available()) {
      throw new Error('mpv no está instalado en el ordenador (instálalo con: sudo apt install mpv)')
    }
    if (this.proc) this._cleanupProcess()
    this.socketPath = path.join(os.tmpdir(), `pedroflix-mpv-${process.pid}.sock`)
    try {
      fs.rmSync(this.socketPath, { force: true })
    } catch {}

    const args = [
      '--no-terminal',
      '--idle=yes',
      '--force-window=yes',
      '--keep-open=yes',
      '--save-position-on-quit=no',
      '--osd-on-seek=no',
      '--really-quiet',
      '--sid=no',
      '--title=PedroFlix',
      `--volume=${this.volume}`,
      `--input-ipc-server=${this.socketPath}`
    ]
    if (process.env.MPV_EXTRA_ARGS) {
      args.push(...process.env.MPV_EXTRA_ARGS.split(/\s+/).filter(Boolean))
    }

    const proc = spawn('mpv', args, { env: process.env, stdio: ['ignore', 'ignore', 'pipe'] })
    this.proc = proc
    this._lastError = ''
    proc.stderr.on('data', (chunk) => {
      this._lastError = (this._lastError + chunk.toString()).slice(-1200)
    })
    proc.on('error', (err) => {
      this._lastError = err.message
      this.ready = false
    })
    proc.on('exit', () => {
      if (this.proc === proc) {
        const hadCurrent = !!this.current
        this.ready = false
        this.current = null
        this._stopPoll()
        this._rejectPending(new Error('mpv se ha cerrado'))
        try {
          this.sock?.destroy()
        } catch {}
        this.sock = null
        this.proc = null
        this.emit('state', {
          status: hadCurrent ? 'stopped' : 'idle',
          paused: true,
          position: 0,
          duration: 0,
          volume: this.volume,
          muted: false
        })
      }
    })

    await this._connectSocket(6000)
    this.ready = true
    this.emit('ready')
  }

  _connectSocket (timeoutMs = 6000) {
    const started = Date.now()
    return new Promise((resolve, reject) => {
      const attempt = () => {
        if (Date.now() - started > timeoutMs) {
          const detail = this._lastError?.trim()?.split('\n').slice(-2).join(' | ')
          reject(new Error(detail ? `No se pudo iniciar mpv: ${detail}` : 'No se pudo conectar a mpv (¿hay entorno gráfico?)'))
          return
        }
        if (!fs.existsSync(this.socketPath)) {
          setTimeout(attempt, 120)
          return
        }
        const sock = net.createConnection(this.socketPath)
        const onError = (err) => {
          sock.destroy()
          if (Date.now() - started > timeoutMs) reject(err)
          else setTimeout(attempt, 150)
        }
        sock.once('error', onError)
        sock.once('connect', () => {
          sock.removeListener('error', onError)
          this.sock = sock
          this._buf = ''
          sock.setEncoding('utf8')
          sock.on('data', (data) => this._onData(data))
          sock.on('error', () => {})
          sock.on('close', () => {
            if (this.sock === sock) {
              this.sock = null
              this.ready = false
            }
          })
          resolve()
        })
      }
      attempt()
    })
  }

  _onData (data) {
    this._buf += data
    let idx
    while ((idx = this._buf.indexOf('\n')) !== -1) {
      const line = this._buf.slice(0, idx).trim()
      this._buf = this._buf.slice(idx + 1)
      if (!line) continue
      let msg
      try {
        msg = JSON.parse(line)
      } catch {
        continue
      }
      if (msg.request_id != null && this._pending.has(msg.request_id)) {
        const { resolve, reject, timer } = this._pending.get(msg.request_id)
        this._pending.delete(msg.request_id)
        clearTimeout(timer)
        if (msg.error && msg.error !== 'success') reject(new Error(msg.error))
        else resolve(msg.data)
      } else if (msg.event) {
        this.emit('mpv-event', msg)
      }
    }
  }

  _rejectPending (err) {
    for (const { reject, timer } of this._pending.values()) {
      clearTimeout(timer)
      reject(err)
    }
    this._pending.clear()
  }

  _send (command, timeoutMs = 6000) {
    return new Promise((resolve, reject) => {
      if (!this.sock || !this.ready) {
        reject(new Error('mpv no está listo'))
        return
      }
      const id = this._reqId++
      const timer = setTimeout(() => {
        this._pending.delete(id)
        reject(new Error('mpv no respondió a tiempo'))
      }, timeoutMs)
      this._pending.set(id, { resolve, reject, timer })
      try {
        this.sock.write(JSON.stringify({ command, request_id: id }) + '\n')
      } catch (err) {
        clearTimeout(timer)
        this._pending.delete(id)
        reject(err)
      }
    })
  }

  async _get (name) {
    try {
      return await this._send(['get_property', name], 2500)
    } catch {
      return null
    }
  }

  async play (url, { title, startTime = 0 } = {}) {
    await this._ensureStarted()
    this.current = { url, title: title || 'PedroFlix' }
    this._lastStatus = 'loading'
    try {
      await this._send(['loadfile', url, 'replace'])
      await this._send(['set_property', 'pause', false])
      if (startTime > 0.5) {
        try {
          await this._send(['seek', Number(startTime), 'absolute'])
        } catch {}
      }
    } catch (err) {
      this.current = null
      throw err
    }
    this._startPoll()
    this.emit('state', {
      status: 'loading',
      paused: false,
      position: Number(startTime) || 0,
      duration: 0,
      volume: this.volume,
      muted: false
    })
  }

  async pause () {
    if (!this.current) return
    try {
      await this._send(['set_property', 'pause', true])
      this.emit('state', { status: 'paused', paused: true })
    } catch {}
  }

  async resume () {
    if (!this.current) return
    try {
      await this._send(['set_property', 'pause', false])
      this.emit('state', { status: 'playing', paused: false })
    } catch {}
  }

  async toggle () {
    if (!this.current) return
    try {
      await this._send(['cycle', 'pause'])
    } catch {}
  }

  async seek (position) {
    if (!this.current) return
    try {
      await this._send(['seek', Math.max(0, Number(position) || 0), 'absolute'])
      this.emit('state', { position: Math.max(0, Number(position) || 0) })
    } catch {}
  }

  async seekBy (delta) {
    if (!this.current) return
    try {
      await this._send(['seek', Number(delta) || 0, 'relative'])
    } catch {}
  }

  async setVolume (value) {
    this.volume = clamp(value, 0, 100)
    if (!this.current) return
    try {
      await this._send(['set_property', 'volume', this.volume])
      this.emit('state', { volume: this.volume })
    } catch {}
  }

  async setMuted (muted) {
    if (!this.current) return
    try {
      await this._send(['set_property', 'mute', !!muted])
      this.emit('state', { muted: !!muted })
    } catch {}
  }

  async getTracks () {
    if (!this.ready || !this.current) return []
    try {
      const list = await this._send(['get_property', 'track-list'], 3000)
      return Array.isArray(list) ? list : []
    } catch {
      return []
    }
  }

  async setAudio (id) {
    if (!this.ready) return
    try {
      await this._send(['set_property', 'audio', id])
    } catch {}
  }

  async setSubtitle (id) {
    if (!this.ready) return
    try {
      await this._send(['set_property', 'sub', id])
    } catch {}
  }

  async addSubtitle (url, title = '') {
    if (!this.ready) return
    try {
      if (title) await this._send(['sub-add', url, 'select', title])
      else await this._send(['sub-add', url, 'select'])
    } catch (err) {
      throw new Error(`mpv no pudo cargar el subtítulo: ${err.message}`)
    }
  }

  async stop () {
    if (!this.ready) {
      this.current = null
      return
    }
    this.current = null
    this._stopPoll()
    try {
      await this._send(['stop'])
    } catch {}
    this.emit('state', {
      status: 'stopped',
      paused: true,
      position: 0,
      duration: 0,
      volume: this.volume,
      muted: false
    })
  }

  _startPoll () {
    if (this._pollTimer) return
    this._pollTimer = setInterval(() => this._poll(), 500)
    this._pollTimer.unref?.()
  }

  _stopPoll () {
    if (this._pollTimer) {
      clearInterval(this._pollTimer)
      this._pollTimer = null
    }
  }

  async _poll () {
    if (this._polling || !this.ready || !this.current) return
    this._polling = true
    try {
      const [pos, dur, paused, vol, mute, eof] = await Promise.all([
        this._get('time-pos'),
        this._get('duration'),
        this._get('pause'),
        this._get('volume'),
        this._get('mute'),
        this._get('eof-reached')
      ])
      if (!this.current) return
      const position = Number(pos) || 0
      const duration = Number(dur) || 0
      const isPaused = !!paused
      let status = isPaused ? 'paused' : 'playing'
      if (eof) status = 'stopped'
      if (status === 'playing' && duration > 0 && position >= duration - 0.5) status = 'stopped'
      if (typeof vol === 'number') this.volume = Math.round(vol)
      this.emit('state', {
        status,
        paused: status === 'paused' || status === 'stopped',
        position,
        duration,
        volume: typeof vol === 'number' ? Math.round(vol) : this.volume,
        muted: !!mute
      })
    } finally {
      this._polling = false
    }
  }

  _cleanupProcess () {
    try {
      this.sock?.destroy()
    } catch {}
    try {
      if (this.proc && this.proc.exitCode === null) this.proc.kill()
    } catch {}
    this.sock = null
    this.proc = null
    this.ready = false
    if (this.socketPath) {
      try {
        fs.rmSync(this.socketPath, { force: true })
      } catch {}
    }
  }

  destroy () {
    this._stopPoll()
    this.current = null
    this._rejectPending(new Error('mpv cerrado'))
    this._cleanupProcess()
  }
}
