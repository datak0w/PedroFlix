import { buildMagnet, inferCategory, parseBytes } from '../media-utils.js'

const API = 'https://torrents-csv.com/service/search'

export async function search (query, { signal } = {}) {
  const url = `${API}?q=${encodeURIComponent(query)}`
  const res = await fetch(url, {
    signal: signal || AbortSignal.timeout(9000),
    headers: { 'User-Agent': 'PedroFlix/1.0', Accept: 'application/json' }
  })
  if (!res.ok) throw new Error(`torrents-csv respondió ${res.status}`)
  const data = await res.json()
  const rows = Array.isArray(data?.torrents) ? data.torrents : Array.isArray(data) ? data : []
  return rows
    .filter((row) => /^[a-fA-F0-9]{40}$/.test(row.infohash || row.info_hash || ''))
    .map((row) => {
      const name = String(row.name || '').trim()
      const infoHash = (row.infohash || row.info_hash).toLowerCase()
      return {
        id: `torrentscsv:${infoHash}`,
        provider: 'torrents-csv',
        name,
        infoHash,
        magnet: buildMagnet(infoHash, name),
        size: parseBytes(Number(row.size_bytes || row.size) || 0),
        seeders: Number(row.seeders) || 0,
        leechers: Number(row.leechers) || 0,
        category: inferCategory(name, 'other'),
        addedAt: row.created_unix ? Number(row.created_unix) * 1000 : null
      }
    })
}
