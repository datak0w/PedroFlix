import { EventEmitter } from 'node:events'
import {
  ssdpSearch,
  fetchDescription,
  samsungRestInfo,
  dlnaSetUri,
  dlnaPlay,
  dlnaPause,
  dlnaStop,
  dlnaSeek,
  dlnaGetTransportInfo,
  dlnaGetPositionInfo,
  dlnaGetVolume,
  dlnaSetVolume,
  parseDlnaTime
} from './dlna.js'
import { SamsungRemote } from './samsung.js'

function mapTransportState (raw) {
  switch (raw) {
    case 'PLAYING':
      return 'playing'
    case 'PAUSED_PLAYBACK':
    case 'PAUSED':
    case 'PAUSED_RECORDING':
      return 'paused'
    case 'STOPPED':
    case 'NO_MEDIA_PRESENT':
      return 'stopped'
    case 'TRANSITIONING':
    default:
      return raw ? 'loading' : 'stopped'
  }
}

export class TvService extends EventEmitter {
  constructor ({ store }) {
    super()
    this.store = store
    this.devices = Array.isArray(store.data.settings.cachedTvs) ? store.data.settings.cachedTvs : []
    this.discovering = false
    this.active = null
    this._pollTimer = null
    this._polling = false
    this._failures = 0
    this._tickCount = 0
    this._lastState = null
    this._remote = null
    this._eventsWired = false
  }

  get settings () {
    return this.store.data.settings
  }

  _persist () {
    this.settings.cachedTvs = this.devices.map((d) => ({
      ...d,
      services: d.services || []
    }))
    this.store.save()
  }

  preferredId () {
    const wanted = this.settings.tvId
    if (wanted && this.devices.some((d) => d.id === wanted)) return wanted
    const first = this.devices.find((d) => d.samsung && d.hasAvTransport) ||
      this.devices.find((d) => d.hasAvTransport) ||
      this.devices.find((d) => d.samsung) ||
      this.devices[0]
    return first?.id || null
  }

  list () {
    const preferred = this.preferredId()
    return this.devices.map((d) => ({
      id: d.id,
      name: d.name,
      model: d.model || '',
      manufacturer: d.manufacturer || (d.samsung ? 'Samsung' : ''),
      host: d.host,
      samsung: !!d.samsung,
      hasAvTransport: !!d.hasAvTransport,
      preferred: d.id === preferred,
      playing: this.active?.id === d.id
    }))
  }

  setPreferred (tvId) {
    if (!this.devices.some((d) => d.id === tvId)) throw new Error('TV no encontrada')
    this.settings.tvId = tvId
    this._persist()
    this.emit('devices', this.list())
    return this.list()
  }

  async _probeHost (ip) {
    const urls = [
      `http://${ip}:9197/dmr`,
      `http://${ip}:9197/description.xml`,
      `http://${ip}:7676/dmr`
    ]
    const found = new Map()
    for (const url of urls) {
      try {
        const devs = await fetchDescription(url, { timeoutMs: 3000 })
        for (const d of devs) {
          if (d.hasAvTransport) found.set(d.udn || `${d.host}|${d.name}`, d)
        }
        if (found.size) break
      } catch {}
    }
    return [...found.values()]
  }

  _mergeDevices (incoming, { keepOld = true } = {}) {
    const map = new Map()
    if (keepOld) {
      for (const d of this.devices) map.set(d.id, d)
    }
    for (const d of incoming) {
      const key = d.id || d.udn || `${d.host}|${d.name}`
      const existing = map.get(key)
      if (existing) {
        map.set(key, { ...existing, ...d, id: key })
      } else {
        map.set(key, { ...d, id: key })
      }
    }
    this.devices = [...map.values()]
  }

  async discover ({ timeoutMs = 2600 } = {}) {
    if (this.discovering) return this.list()
    this.discovering = true
    try {
      const ssdp = await ssdpSearch({ timeoutMs })
      const locations = [...new Set(ssdp.map((s) => s.location).filter(Boolean))]
      const manualIp = this.settings.manualTvIp

      const describedPromises = locations.map((loc) =>
        fetchDescription(loc).catch(() => [])
      )
      const manualHasLocation = manualIp && locations.some((l) => {
        try {
          return new URL(l).hostname === manualIp
        } catch {
          return false
        }
      })
      const manualProbe = manualIp && !manualHasLocation ? this._probeHost(manualIp) : Promise.resolve([])

      const [described, fromManual] = await Promise.all([
        Promise.all(describedPromises),
        manualProbe
      ])
      const all = [...described.flat(), ...fromManual].filter((d) => d.hasAvTransport)

      const hosts = new Set(all.map((d) => d.host))
      if (manualIp) hosts.add(manualIp)
      for (const s of ssdp) hosts.add(s.address)
      const infos = new Map()
      await Promise.all([...hosts].map(async (host) => {
        const info = await samsungRestInfo(host)
        if (info) infos.set(host, info)
      }))

      for (const d of all) {
        const info = infos.get(d.host)
        if (info) {
          d.name = info.name || d.name
          d.model = info.model || d.model
          d.samsung = true
          d.mac = info.mac
        }
      }

      if (manualIp && infos.has(manualIp) && !all.some((d) => d.host === manualIp)) {
        const info = infos.get(manualIp)
        all.push({
          id: `samsung:${manualIp}`,
          udn: null,
          name: info.name || `Samsung TV (${manualIp})`,
          manufacturer: 'Samsung',
          model: info.model || 'Samsung TV',
          host: manualIp,
          location: null,
          services: [],
          hasAvTransport: false,
          hasRenderingControl: false,
          samsung: true,
          mac: info.mac
        })
      }

      if (all.length) {
        const fresh = new Map()
        for (const d of all) fresh.set(d.id, d)
        this.devices = [...fresh.values()]
      }
      this._persist()
      this.emit('devices', this.list())
      return this.list()
    } finally {
      this.discovering = false
    }
  }

