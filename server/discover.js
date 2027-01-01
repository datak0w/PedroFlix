import { parseReleaseName, inferCategory, extractInfoHash } from './media-utils.js'
import { detectLanguages } from './languages.js'

const FALLBACK_TRENDING = [
  { title: 'Dune: Part Two', year: 2024, category: 'movie' },
  { title: 'Oppenheimer', year: 2023, category: 'movie' },
  { title: 'Poor Things', year: 2023, category: 'movie' },
  { title: 'The Batman', year: 2022, category: 'movie' },
  { title: 'Everything Everywhere All at Once', year: 2022, category: 'movie' },
  { title: 'Severance', year: 2022, category: 'tv' },
  { title: 'The Last of Us', year: 2023, category: 'tv' },
  { title: 'Shogun', year: 2024, category: 'tv' },
  { title: 'The Bear', year: 2022, category: 'tv' },
  { title: 'Fallout', year: 2024, category: 'tv' },
  { title: 'Dune: Prophecy', year: 2024, category: 'tv' },
  { title: 'Wicked', year: 2024, category: 'movie' }
]

const NEW_MOVIES = [
  { title: 'Dune: Part Two', year: 2024, category: 'movie' },
  { title: 'Deadpool & Wolverine', year: 2024, category: 'movie' },
  { title: 'Inside Out 2', year: 2024, category: 'movie' },
  { title: 'Gladiator II', year: 2024, category: 'movie' },
  { title: 'Nosferatu', year: 2024, category: 'movie' },
  { title: 'The Substance', year: 2024, category: 'movie' },
  { title: 'Anora', year: 2024, category: 'movie' },
  { title: 'Furiosa: A Mad Max Saga', year: 2024, category: 'movie' },
  { title: 'Alien: Romulus', year: 2024, category: 'movie' },
  { title: 'Conclave', year: 2024, category: 'movie' },
  { title: 'Sinners', year: 2025, category: 'movie' },
  { title: 'Superman', year: 2025, category: 'movie' },
  { title: 'F1', year: 2025, category: 'movie' },
  { title: 'Avatar: Fire and Ash', year: 2025, category: 'movie' },
  { title: 'Wicked: For Good', year: 2025, category: 'movie' },
  { title: 'The Fantastic Four: First Steps', year: 2025, category: 'movie' }
]

const SPANISH_RELEASES = [
  { title: 'La habitación de al lado', year: 2024, category: 'movie', lang: 'spa', languages: ['spa'] },
  { title: 'El 47', year: 2024, category: 'movie', lang: 'spa', languages: ['spa'] },
  { title: 'La infiltrada', year: 2024, category: 'movie', lang: 'spa', languages: ['spa'] },
  { title: 'Segundo premio', year: 2024, category: 'movie', lang: 'spa', languages: ['spa'] },
  { title: 'Marco', year: 2024, category: 'movie', lang: 'spa', languages: ['spa'] },
  { title: 'Casa en llamas', year: 2024, category: 'movie', lang: 'spa', languages: ['spa'] },
  { title: 'Emilia Pérez', year: 2024, category: 'movie', lang: 'spa', languages: ['spa'] },
  { title: 'Culpa tuya', year: 2024, category: 'movie', lang: 'spa', languages: ['spa'] },
  { title: 'Ocho apellidos marroquís', year: 2023, category: 'movie', lang: 'spa', languages: ['spa'] },
  { title: 'Robot Dreams', year: 2023, category: 'movie', lang: 'spa', languages: ['spa'] },
  { title: 'La sociedad de la nieve', year: 2023, category: 'movie', lang: 'spa', languages: ['spa'] },
  { title: '20.000 especies de abejas', year: 2023, category: 'movie', lang: 'spa', languages: ['spa'] },
  { title: 'Que nadie duerma', year: 2023, category: 'movie', lang: 'spa', languages: ['spa'] },
  { title: 'Dune: Part Two', year: 2024, category: 'movie', lang: 'spa', languages: ['spa'] },
  { title: 'Deadpool & Wolverine', year: 2024, category: 'movie', lang: 'spa', languages: ['spa'] },
  { title: 'Inside Out 2', year: 2024, category: 'movie', lang: 'spa', languages: ['spa'] },
  { title: 'Gladiator II', year: 2024, category: 'movie', lang: 'spa', languages: ['spa'] },
  { title: 'Nosferatu', year: 2024, category: 'movie', lang: 'spa', languages: ['spa'] },
  { title: 'Wicked', year: 2024, category: 'movie', lang: 'spa', languages: ['spa'] },
  { title: 'The Substance', year: 2024, category: 'movie', lang: 'spa', languages: ['spa'] }
]

const POPULAR_MOVIES = [
  { title: 'The Shawshank Redemption', year: 1994, category: 'movie' },
  { title: 'The Godfather', year: 1972, category: 'movie' },
  { title: 'Pulp Fiction', year: 1994, category: 'movie' },
  { title: 'Inception', year: 2010, category: 'movie' },
  { title: 'Interstellar', year: 2014, category: 'movie' },
  { title: 'The Matrix', year: 1999, category: 'movie' },
  { title: 'Parasite', year: 2019, category: 'movie' },
  { title: 'Blade Runner 2049', year: 2017, category: 'movie' },
  { title: 'Mad Max: Fury Road', year: 2015, category: 'movie' },
  { title: 'The Dark Knight', year: 2008, category: 'movie' },
  { title: 'Fight Club', year: 1999, category: 'movie' },
  { title: 'Forrest Gump', year: 1994, category: 'movie' },
  { title: 'Goodfellas', year: 1990, category: 'movie' },
  { title: 'Spirited Away', year: 2001, category: 'movie' },
  { title: 'Top Gun: Maverick', year: 2022, category: 'movie' },
  { title: 'Batman Begins', year: 2005, category: 'movie' }
]

