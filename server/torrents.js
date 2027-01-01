import { EventEmitter } from 'node:events'
import fs from 'node:fs'
import path from 'node:path'
import WebTorrent from 'webtorrent'
import { DOWNLOAD_DIR, TORRENT_DIR } from './config.js'
import { store } from './store.js'
import { buildMagnet, extractInfoHash, magnetName, isVideoFile, isAudioFile, isSubtitleFile, isPlayableFile, isSampleFile } from './media-utils.js'
import { detectLanguages } from './languages.js'

export class TorrentManager extends EventEmitter {
  constructor () {
    super()
    const uploadLimit = Math.max(64 * 1024, Number(process.env.PEDROFLIX_UPLOAD_LIMIT) || 512 * 1024)
    this.client = new WebTorrent({
      maxConns: 60,
      dht: true,
      utp: true,
      lsd: false,
      natUpnp: false,
      natPmp: false,
      seedOutgoingConnections: false,
      uploadLimit
    })
    this.client.on('error', (err) => console.error('[webtorrent]', err?.message || err))
    this.paused = false
    this._tick = setInterval(() => {
      if (this._hasActive()) this.emit('update')
    }, 1000)
    this._tick.unref?.()
  }

  async init () {
    for (const rec of Object.values(store.data.downloads)) {
      if (!rec?.infoHash) continue
      this._attach(rec)
    }
  }

  _hasActive () {
    return this.client.torrents.some((t) => !t.done && !t.paused)
  }

  _record (id) {
    return store.data.downloads[String(id || '').toLowerCase()] || null
  }

  _find (hash) {
    const key = String(hash || '').toLowerCase()
    return this.client.torrents.find((t) => t.infoHash === key && !t.destroyed) || null
  }

  _ensureRecord (id) {
    const key = String(id || '').toLowerCase()
    if (!store.data.downloads[key]) {
      store.data.downloads[key] = { id: key, infoHash: key, addedAt: Date.now() }
    }
    return store.data.downloads[key]
  }

  _metaPath (hash) {
    return path.join(TORRENT_DIR, `${String(hash || '').toLowerCase()}.torrent`)
  }

  _saveMeta (torrent) {
    try {
      if (!torrent?.infoHash || !torrent.torrentFile) return
      const dest = this._metaPath(torrent.infoHash)
      const tmp = `${dest}.tmp`
      fs.writeFileSync(tmp, torrent.torrentFile)
      fs.renameSync(tmp, dest)
    } catch {}
  }

  _hasLocalFiles (rec) {
    if (!rec?.files?.length) return false
    const primary = rec.files.find((f) => f.index === rec.primaryFile) || rec.files.find((f) => f.playable && !f.sample) || rec.files[0]
    if (!primary?.path) return false
    try {
      return fs.statSync(path.join(DOWNLOAD_DIR, primary.path)).isFile()
    } catch {
      return false
    }
  }

  _attach (rec) {
    const key = rec.infoHash || rec.id
    const existing = this._find(key)
    if (existing) {
      this._bind(existing, rec)
      return existing
    }
    let torrent
    const canSkipVerify = !!rec.completed && this._hasLocalFiles(rec)
    const metaPath = this._metaPath(key)
    try {
      if (fs.existsSync(metaPath)) {
        const buf = fs.readFileSync(metaPath)
        if (buf.length > 0) {
          torrent = this.client.add(buf, { path: DOWNLOAD_DIR, skipVerify: canSkipVerify })
        }
      }
    } catch (err) {
      console.warn('[torrents] metadata cache:', err.message)
      torrent = null
    }
    if (!torrent) {
      try {
        torrent = this.client.add(rec.magnet || buildMagnet(key, rec.name || ''), { path: DOWNLOAD_DIR, skipVerify: canSkipVerify })
      } catch (err) {
        rec.error = err?.message || String(err)
        this.emit('update')
        return null
      }
    }
    this._bind(torrent, rec)
    return torrent
  }

