async function request (path, opts = {}) {
  const { body, ...rest } = opts
  const res = await fetch(path, {
    ...rest,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(rest.headers || {})
    },
    body: body !== undefined ? JSON.stringify(body) : undefined
  })
  const text = await res.text()
  let data = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
  }
  if (!res.ok) {
    const message = (data && typeof data === 'object' && data.error) ? data.error : `Error ${res.status}`
    throw new Error(message)
  }
  return data
}

export const api = {
  info: () => request('/api/info'),
  search: ({ q, category = 'all', providers = null, lang = 'all' }) => {
    const params = new URLSearchParams({ q, category })
    if (providers && providers.length) params.set('providers', providers.join(','))
    if (lang && lang !== 'all') params.set('lang', lang)
    return request(`/api/search?${params.toString()}`)
  },
  discover: () => request('/api/discover'),
  downloads: () => request('/api/downloads'),
  addDownload: (payload) => request('/api/downloads', { method: 'POST', body: payload }),
  pause: (id) => request(`/api/downloads/${id}/pause`, { method: 'POST' }),
  resume: (id) => request(`/api/downloads/${id}/resume`, { method: 'POST' }),
  remove: (id, deleteData = false) => request(`/api/downloads/${id}?deleteData=${deleteData ? 1 : 0}`, { method: 'DELETE' }),
  play: (id, payload) => request(`/api/downloads/${id}/play`, { method: 'POST', body: payload }),
  command: (type, payload = {}) => request('/api/player/command', { method: 'POST', body: { type, ...payload } }),
  tvDevices: () => request('/api/tv/devices'),
  tvDiscover: () => request('/api/tv/discover', { method: 'POST', body: {} }),
  tvManual: (ip) => request('/api/tv/manual', { method: 'POST', body: { ip } }),
  tvPreferred: (tvId) => request('/api/tv/preferred', { method: 'POST', body: { tvId } }),
  tvKey: (key, tvId = null) => request('/api/tv/key', { method: 'POST', body: { key, tvId } }),
  settings: () => request('/api/settings'),
  saveSettings: (patch) => request('/api/settings', { method: 'POST', body: patch }),
  resetProgress: () => request('/api/settings/reset-progress', { method: 'POST', body: {} })
}
