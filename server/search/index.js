import * as apibay from './apibay.js'
import * as torrentscsv from './torrentscsv.js'
import * as nyaa from './nyaa.js'
import { parseReleaseName, normalizeTitleKey } from '../media-utils.js'
import { detectLanguages } from '../languages.js'

export const PROVIDERS = {
  apibay: { label: 'TPB (apibay)', search: apibay.search },
  'torrents-csv': { label: 'Torrents CSV', search: torrentscsv.search },
  nyaa: { label: 'Nyaa', search: nyaa.search }
}

export async function searchAll (query, { category = 'all', providers = null, lang = 'all' } = {}) {
  const q = String(query || '').trim()
  if (!q) return { results: [], errors: [], providers: Object.keys(PROVIDERS) }

  const names = (providers && providers.length ? providers : Object.keys(PROVIDERS))
    .filter((p) => PROVIDERS[p])

  const settled = await Promise.allSettled(
    names.map(async (name) => {
      const results = await PROVIDERS[name].search(q)
      return { name, results }
    })
  )

  const byHash = new Map()
  const errors = []
  const okProviders = []

  settled.forEach((outcome, i) => {
    const name = names[i]
    if (outcome.status === 'rejected') {
      errors.push({ provider: name, message: outcome.reason?.message || 'Error desconocido' })
      return
    }
    okProviders.push(name)
    for (const r of outcome.value.results) {
      const existing = byHash.get(r.infoHash)
      if (!existing || r.seeders > existing.seeders) {
        byHash.set(r.infoHash, { ...r, providers: existing ? [...new Set([...existing.providers, r.provider])] : [r.provider] })
      } else if (existing) {
        existing.providers = [...new Set([...existing.providers, r.provider])]
      }
    }
  })

  let results = [...byHash.values()]
  if (category && category !== 'all') {
    results = results.filter((r) => r.category === category)
  }
  results.sort((a, b) => (b.seeders - a.seeders) || ((b.addedAt || 0) - (a.addedAt || 0)))

  for (const r of results) {
    const parsed = parseReleaseName(r.name)
    r.cleanTitle = parsed.title || r.name
    r.year = parsed.year
    r.season = parsed.season
    r.episode = parsed.episode
    r.languages = detectLanguages(r.name)
    const yearKey = ['tv', 'anime'].includes(r.category) ? '' : (r.year || '')
    r.groupId = `${normalizeTitleKey(r.cleanTitle)}|${yearKey}`
  }

  if (lang && lang !== 'all') {
    const target = String(lang)
    const langsOf = (r) => Array.isArray(r.languages) ? r.languages : []
    const matches = (r, allowUntagged = false) => {
      const ls = langsOf(r)
      if (ls.includes(target)) return true
      if (ls.includes('mul')) return true
      if (target === 'spa' && ls.includes('lat')) return true
      if (target === 'lat' && ls.includes('spa') && ls.includes('lat')) return true
      if (allowUntagged && ls.length === 0) return true
      return false
    }
    let filtered = results.filter((r) => matches(r, target === 'eng'))
    if (!filtered.length) {
      // Si el idioma no aparece etiquetado en ningún torrent, incluye los no etiquetados
      filtered = results.filter((r) => langsOf(r).length === 0)
    }
    results = filtered
  }
  results = results.slice(0, 160)

  return { results, errors, providers: okProviders }
}
