import express from 'express'
import fs from 'node:fs'
import { mimeFor } from './media-utils.js'

export function createStreamRouter ({ torrents, hls }) {
  const router = express.Router()

  const dlnaHeaders = (res) => {
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Accept-Ranges', 'bytes')
    res.setHeader('transferMode.dlna.org', 'Streaming')
    res.setHeader('contentFeatures.dlna.org', 'DLNA.ORG_OP=01;DLNA.ORG_CI=0;DLNA.ORG_FLAGS=01700000000000000000000000000000')
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
    res.setHeader('Expires', '0')
  }

  const parseRange = (header, size) => {
    if (!header) return null
    const m = /^bytes=(\d*)-(\d*)$/.exec(String(header).trim())
    if (!m) return 'invalid'
    let start
    let end
    if (m[1] === '' && m[2] === '') return 'invalid'
    if (m[1] === '') {
      const suffix = Number(m[2])
      if (!Number.isFinite(suffix) || suffix <= 0) return 'invalid'
      start = Math.max(0, size - suffix)
      end = size - 1
    } else {
      start = Number(m[1])
      end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1)
    }
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start > end || start >= size) return 'invalid'
    return { start, end }
  }

  const streamHandler = (req, res) => {
    const { id, index } = req.params
    const found = torrents.getFile(id, index)
    if (!found) {
      res.status(404).json({ error: 'Archivo no disponible (metadatos pendientes o descarga eliminada)' })
      return
    }
    const { file } = found
    const total = file.length
    if (!total) {
      res.status(404).json({ error: 'Archivo vacío' })
      return
    }

    const rangeHeader = req.headers.range
    const range = parseRange(rangeHeader, total)
    if (range === 'invalid') {
      res.status(416)
      res.setHeader('Content-Range', `bytes */${total}`)
      res.end()
      return
    }

    dlnaHeaders(res)
    res.setHeader('Content-Type', mimeFor(file.name))
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(file.name)}`)

    let start = 0
    let end = total - 1
    if (range) {
      start = range.start
      end = range.end
      res.status(206)
      res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`)
    } else {
      res.status(200)
    }
    res.setHeader('Content-Length', end - start + 1)

    if (req.method === 'HEAD') {
      res.end()
      return
    }

    let stream
    try {
      stream = file.createReadStream({ start, end })
    } catch (err) {
      res.status(500).json({ error: err.message })
      return
    }
    let finished = false
    const cleanup = () => {
      if (finished) return
      finished = true
      try {
        stream.destroy()
      } catch {}
    }
    req.on('close', cleanup)
    res.on('close', cleanup)
    stream.on('error', (err) => {
      console.error('[stream]', err.message)
      if (!res.headersSent) res.status(500).json({ error: err.message })
      else res.destroy(err)
    })
    stream.pipe(res)
  }

  router.get('/stream/:id/:index', streamHandler)
  router.get('/stream/:id/:index/:name', streamHandler)
  router.head('/stream/:id/:index', streamHandler)
  router.head('/stream/:id/:index/:name', streamHandler)

  const playlistHandler = (audio = null) => async (req, res) => {
    try {
      const session = await hls.getPlaylist(req.params.id, req.params.index, audio)
      res.setHeader('Access-Control-Allow-Origin', '*')
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl')
      res.sendFile(session.playlist)
    } catch (err) {
      res.status(500).json({ error: err.message })
    }
  }

  const segmentHandler = (audio = null) => (req, res) => {
    const found = hls.getSegment(req.params.id, req.params.index, req.params.seg, audio)
    if (!found) {
      res.status(404).end()
      return
    }
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Content-Type', 'video/mp2t')
    res.setHeader('Cache-Control', 'public, max-age=60')
    res.sendFile(found.filePath, (err) => {
      if (err && !res.headersSent) {
        if (!fs.existsSync(found.filePath)) res.status(404).end()
      }
    })
  }

  router.get('/hls/:id/:index/index.m3u8', playlistHandler(null))
  router.get('/hls/:id/:index/a/:audio/index.m3u8', (req, res, next) => {
    if (!/^\d{1,4}$/.test(String(req.params.audio))) {
      res.status(400).json({ error: 'Pista de audio no válida' })
      return
    }
    playlistHandler(Number(req.params.audio))(req, res, next)
  })
  router.get('/hls/:id/:index/:seg', segmentHandler(null))
  router.get('/hls/:id/:index/a/:audio/:seg', (req, res, next) => {
    if (!/^\d{1,4}$/.test(String(req.params.audio))) {
      res.status(400).end()
      return
    }
    segmentHandler(Number(req.params.audio))(req, res, next)
  })

  return router
}
