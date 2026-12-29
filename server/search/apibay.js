import { buildMagnet, extractInfoHash, inferCategory, parseBytes } from '../media-utils.js'

const API = 'https://apibay.org/q.php'

function mapCategory (cat, name) {
  const c = String(cat || '')
  if (c.startsWith('1')) return 'audio'
  if (c === '202' || c === '205' || c === '208') return 'tv'
  if (c === '201' || c === '207' || c === '209' || c === '210' || c === '211' || c === '212') return 'movie'
  if (c.startsWith('2')) return inferCategory(name, 'movie')
  if (c.startsWith('3') || c.startsWith('4')) return 'other'
  return inferCategory(name, 'other')
}

export async function search (query, { signal } = {}) {
  const url = `${API}?q=${encodeURIComponent(query)}&cat=0`
  const res = await fetch(url, {
    signal: signal || AbortSignal.timeout(9000),
    headers: { 'User-Agent': 'PedroFlix/1.0', Accept: 'application/json' }
  })
  if (!res.ok) throw new Error(`apibay respondió ${res.status}`)
  const data = await res.json()
  if (!Array.isArray(data)) return []
  return data
    .filter((row) => row && row.id !== '0' && /^[a-fA-F0-9]{40}$/.test(row.info_hash || ''))
    .filter((row) => !String(row.category || '').startsWith('5'))
    .map((row) => {
      const name = String(row.name || '').trim()
      const infoHash = row.info_hash.toLowerCase()
      return {
        id: `apibay:${infoHash}`,
        provider: 'apibay',
        name,
        infoHash,
        magnet: buildMagnet(infoHash, name),
        size: parseBytes(Number(row.size) || 0),
        seeders: Number(row.seeders) || 0,
        leechers: Number(row.leechers) || 0,
        category: mapCategory(row.category, name),
        addedAt: row.added ? Number(row.added) * 1000 : null
      }
    })
}

export { extractInfoHash }
