import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { socket } from './lib/socket.js'
import { api } from './lib/api.js'
import { getDevice } from './lib/device.js'
import { Nav } from './components/Nav.jsx'
import { SearchPage } from './components/SearchPage.jsx'
import { DownloadsPage } from './components/DownloadsPage.jsx'
import { PlayerPage } from './components/PlayerPage.jsx'
import { TvPage } from './components/TvPage.jsx'
import { NowPlayingBar } from './components/NowPlayingBar.jsx'
import { QrModal } from './components/QrModal.jsx'
import { Toasts } from './components/Toasts.jsx'
import { initI18n, setUiLang } from './lib/i18n.js'
import { SettingsPage } from './components/SettingsPage.jsx'

const IDLE_PLAYER = {
  target: null,
  torrentId: null,
  fileIndex: null,
  title: null,
  fileName: null,
  mediaUrl: null,
  hlsUrl: null,
  useHls: false,
  paused: true,
  position: 0,
  duration: 0,
  volume: 100,
  muted: false,
  status: 'idle',
  renderer: null,
  tv: null,
  error: null
}

const ROUTES = ['buscar', 'descargas', 'reproductor', 'tv', 'ajustes']

function routeFromHash () {
  const route = window.location.hash.replace(/^#\/?/, '').split('?')[0]
  return ROUTES.includes(route) ? route : 'buscar'
}

export default function App () {
  const device = useMemo(() => getDevice(), [])
  const [page, setPage] = useState(routeFromHash)
  const [connected, setConnected] = useState(socket.connected)
  const [downloads, setDownloads] = useState([])
  const [player, setPlayer] = useState(IDLE_PLAYER)
  const [tvs, setTvs] = useState([])
  const [info, setInfo] = useState(null)
  const [settings, setSettings] = useState({
    uiLang: 'es',
    searchLang: 'all',
    preferredAudioLang: 'auto',
    preferredSubtitleLang: 'off',
    autoResume: true,
    ccSize: 'md',
    providers: null
  })
  const [toasts, setToasts] = useState([])
  const [showQr, setShowQr] = useState(false)
  const toastSeq = useRef(0)
  const lastCmdError = useRef({ message: '', at: 0 })

  const addToast = useCallback((message, type = 'info', timeout = 4500) => {
    const id = ++toastSeq.current
    setToasts((prev) => [...prev.slice(-3), { id, message, type }])
    if (timeout) {
      setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), timeout)
    }
  }, [])

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const navigate = useCallback((next) => {
    if (routeFromHash() !== next) window.location.hash = `#/${next}`
    else setPage(next)
  }, [])

  useEffect(() => {
    initI18n()
  }, [])

  useEffect(() => {
    setUiLang(settings.uiLang || 'es')
  }, [settings.uiLang])

  useEffect(() => {
    const onHash = () => {
      setPage(routeFromHash())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    const hello = () => {
      socket.emit('hello', { deviceId: device.id, name: device.name }, (state) => {
        if (!state) return
        if (state.downloads) setDownloads(state.downloads)
        if (state.player) setPlayer(state.player)
        if (state.tvs) setTvs(state.tvs)
        if (state.settings) setSettings((prev) => ({ ...prev, ...state.settings }))
      })
    }
    const onConnect = () => {
      setConnected(true)
      hello()
    }
    const onDisconnect = () => setConnected(false)
    const onConnectError = () => setConnected(false)
    const onDownloads = (list) => setDownloads(Array.isArray(list) ? list : [])
    const onPlayer = (state) => setPlayer((prev) => ({ ...prev, ...state }))
    const onTvs = (list) => setTvs(Array.isArray(list) ? list : [])
    const onSettings = (patch) => setSettings((prev) => ({ ...prev, ...(patch || {}) }))
    const onNotify = (n) => addToast(n?.message || 'Aviso', n?.type || 'info', 5500)

    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('connect_error', onConnectError)
    socket.on('downloads', onDownloads)
    socket.on('player', onPlayer)
    socket.on('tvs', onTvs)
    socket.on('settings', onSettings)
    socket.on('notify', onNotify)

    if (socket.connected) {
      setConnected(true)
      hello()
    }
    api.info().then(setInfo).catch(() => {})
    api.settings().then((s) => setSettings((prev) => ({ ...prev, ...(s || {}) }))).catch(() => {})

    return () => {
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('connect_error', onConnectError)
      socket.off('downloads', onDownloads)
      socket.off('player', onPlayer)
      socket.off('tvs', onTvs)
      socket.off('settings', onSettings)
      socket.off('notify', onNotify)
    }
  }, [device, addToast])

  const play = useCallback((payload) => new Promise((resolve) => {
    socket.emit('player:play', payload, (res) => {
      if (res?.ok) {
        resolve({ ok: true, state: res.state })
      } else {
        addToast(res?.error || 'No se pudo iniciar la reproducción', 'error', 8000)
        resolve({ ok: false, error: res?.error })
      }
    })
  }), [addToast])

  const saveSettings = useCallback(async (patch) => {
    const next = await api.saveSettings(patch)
    setSettings((prev) => ({ ...prev, ...(next || {}) }))
    return next
  }, [])

  const command = useCallback((type, payload = {}) => new Promise((resolve) => {
    socket.emit('player:command', { type, ...payload }, (res) => {
      if (res?.ok) {
        resolve({ ok: true, state: res.state })
        return
      }
      const message = res?.error || 'No se pudo ejecutar el comando'
      const now = Date.now()
      if (lastCmdError.current.message !== message || now - lastCmdError.current.at > 3000) {
        lastCmdError.current = { message, at: now }
        addToast(message, 'error', 6000)
      }
      resolve({ ok: false, error: message })
    })
  }), [addToast])

  return (
    <div className="app">
      <Nav
        page={page}
        navigate={navigate}
        player={player}
        downloads={downloads}
        connected={connected}
        onQr={() => setShowQr(true)}
      />

      <main className="main">
        {page === 'buscar' && (
          <SearchPage
            downloads={downloads}
            player={player}
            play={play}
            navigate={navigate}
            addToast={addToast}
            settings={settings}
          />
        )}

        {page === 'descargas' && (
          <DownloadsPage
            downloads={downloads}
            player={player}
            play={play}
            command={command}
            navigate={navigate}
            addToast={addToast}
          />
        )}

        {page === 'ajustes' && (
          <SettingsPage
            settings={settings}
            info={info}
            addToast={addToast}
            onSave={saveSettings}
          />
        )}

        {page === 'tv' && (
          <TvPage
            tvs={tvs}
            player={player}
            info={info}
            device={device}
            socket={socket}
            addToast={addToast}
            navigate={navigate}
            command={command}
            connected={connected}
          />
        )}

        <div className={page === 'reproductor' ? '' : 'player-hidden'}>
          <PlayerPage
            active={page === 'reproductor'}
            player={player}
            downloads={downloads}
            socket={socket}
            device={device}
            addToast={addToast}
            play={play}
            command={command}
            navigate={navigate}
            connected={connected}
            settings={settings}
          />
        </div>
      </main>

      <NowPlayingBar
        player={player}
        command={command}
        navigate={navigate}
        hidden={page === 'reproductor'}
      />

      {showQr && (
        <QrModal
          info={info}
          device={device}
          onClose={() => setShowQr(false)}
          addToast={addToast}
        />
      )}

      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </div>
  )
}
