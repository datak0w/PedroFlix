import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { PORT, SUBS_DIR } from './config.js'
import { extOf } from './media-utils.js'

const TEXT_SUB_CODECS = new Set([
  'subrip', 'srt', 'ass', 'ssa', 'webvtt', 'mov_text', 'text', 'microdvd',
  'subviewer', 'subviewer1', 'sami', 'realtext', 'stl', 'jacosub', 'mpl2', 'pjs', 'vplayer'
])

const LANG_LABELS = {
  spa: 'Español', eng: 'Inglés', por: 'Portugués', fra: 'Francés', deu: 'Alemán',
  ita: 'Italiano', jpn: 'Japonés', kor: 'Coreano', rus: 'Ruso', ara: 'Árabe',
  hin: 'Hindi', zho: 'Chino', cat: 'Catalán', eus: 'Euskera', glg: 'Gallego',
  lat: 'Latino', nld: 'Neerlandés', swe: 'Sueco', nor: 'Noruego', dan: 'Danes',
  fin: 'Finés', ell: 'Griego', heb: 'Hebreo', tur: 'Turco', pol: 'Polaco',
  tha: 'Tailandés', vie: 'Vietnamita', ind: 'Indonesio', ces: 'Checo',
  hun: 'Húngaro', ron: 'Rumano', ukr: 'Ucraniano', bul: 'Búlgaro',
  srp: 'Serbio', hrv: 'Croata', slk: 'Eslovaco', slv: 'Esloveno',
  mul: 'Varios idiomas', und: 'Desconocido'
}

const LANG_ALIASES = {
  spa: ['spa', 'es', 'esp', 'spanish', 'espanol', 'español', 'castellano', 'castilian'],
  eng: ['eng', 'en', 'english', 'ingles', 'inglés', 'sdh'],
  por: ['por', 'pt', 'portuguese', 'portugues', 'portugués', 'pob', 'brazilian'],
  fra: ['fra', 'fre', 'fr', 'french', 'frances', 'francés', 'francais'],
  deu: ['deu', 'ger', 'de', 'german', 'aleman', 'alemán', 'deutsch'],
  ita: ['ita', 'it', 'italian', 'italiano'],
  jpn: ['jpn', 'ja', 'japanese', 'japones', 'japonés'],
  kor: ['kor', 'ko', 'korean', 'coreano'],
  rus: ['rus', 'ru', 'russian', 'ruso'],
  ara: ['ara', 'ar', 'arabic', 'arabe', 'árabe'],
  hin: ['hin', 'hi', 'hindi'],
  zho: ['zho', 'chi', 'zh', 'chinese', 'chino', 'mandarin', 'cantonese'],
  cat: ['cat', 'ca', 'catalan', 'catalán'],
  eus: ['eus', 'baq', 'eu', 'basque', 'euskera', 'vasco'],
  glg: ['glg', 'gl', 'galician', 'gallego'],
  lat: ['lat', 'latino', 'latam'],
  nld: ['nld', 'dut', 'nl', 'dutch', 'neerlandes', 'holandes'],
  swe: ['swe', 'sv', 'swedish', 'sueco'],
  nor: ['nor', 'no', 'norwegian', 'noruego'],
  dan: ['dan', 'da', 'danish', 'danes'],
  fin: ['fin', 'fi', 'finnish', 'finlandes'],
  ell: ['ell', 'gre', 'el', 'greek', 'griego'],
  heb: ['heb', 'he', 'hebrew', 'hebreo'],
  tur: ['tur', 'tr', 'turkish', 'turco'],
  pol: ['pol', 'pl', 'polish', 'polaco'],
  tha: ['tha', 'th', 'thai', 'tailandes'],
  vie: ['vie', 'vi', 'vietnamese', 'vietnamita'],
  ind: ['ind', 'id', 'indonesian', 'indonesio'],
  ces: ['ces', 'cze', 'cs', 'czech', 'checo'],
  hun: ['hun', 'hu', 'hungarian', 'hungaro'],
  ron: ['ron', 'rum', 'ro', 'romanian', 'rumano'],
  ukr: ['ukr', 'uk', 'ukrainian', 'ucraniano'],
  mul: ['mul', 'multi'],
  und: ['und']
}

