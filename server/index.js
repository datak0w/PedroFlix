import express from 'express'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { Server as SocketIOServer } from 'socket.io'
import QRCode from 'qrcode'
import {
  PORT,
  HOST,
  APP_NAME,
  APP_TAGLINE,
  WEB_DIST,
  ROOT,
  DOWNLOAD_DIR,
  lanUrls,
  lanAddresses,
  pickLanIpFor
} from './config.js'
import { store } from './store.js'
import { TorrentManager } from './torrents.js'
import { searchAll, PROVIDERS } from './search/index.js'
import { HlsManager } from './hls.js'
import { createStreamRouter } from './stream.js'
import { PlayerManager } from './players/player.js'
import { TvService } from './players/tv.js'
import { extractInfoHash, magnetName } from './media-utils.js'
import { artwork } from './artwork.js'
import { TrackService, createTracksRouter } from './tracks.js'
import { getDiscover, warmDiscover } from './discover.js'

const torrents = new TorrentManager()
const tv = new TvService({ store })
const tracks = new TrackService({ torrents })
const player = new PlayerManager({ torrents, tv, tracks, store })
const hls = new HlsManager(torrents)

const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '1mb' }))
app.use('/api', (req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS')
  if (req.method === 'OPTIONS') {
    res.status(204).end()
    return
  }
  next()
})

const wrap = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next)
}

const version = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version || '1.0.0'
  } catch {
    return '1.0.0'
  }
})()

const hasBinary = (bin) => {
  try {
    return spawnSync(bin, ['-version'], { stdio: 'ignore' }).status === 0 ||
      spawnSync(bin, ['--version'], { stdio: 'ignore' }).status === 0
  } catch {
    return false
  }
}
const hasMpv = hasBinary('mpv')
const hasFfmpeg = hasBinary('ffmpeg')

const qrCache = new Map()
async function qrFor (url) {
  if (!qrCache.has(url)) {
    const dataUrl = await QRCode.toDataURL(url, {
      margin: 1,
      width: 320,
      color: { dark: '#081018', light: '#ffffff' }
    })
    qrCache.set(url, dataUrl)
  }
  return qrCache.get(url)
}

const PUBLIC_SETTING_KEYS = ['uiLang', 'searchLang', 'preferredAudioLang', 'preferredSubtitleLang', 'autoResume', 'defaultTarget', 'ccSize', 'providers']

function publicSettings () {
  const s = store.data.settings || {}
  const out = {}
  for (const key of PUBLIC_SETTING_KEYS) {
    if (s[key] !== undefined) out[key] = s[key]
  }
  return out
}

app.get('/api/settings', (req, res) => {
  res.json(publicSettings())
})

app.post('/api/settings', (req, res) => {
  const body = req.body || {}
  const current = store.data.settings || {}
  const patch = {}
  for (const key of PUBLIC_SETTING_KEYS) {
    if (!(key in body)) continue
    if (key === 'autoResume') patch[key] = !!body[key]
    else if (key === 'uiLang') patch[key] = ['es', 'en', 'it'].includes(body[key]) ? body[key] : current.uiLang || 'es'
    else if (key === 'searchLang') patch[key] = typeof body[key] === 'string' ? body[key].slice(0, 16) : current.searchLang || 'all'
    else if (key === 'defaultTarget') patch[key] = ['web', 'local', 'tv'].includes(body[key]) ? body[key] : current.defaultTarget || 'web'
    else if (key === 'ccSize') patch[key] = ['sm', 'md', 'lg'].includes(body[key]) ? body[key] : current.ccSize || 'md'
    else if (key === 'providers') {
      patch[key] = Array.isArray(body[key]) ? body[key].map((x) => String(x)).filter((x) => PROVIDERS[x]) : null
    } else {
      patch[key] = String(body[key] ?? '').slice(0, 16)
    }
  }
  if (Object.keys(patch).length) {
    Object.assign(store.data.settings, patch)
    store.save()
    io.emit('settings', publicSettings())
    player.notifySettings?.()
  }
  res.json(publicSettings())
})

app.post('/api/settings/reset-progress', (req, res) => {
  store.data.settings.playbackProgress = {}
  store.save()
  player.clearAllProgress?.()
  res.json({ ok: true })
})

app.get('/api/info', wrap(async (req, res) => {
  const addrs = lanAddresses()
  const primaryIp = pickLanIpFor()
  const primaryUrl = `http://${primaryIp}:${PORT}`
  const urls = [primaryUrl, ...lanUrls().filter((u) => u !== primaryUrl)]
  let qr = null
  try {
    qr = await qrFor(primaryUrl)
  } catch {}
  res.json({
    name: APP_NAME,
    tagline: APP_TAGLINE,
    version,
    port: PORT,
    urls,
    primaryUrl,
    qr,
    addresses: addrs,
    hasMpv,
    hasFfmpeg,
    platform: process.platform,
    downloadsDir: DOWNLOAD_DIR,
    providers: Object.entries(PROVIDERS).map(([id, p]) => ({ id, label: p.label }))
  })
}))