const POPULAR_SERIES = [
  { title: 'Breaking Bad', year: 2008, category: 'tv' },
  { title: 'Game of Thrones', year: 2011, category: 'tv' },
  { title: 'The Sopranos', year: 1999, category: 'tv' },
  { title: 'The Wire', year: 2002, category: 'tv' },
  { title: 'Better Call Saul', year: 2015, category: 'tv' },
  { title: 'The Last of Us', year: 2023, category: 'tv' },
  { title: 'Stranger Things', year: 2016, category: 'tv' },
  { title: 'Severance', year: 2022, category: 'tv' },
  { title: 'Succession', year: 2018, category: 'tv' },
  { title: 'Dark', year: 2017, category: 'tv' },
  { title: 'Chernobyl', year: 2019, category: 'tv' },
  { title: 'Arcane', year: 2021, category: 'tv' },
  { title: 'The Bear', year: 2022, category: 'tv' },
  { title: 'Shogun', year: 2024, category: 'tv' },
  { title: 'Fallout', year: 2024, category: 'tv' },
  { title: 'The White Lotus', year: 2021, category: 'tv' },
  { title: 'Adolescence', year: 2025, category: 'tv' },
  { title: 'The Penguin', year: 2024, category: 'tv' }
]

const TRENDING_URL = 'https://apibay.org/precompiled/data_top100_recent.json'
let trending = null
let trendingAt = 0
let trendingInflight = null

function mapApibayCategory (cat, name) {
  const c = String(cat || '')
  if (c.startsWith('1')) return 'audio'
  if (c === '202' || c === '205' || c === '208') return 'tv'
  if (c === '201' || c === '207' || c === '209' || c === '210' || c === '211' || c === '212') return 'movie'
  if (c.startsWith('2')) return inferCategory(name, 'movie')
  if (c.startsWith('3') || c.startsWith('4')) return 'other'
  return inferCategory(name, 'other')
}

async function fetchTrending () {
  const res = await fetch(TRENDING_URL, {
    signal: AbortSignal.timeout(6000),
    headers: { 'User-Agent': 'PedroFlix/1.0', Accept: 'application/json' }
  })
  if (!res.ok) throw new Error(`apibay ${res.status}`)
  const rows = await res.json()
  if (!Array.isArray(rows)) return []
  const seen = new Map()
  for (const row of rows) {
    if (!row || row.id === '0') continue
    const catRaw = String(row.category || '')
    if (catRaw.startsWith('5')) continue
    if (!/^[a-fA-F0-9]{40}$/.test(String(row.info_hash || ''))) continue
    const name = String(row.name || '').trim()
    if (!name) continue
    const parsed = parseReleaseName(name)
    const title = (parsed.title || name).trim()
    if (!title) continue
    const category = mapApibayCategory(catRaw, name)
    if (!['movie', 'tv', 'anime', 'audio'].includes(category)) continue
    const year = parsed.year || null
    const key = `${title.toLowerCase()}|${year || ''}`
    const seeders = Number(row.seeders) || 0
    const item = {
      title,
      year,
      category,
      seeders,
      languages: detectLanguages(name),
      source: 'trending'
    }
    const prev = seen.get(key)
    if (!prev || seeders > prev.seeders) seen.set(key, item)
  }
  return [...seen.values()].sort((a, b) => b.seeders - a.seeders).slice(0, 20)
}

function refreshTrending () {
  if (trendingInflight) return trendingInflight
  trendingInflight = fetchTrending()
    .then((list) => {
      if (Array.isArray(list) && list.length) {
        trending = list
        trendingAt = Date.now()
      }
      return list
    })
    .catch(() => null)
    .finally(() => { trendingInflight = null })
  return trendingInflight
}

export function warmDiscover () {
  refreshTrending().catch(() => {})
}

export function getDiscover () {
  const now = Date.now()
  const stale = !trending || now - trendingAt > 15 * 60 * 1000
  if (stale) refreshTrending().catch(() => {})
  return {
    updatedAt: trendingAt || null,
    sections: [
      {
        id: 'trending',
        title: 'Tendencias',
        subtitle: trending ? 'Torrents populares ahora mismo' : 'Títulos populares para descubrir',
        items: trending || FALLBACK_TRENDING
      },
      { id: 'new-movies', title: 'Nuevas películas', subtitle: 'Estrenos recientes', items: NEW_MOVIES },
      { id: 'spanish-releases', title: 'Estrenos en castellano', subtitle: 'Últimos estrenos en español', items: SPANISH_RELEASES },
      { id: 'popular-movies', title: 'Películas populares', subtitle: 'Imprescindibles', items: POPULAR_MOVIES },
      { id: 'popular-series', title: 'Series populares', subtitle: 'Series que todo el mundo ve', items: POPULAR_SERIES }
    ]
  }
}