const ALIAS_TO_CANON = new Map()
for (const [canon, aliases] of Object.entries(LANG_ALIASES)) {
  for (const a of aliases) ALIAS_TO_CANON.set(a, canon)
}

export function normalizeLang (code) {
  if (!code) return ''
  const c = String(code).toLowerCase().trim()
  if (!c) return ''
  return ALIAS_TO_CANON.get(c) || c
}

export function languageLabel (code) {
  const canon = normalizeLang(code)
  if (!canon) return 'Desconocido'
  return LANG_LABELS[canon] || canon.toUpperCase()
}

export function guessSubtitleLanguage (fileName) {
  const base = String(fileName || '').replace(/\.[a-z0-9]{2,4}$/i, '')
  const tokens = base
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean)
  const forced = /\b(forced|forzad[oa]s?|signs|songs)\b/i.test(base)
  const cleaned = tokens.filter((t) => !['srt', 'vtt', 'ass', 'ssa', 'sub', 'txt', 'forced', 'forzados', 'forzadas', 'sdh', 'cc', 'subs', 'subtitle', 'subtitles', 'full', 'complete'].includes(t))
  let language = ''
  for (let i = cleaned.length - 1; i >= 0; i--) {
    const token = cleaned[i]
    const canon = ALIAS_TO_CANON.get(token)
    if (!canon || canon === 'und' || canon === 'mul') continue
    if (token.length <= 2) {
      if (i === 0) continue
      if (i < cleaned.length - 2) continue
    }
    language = canon
    break
  }
  return { language, forced }
}

const TEXT_EXTS = new Set(['srt', 'vtt', 'ass', 'ssa', 'txt', 'sub'])

function httpError (status, message) {
  const err = new Error(message)
  err.status = status
  return err
}

// ---------- subtitles conversion ----------

export function srtToVtt (text) {
  let t = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim()
  if (/^WEBVTT/.test(t)) return t
  // timestamps MM:SS,mmm -> 00:MM:SS.mmm
  t = t.replace(/(^|\n)(\d{1,2}):(\d{2})[,.](\d{1,3})(?=\s*-->)/g, (m, pre, mn, s, ms) => `${pre}00:${mn.padStart(2, '0')}:${s}.${ms.padEnd(3, '0')}`)
  // timestamps HH:MM:SS,mmm -> HH:MM:SS.mmm
  t = t.replace(/(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})/g, (m, h, mn, s, ms) => `${h.padStart(2, '0')}:${mn}:${s}.${ms.padEnd(3, '0')}`)
  // limpiar etiquetas de fuente propias de SRT
  t = t.replace(/<\/?font[^>]*>/gi, '')
  return `WEBVTT\n\n${t}\n`
}

