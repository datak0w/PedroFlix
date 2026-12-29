import { useEffect, useState } from 'react'

const cache = new Map()
const pending = new Map()
const queue = []
let active = 0
const MAX_CONCURRENT = 3

function cacheKey ({ title, year, category, name }) {
  return `${category || 'other'}|${String(title || name || '').trim().toLowerCase()}|${year || ''}`
}

function pump () {
  while (active < MAX_CONCURRENT && queue.length) {
    const job = queue.shift()
    active += 1
    job().finally(() => {
      active -= 1
      pump()
    })
  }
}

function request (params) {
  const { title, year, category, name, details } = params
  const key = cacheKey(params)
  const sk = `${key}${details ? '|details' : ''}`
  if (pending.has(sk)) return pending.get(sk)

  const qs = new URLSearchParams()
  if (title) qs.set('title', title)
  if (name) qs.set('name', name)
  if (year) qs.set('year', String(year))
  if (category) qs.set('category', category)
  if (details) qs.set('details', '1')

  const p = new Promise((resolve) => {
    queue.push(async () => {
      try {
        const res = await fetch(`/api/artwork?${qs.toString()}`)
        if (!res.ok) throw new Error(`artwork ${res.status}`)
        const data = await res.json()
        const merged = { ...(cache.get(key) || {}), ...data }
        cache.set(key, merged)
        resolve(merged)
      } catch {
        resolve(cache.get(key) || { found: false, poster: null, detailsLoaded: true })
      }
    })
    pump()
  }).finally(() => pending.delete(sk))

  pending.set(sk, p)
  return p
}

export function useArtwork ({ title, year, category, name, details = false, enabled = true } = {}) {
  const key = cacheKey({ title, year, category, name })
  const hasQuery = !!(title || name)
  const [art, setArt] = useState(() => cache.get(key) || null)

  useEffect(() => {
    if (!enabled || !hasQuery) return
    let alive = true
    const cached = cache.get(key)
    if (cached) setArt(cached)
    if (cached && (!details || cached.detailsLoaded || cached.overview)) return
    request({ title, year, category, name, details }).then((data) => {
      if (!alive) return
      setArt(data)
    })
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, details, enabled, hasQuery])

  return art
}

export function prefetchArtwork (params = {}) {
  return request({ ...params, details: !!params.details })
}
