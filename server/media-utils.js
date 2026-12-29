import path from 'node:path'

export const TRACKERS = [
  'udp://tracker.opentrackr.org:1337/announce',
  'udp://open.stealth.si:80/announce',
  'udp://tracker.torrent.eu.org:451/announce',
  'udp://tracker.dler.org:6969/announce',
  'udp://exodus.desync.com:6969/announce',
  'udp://open.demonii.com:1337/announce',
  'udp://tracker.openbittorrent.com:6969/announce',
  'https://tracker.moeblog.cn:443/announce',
  'http://tracker.opentrackr.org:1337/announce'
]

export function buildMagnet (infoHash, name = '', extraTrackers = []) {
  const hash = String(infoHash || '').toLowerCase()
  const params = [`xt=urn:btih:${hash}`]
  if (name) params.push(`dn=${encodeURIComponent(name)}`)
  for (const tr of new Set([...TRACKERS, ...extraTrackers])) {
    params.push(`tr=${encodeURIComponent(tr)}`)
  }
  return `magnet:?${params.join('&')}`
}

export function extractInfoHash (str) {
  if (!str) return null
  const s = String(str).trim()
  const m = /xt=urn:btih:([a-fA-F0-9]{40}|[a-zA-Z2-7]{32})/.exec(s)
  if (m) return m[1].toLowerCase()
  if (/^[a-fA-F0-9]{40}$/.test(s)) return s.toLowerCase()
  return null
}

export function magnetName (str) {
  const m = /[?&]dn=([^&]+)/.exec(String(str || ''))
  if (!m) return null
  try {
    return decodeURIComponent(m[1].replace(/\+/g, ' '))
  } catch {
    return m[1]
  }
}

const VIDEO_EXT = new Set(['mp4', 'm4v', 'mkv', 'webm', 'avi', 'mov', 'wmv', 'flv', 'ts', 'm2ts', 'mpg', 'mpeg', 'ogv', '3gp', 'vob'])
const AUDIO_EXT = new Set(['mp3', 'flac', 'aac', 'm4a', 'ogg', 'opus', 'wav', 'wma', 'ac3', 'dts'])
const SUB_EXT = new Set(['srt', 'vtt', 'ass', 'ssa', 'sub', 'idx'])

export function extOf (name) {
  return path.extname(String(name || '')).slice(1).toLowerCase()
}

export function isVideoFile (name) {
  return VIDEO_EXT.has(extOf(name))
}

export function isAudioFile (name) {
  return AUDIO_EXT.has(extOf(name))
}

export function isSubtitleFile (name) {
  return SUB_EXT.has(extOf(name))
}

export function isPlayableFile (name) {
  return isVideoFile(name) || isAudioFile(name)
}

export function isSampleFile (name) {
  const base = path.basename(String(name || ''))
  return /\bsample\b/i.test(base) || /^sample[-_.]/i.test(base)
}

const MIME = {
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  webm: 'video/webm',
  mkv: 'video/x-matroska',
  avi: 'video/x-msvideo',
  mov: 'video/quicktime',
  wmv: 'video/x-ms-wmv',
  flv: 'video/x-flv',
  ts: 'video/mp2t',
  m2ts: 'video/mp2t',
  mpg: 'video/mpeg',
  mpeg: 'video/mpeg',
  ogv: 'video/ogg',
  '3gp': 'video/3gpp',
  mp3: 'audio/mpeg',
  flac: 'audio/flac',
  aac: 'audio/aac',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
  opus: 'audio/ogg',
  wav: 'audio/wav',
  srt: 'application/x-subrip',
  vtt: 'text/vtt',
  ass: 'text/plain',
  ssa: 'text/plain'
}

export function mimeFor (name) {
  return MIME[extOf(name)] || 'application/octet-stream'
}

export function parseBytes (value) {
  if (typeof value === 'number') return value
  const m = /^([\d.,]+)\s*([KMGT]?i?B)?$/i.exec(String(value || '').trim())
  if (!m) return 0
  const n = Number(m[1].replace(',', '.'))
  const unit = (m[2] || 'B').toUpperCase()
  const mult = {
    B: 1,
    KB: 1e3,
    KIB: 1024,
    MB: 1e6,
    MIB: 1024 ** 2,
    GB: 1e9,
    GIB: 1024 ** 3,
    TB: 1e12,
    TIB: 1024 ** 4
  }[unit] || 1
  return Math.round(n * mult)
}