export function assToVtt (text) {
  const raw = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  if (/^WEBVTT/.test(raw.trim())) return raw
  const fmtTime = (value) => {
    const m = /^(\d+):(\d{2}):(\d{2})[.:](\d{2,3})$/.exec(String(value || '').trim())
    if (!m) return null
    return `${m[1].padStart(2, '0')}:${m[2]}:${m[3]}.${m[4].padEnd(3, '0')}`
  }
  const lines = raw.split('\n')
  let inEvents = false
  let fields = []
  const cues = []
  for (const line of lines) {
    const trim = line.trim()
    if (/^\[events\]/i.test(trim)) { inEvents = true; continue }
    if (inEvents && /^\[/.test(trim)) { inEvents = false; continue }
    if (!inEvents) continue
    if (/^format:/i.test(trim)) {
      fields = trim.slice(trim.indexOf(':') + 1).split(',').map((s) => s.trim())
      continue
    }
    if (/^dialogue:/i.test(trim)) {
      const rest = line.slice(line.indexOf(':') + 1).trimStart()
      const parts = rest.split(',')
      if (!fields.length) fields = ['Layer', 'Start', 'End', 'Style', 'Name', 'MarginL', 'MarginR', 'MarginV', 'Effect', 'Text']
      const vals = parts.slice(0, fields.length - 1)
      vals.push(parts.slice(fields.length - 1).join(','))
      const obj = {}
      fields.forEach((f, i) => { obj[f] = (vals[i] ?? '').trim() })
      const start = fmtTime(obj.Start)
      const end = fmtTime(obj.End)
      let txt = obj.Text || ''
      txt = txt
        .replace(/\{[^}]*\}/g, '')
        .replace(/\\N/g, '\n')
        .replace(/\\n/g, '\n')
        .replace(/\\h/g, ' ')
        .replace(/<[^>]+>/g, '')
        .trim()
      if (start && end && txt) cues.push(`${start} --> ${end}\n${txt}`)
    }
  }
  return `WEBVTT\n\n${cues.join('\n\n')}\n`
}

export function convertSubtitleToVtt (text, ext) {
  const e = String(ext || '').toLowerCase()
  if (e === 'vtt') return srtToVtt(text)
  if (e === 'ass' || e === 'ssa') return assToVtt(text)
  if (e === 'srt' || e === 'txt') return srtToVtt(text)
  if (e === 'sub') {
    if (/\[script info\]/i.test(text)) return assToVtt(text)
    if (/-->/.test(text)) return srtToVtt(text)
    throw httpError(415, 'Los subtítulos .sub (MicroDVD/VobSub) no son compatibles con el reproductor web. Prueba en el PC con mpv.')
  }
  if (/-->/.test(text)) return srtToVtt(text)
  throw httpError(415, `Formato .${e} no compatible`)
}

// ---------- ffprobe / ffmpeg ----------

function runFfprobe (url, timeoutMs = 15000) {
  return new Promise((resolve) => {
    let proc
    try {
      proc = spawn('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', url], {
        stdio: ['ignore', 'pipe', 'pipe']
      })
    } catch (err) {
      resolve({ error: err.message })
      return
    }
    let out = ''
    let err = ''
    let done = false
    const finish = (res) => {
      if (done) return
      done = true
      clearTimeout(timer)
      resolve(res)
    }
    const timer = setTimeout(() => {
      try { proc.kill('SIGKILL') } catch {}
      finish({ error: 'tiempo de análisis agotado' })
    }, timeoutMs)
    proc.stdout.on('data', (c) => { out += c })
    proc.stderr.on('data', (c) => { err = (err + c).slice(-2000) })
    proc.on('error', (e) => {
      finish({ error: e.code === 'ENOENT' ? 'ffprobe no está instalado en el ordenador' : e.message })
    })
    proc.on('close', (code) => {
      if (code !== 0) {
        const last = err.trim().split('\n').filter(Boolean).slice(-1)[0]
        finish({ error: last || `ffprobe terminó con código ${code}` })
        return
      }
      try {
        finish({ data: JSON.parse(out) })
      } catch {
        finish({ error: 'respuesta inválida de ffprobe' })
      }
    })
  })
}

