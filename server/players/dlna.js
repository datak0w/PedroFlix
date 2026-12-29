import dgram from 'node:dgram'
import { XMLParser } from 'fast-xml-parser'
import { lanAddresses } from '../config.js'

const xmlParser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_', parseTagValue: false })

const asArray = (v) => (v == null ? [] : Array.isArray(v) ? v : [v])

function headerValue (text, name) {
  const re = new RegExp(`^${name}:\\s*(.+)$`, 'im')
  const m = re.exec(text)
  return m ? m[1].trim() : null
}

export function ssdpSearch ({ searchTargets, timeoutMs = 2600 } = {}) {
  return new Promise((resolve) => {
    let socket
    try {
      socket = dgram.createSocket({ type: 'udp4', reuseAddr: true })
    } catch {
      resolve([])
      return
    }
    const found = new Map()
    const targets = searchTargets || [
      'urn:schemas-upnp-org:device:MediaRenderer:1',
      'upnp:rootdevice'
    ]
    const messageFor = (st) => Buffer.from([
      'M-SEARCH * HTTP/1.1',
      'HOST: 239.255.255.250:1900',
      'MAN: "ssdp:discover"',
      'MX: 1',
      `ST: ${st}`,
      'USER-AGENT: Linux/UPnP/1.0 PedroFlix/1.0',
      '', ''
    ].join('\r\n'))

    socket.on('error', () => {})
    socket.on('message', (msg, rinfo) => {
      const text = msg.toString('utf8')
      const location = headerValue(text, 'location')
      if (!location) return
      if (!found.has(location)) {
        found.set(location, {
          location,
          st: headerValue(text, 'st'),
          usn: headerValue(text, 'usn'),
          server: headerValue(text, 'server'),
          address: rinfo.address
        })
      }
    })

    const addrs = lanAddresses().map((a) => a.address)
    const sendAll = () => {
      for (const st of targets) {
        const buf = messageFor(st)
        try {
          socket.setMulticastInterface(undefined)
        } catch {}
        try {
          socket.send(buf, 1900, '239.255.255.250', () => {})
        } catch {}
        for (const ip of addrs) {
          try {
            socket.setMulticastInterface(ip)
            socket.send(buf, 1900, '239.255.255.250', () => {})
          } catch {}
        }
      }
    }

    socket.bind(0, () => {
      try {
        socket.setMulticastTTL(4)
      } catch {}
      sendAll()
      setTimeout(sendAll, 700)
      setTimeout(sendAll, 1600)
    })

    const done = setTimeout(() => {
      try {
        socket.close()
      } catch {}
      resolve([...found.values()])
    }, timeoutMs)
    done.unref?.()
  })
}

function resolveUrl (base, rel) {
  if (!rel) return ''
  try {
    return new URL(rel, base).href
  } catch {
    return rel
  }
}

function flattenDevices (device, out = [], depth = 0) {
  if (!device || depth > 6) return out
  out.push(device)
  for (const child of asArray(device.deviceList?.device)) {
    flattenDevices(child, out, depth + 1)
  }
  return out
}

function textOf (value) {
  if (value == null) return ''
  if (typeof value === 'object') return String(value['#text'] ?? '')
  return String(value)
}