app.get('/api/artwork', wrap(async (req, res) => {
  const out = await artwork.lookup({
    title: req.query.title ? String(req.query.title) : '',
    year: req.query.year ? Number(req.query.year) : null,
    category: req.query.category ? String(req.query.category) : 'other',
    name: req.query.name ? String(req.query.name) : '',
    details: req.query.details === '1' || req.query.details === 'true'
  })
  res.setHeader('Cache-Control', 'public, max-age=300')
  res.json(out)
}))

app.get('/api/search', wrap(async (req, res) => {
  const q = String(req.query.q || '')
  const category = String(req.query.category || 'all')
  const lang = String(req.query.lang || 'all')
  const providers = req.query.providers ? String(req.query.providers).split(',').map((s) => s.trim()).filter(Boolean) : null
  const out = await searchAll(q, { category, providers, lang })
  res.json(out)
}))

app.get('/api/discover', (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=60')
  res.json(getDiscover())
})

app.get('/api/downloads', (req, res) => {
  res.json(torrents.list())
})

app.post('/api/downloads', wrap(async (req, res) => {
  const { magnet, infoHash, name, size, category, provider } = req.body || {}
  if (!magnet && !infoHash) throw new Error('Debes indicar un magnet o un infoHash')
  const hash = infoHash ? String(infoHash).toLowerCase() : extractInfoHash(magnet)
  if (!hash) throw new Error('El magnet no contiene un infoHash válido')
  const result = torrents.add({
    magnet,
    infoHash: hash,
    name: name || magnetName(magnet),
    size,
    category,
    provider
  })
  res.json(result)
}))

app.post('/api/downloads/:id/pause', wrap(async (req, res) => {
  res.json(torrents.pause(req.params.id))
}))

app.post('/api/downloads/:id/resume', wrap(async (req, res) => {
  res.json(torrents.resume(req.params.id))
}))

app.delete('/api/downloads/:id', wrap(async (req, res) => {
  const deleteData = req.query.deleteData === '1' || req.query.deleteData === 'true'
  await player.clearForTorrent(req.params.id)
  tracks.clearFileCache(req.params.id)
  await torrents.remove(req.params.id, { deleteData })
  res.json({ ok: true })
}))

app.post('/api/downloads/:id/play', wrap(async (req, res) => {
  const { fileIndex, target = 'web', useHls = false, tvId = null, deviceId = 'api', deviceName = 'API', startTime } = req.body || {}
  const state = await player.play({
    torrentId: req.params.id,
    fileIndex,
    target,
    useHls,
    tvId,
    deviceId,
    deviceName,
    startTime
  })
  res.json(state)
}))

app.get('/api/player', (req, res) => {
  res.json(player.getState())
})

app.post('/api/player/command', wrap(async (req, res) => {
  const { type, ...payload } = req.body || {}
  if (!type) throw new Error('Falta el comando')
  const state = await player.command(type, payload)
  res.json(state)
}))

app.get('/api/tv/devices', (req, res) => {
  res.json({ devices: tv.list(), discovering: tv.discovering })
})

app.post('/api/tv/discover', wrap(async (req, res) => {
  const devices = await tv.discover({ timeoutMs: Number(req.body?.timeoutMs) || 2600 })
  res.json({ devices, discovering: false })
}))

app.post('/api/tv/manual', wrap(async (req, res) => {
  const devices = await tv.addManual(req.body?.ip)
  res.json({ devices })
}))

app.post('/api/tv/preferred', wrap(async (req, res) => {
  const devices = tv.setPreferred(req.body?.tvId)
  res.json({ devices })
}))

app.post('/api/tv/key', wrap(async (req, res) => {
  await tv.sendKey(String(req.body?.key || ''), req.body?.tvId || null)
  res.json({ ok: true })
}))

app.use(createStreamRouter({ torrents, hls }))
app.use(createTracksRouter({ tracks }))

if (fs.existsSync(path.join(WEB_DIST, 'index.html'))) {
  app.use(express.static(WEB_DIST, {
    index: false,
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('index.html')) res.setHeader('Cache-Control', 'no-cache')
    }
  }))
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next()
    if (/^\/(api|stream|hls|socket\.io)(\/|$)/.test(req.path)) return next()
    res.setHeader('Cache-Control', 'no-cache')
    res.sendFile(path.join(WEB_DIST, 'index.html'))
  })
} else {
  app.get('/', (req, res) => {
    res.type('text/plain').send(`${APP_NAME} — ${APP_TAGLINE}\nAPI en /api. Ejecuta "npm run dev" o "npm run build && npm start" para la interfaz web.\n`)
  })
}

app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' })
})

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err)
  const status = err.status || (err.type === 'entity.parse.failed' ? 400 : 500)
  if (status >= 500) console.error('[api]', err)
  res.status(status).json({ error: err.message || 'Error interno' })
})