function runFfmpegText (args, timeoutMs = 45000, maxBytes = 12 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let proc
    try {
      proc = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'pipe'] })
    } catch (err) {
      reject(httpError(500, err.message))
      return
    }
    const chunks = []
    let total = 0
    let err = ''
    let done = false
    const finish = (fn, value) => {
      if (done) return
      done = true
      clearTimeout(timer)
      fn(value)
    }
    const timer = setTimeout(() => {
      try { proc.kill('SIGKILL') } catch {}
      finish(reject, httpError(504, 'No se pudieron extraer los subtítulos a tiempo. Si el archivo aún se está descargando, inténtalo cuando termine.'))
    }, timeoutMs)
    proc.stdout.on('data', (c) => {
      total += c.length
      if (total > maxBytes) {
        try { proc.kill('SIGKILL') } catch {}
        finish(reject, httpError(413, 'El archivo de subtítulos es demasiado grande'))
        return
      }
      chunks.push(c)
    })
    proc.stderr.on('data', (c) => { err = (err + c).slice(-2000) })
    proc.on('error', (e) => {
      finish(reject, httpError(500, e.code === 'ENOENT' ? 'ffmpeg no está instalado en el ordenador' : e.message))
    })
    proc.on('close', (code) => {
      if (code !== 0) {
        const last = err.trim().split('\n').filter(Boolean).slice(-1)[0] || `ffmpeg terminó con código ${code}`
        finish(reject, httpError(500, `No se pudieron extraer los subtítulos: ${last}`))
        return
      }
      finish(resolve, Buffer.concat(chunks).toString('utf8'))
    })
  })
}

export function parseProbe (data) {
  const streams = Array.isArray(data?.streams) ? data.streams : []
  const audio = []
  const subtitles = []
  let audioOrdinal = 0
  let subOrdinal = 0
  for (const s of streams) {
    const langRaw = s.tags?.language ? String(s.tags.language) : ''
    const language = normalizeLang(langRaw)
    const title = s.tags?.title ? String(s.tags.title).trim() : ''
    if (s.codec_type === 'audio') {
      const channels = Number(s.channels) || null
      const codec = String(s.codec_name || '').toLowerCase()
      const channelText = channels === 1 ? 'mono' : channels === 2 ? 'estéreo' : channels ? `${channels} canales` : ''
      const codecText = codec ? codec.toUpperCase() : ''
      audio.push({
        id: String(s.index),
        index: s.index,
        ordinal: audioOrdinal++,
        language: language || null,
        languageLabel: language ? languageLabel(language) : 'Idioma desconocido',
        title,
        codec,
        channels,
        channelLabel: channelText,
        default: !!s.disposition?.default,
        label: [language ? languageLabel(language) : 'Idioma desconocido', title, codecText, channelText].filter(Boolean).join(' · ')
      })
    } else if (s.codec_type === 'subtitle') {
      const codec = String(s.codec_name || '').toLowerCase()
      const textBased = TEXT_SUB_CODECS.has(codec) || codec.includes('text')
      const forced = !!s.disposition?.forced
      const isDefault = !!s.disposition?.default
      const labelParts = [
        language ? languageLabel(language) : 'Idioma desconocido',
        title,
        forced ? 'forzados' : '',
        textBased ? '' : 'imagen'
      ].filter(Boolean)
      subtitles.push({
        id: `embedded:${s.index}`,
        kind: 'embedded',
        source: 'embedded',
        index: s.index,
        ordinal: subOrdinal++,
        language: language || null,
        languageLabel: language ? languageLabel(language) : 'Idioma desconocido',
        title,
        codec,
        textBased,
        forced,
        default: isDefault,
        label: labelParts.join(' · ')
      })
    }
  }
  return {
    audio,
    subtitles,
    error: null,
    container: data?.format?.format_name || null
  }
}

export class TrackService {
  constructor ({ torrents }) {
    this.torrents = torrents
    this.cache = new Map()
    this.inflight = new Map()
    this.subCache = new Map()
    this.subInflight = new Map()
    try { fs.mkdirSync(SUBS_DIR, { recursive: true }) } catch {}
  }

  getExternalSubtitles (id, videoIndex) {
    const rec = this.torrents._record(id)
    if (!rec) return []
    return (rec.files || [])
      .filter((f) => f.subtitle && f.index !== Number(videoIndex))
      .map((f) => {
        const ext = extOf(f.name)
        const lang = guessSubtitleLanguage(f.name)
        const textBased = TEXT_EXTS.has(ext)
        const langText = lang.language ? languageLabel(lang.language) : 'Subtítulos'
        return {
          id: `external:${f.index}`,
          kind: 'external',
          source: 'external',
          fileIndex: f.index,
          index: f.index,
          language: lang.language || null,
          languageLabel: langText,
          title: f.name,
          codec: ext,
          textBased,
          forced: lang.forced,
          default: false,
          label: [langText, lang.forced ? 'forzados' : '', f.name].filter(Boolean).join(' · ')
        }
      })
  }