  _bind (torrent, rec) {
    if (torrent.__pedroflixBound === rec.id) return
    torrent.__pedroflixBound = rec.id

    const syncFiles = () => {
      try {
        const files = torrent.files.map((f, index) => ({
          index,
          name: f.name,
          path: f.path,
          length: f.length,
          type: f.type,
          video: isVideoFile(f.name),
          audio: isAudioFile(f.name),
          subtitle: isSubtitleFile(f.name),
          playable: isPlayableFile(f.name),
          sample: isSampleFile(f.name)
        }))
        files.sort((a, b) => a.index - b.index)
        rec.files = files
        rec.name = torrent.name || rec.name
        rec.size = torrent.length || rec.size || 0
        rec.length = torrent.length || rec.length || 0
        rec.error = null
        const candidates = files.filter((f) => f.playable && !f.sample)
        const pool = candidates.length ? candidates : files.filter((f) => f.playable)
        const videos = pool.filter((f) => f.video)
        const best = (videos.length ? videos : pool).sort((a, b) => b.length - a.length)[0]
        rec.primaryFile = best ? best.index : null
        store.save()
      } catch (err) {
        console.error('[torrents] syncFiles:', err.message)
      }
      this.emit('update')
    }

    torrent.on('metadata', () => {
      this._saveMeta(torrent)
      syncFiles()
    })
    torrent.on('ready', () => {
      this._saveMeta(torrent)
      syncFiles()
      if (rec.paused) torrent.pause()
    })
    torrent.on('done', () => {
      rec.completed = true
      rec.error = null
      store.save()
      this.emit('update')
      this.emit('complete', this.serialize(rec))
    })
    torrent.on('error', (err) => {
      rec.error = err?.message || String(err)
      store.save()
      this.emit('update')
    })
    torrent.on('warning', (err) => {
      console.warn('[torrent warning]', err?.message || err)
    })

    if (torrent.ready) {
      this._saveMeta(torrent)
      syncFiles()
      if (rec.paused) torrent.pause()
    } else if (torrent.torrentFile) {
      this._saveMeta(torrent)
    }
  }

  add ({ magnet, infoHash, name, size, category, provider } = {}) {
    let hash = infoHash ? String(infoHash).toLowerCase() : null
    if (!hash && magnet) hash = extractInfoHash(magnet)
    if (!hash) throw new Error('Magnet o infoHash inválido')

    const existing = this._record(hash)
    if (existing) {
      const torrent = this._find(hash)
      if (!torrent) this._attach(existing)
      return { record: this.serialize(existing), existed: true }
    }

    const cleanName = name || magnetName(magnet) || hash
    const rec = {
      id: hash,
      infoHash: hash,
      magnet: magnet || buildMagnet(hash, cleanName),
      name: cleanName,
      size: size || 0,
      category: category || 'other',
      provider: provider || 'manual',
      addedAt: Date.now(),
      completed: false,
      paused: false,
      files: [],
      primaryFile: null,
      error: null
    }
    store.data.downloads[hash] = rec
    store.save()
    this._attach(rec)
    this.emit('update')
    return { record: this.serialize(rec), existed: false }
  }

  pause (id) {
    const rec = this._record(id)
    if (!rec) throw new Error('Descarga no encontrada')
    rec.paused = true
    const torrent = this._find(rec.infoHash)
    if (torrent && !torrent.destroyed) torrent.pause()
    store.save()
    this.emit('update')
    return this.serialize(rec)
  }

  resume (id) {
    const rec = this._record(id)
    if (!rec) throw new Error('Descarga no encontrada')
    rec.paused = false
    const torrent = this._find(rec.infoHash)
    if (!torrent) {
      this._attach(rec)
    } else if (!torrent.destroyed) {
      torrent.resume()
    }
    store.save()
    this.emit('update')
    return this.serialize(rec)
  }

  _localFileWrapper (meta) {
    if (!meta?.path) return null
    const localPath = path.join(DOWNLOAD_DIR, meta.path)
    let stat
    try {
      stat = fs.statSync(localPath)
    } catch {
      return null
    }
    if (!stat.isFile()) return null
    const length = meta.length || stat.size
    return {
      name: meta.name,
      path: meta.path,
      length,
      localPath,
      createReadStream: (opts = {}) => {
        const streamOpts = {}
        if (Number.isFinite(opts?.start)) streamOpts.start = opts.start
        if (Number.isFinite(opts?.end)) streamOpts.end = opts.end
        return fs.createReadStream(localPath, streamOpts)
      }
    }
  }

  prepareForPlay (id, fileIndex) {
    const rec = this._record(id)
    if (!rec) throw new Error('Descarga no encontrada')
    const torrent = this._find(rec.infoHash)
    const index = (fileIndex !== undefined && fileIndex !== null && fileIndex !== '' && Number.isInteger(Number(fileIndex)))
      ? Number(fileIndex)
      : (rec.primaryFile ?? null)
    if (index == null || index < 0) throw new Error('Obteniendo metadatos del torrent, espera unos segundos')
    if (rec.paused || (torrent && torrent.paused)) this.resume(rec.infoHash)
    const meta = rec.files?.find((f) => f.index === index)
    if (meta && !meta.playable) throw new Error('Este archivo no es de vídeo ni audio')

    if (torrent && torrent.ready && torrent.files && index < torrent.files.length) {
      const file = torrent.files[index]
      if (!file.length) throw new Error('El archivo está vacío')
      try { file.select(1) } catch {}
      return { torrent, file, index, meta: meta || { index, name: file.name, video: isVideoFile(file.name), audio: isAudioFile(file.name), length: file.length } }
    }

    const localFile = this._localFileWrapper(meta)
    if (!localFile) {
      if (!torrent) throw new Error('El torrent no está activo')
      throw new Error('Obteniendo metadatos del torrent, espera unos segundos')
    }
    if (!localFile.length) throw new Error('El archivo está vacío')
    return { torrent, file: localFile, index, meta: meta || { index, name: localFile.name, video: isVideoFile(localFile.name), audio: isAudioFile(localFile.name), length: localFile.length } }
  }