const server = http.createServer(app)
const io = new SocketIOServer(server, {
  cors: { origin: true, credentials: true },
  maxHttpBufferSize: 1e6
})

player.setSocketSender((socketId, command) => {
  io.to(socketId).emit('player:command', command)
})

let downloadsTimer = null
function scheduleDownloadsBroadcast () {
  if (downloadsTimer) return
  downloadsTimer = setTimeout(() => {
    downloadsTimer = null
    io.emit('downloads', torrents.list())
  }, 200)
}

torrents.on('update', scheduleDownloadsBroadcast)
torrents.on('complete', (rec) => {
  io.emit('downloads', torrents.list())
  io.emit('notify', { type: 'success', message: `Descarga completada: ${rec.name}` })
})
player.on('state', (state) => io.emit('player', state))
player.on('tvs', (list) => io.emit('tvs', list))

io.on('connection', (socket) => {
  const identify = (payload = {}) => {
    socket.data.deviceId = String(payload.deviceId || socket.id).slice(0, 120)
    socket.data.name = String(payload.name || 'Dispositivo').slice(0, 70)
    return {
      player: player.getState(),
      downloads: torrents.list(),
      tvs: tv.list(),
      settings: publicSettings()
    }
  }

  socket.on('hello', (payload, ack) => {
    if (typeof payload === 'function') {
      ack = payload
      payload = {}
    }
    const state = identify(payload || {})
    if (typeof ack === 'function') ack(state)
  })

  socket.on('player:play', async (payload, ack) => {
    if (!socket.data.deviceId) identify()
    try {
      const state = await player.play({
        ...(payload || {}),
        deviceId: socket.data.deviceId,
        deviceName: socket.data.name
      })
      if (typeof ack === 'function') ack({ ok: true, state })
    } catch (err) {
      if (typeof ack === 'function') ack({ ok: false, error: err.message })
    }
  })

  socket.on('player:command', async (payload, ack) => {
    try {
      const { type, ...rest } = payload || {}
      if (!type) throw new Error('Falta el comando')
      const state = await player.command(type, rest)
      if (typeof ack === 'function') ack({ ok: true, state })
    } catch (err) {
      if (typeof ack === 'function') ack({ ok: false, error: err.message })
    }
  })

  socket.on('player:claim', (payload, ack) => {
    if (typeof payload === 'function') {
      ack = payload
      payload = {}
    }
    if (!socket.data.deviceId) identify()
    try {
      const state = player.registerRenderer(socket.id, socket.data.deviceId, socket.data.name)
      if (typeof ack === 'function') ack({ ok: true, state })
    } catch (err) {
      if (typeof ack === 'function') ack({ ok: false, error: err.message })
    }
  })

  socket.on('player:release', () => {
    player.releaseRenderer(socket.id)
  })

  socket.on('player:state', (patch) => {
    player.rendererState(socket.id, patch || {})
  })

  socket.on('tv:discover', async (payload, ack) => {
    if (typeof payload === 'function') {
      ack = payload
      payload = {}
    }
    try {
      const devices = await tv.discover({ timeoutMs: Number(payload?.timeoutMs) || 2600 })
      if (typeof ack === 'function') ack({ ok: true, devices })
    } catch (err) {
      if (typeof ack === 'function') ack({ ok: false, error: err.message })
    }
  })

  socket.on('tv:key', async (payload, ack) => {
    try {
      await tv.sendKey(String(payload?.key || ''), payload?.tvId || null)
      if (typeof ack === 'function') ack({ ok: true })
    } catch (err) {
      if (typeof ack === 'function') ack({ ok: false, error: err.message })
    }
  })

  socket.on('tv:preferred', (payload, ack) => {
    try {
      const devices = tv.setPreferred(payload?.tvId)
      if (typeof ack === 'function') ack({ ok: true, devices })
    } catch (err) {
      if (typeof ack === 'function') ack({ ok: false, error: err.message })
    }
  })

  socket.on('disconnect', () => {
    player.rendererDisconnected(socket.id)
  })
})

await torrents.init()

server.listen(PORT, HOST, () => {
  console.log(`\n  ${APP_NAME} — ${APP_TAGLINE}`)
  console.log(`  Local:   http://localhost:${PORT}`)
  for (const u of lanUrls()) console.log(`  Red:     ${u}`)
  console.log(`  mpv: ${hasMpv ? 'sí' : 'no'} · ffmpeg: ${hasFfmpeg ? 'sí' : 'no'}`)
  console.log('')
  warmDiscover()
  tv.discover().catch((err) => console.warn('[tv] Descubrimiento inicial:', err.message))
})

let shuttingDown = false
function shutdown () {
  if (shuttingDown) return
  shuttingDown = true
  try {
    store.save()
    artwork._save?.()
    player.destroy()
    tv.destroy()
    hls.destroy()
    torrents.destroy()
  } catch {}
  io.close()
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(0), 1500).unref()
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