  async addManual (ip) {
    const clean = String(ip || '').trim()
    if (!/^[a-zA-Z0-9.-]{1,253}$/.test(clean)) throw new Error('Dirección IP o host no válido')
    this.settings.manualTvIp = clean
    this.store.save()

    const [desc, info] = await Promise.all([
      this._probeHost(clean),
      samsungRestInfo(clean)
    ])
    const found = [...desc]
    if (!found.length && info) {
      found.push({
        id: `samsung:${clean}`,
        udn: null,
        name: info.name || `Samsung TV (${clean})`,
        manufacturer: 'Samsung',
        model: info.model || 'Samsung TV',
        host: clean,
        location: null,
        services: [],
        hasAvTransport: false,
        hasRenderingControl: false,
        samsung: true,
        mac: info.mac
      })
    }
    if (!found.length) {
      throw new Error(`No se encontró ninguna TV DLNA/Samsung en ${clean}. Comprueba la IP y que la TV esté encendida.`)
    }
    for (const d of found) {
      if (info) {
        d.name = info.name || d.name
        d.model = info.model || d.model
        d.samsung = true
        d.mac = info.mac
      }
      d.id = d.id || d.udn
    }
    this._mergeDevices(found, { keepOld: true })
    const first = found.find((d) => d.hasAvTransport) || found[0]
    this.settings.tvId = first.id
    this._persist()
    this.emit('devices', this.list())
    return this.list()
  }

  async ensureDevice (tvId) {
    const pick = () => {
      if (tvId) {
        const exact = this.devices.find((d) => d.id === tvId)
        if (exact) return exact
      }
      const pref = this.settings.tvId && this.devices.find((d) => d.id === this.settings.tvId)
      if (pref) return pref
      return this.devices.find((d) => d.samsung && d.hasAvTransport) ||
        this.devices.find((d) => d.hasAvTransport) ||
        null
    }

    let device = pick()
    if (!device || !device.hasAvTransport) {
      await this.discover()
      device = pick()
    }
    if (!device) {
      throw new Error('No se encontró ninguna TV compatible con DLNA. Enciende la TV, conecta la misma red y pulsa "Buscar TVs".')
    }
    if (tvId && device.id !== tvId && !this.devices.some((d) => d.id === tvId)) {
      throw new Error('La TV seleccionada ya no está disponible')
    }
    if (!device.hasAvTransport) {
      throw new Error(`"${device.name}" solo permite mando remoto (no anuncia DLNA para reproducir).`)
    }
    return device
  }

  async play (device, { url, title, mime }) {
    this.stopPolling()
    this.active = device
    this._failures = 0
    this._tickCount = 0
    try {
      await dlnaSetUri(device, { url, title, mime })
      try {
        await dlnaPlay(device)
      } catch (err) {
        console.warn('[tv] Play tras SetAVTransportURI:', err.message)
      }
      let volume = 50
      try {
        const v = await dlnaGetVolume(device)
        if (v != null) volume = v
      } catch {}
      this._lastState = {
        status: 'loading',
        paused: false,
        position: 0,
        duration: 0,
        volume: Math.round(volume),
        muted: false
      }
      this.emit('state', this._lastState)
      this._startPoll(device)
    } catch (err) {
      this.active = null
      throw err
    }
  }

  _startPoll (device) {
    this.stopPolling()
    this._pollTimer = setInterval(() => this._tick(device), 1000)
    this._pollTimer.unref?.()
    this._tick(device)
  }

  stopPolling () {
    if (this._pollTimer) {
      clearInterval(this._pollTimer)
      this._pollTimer = null
    }
  }

