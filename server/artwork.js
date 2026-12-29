import fs from 'node:fs'
import path from 'node:path'
import { DATA_DIR } from './config.js'
import { parseReleaseName, normalizeTitleKey } from './media-utils.js'

const CACHE_FILE = path.join(DATA_DIR, 'artwork-cache.json')
const TTL_FOUND = 7 * 24 * 3600 * 1000
const TTL_MISS = 12 * 3600 * 1000
const MAX_CACHE = 600
const UA = 'PedroFlix/1.0 (local media library)'
const TMDB_KEY = process.env.TMDB_API_KEY || ''
const TMDB_LANG = process.env.TMDB_LANG || 'es-ES'

const VALID_CATEGORIES = new Set(['movie', 'tv', 'anime', 'audio', 'other'])

const stripHtml = (html) => String(html || '')
  .replace(/<[^>]*>/g, ' ')
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&')
  .replace(/&quot;/g, '"')
  .replace(/&#39;|&apos;/g, "'")
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/\s+/g, ' ')
  .trim()

const upgradeImdbImage = (url, width = 500) => {
  if (!url) return null
  if (url.includes('._V1_')) {
    return url.replace(/\._V1_.*?\.(jpe?g|png|webp)$/i, `._V1_QL75_UX${width}_.$1`)
  }
  return url
}

const stripQuery = (url) => (url ? String(url).split('?')[0] : null)

const titleSimilarity = (candidate, wanted) => {
  const a = normalizeTitleKey(candidate)
  const b = normalizeTitleKey(wanted)
  if (!a || !b) return 0
  if (a === b) return 50
  if (a.startsWith(b + ' ') || a.startsWith(b)) return 28
  if (b.startsWith(a + ' ')) return 20
  if (a.includes(b)) return 18
  if (b.includes(a)) return 10
  // títulos muy parecidos (traducciones/ortografías): "Idiocracia" ~ "Idiocracy"
  let prefix = 0
  while (prefix < a.length && prefix < b.length && a[prefix] === b[prefix]) prefix++
  if (prefix >= 6 && prefix / Math.min(a.length, b.length) >= 0.7) return 22
  return 0
}

function pickBest (candidates, title, year, extraScore) {
  let best = null
  let bestScore = -1
  for (const c of candidates) {
    const base = titleSimilarity(c.title, title)
    if (base <= 0) continue
    let score = base
    if (year && c.year) {
      const diff = Math.abs(c.year - year)
      if (diff === 0) score += 30
      else if (diff <= 1) score += 16
      else if (diff > 2) score -= 12
    }
    if (extraScore) score += extraScore(c) || 0
    if (score > bestScore) {
      bestScore = score
      best = c
    }
  }
  return bestScore >= 10 ? best : null
}

async function fetchJson (url, { timeout = 4500, headers = {} } = {}) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeout),
    headers: { Accept: 'application/json', 'User-Agent': UA, ...headers }
  })
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`)
    err.status = res.status
    throw err
  }
  return res.json()
}

// ---------- providers ----------

async function tmdbLookup ({ title, year, category }) {
  if (!TMDB_KEY) return null
  const data = await fetchJson(`https://api.themoviedb.org/3/search/multi?api_key=${encodeURIComponent(TMDB_KEY)}&query=${encodeURIComponent(title)}&language=${encodeURIComponent(TMDB_LANG)}&include_adult=false&page=1`)
  const kind = category === 'tv' ? 'tv' : 'movie'
  const cands = (data?.results || [])
    .filter((r) => r.media_type === 'movie' || r.media_type === 'tv')
    .map((r) => ({
      title: r.title || r.name || '',
      year: (r.release_date || r.first_air_date) ? Number(String(r.release_date || r.first_air_date).slice(0, 4)) : null,
      poster: r.poster_path ? `https://image.tmdb.org/t/p/w500${r.poster_path}` : null,
      backdrop: r.backdrop_path ? `https://image.tmdb.org/t/p/w1280${r.backdrop_path}` : null,
      overview: r.overview || null,
      rating: r.vote_average ? Math.round(r.vote_average * 10) / 10 : null,
      cast: null,
      genres: null,
      mediaType: r.media_type
    }))
  const best = pickBest(cands.filter((c) => c.poster), title, year, (c) => (c.mediaType === kind ? 6 : 0))
  if (!best) return null
  return {
    found: true,
    poster: best.poster,
    backdrop: best.backdrop,
    title: best.title,
    year: best.year,
    overview: best.overview,
    rating: best.rating,
    cast: null,
    genres: null,
    provider: 'tmdb'
  }
}

