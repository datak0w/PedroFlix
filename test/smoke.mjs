import assert from 'node:assert/strict'
import http from 'node:http'
import { WebSocketServer } from 'ws'
import {
  fetchDescription,
  dlnaSetUri,
  dlnaPlay,
  dlnaPause,
  dlnaStop,
  dlnaSeek,
  dlnaGetTransportInfo,
  dlnaGetPositionInfo,
  dlnaGetVolume,
  dlnaSetVolume,
  parseDlnaTime,
  buildDidl
} from '../server/players/dlna.js'
import { SamsungRemote } from '../server/players/samsung.js'
import { PlayerManager } from '../server/players/player.js'
import { EventEmitter } from 'node:events'
import {
  buildMagnet,
  extractInfoHash,
  inferCategory,
  parseBytes,
  mimeFor,
  isVideoFile,
  isSampleFile,
  parseReleaseName,
  normalizeTitleKey
} from '../server/media-utils.js'

// ---------- media utils ----------
const magnet = buildMagnet('08ADA5A7A6183AAE1E09D831DF6748D566095A10', 'Sintel')
assert.match(magnet, /xt=urn:btih:08ada5a7a6183aae1e09d831df6748d566095a10/)
assert.match(magnet, /dn=Sintel/)
assert.equal(extractInfoHash(magnet), '08ada5a7a6183aae1e09d831df6748d566095a10')
assert.equal(inferCategory('Show.S01E02.1080p.WEB-DL'), 'tv')
assert.equal(inferCategory('Movie.2020.1080p.BluRay.x264'), 'movie')
assert.equal(inferCategory('Anime [SubsPlease]'), 'anime')
assert.equal(parseBytes('1.5 GiB'), 1610612736)
assert.equal(mimeFor('movie.mkv'), 'video/x-matroska')
assert.equal(isVideoFile('movie.MP4'), true)
assert.equal(isSampleFile('Sample.mkv'), true)
assert.deepEqual(parseReleaseName('The Matrix (1999) 1080p BrRip x264 - 1.85GB - YIFY'), { title: 'The Matrix', year: 1999, season: null, episode: null })
assert.deepEqual(parseReleaseName('Breaking.Bad.S05E16.720p.HDTV.x264-EVOLVE'), { title: 'Breaking Bad', year: null, season: 5, episode: 16 })
assert.deepEqual(parseReleaseName('Blade.Runner.2049.2017.1080p.BluRay.x264'), { title: 'Blade Runner 2049', year: 2017, season: null, episode: null })
assert.deepEqual(parseReleaseName('2001 A Space Odyssey 1080p'), { title: '2001 A Space Odyssey', year: null, season: null, episode: null })
assert.equal(normalizeTitleKey('Misión Imposible'), 'mision imposible')
console.log('✓ media-utils (incl. parseo de títulos)')

