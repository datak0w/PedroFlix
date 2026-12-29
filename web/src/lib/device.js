function detectDeviceName () {
  const ua = navigator.userAgent || ''
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Navegador'
  if (/iPad/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return `iPad · ${browser}`
  if (/iPhone|iPod/i.test(ua)) return `iPhone · ${browser}`
  if (/Android/i.test(ua)) {
    if (/Mobile/i.test(ua)) return `Móvil · ${browser}`
    return `Tablet · ${browser}`
  }
  if (/Windows/i.test(ua)) return `PC Windows · ${browser}`
  if (/Macintosh|Mac OS X/i.test(ua)) return `Mac · ${browser}`
  if (/Linux/i.test(ua)) return `PC Linux · ${browser}`
  return browser
}

export function getDevice () {
  let id = null
  let name = null
  try {
    id = localStorage.getItem('pedroflix:deviceId')
    name = localStorage.getItem('pedroflix:deviceName')
  } catch {}
  if (!id) {
    id = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `dev-${Date.now()}-${Math.random().toString(36).slice(2)}`
    try {
      localStorage.setItem('pedroflix:deviceId', id)
    } catch {}
  }
  if (!name) {
    name = detectDeviceName()
    try {
      localStorage.setItem('pedroflix:deviceName', name)
    } catch {}
  }
  return { id, name }
}

export function setDeviceName (name) {
  const clean = String(name || '').trim().slice(0, 60)
  if (!clean) return
  try {
    localStorage.setItem('pedroflix:deviceName', clean)
  } catch {}
}