export async function fetchDescription (location, { timeoutMs = 3500 } = {}) {
  const res = await fetch(location, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: { 'User-Agent': 'PedroFlix/1.0 UPnP/1.0' }
  })
  if (!res.ok) throw new Error(`Descripción UPnP respondió ${res.status}`)
  const xml = await res.text()
  const parsed = xmlParser.parse(xml)
  const root = parsed?.root
  if (!root?.device) throw new Error('Descripción UPnP sin dispositivo')
  const host = new URL(location).hostname
  const all = flattenDevices(root.device)

  return all
    .map((dev, devIndex) => {
      const services = asArray(dev.serviceList?.service).map((s) => {
        const controlURL = resolveUrl(location, textOf(s.controlURL))
        return {
          serviceType: textOf(s.serviceType),
          serviceId: textOf(s.serviceId),
          controlURL,
          eventSubURL: resolveUrl(location, textOf(s.eventSubURL)),
          scpdURL: resolveUrl(location, textOf(s.scpdURL))
        }
      })
      const hasAvTransport = services.some((s) => /AVTransport/i.test(s.serviceType))
      const hasRenderingControl = services.some((s) => /RenderingControl/i.test(s.serviceType))
      const udn = textOf(dev.UDN) || `upnp:${host}:${textOf(dev.friendlyName) || devIndex}`
      const friendlyName = decodeEntities(textOf(dev.friendlyName))
      const modelName = decodeEntities(textOf(dev.modelName))
      const modelNumber = decodeEntities(textOf(dev.modelNumber))
      const manufacturer = decodeEntities(textOf(dev.manufacturer))
      const modelDescription = decodeEntities(textOf(dev.modelDescription))
      return {
        id: udn,
        udn,
        name: friendlyName || modelName || `TV (${host})`,
        manufacturer,
        model: modelName || modelNumber || '',
        host,
        location,
        services,
        hasAvTransport,
        hasRenderingControl,
        samsung: /samsung/i.test(`${manufacturer} ${modelName} ${friendlyName} ${modelDescription}`),
        deviceType: textOf(dev.deviceType),
        embedded: devIndex > 0
      }
    })
    .filter((d) => d.hasAvTransport || /MediaRenderer/i.test(d.deviceType))
}

export async function samsungRestInfo (ip, { timeoutMs = 2500 } = {}) {
  try {
    const res = await fetch(`http://${ip}:8001/api/v2/`, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { 'User-Agent': 'PedroFlix/1.0' }
    })
    if (!res.ok) return null
    const j = await res.json()
    const d = j?.device || {}
    return {
      name: decodeEntities(d.name || d.modelName || `Samsung TV (${ip})`),
      model: decodeEntities(d.modelName || d.model || 'Samsung TV'),
      mac: d.wifiMac || d.mac || null,
      powerState: d.PowerState || null,
      tokenAuthSupport: d.TokenAuthSupport || null,
      version: j.version || null
    }
  } catch {
    return null
  }
}

const XML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&apos;', '"': '&quot;' }

export function decodeEntities (value) {
  return unescapeXml(String(value ?? '')).trim()
}

export function escapeXml (value) {
  return String(value ?? '').replace(/[&<>'"]/g, (c) => XML_ESCAPES[c])
}

function unescapeXml (value) {
  return String(value ?? '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&')
}

export function findService (device, keyword) {
  const svc = (device?.services || []).find((s) => new RegExp(keyword, 'i').test(s.serviceType))
  if (!svc) throw new Error(`La TV no ofrece el servicio ${keyword}`)
  return svc
}

function buildSoapEnvelope (serviceType, action, params) {
  const body = Object.entries(params || {})
    .map(([k, v]) => `<${k}>${escapeXml(v)}</${k}>`)
    .join('')
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">',
    `<s:Body><u:${action} xmlns:u="${serviceType}">${body}</u:${action}></s:Body>`,
    '</s:Envelope>'
  ].join('')
}

function parseSoapResponse (text) {
  const fields = {}
  const re = /<([A-Za-z0-9_:-]+)(?:\s[^>]*)?>([^<]*)<\/\1>/g
  let m
  while ((m = re.exec(text))) {
    if (/Envelope|Body/i.test(m[1])) continue
    fields[m[1]] = unescapeXml(m[2].trim())
  }
  return fields
}

export async function soapCall (device, serviceType, action, params = {}, { timeoutMs = 6000 } = {}) {
  const service = typeof serviceType === 'string' ? { serviceType, controlURL: device.services.find((s) => s.serviceType === serviceType)?.controlURL } : serviceType
  if (!service?.controlURL) throw new Error(`Servicio DLNA no disponible (${action})`)
  let res
  try {
    res = await fetch(service.controlURL, {
      method: 'POST',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        'Content-Type': 'text/xml; charset="utf-8"',
        SOAPACTION: `"${service.serviceType}#${action}"`,
        'User-Agent': 'PedroFlix/1.0 UPnP/1.0'
      },
      body: buildSoapEnvelope(service.serviceType, action, params)
    })
  } catch (err) {
    throw new Error(`No se pudo contactar con la TV (${err.name === 'TimeoutError' ? 'tiempo agotado' : err.message})`)
  }
  const text = await res.text()
  if (!res.ok) {
    const fields = parseSoapResponse(text)
    const detail = fields.errorDescription || fields.faultstring || `HTTP ${res.status}`
    throw new Error(`DLNA ${action}: ${detail}`)
  }
  return parseSoapResponse(text)
}