export function inferCategory (name, fallback = 'other') {
  const n = String(name || '')
  if (/anime|\[(?:subsplease|horriblesubs|erai-raws|nyaasi)\]/i.test(n)) return 'anime'
  if (/\bS\d{1,2}\s?E\d{1,3}\b/i.test(n) || /\bS\d{1,2}(?:E\d{1,3})?(?:\s|$|\.|\[)/i.test(n) || /\b(?:season|temporada)\s*\d+/i.test(n)) return 'tv'
  if (/\.(mp3|flac|aac|m4a|ogg|opus|wav)$/i.test(n)) return 'audio'
  if (/\.(srt|vtt|ass)$/i.test(n)) return 'other'
  if (/\b(19|20)\d{2}\b/.test(n) && /\b(1080p|720p|2160p|4k|bluray|blu-ray|web-?dl|webrip|hdrip|dvdrip|brrip|remux|x264|x265|hevc|hdtv)\b/i.test(n)) return 'movie'
  if (/\b(1080p|720p|2160p|4k|bluray|blu-ray|web-?dl|webrip|brrip|remux|x264|x265|hevc)\b/i.test(n)) return /S\d{1,2}/i.test(n) ? 'tv' : fallback === 'other' ? 'movie' : fallback
  return fallback
}

export function sanitizeFileName (name) {
  return String(name || '').replace(/[\\/:*?"<>|]/g, '_').slice(0, 180)
}

export function normalizeTitleKey (value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const RELEASE_STRONG_TAGS = /^(2160p|4k|uhd|fhd|1080p|1080i|720p|576p|480p|bluray|blu-ray|bdrip|brrip|bdremux|remux|web-dl|webdl|webrip|web-rip|hdrip|hdtv|hdtvrip|dvdrip|dvdscr|hi-def|hidef|ultra-hd|ultrahd|ultra|hdts|hdcam|hdr|hdr10|hdr10\+|dovi|dolbyvision|truehd|atmos|dts|dtshd|dts-hd|ddp5|dd5|ac3|eac3|x264|x265|h264|h265|h\.264|h\.265|hevc|avc|av1|10bit|8bit|proper|repack|rerip|remastered|extended|unrated|uncut|internal|limited)$/i
const VIDEO_EXTS_RE = /\.(?:mp4|m4v|mkv|avi|mov|webm|wmv|flv|ts|m2ts|mpg|mpeg|ogv|3gp|mp3|flac|aac|m4a|ogg|opus|wav|iso|zip|rar)$/i
const MAX_RELEASE_YEAR = new Date().getFullYear() + 2

function plausibleYear (token) {
  if (!/^(19|20)\d{2}$/.test(token)) return false
  const y = Number(token)
  return y >= 1900 && y <= MAX_RELEASE_YEAR
}

export function parseReleaseName (rawName) {
  const raw = String(rawName || '').trim()
  if (!raw) return { title: '', year: null, season: null, episode: null }

  let s = raw.replace(VIDEO_EXTS_RE, '')
  s = s.replace(/\s*\[[0-9a-f]{8,}\]\s*$/i, '')
  s = s.replace(/^(?:https?:\/\/\S+|www\.[^\s]+)\s*[-–—:|]*\s*/i, '')
  s = s.replace(/^(?:\[[^\]]+\]\s*)+/, '')
  let work = s
    .replace(/\[([^\]]*)\]|\(([^)]*)\)|\{([^}]*)\}/g, (m, a, b, c) => {
      const inner = (a ?? b ?? c ?? '').trim()
      return plausibleYear(inner) ? ` ${inner} ` : ' '
    })
    .replace(/[_]+/g, ' ')
    .replace(/[.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  if (!work) work = raw
  const tokens = work.split(' ').filter(Boolean)

  let season = null
  let episode = null
  let year = null
  let cut = tokens.length

  const beforeCutYear = (end) => {
    for (let i = end - 1; i >= 1; i--) {
      if (plausibleYear(tokens[i])) return { year: Number(tokens[i]), index: i }
    }
    return null
  }

  const isStrongTagToken = (i) => {
    const t = tokens[i]
    const clean = t.replace(/^[-–—]+|[-–—]+$/g, '').replace(/[,;:!?]+$/g, '')
    if (RELEASE_STRONG_TAGS.test(clean)) return true
    if (/^\d{3,4}[pi]$/i.test(clean)) return true
    if (/^web$/i.test(clean) && /^(dl|rip)$/i.test(tokens[i + 1] || '')) return true
    if (/^blu$/i.test(clean) && /^ray$/i.test(tokens[i + 1] || '')) return true
    return false
  }

  let firstTagIdx = tokens.length
  for (let i = 1; i < tokens.length; i++) {
    if (isStrongTagToken(i)) { firstTagIdx = i; break }
  }

  // 1) TV / episode markers (only before release tags)
  let tvCut = -1
  for (let i = 1; i < firstTagIdx; i++) {
    const t = tokens[i]
    let m = /^S(\d{1,2})(?:E(\d{1,3}))?$/i.exec(t)
    if (m) {
      season = Number(m[1])
      episode = m[2] ? Number(m[2]) : null
      tvCut = i
      break
    }
    m = /^(\d{1,2})x(\d{1,3})$/i.exec(t)
    if (m) {
      season = Number(m[1])
      episode = Number(m[2])
      tvCut = i
      break
    }
    if (/^(season|temporada)$/i.test(t)) {
      season = Number(tokens[i + 1]) || null
      tvCut = i
      break
    }
    if ((t === '-' || t === '–' || t === '—') && /^\d{1,3}(v\d)?$/i.test(tokens[i + 1] || '')) {
      episode = Number(tokens[i + 1].replace(/v\d+$/i, ''))
      tvCut = i
      break
    }
  }

  if (tvCut > 0) {
    cut = tvCut
    const y = beforeCutYear(cut)
    if (y) year = y.year
  } else {
    // 2) Use first strong release tag as boundary
    const tagCut = firstTagIdx
    if (tagCut > 0) {
      cut = tagCut
      const candidateBeforeTag = tokens[tagCut - 1].replace(/[,;:!?]+$/g, '')
      if (plausibleYear(candidateBeforeTag)) {
        year = Number(candidateBeforeTag)
        cut = tagCut - 1
      } else {
        for (let i = tagCut - 2; i >= 1; i--) {
          if (tagCut - i > 2) break
          const t = tokens[i].replace(/[,;:!?]+$/g, '')
          if (plausibleYear(t)) {
            year = Number(t)
            cut = i
            break
          }
        }
      }
    } else if (tokens.length > 1) {
      const last = tokens[tokens.length - 1].replace(/[,;:!?]+$/g, '')
      if (plausibleYear(last)) {
        year = Number(last)
        cut = tokens.length - 1
      }
    }
    if (cut === tokens.length && !year) {
      // fallback: find a plausible year followed only by release tags
      for (let i = tokens.length - 2; i >= 1; i--) {
        if (!plausibleYear(tokens[i])) continue
        let onlyTagsAfter = true
        for (let j = i + 1; j < tokens.length; j++) {
          const t = tokens[j].replace(/^[-–—]+|[-–—]+$/g, '')
          if (!RELEASE_STRONG_TAGS.test(t)) { onlyTagsAfter = false; break }
        }
        if (onlyTagsAfter) { year = Number(tokens[i]); cut = i; break }
      }
    }
    if (cut === tokens.length) {
      for (let i = 1; i < tokens.length; i++) {
        if (plausibleYear(tokens[i])) { year = Number(tokens[i]); cut = i; break }
      }
    }
  }

  let title = tokens.slice(0, cut).join(' ')
  title = title
    .replace(/[([{]+$/g, '')
    .replace(/[)\]},;:!?]+$/g, '')
    .replace(/^[-–—|:\s]+|[-–—|:\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()

  if (!title) {
    title = raw.replace(VIDEO_EXTS_RE, '').replace(/[._]+/g, ' ').trim()
  }

  return { title, year, season, episode }
}