  async probe (id, index) {
    const key = `${String(id).toLowerCase()}:${Number(index)}`
    const now = Date.now()
    const cached = this.cache.get(key)
    if (cached && cached.expiresAt > now) return cached.result
    if (this.inflight.has(key)) return this.inflight.get(key)

    const task = this._doProbe(id, Number(index))
      .then((result) => {
        const ttl = result.error ? 8000 : 30 * 60 * 1000
        this.cache.set(key, { result, expiresAt: Date.now() + ttl })
        return result
      })
      .finally(() => this.inflight.delete(key))
    this.inflight.set(key, task)
    return task
  }

  async _doProbe (id, index) {
    const found = this.torrents.getFile(id, index)
    if (!found) return { audio: [], subtitles: [], error: 'Archivo no disponible' }
    const url = `http://127.0.0.1:${PORT}/stream/${String(id).toLowerCase()}/${index}/track-probe`
    const { data, error } = await runFfprobe(url, 15000)
    if (error || !data) {
      return {
        audio: [],
        subtitles: [],
        error: error || 'No se pudieron analizar las pistas del archivo'
      }
    }
    return parseProbe(data)
  }

  async getTracks (id, index) {
    const external = this.getExternalSubtitles(id, index)
    const probed = await this.probe(id, index)
    return {
      audio: probed.audio || [],
      subtitles: [...external, ...(probed.subtitles || [])],
      externalSubtitles: external,
      error: probed.error || null
    }
  }

  _readFile (file, maxBytes = 8 * 1024 * 1024, timeoutMs = 30000) {
    return new Promise((resolve, reject) => {
      const chunks = []
      let total = 0
      let done = false
      let stream
      const finish = (err, value) => {
        if (done) return
        done = true
        clearTimeout(timer)
        if (err) reject(err)
        else resolve(value)
      }
      const timer = setTimeout(() => {
        try { stream?.destroy() } catch {}
        finish(httpError(504, 'Tiempo agotado leyendo el archivo'))
      }, timeoutMs)
      try {
        stream = file.createReadStream()
      } catch (err) {
        finish(httpError(500, err.message))
        return
      }
      stream.on('data', (c) => {
        total += c.length
        if (total > maxBytes) {
          try { stream.destroy() } catch {}
          finish(httpError(413, 'Archivo de subtítulos demasiado grande'))
          return
        }
        chunks.push(c)
      })
      stream.on('end', () => finish(null, Buffer.concat(chunks)))
      stream.on('error', (err) => finish(httpError(500, err.message)))
    })
  }

  async getExternalVtt (id, fileIndex) {
    const found = this.torrents.getFile(id, fileIndex)
    if (!found) throw httpError(404, 'Archivo de subtítulos no disponible')
    const rec = this.torrents._record(id)
    const meta = rec?.files?.find((f) => f.index === Number(fileIndex)) || { name: found.file.name }
    const ext = extOf(meta.name)
    if (!TEXT_EXTS.has(ext)) throw httpError(415, `Formato .${ext} no compatible con el reproductor web`)
    const cacheKey = `ext:${String(id).toLowerCase()}:${Number(fileIndex)}:${found.file.length || 0}`
    if (this.subCache.has(cacheKey)) return this.subCache.get(cacheKey)
    if (this.subInflight.has(cacheKey)) return this.subInflight.get(cacheKey)
    const diskFile = path.join(SUBS_DIR, `${String(id).toLowerCase()}-ext-${Number(fileIndex)}.vtt`)
    const task = (async () => {
      if (fs.existsSync(diskFile)) {
        const cachedVtt = fs.readFileSync(diskFile, 'utf8')
        this.subCache.set(cacheKey, cachedVtt)
        return cachedVtt
      }
      const buf = await this._readFile(found.file, 8 * 1024 * 1024, 30000)
      const vtt = convertSubtitleToVtt(buf.toString('utf8'), ext)
      try { fs.writeFileSync(diskFile, vtt) } catch {}
      this.subCache.set(cacheKey, vtt)
      return vtt
    })().finally(() => this.subInflight.delete(cacheKey))
    this.subInflight.set(cacheKey, task)
    return task
  }