export function parseDlnaTime (value) {
  if (!value || /NOT_IMPLEMENTED/i.test(value)) return 0
  const parts = String(value).trim().split(':').map(Number)
  if (parts.some((n) => Number.isNaN(n))) return 0
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2]
  if (parts.length === 2) return parts[0] * 60 + parts[1]
  return parts[0] || 0
}

export function formatDlnaTime (seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function buildDidl ({ url, title, mime }) {
  const protocolInfo = `http-get:*:${mime}:DLNA.ORG_OP=01;DLNA.ORG_CI=0;DLNA.ORG_FLAGS=01700000000000000000000000000000`
  return [
    '<DIDL-Lite xmlns="urn:schemas-upnp-org:metadata-1-0/DIDL-Lite/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:upnp="urn:schemas-upnp-org:metadata-1-0/upnp/" xmlns:dlna="urn:schemas-dlna-org:metadata-1-0/">',
    '<item id="pedroflix-1" parentID="0" restricted="1">',
    `<dc:title>${escapeXml(title || 'PedroFlix')}</dc:title>`,
    `<upnp:class>${mime.startsWith('audio/') ? 'object.item.audioItem.musicTrack' : 'object.item.videoItem'}</upnp:class>`,
    `<res protocolInfo="${escapeXml(protocolInfo)}" size="0">${escapeXml(url)}</res>`,
    '</item>',
    '</DIDL-Lite>'
  ].join('')
}

export async function dlnaSetUri (device, { url, title, mime }) {
  const svc = findService(device, 'AVTransport')
  return soapCall(device, svc, 'SetAVTransportURI', {
    InstanceID: 0,
    CurrentURI: url,
    CurrentURIMetaData: buildDidl({ url, title, mime })
  })
}

export async function dlnaPlay (device) {
  const svc = findService(device, 'AVTransport')
  return soapCall(device, svc, 'Play', { InstanceID: 0, Speed: '1' })
}

export async function dlnaPause (device) {
  const svc = findService(device, 'AVTransport')
  return soapCall(device, svc, 'Pause', { InstanceID: 0 })
}

export async function dlnaStop (device) {
  const svc = findService(device, 'AVTransport')
  return soapCall(device, svc, 'Stop', { InstanceID: 0 })
}

export async function dlnaSeek (device, positionSeconds) {
  const svc = findService(device, 'AVTransport')
  return soapCall(device, svc, 'Seek', {
    InstanceID: 0,
    Unit: 'REL_TIME',
    Target: formatDlnaTime(positionSeconds)
  })
}

export async function dlnaGetTransportInfo (device) {
  const svc = findService(device, 'AVTransport')
  return soapCall(device, svc, 'GetTransportInfo', { InstanceID: 0 })
}

export async function dlnaGetPositionInfo (device) {
  const svc = findService(device, 'AVTransport')
  return soapCall(device, svc, 'GetPositionInfo', { InstanceID: 0 })
}

export async function dlnaGetVolume (device) {
  const svc = findService(device, 'RenderingControl')
  const fields = await soapCall(device, svc, 'GetVolume', { InstanceID: 0, Channel: 'Master' })
  const vol = Number(fields.CurrentVolume)
  return Number.isFinite(vol) ? vol : null
}

export async function dlnaSetVolume (device, value) {
  const svc = findService(device, 'RenderingControl')
  const vol = Math.max(0, Math.min(100, Math.round(Number(value) || 0)))
  return soapCall(device, svc, 'SetVolume', { InstanceID: 0, Channel: 'Master', DesiredVolume: vol })
}