async function imdbLookup ({ title, year, category }) {
  const queries = [...new Set([year ? `${title} ${year}` : title, title])]
  for (const query of queries) {
    let data
    try {
      data = await fetchJson(`https://v3.sg.media-imdb.com/suggestion/x/${encodeURIComponent(query)}.json?includeVideos=0`)
    } catch {
      continue
    }
    const list = Array.isArray(data?.d) ? data.d : []
    const cands = list
      .filter((d) => d?.l && d?.i?.imageUrl)
      .map((d) => ({
        title: d.l,
        year: d.y || null,
        type: d.q || '',
        id: d.id,
        poster: upgradeImdbImage(d.i.imageUrl),
        cast: d.s || null
      }))
    const typeBonus = (c) => {
      if (category === 'tv') return /TV/i.test(c.type) ? 12 : -6
      if (category === 'movie') return /feature/i.test(c.type) ? 8 : /tv movie|short|video/i.test(c.type) ? 2 : -2
      if (category === 'anime') return /TV|feature|short/i.test(c.type) ? 6 : 0
      return 0
    }
    const best = pickBest(cands, title, year, typeBonus)
    if (best) {
      return {
        found: true,
        poster: best.poster,
        backdrop: null,
        title: best.title,
        year: best.year,
        overview: null,
        rating: null,
        cast: best.cast,
        genres: null,
        provider: 'imdb',
        sourceId: best.id
      }
    }
  }
  return null
}

async function tvmazeLookup ({ title, year }) {
  const data = await fetchJson(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(title)}`)
  const cands = (Array.isArray(data) ? data : [])
    .map((x) => x?.show)
    .filter((s) => s?.name)
    .map((s) => ({
      title: s.name,
      year: s.premiered ? Number(String(s.premiered).slice(0, 4)) : null,
      poster: s.image?.original || s.image?.medium || null,
      overview: stripHtml(s.summary) || null,
      rating: s.rating?.average ?? null,
      genres: Array.isArray(s.genres) && s.genres.length ? s.genres : null,
      cast: null,
      provider: 'tvmaze'
    }))
  const best = pickBest(cands.filter((c) => c.poster), title, year, null)
  if (!best) return null
  return { found: true, ...best, backdrop: null }
}

async function kitsuLookup ({ title, year }) {
  const data = await fetchJson(`https://kitsu.io/api/edge/anime?filter[text]=${encodeURIComponent(title)}&page[limit]=5`)
  const cands = (data?.data || []).map((d) => {
    const a = d.attributes || {}
    const t = a.titles || {}
    const avg = a.averageRating ? Number(a.averageRating) : null
    return {
      title: a.canonicalTitle || t.en || t.en_jp || '',
      year: a.startDate ? Number(String(a.startDate).slice(0, 4)) : null,
      poster: a.posterImage?.large || a.posterImage?.medium || a.posterImage?.original || null,
      overview: a.synopsis || null,
      rating: avg ? Math.round((avg / 10) * 10) / 10 : null,
      genres: null,
      cast: null,
      provider: 'kitsu'
    }
  }).filter((c) => c.title && c.poster)
  const best = pickBest(cands, title, year, null)
  if (!best) return null
  return { found: true, ...best, backdrop: null }
}

