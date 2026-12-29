import WebSocket from 'ws'

export class SamsungRemote {
  constructor ({ ip, token = null, name = 'PedroFlix' }) {
    this.ip = ip
    this.token = token || null
    this.name = name
    this.ws = null
    this.connected = false
    this._connecting = null
  }

  _url () {
    const encoded = Buffer.from(this.name, 'utf8').toString('base64')
    const params = [`name=${encodeURIComponent(encoded)}`]
    if (this.token) params.push(`token=${encodeURIComponent(this.token)}`)
    return `ws://${this.ip}:8001/api/v2/channels/samsung.remote.control?${params.join('&')}`
  }

  connect (timeoutMs = 8000) {
    if (this.connected && this.ws && this.ws.readyState === WebSocket.OPEN) return Promise.resolve()
    if (this._connecting) return this._connecting
    this._connecting = new Promise((resolve, reject) => {
      let settled = false
      let unauthorized = false
      const finish = (err) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        this._connecting = null
        if (err) reject(err)
        else resolve()
      }
      let ws
      try {
        ws = new WebSocket(this._url(), { handshakeTimeout: 6000 })
      } catch (err) {
        finish(new Error(`No se pudo abrir la conexión con la TV: ${err.message}`))
        return
      }
      this.ws = ws
      const timer = setTimeout(() => {
        try {
          ws.terminate()
        } catch {}
        finish(new Error('La TV no respondió. Comprueba que está encendida y en la misma red.'))
      }, timeoutMs)

      ws.on('message', (raw) => {
        let msg
        try {
          msg = JSON.parse(raw.toString())
        } catch {
          return
        }
        if (msg.event === 'ms.channel.connect') {
          this.connected = true
          const token = msg.data?.token
          if (token) this.token = token
          finish()
        } else if (msg.event === 'ms.channel.unauthorized') {
          unauthorized = true
        }
      })
      ws.on('error', (err) => {
        if (!settled) {
          const hint = err.code === 'ECONNREFUSED'
            ? 'La TV rechazó la conexión. Asegúrate de que es una Samsung Tizen y que está encendida.'
            : err.message
          finish(new Error(hint))
        }
      })
      ws.on('close', () => {
        this.connected = false
        if (this.ws === ws) this.ws = null
        if (!settled) {
          if (unauthorized) {
            finish(new Error('La TV pide autorización. Acepta la conexión "PedroFlix" en la pantalla de la TV y vuelve a intentarlo.'))
          } else {
            finish(new Error('La TV cerró la conexión. Acepta el permiso en la TV si aparece un aviso y reintenta.'))
          }
        }
      })
    })
    return this._connecting
  }

  async sendKey (key) {
    await this.connect()
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error('Conexión con la TV no disponible')
    }
    this.ws.send(JSON.stringify({
      method: 'ms.remote.control',
      params: {
        Cmd: 'Click',
        DataOfCmd: key,
        Option: 'false',
        TypeOfRemote: 'SendRemoteKey'
      }
    }))
  }

  close () {
    this.connected = false
    try {
      this.ws?.close()
    } catch {}
    this.ws = null
  }
}