  getFile (id, fileIndex) {
    const rec = this._record(id)
    if (!rec) return null
    const torrent = this._find(rec.infoHash)
    const index = Number(fileIndex)
    if (!Number.isInteger(index) || index < 0) return null
    if (torrent && torrent.ready && torrent.files && index < torrent.files.length) {
      return { rec, torrent, file: torrent.files[index], index }
    }
    const meta = rec.files?.find((f) => f.index === index)
    const localFile = this._localFileWrapper(meta)
    if (localFile) return { rec, torrent, file: localFile, index, local: true }
    return null
  }

  async remove (id, { deleteData = false } = {}) {
    const rec = this._record(id)
    if (!rec) throw new Error('Descarga no encontrada')
    const hash = rec.infoHash
    const torrent = this._find(hash)
    if (torrent && !torrent.destroyed) {
      await new Promise((resolve) => {
        try {
          torrent.destroy({ destroyStore: !!deleteData }, () => resolve())
        } catch {
          resolve()
        }
        setTimeout(resolve, 4000)
      })
    }
    if (deleteData) this._deleteFiles(rec)
    delete store.data.downloads[hash]
    store.save()
    this.emit('update')
    return true
  }

  _deleteFiles (rec) {
    const targets = new Set()
    if (rec.name) targets.add(path.join(DOWNLOAD_DIR, rec.name))
    for (const f of rec.files || []) {
      if (f.path) targets.add(path.join(DOWNLOAD_DIR, f.path))
    }
    const root = path.resolve(DOWNLOAD_DIR)
    for (const target of targets) {
      const resolved = path.resolve(target)
      if (!resolved.startsWith(root + path.sep) && resolved !== root) continue
      try {
        fs.rmSync(resolved, { recursive: true, force: true })
      } catch {}
    }
  }

  serialize (rec) {
    const torrent = this._find(rec.infoHash)
    let status = 'metadata'
    let progress = rec.completed ? 1 : 0
    let downloaded = 0
    let speed = 0
    let uploadSpeed = 0
    let peers = 0
    let eta = null
    let ratio = 0
    let uploaded = 0
    const hasLocalCompleted = !!rec.completed && this._hasLocalFiles(rec)

    if (rec.error && !torrent) {
      status = 'error'
    } else if (torrent) {
      const ready = torrent.ready || (torrent.files && torrent.files.length > 0)
      if (torrent.done) {
        status = 'completed'
        progress = 1
      } else if (rec.paused || torrent.paused) {
        status = 'paused'
      } else if (!torrent.ready) {
        status = 'metadata'
      } else if (torrent.numPeers === 0) {
        status = rec.files?.length ? 'searching' : 'metadata'
      } else {
        status = 'downloading'
      }
      progress = torrent.progress || 0
      downloaded = torrent.downloaded || 0
      uploaded = torrent.uploaded || 0
      speed = torrent.downloadSpeed || 0
      uploadSpeed = torrent.uploadSpeed || 0
      peers = torrent.numPeers || 0
      ratio = torrent.ratio || 0
      if (speed > 0 && !torrent.done) eta = Math.max(0, (torrent.length - (torrent.downloaded || 0)) / speed * 1000)
      if (torrent.done) status = 'completed'
      if (!torrent.destroyed && torrent.ready && rec.error) rec.error = null
      if (rec.completed && !torrent.done && status !== 'paused') {
        status = 'downloading'
      }
      if (hasLocalCompleted) {
        status = 'completed'
        progress = 1
        if (!downloaded) downloaded = rec.size || torrent.length || 0
      }
    } else if (rec.completed) {
      status = 'completed'
      progress = 1
      downloaded = rec.size || 0
    } else if (rec.paused) {
      status = 'paused'
    } else {
      status = 'error'
    }

    return {
      id: rec.id,
      infoHash: rec.infoHash,
      name: rec.name,
      magnet: rec.magnet,
      size: rec.size || torrent?.length || 0,
      category: rec.category || 'other',
      provider: rec.provider || 'manual',
      addedAt: rec.addedAt,
      completed: !!(torrent?.done || rec.completed),
      paused: !!rec.paused,
      error: rec.error || null,
      status,
      progress,
      downloaded,
      uploaded,
      speed,
      uploadSpeed,
      peers,
      ratio,
      eta,
      primaryFile: rec.primaryFile ?? null,
      languages: detectLanguages(rec.name, ...(rec.files || []).map((f) => f.name)),
      files: rec.files || []
    }
  }

  list () {
    return Object.values(store.data.downloads)
      .map((rec) => this.serialize(rec))
      .sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0))
  }

  destroy () {
    clearInterval(this._tick)
    try {
      this.client.destroy()
    } catch {}
  }
}
