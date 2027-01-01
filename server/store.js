import fs from 'node:fs'
import path from 'node:path'
import { DATA_DIR } from './config.js'

const DB_FILE = path.join(DATA_DIR, 'db.json')

const DEFAULTS = {
  downloads: {},
  settings: {
    tvId: null,
    manualTvIp: null,
    samsungTokens: {},
    localVolume: 100,
    uiLang: 'es',
    searchLang: 'all',
    preferredAudioLang: 'auto',
    preferredSubtitleLang: 'off',
    autoResume: true,
    defaultTarget: 'web',
    ccSize: 'md',
    playbackProgress: {}
  }
}

function load () {
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8')
    const parsed = JSON.parse(raw)
    return {
      downloads: parsed.downloads || {},
      settings: { ...DEFAULTS.settings, ...(parsed.settings || {}) }
    }
  } catch {
    return { downloads: {}, settings: { ...DEFAULTS.settings } }
  }
}

export const store = {
  data: load(),
  save () {
    try {
      const tmp = `${DB_FILE}.tmp`
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2))
      if (fs.existsSync(DB_FILE)) {
        try {
          fs.copyFileSync(DB_FILE, `${DB_FILE}.bak`)
        } catch {}
      }
      fs.renameSync(tmp, DB_FILE)
    } catch (err) {
      console.error('[store] No se pudo guardar:', err.message)
    }
  }
}

export function getSetting (key) {
  return store.data.settings[key]
}

export function setSetting (key, value) {
  store.data.settings[key] = value
  store.save()
}