async function itunesMusicLookup ({ title }) {
  const data = await fetchJson(`https://itunes.apple.com/search?term=${encodeURIComponent(title)}&media=music&entity=album&limit=6&country=US`)
  const cands = (data?.results || [])
    .filter((r) => r.artworkUrl100)
    .map((r) => ({
      title: r.collectionName || r.trackName || '',
      year: r.releaseDate ? Number(String(r.releaseDate).slice(0, 4)) : null,
      poster: String(r.artworkUrl100).replace(/\/\d+x\d+bb\./, '/600x600bb.'),
      overview: [r.artistName, r.primaryGenreName].filter(Boolean).join(' · ') || null,
      cast: r.artistName || null,
      rating: null,
      genres: r.primaryGenreName ? [r.primaryGenreName] : null,
      provider: 'itunes'
    }))
  const best = pickBest(cands, title, null, null)
  if (!best) return null
  return { found: true, ...best, backdrop: null }
}

async function wikiSummary (title, year, category) {
  const candidates = []
  if (category === 'tv') {
    if (year) candidates.push(`${title} (${year} TV series)`)
    candidates.push(`${title} (TV series)`)
  } else if (category === 'movie' || category === 'anime') {
    if (year) candidates.push(`${title} (${year} film)`)
    candidates.push(`${title} (film)`)
  } else if (category === 'audio') {
    candidates.push(`${title} (album)`)
  }
  candidates.push(title)

  for (const cand of [...new Set(candidates)]) {
    let data
    try {
      data = await fetchJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(cand.replace(/ /g, '_'))}`, {
        timeout: 4000,
        headers: { 'User-Agent': 'PedroFlix/1.0 (local media library; contact: local)' }
      })
    } catch (err) {
      if (err.status === 429) break
      continue
    }
    if (!data || data.type === 'disambiguation') continue
    const pageTitle = data.title || cand
    if (/^(list of|music of|discography)/i.test(pageTitle)) continue
    if (titleSimilarity(pageTitle, title) <= 0) continue
    return {
      title: pageTitle,
      year: null,
      poster: stripQuery(data.originalimage?.source || data.thumbnail?.source),
      overview: data.extract || null,
      cast: null,
      rating: null,
      genres: null,
      provider: 'wikipedia'
    }
  }
  return null
}

async function fetchBase ({ title, year, category }) {
  const attempts = []
  if (TMDB_KEY && ['movie', 'tv', 'anime'].includes(category)) {
    attempts.push(() => tmdbLookup({ title, year, category }))
  }
  if (category === 'tv') {
    attempts.push(() => tvmazeLookup({ title, year }))
    attempts.push(() => imdbLookup({ title, year, category }))
  } else if (category === 'anime') {
    attempts.push(() => kitsuLookup({ title, year }))
    attempts.push(() => imdbLookup({ title, year, category }))
    attempts.push(() => tvmazeLookup({ title, year }))
  } else if (category === 'audio') {
    attempts.push(() => itunesMusicLookup({ title }))
  } else {
    attempts.push(() => imdbLookup({ title, year, category }))
  }
  attempts.push(() => wikiSummary(title, year, category))

  for (const attempt of attempts) {
    try {
      const res = await attempt()
      if (res && res.poster) {
        return { ...res, found: true }
      }
    } catch {}
  }
  return { found: false, poster: null, provider: null }
}

export class ArtworkService {
  constructor () {
    this.cache = new Map()
    this.inflight = new Map()
    this.inflightDetails = new Map()
    this._waiters = []
    this._active = 0
    this._saveTimer = null
    this._load()
  }

  _load () {
    try {
      const raw = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'))
      for (const [key, value] of Object.entries(raw || {})) {
        if (value && typeof value === 'object') this.cache.set(key, value)
      }
    } catch {}
  }

  _scheduleSave () {
    if (this._saveTimer) return
    this._saveTimer = setTimeout(() => {
      this._saveTimer = null
      this._save()
    }, 900)
    this._saveTimer.unref?.()
  }

  _save () {
    try {
      let entries = [...this.cache.entries()]
      if (entries.length > MAX_CACHE) {
        entries.sort((a, b) => (b[1].ts || 0) - (a[1].ts || 0))
        entries = entries.slice(0, MAX_CACHE)
        this.cache = new Map(entries)
      }
      fs.writeFileSync(CACHE_FILE, JSON.stringify(Object.fromEntries(entries)))
    } catch {}
  }

  _get (key) {
    const entry = this.cache.get(key)
    if (!entry) return null
    const ttl = entry.found ? TTL_FOUND : TTL_MISS
    if (Date.now() - (entry.ts || 0) > ttl) {
      this.cache.delete(key)
      return null
    }
    return entry
  }

  _set (key, entry) {
    this.cache.set(key, entry)
    this._scheduleSave()
  }

  _limit (fn, limit = 3) {
    return new Promise((resolve, reject) => {
      const run = () => {
        this._active += 1
        Promise.resolve()
          .then(fn)
          .then(resolve, reject)
          .finally(() => {
            this._active -= 1
            const next = this._waiters.shift()
            if (next) next()
          })
      }
      if (this._active < limit) run()
      else this._waiters.push(run)
    })
  }

  _public (entry, key, parsed) {
    return {
      found: !!(entry.poster || entry.overview),
      poster: entry.poster || null,
      backdrop: entry.backdrop || null,
      title: entry.title || parsed.title || null,
      overview: entry.overview || null,
      year: entry.year ?? parsed.year ?? null,
      rating: entry.rating ?? null,
      cast: entry.cast || null,
      genres: entry.genres || null,
      provider: entry.provider || null,
      detailsLoaded: !!(entry.overview || entry.overviewAttempted),
      key
    }
  }

  async lookup (params = {}) {
    const category = VALID_CATEGORIES.has(params.category) ? params.category : 'other'
    let title = String(params.title || '').trim()
    let year = params.year ? Number(params.year) || null : null
    if (!title && params.name) {
      const parsed = parseReleaseName(params.name)
      title = parsed.title
      year = year || parsed.year
    }
    if (!title) return { found: false, key: '', detailsLoaded: true }

    const parsed = { title, year, category }
    const key = `${category}|${normalizeTitleKey(title)}|${year || ''}`
    let entry = this._get(key)

    if (year && (!entry || !entry.found)) {
      const fallback = await this.lookup({ ...params, title, year: null, name: params.name })
      if (fallback?.found) return fallback
    }

    if (!entry) {
      if (this.inflight.has(key)) {
        entry = await this.inflight.get(key)
      } else {
        const task = this._limit(async () => {
          let base = await fetchBase({ title, year, category })
          if (!base?.poster && year) {
            const fallback = await fetchBase({ title, year: null, category })
            if (fallback?.poster) base = { ...fallback, year: fallback.year ?? year }
          }
          const stored = {
            ...base,
            title: base.title || title,
            year: base.year ?? year ?? null,
            ts: Date.now()
          }
          this._set(key, stored)
          return stored
        })
        this.inflight.set(key, task)
        try {
          entry = await task
        } finally {
          this.inflight.delete(key)
        }
      }
    }

    entry = { ...entry }

    if (params.details && !entry.overview && !entry.overviewAttempted) {
      const dkey = `${key}|details`
      if (this.inflightDetails.has(dkey)) {
        entry = { ...entry, ...(await this.inflightDetails.get(dkey)) }
      } else {
        const task = this._limit(async () => {
          const enriched = { ...entry }
          try {
            const wiki = await wikiSummary(title, year, category)
            if (wiki) {
              if (!enriched.overview && wiki.overview) enriched.overview = wiki.overview
              if (!enriched.poster && wiki.poster) {
                enriched.poster = wiki.poster
                enriched.found = true
                enriched.provider = enriched.provider || 'wikipedia'
              }
              if (!enriched.year && wiki.year) enriched.year = wiki.year
            }
          } catch {}
          enriched.overviewAttempted = true
          enriched.ts = Date.now()
          this._set(key, enriched)
          return enriched
        })
        this.inflightDetails.set(dkey, task)
        try {
          entry = { ...(await task) }
        } finally {
          this.inflightDetails.delete(dkey)
        }
      }
    }

    return this._public(entry, key, parsed)
  }
}

export const artwork = new ArtworkService()
