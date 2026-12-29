import { XMLParser } from 'fast-xml-parser'
import { buildMagnet, inferCategory, parseBytes } from '../media-utils.js'

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' })

function categoryFromNyaa (catId, name) {
  const id = String(catId || '')
  if (id.startsWith('1')) return 'anime'
  if (id.startsWith('2')) return 'audio'
  if (id.startsWith('4')) return inferCategory(name, 'movie')
  return 'other'
}

function text (value) {
  if (value == null) return ''
  if (typeof value === 'object') return String(value['#text'] ?? '')
  return String(value)
}

export async function search (query, { signal } = {}) {
  const url = `https://nyaa.si/?page=rss&q=${encodeURIComponent(query)}&c=0_0&f=0&s=seeders&o=desc`
  const res = await fetch(url, {
    signal: signal || AbortSignal.timeout(9000),
    headers: { 'User-Agent': 'PedroFlix/1.0', Accept: 'application/rss+xml, application/xml' }
  })
  if (!res.ok) throw new Error(`nyaa respondió ${res.status}`)
  const xml = await res.text()
  const parsed = parser.parse(xml)
  const rawItems = parsed?.rss?.channel?.item
  const items = Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : []
  return items
    .map((item) => {
      const name = text(item.title).trim()
      const infoHash = text(item['nyaa:infoHash']).toLowerCase()
      if (!/^[a-f0-9]{40}$/.test(infoHash)) return null
      return {
        id: `nyaa:${infoHash}`,
        provider: 'nyaa',
        name,
        infoHash,
        magnet: buildMagnet(infoHash, name),
        size: parseBytes(text(item['nyaa:size'])),
        seeders: Number(text(item['nyaa:seeders'])) || 0,
        leechers: Number(text(item['nyaa:leechers'])) || 0,
        category: categoryFromNyaa(item['nyaa:categoryId'], name),
        addedAt: item.pubDate ? Date.parse(item.pubDate) || null : null
      }
    })
    .filter(Boolean)
}