// ---------- DLNA mock ----------
const calls = []
const description = `<?xml version="1.0"?>
<root xmlns="urn:schemas-upnp-org:device-1-0"><device>
  <deviceType>urn:schemas-upnp-org:device:MediaRenderer:1</deviceType>
  <friendlyName>Mock Samsung TV</friendlyName>
  <manufacturer>Samsung Electronics</manufacturer>
  <modelName>QE55Q80</modelName>
  <UDN>uuid:mock-tv-1</UDN>
  <serviceList>
    <service><serviceType>urn:schemas-upnp-org:service:AVTransport:1</serviceType><controlURL>/upnp/control/AVTransport1</controlURL></service>
    <service><serviceType>urn:schemas-upnp-org:service:RenderingControl:1</serviceType><controlURL>/upnp/control/RenderingControl1</controlURL></service>
  </serviceList>
</device></root>`
const soap = (fields) => `<?xml version="1.0"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body>${fields}</s:Body></s:Envelope>`
const server = http.createServer((req, res) => {
  if (req.url === '/dmr') {
    res.writeHead(200, { 'Content-Type': 'text/xml' })
    res.end(description)
    return
  }
  let body = ''
  req.on('data', (c) => { body += c })
  req.on('end', () => {
    const action = (req.headers.soapaction || '').replace(/"/g, '').split('#')[1]
    calls.push({ action, body, url: req.url })
    if (req.url === '/fail') {
      res.writeHead(500)
      res.end(soap('<errorDescription>Mock failure</errorDescription>'))
      return
    }
    if (req.url.includes('RenderingControl')) {
      if (action === 'GetVolume') return res.end(soap('<u:GetVolumeResponse xmlns:u="urn:schemas-upnp-org:service:RenderingControl:1"><CurrentVolume>42</CurrentVolume></u:GetVolumeResponse>'))
      return res.end(soap(''))
    }
    if (action === 'GetTransportInfo') return res.end(soap('<u:GetTransportInfoResponse><CurrentTransportState>PLAYING</CurrentTransportState><CurrentTransportStatus>OK</CurrentTransportStatus></u:GetTransportInfoResponse>'))
    if (action === 'GetPositionInfo') return res.end(soap('<u:GetPositionInfoResponse><TrackDuration>00:10:00</TrackDuration><RelTime>00:01:23</RelTime></u:GetPositionInfoResponse>'))
    res.end(soap(''))
  })
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const port = server.address().port
const base = `http://127.0.0.1:${port}`
const devices = await fetchDescription(`${base}/dmr`)
assert.equal(devices.length, 1)
const device = devices[0]
assert.equal(device.name, 'Mock Samsung TV')
assert.equal(device.samsung, true)
assert.equal(device.hasAvTransport, true)
assert.equal(device.services.length, 2)
const url = 'http://192.168.1.10:8090/stream/abc/0/movie.mkv'
await dlnaSetUri(device, { url, title: 'Mi película <1> & cosas', mime: 'video/x-matroska' })
const setCall = calls.find((c) => c.action === 'SetAVTransportURI')
assert.ok(setCall.body.includes(url))
assert.ok(setCall.body.includes('Mi película &amp;lt;1&amp;gt; &amp;amp; cosas'))
assert.ok(setCall.body.includes('http-get:*:video/x-matroska:DLNA.ORG_OP=01'))
await dlnaPlay(device)
await dlnaPause(device)
await dlnaSeek(device, 3725)
await dlnaStop(device)
assert.ok(calls.find((c) => c.action === 'Seek').body.includes('<Target>01:02:05</Target>'))
const ti = await dlnaGetTransportInfo(device)
assert.equal(ti.CurrentTransportState, 'PLAYING')
const pi = await dlnaGetPositionInfo(device)
assert.equal(parseDlnaTime(pi.RelTime), 83)
assert.equal(parseDlnaTime(pi.TrackDuration), 600)
assert.equal(await dlnaGetVolume(device), 42)
await dlnaSetVolume(device, 33.6)
assert.ok(calls.find((c) => c.action === 'SetVolume').body.includes('<DesiredVolume>34</DesiredVolume>'))
const bad = { ...device, services: device.services.map((s) => s.serviceType.includes('AVTransport') ? { ...s, controlURL: `${base}/fail` } : s) }
await assert.rejects(() => dlnaPlay(bad), /Mock failure/)
assert.ok(buildDidl({ url, title: 'A & B', mime: 'video/mp4' }).includes('A &amp; B'))
assert.equal(parseDlnaTime('NOT_IMPLEMENTED'), 0)
server.close()
console.log('✓ DLNA (SSDP/description/SOAP/AVTransport/RenderingControl)')

// ---------- Samsung remote mock ----------
const wss = new WebSocketServer({ port: 8001, host: '127.0.0.1' })
const keys = []
const urls = []
wss.on('connection', (ws, req) => {
  urls.push(req.url)
  ws.send(JSON.stringify({ event: 'ms.channel.connect', data: { token: 'mock-token-123' } }))
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw.toString())
    if (msg.method === 'ms.remote.control') keys.push(msg.params.DataOfCmd)
  })
})
const remote = new SamsungRemote({ ip: '127.0.0.1', token: null })
await remote.sendKey('KEY_HOME')
await remote.sendKey('KEY_ENTER')
await new Promise((r) => setTimeout(r, 150))
assert.equal(remote.token, 'mock-token-123')
assert.deepEqual(keys, ['KEY_HOME', 'KEY_ENTER'])
assert.ok(urls[0].includes('name='))
remote.close()
const remote2 = new SamsungRemote({ ip: '127.0.0.1', token: remote.token })
await remote2.connect()
assert.ok(urls[1].includes('token=mock-token-123'))
remote2.close()
wss.close()
console.log('✓ Samsung Tizen remote (WebSocket + token)')

// ---------- PlayerManager: audio y subtítulos ----------
const pm = new PlayerManager({ torrents: {}, tv: new EventEmitter(), tracks: {} })
pm.state = {
  ...pm.state,
  target: 'web',
  torrentId: 'abc',
  fileIndex: 0,
  title: 'Test',
  fileName: 'movie.mkv',
  mediaUrl: '/stream/abc/0/movie.mkv',
  hlsUrl: '/hls/abc/0/index.m3u8',
  useHls: false,
  paused: false,
  status: 'playing',
  audioTracks: [
    { id: '1', default: true, ordinal: 0, language: 'spa', languageLabel: 'Español' },
    { id: '2', default: false, ordinal: 1, language: 'eng', languageLabel: 'Inglés' }
  ],
  subtitleTracks: [
    { id: 'external:2', kind: 'external', fileIndex: 2, textBased: true, title: 'movie.es.srt', languageLabel: 'Español' },
    { id: 'embedded:3', kind: 'embedded', index: 3, ordinal: 0, textBased: false, languageLabel: 'Inglés' }
  ]
}
let st = await pm.command('setAudio', { trackId: '2' })
assert.equal(st.audioTrack, '2')
assert.equal(st.useHls, true)
assert.equal(st.position, 0)
st = await pm.command('setAudio', { trackId: '1' })
assert.equal(st.audioTrack, null)
assert.equal(st.useHls, true)
st = await pm.command('setSubtitle', { trackId: 'external:2' })
assert.equal(st.subtitleTrack, 'external:2')
await assert.rejects(() => pm.command('setSubtitle', { trackId: 'embedded:3' }), /imagen/)
await assert.rejects(() => pm.command('setAudio', { trackId: '9' }), /no disponible/)
pm.state.target = 'tv'
await assert.rejects(() => pm.command('setSubtitle', { trackId: 'external:2' }), /TV/)
pm.destroy()
console.log('✓ PlayerManager (pistas de audio y subtítulos)')

console.log('\nTodo OK')