  async _tick (device) {
    if (this._polling || this.active !== device) return
    this._polling = true
    try {
      const [ti, pi] = await Promise.all([
        dlnaGetTransportInfo(device),
        dlnaGetPositionInfo(device)
      ])
      if (this.active !== device) return
      const raw = ti.CurrentTransportState || ''
      const status = mapTransportState(raw)
      const position = parseDlnaTime(pi.RelTime)
      let duration = parseDlnaTime(pi.TrackDuration)
      if (!duration && this._lastState?.duration) duration = this._lastState.duration
      let volume = this._lastState?.volume ?? 50
      this._tickCount += 1
      if (this._tickCount % 4 === 0) {
        try {
          const v = await dlnaGetVolume(device)
          if (v != null) volume = v
        } catch {}
      }
      this._lastState = {
        status,
        paused: status === 'paused',
        position,
        duration,
        volume: Math.round(volume),
        muted: this._lastState?.muted ?? false,
        rawState: raw
      }
      this._failures = 0
      this.emit('state', this._lastState)
    } catch (err) {
      this._failures += 1
      if (this._failures === 4) {
        this.emit('error', new Error('Se perdió la conexión con la TV. Comprueba que sigue encendida y en la red.'))
      }
      if (this._failures >= 12) {
        this.stopPolling()
      }
    } finally {
      this._polling = false
    }
  }

  _optimistic (patch) {
    this._lastState = { ...(this._lastState || {}), ...patch }
    this.emit('state', this._lastState)
  }

  async command (type, payload = {}) {
    const device = this.active
    if (!device) throw new Error('No hay ninguna TV reproduciendo')
    const lite = this._lastState || { status: 'stopped' }

    if (type === 'stop') {
      try {
        await dlnaStop(device)
      } catch (err) {
        if (device.samsung) {
          try {
            await this.sendKey('KEY_STOP', device.id)
          } catch {}
        }
      }
      this.stopPolling()
      this.active = null
      this._lastState = {
        status: 'stopped',
        paused: true,
        position: 0,
        duration: 0,
        volume: lite.volume ?? 50,
        muted: false
      }
      this.emit('state', this._lastState)
      return
    }

    try {
      if (type === 'play') {
        await dlnaPlay(device)
        this._optimistic({ status: 'playing', paused: false })
      } else if (type === 'pause') {
        await dlnaPause(device)
        this._optimistic({ status: 'paused', paused: true })
      } else if (type === 'toggle') {
        if (lite.status === 'playing') {
          await dlnaPause(device)
          this._optimistic({ status: 'paused', paused: true })
        } else {
          await dlnaPlay(device)
          this._optimistic({ status: 'playing', paused: false })
        }
      } else if (type === 'seek') {
        const pos = Math.max(0, Number(payload.position) || 0)
        await dlnaSeek(device, pos)
        this._optimistic({ position: pos })
      } else if (type === 'volume') {
        const vol = Math.max(0, Math.min(100, Math.round(Number(payload.value) || 0)))
        await dlnaSetVolume(device, vol)
        this._optimistic({ volume: vol })
      } else if (type === 'mute') {
        if (!device.samsung) throw new Error('Silenciar solo está disponible en Samsung TV; usa el volumen de la TV.')
        await this.sendKey('KEY_MUTE', device.id)
        this._optimistic({ muted: !lite.muted })
      } else {
        throw new Error(`Comando no soportado en TV: ${type}`)
      }
    } catch (err) {
      if (device.samsung && (type === 'play' || type === 'pause' || type === 'toggle')) {
        const key = type === 'pause' || (type === 'toggle' && lite.status === 'playing') ? 'KEY_PAUSE' : 'KEY_PLAY'
        await this.sendKey(key, device.id)
        this._optimistic({ status: key === 'KEY_PAUSE' ? 'paused' : 'playing', paused: key === 'KEY_PAUSE' })
        return
      }
      throw err
    }
  }

  async sendKey (key, tvId = null) {
    let device
    if (tvId) {
      device = this.devices.find((d) => d.id === tvId)
      if (!device) {
        await this.discover()
        device = this.devices.find((d) => d.id === tvId)
      }
    }
    if (!device) {
      device = this.active ||
        this.devices.find((d) => d.id === this.preferredId()) ||
        this.devices.find((d) => d.samsung)
    }
    if (!device) {
      await this.discover()
      device = this.devices.find((d) => d.id === this.preferredId()) || this.devices.find((d) => d.samsung)
    }
    if (!device) throw new Error('No se encontró ninguna Samsung TV para usar el mando')
    if (!device.host) throw new Error('La TV no tiene dirección de red conocida')

    const host = device.host
    const tokens = this.settings.samsungTokens || {}
    let remote = this._remote
    if (!remote || remote.ip !== host) {
      remote?.close()
      remote = new SamsungRemote({ ip: host, token: tokens[host] || null })
      this._remote = remote
    }
    try {
      await remote.sendKey(key)
    } catch (err) {
      remote.close()
      this._remote = null
      throw err
    }
    if (remote.token && remote.token !== tokens[host]) {
      this.settings.samsungTokens = { ...tokens, [host]: remote.token }
      this.store.save()
    }
  }

  destroy () {
    this.stopPolling()
    this._remote?.close()
  }
}