  async getEmbeddedVtt (id, videoIndex, streamIndex) {
    const found = this.torrents.getFile(id, videoIndex)
    if (!found) throw httpError(404, 'Archivo de vídeo no disponible')
    const streamIdx = Number(streamIndex)
    const probed = await this.probe(id, videoIndex)
    if (probed.error) {
      throw httpError(503, `No se pudieron analizar los subtítulos incrustados (${probed.error})`)
    }
    const track = (probed.subtitles || []).find((t) => t.kind === 'embedded' && t.index === streamIdx)
    if (!track) throw httpError(404, 'Subtítulo incrustado no encontrado')
    if (!track.textBased) {
      throw httpError(415, 'Este subtítulo está en formato de imagen (PGS/VobSub) y no se puede mostrar en el navegador. Prueba en el PC con mpv.')
    }
    const key = `emb:${String(id).toLowerCase()}:${Number(videoIndex)}:${streamIdx}`
    if (this.subCache.has(key)) return this.subCache.get(key)
    if (this.subInflight.has(key)) return this.subInflight.get(key)
    const diskFile = path.join(SUBS_DIR, `${String(id).toLowerCase()}-${Number(videoIndex)}-s${streamIdx}.vtt`)
    const task = (async () => {
      if (fs.existsSync(diskFile)) {
        const cachedVtt = fs.readFileSync(diskFile, 'utf8')
        this.subCache.set(key, cachedVtt)
        return cachedVtt
      }
      const url = `http://127.0.0.1:${PORT}/stream/${String(id).toLowerCase()}/${Number(videoIndex)}/embedded-subs`
      const args = [
        '-hide_banner', '-loglevel', 'error', '-nostdin',
        '-i', url,
        '-map', `0:${streamIdx}`,
        '-vn', '-an', '-dn',
        '-c:s', 'webvtt', '-f', 'webvtt', 'pipe:1'
      ]
      let vtt = await runFfmpegText(args, 45000)
      if (!/^WEBVTT/.test(vtt.trim())) vtt = `WEBVTT\n\n${vtt}`
      try { fs.writeFileSync(diskFile, vtt) } catch {}
      this.subCache.set(key, vtt)
      return vtt
    })().finally(() => this.subInflight.delete(key))
    this.subInflight.set(key, task)
    return task
  }

  clearFileCache (id) {
    const prefix = `${String(id).toLowerCase()}:`
    for (const key of [...this.cache.keys()]) {
      if (key.startsWith(prefix)) this.cache.delete(key)
    }
  }
}

export function createTracksRouter ({ tracks }) {
  const router = express.Router()
  const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)

  router.get('/api/media/:id/:index/tracks', wrap(async (req, res) => {
    res.json(await tracks.getTracks(req.params.id, req.params.index))
  }))

  router.get('/api/subtitles/:id/external/:fileIndex', wrap(async (req, res) => {
    const vtt = await tracks.getExternalVtt(req.params.id, req.params.fileIndex)
    res.setHeader('Content-Type', 'text/vtt; charset=utf-8')
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.send(vtt)
  }))

  router.get('/api/subtitles/:id/embedded/:videoIndex/:streamIndex', wrap(async (req, res) => {
    const vtt = await tracks.getEmbeddedVtt(req.params.id, req.params.videoIndex, req.params.streamIndex)
    res.setHeader('Content-Type', 'text/vtt; charset=utf-8')
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.send(vtt)
  }))

  return router
}
