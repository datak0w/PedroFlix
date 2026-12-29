import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'
import { fileURLToPath } from 'node:url'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const DATA_DIR = process.env.PEDROFLIX_DATA || process.env.TORRENTER_DATA || path.join(ROOT, 'data')
export const DOWNLOAD_DIR = path.join(DATA_DIR, 'downloads')
export const HLS_DIR = path.join(DATA_DIR, 'hls')
export const SUBS_DIR = path.join(DATA_DIR, 'subs')
export const TORRENT_DIR = path.join(DATA_DIR, 'torrents')
export const WEB_DIST = path.join(ROOT, 'web', 'dist')
export const PORT = Number(process.env.PORT || 8090)
export const HOST = process.env.HOST || '0.0.0.0'
export const APP_NAME = 'PedroFlix'
export const APP_TAGLINE = 'Tu streaming, sin límites'

for (const dir of [DATA_DIR, DOWNLOAD_DIR, HLS_DIR, SUBS_DIR, TORRENT_DIR]) {
  fs.mkdirSync(dir, { recursive: true })
}

export function lanAddresses () {
  const out = []
  for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
    if (/^(docker|br-|veth|virbr|vmnet|vboxnet)/i.test(name)) continue
    for (const addr of addrs || []) {
      if (addr.family === 'IPv4' && !addr.internal) {
        out.push({ iface: name, address: addr.address, netmask: addr.netmask })
      }
    }
  }
  return out
}

export function lanUrls () {
  return lanAddresses().map(({ address }) => `http://${address}:${PORT}`)
}

export function pickLanIpFor (targetHost) {
  const addrs = lanAddresses().map((a) => a.address)
  if (!addrs.length) return '127.0.0.1'
  if (targetHost) {
    const prefix = targetHost.split('.').slice(0, 3).join('.')
    const match = addrs.find((ip) => ip.split('.').slice(0, 3).join('.') === prefix)
    if (match) return match
  }
  const priv = addrs.find((ip) => ip.startsWith('192.168.') || ip.startsWith('10.') || /^172\.(1[6-9]|2\d|3[01])\./.test(ip))
  return priv || addrs[0]
}

export const USER_AGENT = 'PedroFlix/1.0'
