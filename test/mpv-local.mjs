import { io } from 'socket.io-client'

const BASE = process.env.TORRENTER_URL || 'http://127.0.0.1:8090'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const socket = io(BASE, { transports: ['websocket'] })
await new Promise((resolve, reject) => { socket.on('connect', resolve); socket.on('connect_error', reject) })
const ack = (ev, payload) => new Promise((resolve) => socket.emit(ev, payload, resolve))
const getState = async () => (await fetch(`${BASE}/api/player`)).json()

await ack('hello', { deviceId: 'mpv-tester', name: 'Test mpv' })
const downloads = await (await fetch(`${BASE}/api/downloads`)).json()
const rec = downloads.find((d) => d.files?.some((f) => f.playable))
if (!rec) throw new Error('No hay descargas reproducibles')

let res = await ack('player:play', { torrentId: rec.id, fileIndex: rec.primaryFile, target: 'local' })
console.log('play:', { ok: res.ok, error: res.error, status: res.state?.status })
await sleep(3500)
let s = await getState()
console.log('after 3.5s:', { target: s.target, status: s.status, position: +s.position.toFixed(1), duration: +s.duration.toFixed(1), volume: s.volume, error: s.error })

await ack('player:command', { type: 'seek', position: 120 })
await sleep(1500)
s = await getState()
console.log('after seek 120:', { position: +s.position.toFixed(1), status: s.status })

await ack('player:command', { type: 'pause' })
await sleep(600)
const p1 = (await getState()).position
await sleep(1200)
s = await getState()
console.log('after pause:', { status: s.status, paused: s.paused, frozen: Math.abs(s.position - p1) < 0.3 })

await ack('player:command', { type: 'toggle' })
await sleep(1500)
s = await getState()
console.log('after toggle:', { status: s.status, paused: s.paused, position: +s.position.toFixed(1) })

await ack('player:command', { type: 'volume', value: 35 })
await sleep(600)
s = await getState()
console.log('after volume 35:', { volume: s.volume })

await ack('player:command', { type: 'stop' })
await sleep(800)
s = await getState()
console.log('after stop:', { status: s.status, paused: s.paused, position: s.position })

res = await ack('player:command', { type: 'toggle' })
await sleep(2500)
s = await getState()
console.log('after replay toggle:', { ok: res.ok, status: s.status, position: +s.position.toFixed(1), error: s.error })

await ack('player:command', { type: 'stop' })
socket.close()
