import { useEffect, useMemo, useState } from 'react'
import { Icon, Spinner } from '../lib/icons.jsx'
import { api } from '../lib/api.js'
import { LANGUAGE_OPTIONS } from '../lib/languages.js'

const LANGUAGES = [
  { value: 'auto', label: 'Automático (pista original)' },
  { value: 'spa', label: 'Español' },
  { value: 'eng', label: 'Inglés' },
  { value: 'fra', label: 'Francés' },
  { value: 'deu', label: 'Alemán' },
  { value: 'ita', label: 'Italiano' },
  { value: 'por', label: 'Portugués' },
  { value: 'rus', label: 'Ruso' },
  { value: 'jpn', label: 'Japonés' },
  { value: 'kor', label: 'Coreano' },
  { value: 'zho', label: 'Chino' },
  { value: 'ara', label: 'Árabe' },
  { value: 'hin', label: 'Hindi' },
  { value: 'tur', label: 'Turco' },
  { value: 'pol', label: 'Polaco' },
  { value: 'nld', label: 'Neerlandés' },
  { value: 'swe', label: 'Sueco' },
  { value: 'cat', label: 'Catalán' },
  { value: 'lat', label: 'Español latino' }
]

const SUBTITLE_LANGUAGES = [
  { value: 'off', label: 'Desactivados' },
  ...LANGUAGES.filter((l) => l.value !== 'auto').map((l) => ({ value: l.value, label: l.label }))
]

const CC_SIZES = [
  { value: 'sm', label: 'Pequeños' },
  { value: 'md', label: 'Medianos' },
  { value: 'lg', label: 'Grandes' }
]

export function SettingsPage ({ settings, info, addToast, onSave }) {
  const [saving, setSaving] = useState('')
  const [progressResetting, setProgressResetting] = useState(false)
  const providers = useMemo(() => (Array.isArray(info?.providers) ? info.providers : []), [info])
  const current = settings || {}

  useEffect(() => {
    try {
      if (current.ccSize && ['sm', 'md', 'lg'].includes(current.ccSize)) {
        localStorage.setItem('pedroflix:ccSize', current.ccSize)
      }
    } catch {}
  }, [current.ccSize])

  const update = async (patch, toastText) => {
    setSaving(Object.keys(patch).join(','))
    try {
      await onSave(patch)
      if (toastText) addToast(toastText, 'success', 2500)
    } catch (err) {
      addToast(err.message || 'No se pudo guardar el ajuste', 'error', 6000)
    } finally {
      setSaving('')
    }
  }

  const selectedProviders = Array.isArray(current.providers)
    ? current.providers.filter((id) => providers.some((p) => p.id === id))
    : providers.map((p) => p.id)

  const toggleProvider = (id) => {
    const next = selectedProviders.includes(id)
      ? selectedProviders.filter((x) => x !== id)
      : [...selectedProviders, id]
    if (!next.length) {
      addToast('Debe haber al menos una fuente de búsqueda activa', 'info', 3500)
      return
    }
    const all = providers.every((p) => next.includes(p.id))
    update({ providers: all ? null : next }, all ? 'Todas las fuentes activadas' : 'Fuentes de búsqueda actualizadas')
  }

  const resetProgress = async () => {
    setProgressResetting(true)
    try {
      await api.resetProgress()
      addToast('Progreso de reproducción borrado', 'success')
    } catch (err) {
      addToast(err.message || 'No se pudo borrar el progreso', 'error', 6000)
    } finally {
      setProgressResetting(false)
    }
  }

  return (
    <div className="page settings-page">
      <header className="page-head">
        <div>
          <div className="eyebrow"><Icon name="settings" size={13} /> Ajustes</div>
          <h1>Settings</h1>
          <p className="page-sub">Idiomas, subtítulos, reanudación y fuentes de búsqueda. Se guardan en el servidor y se aplican a todos tus dispositivos.</p>
        </div>
      </header>

      <div className="settings-grid">
        <section className="card settings-card settings-card-wide">
          <div className="settings-card-head">
            <span className="settings-ico"><Icon name="settings" size={18} /></span>
            <div>
              <h2>Idioma de la aplicación</h2>
              <p className="card-sub">Elige el idioma de la interfaz de PedroFlix.</p>
            </div>
          </div>
          <label className="settings-field">
            <span>Idioma de la aplicación</span>
            <select
              value={current.uiLang || 'es'}
              disabled={saving === 'uiLang'}
              onChange={(e) => update({ uiLang: e.target.value }, 'Idioma de la aplicación guardado')}
            >
              <option value="es">Español (ES)</option>
              <option value="en">English (EN)</option>
              <option value="it">Italiano (IT)</option>
            </select>
          </label>
        </section>

        <section className="card settings-card">
          <div className="settings-card-head">
            <span className="settings-ico"><Icon name="sliders" size={18} /></span>
            <div>
              <h2>Idiomas</h2>
              <p className="card-sub">Preferencias automáticas al empezar cualquier reproducción.</p>
            </div>
          </div>

          <label className="settings-field">
            <span>Idioma de audio preferido</span>
            <select
              value={current.preferredAudioLang || 'auto'}
              disabled={saving === 'preferredAudioLang'}
              onChange={(e) => update({ preferredAudioLang: e.target.value }, 'Idioma de audio guardado')}
            >
              {LANGUAGES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>
          </label>

          <label className="settings-field">
            <span>Idioma de subtítulos preferido</span>
            <select
              value={current.preferredSubtitleLang || 'off'}
              disabled={saving === 'preferredSubtitleLang'}
              onChange={(e) => update({ preferredSubtitleLang: e.target.value }, 'Idioma de subtítulos guardado')}
            >
              {SUBTITLE_LANGUAGES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>
          </label>

          <label className="settings-field">
            <span>Buscar torrents en</span>
            <select
              value={current.searchLang || 'all'}
              disabled={saving === 'searchLang'}
              onChange={(e) => update({ searchLang: e.target.value }, 'Filtro de idioma guardado')}
            >
              <option value="all">Todos los idiomas</option>
              {LANGUAGE_OPTIONS.filter((l) => l.value !== 'lat' && l.value !== 'mul').map((l) => (
                <option key={l.value} value={l.value}>{l.flag} {l.label}</option>
              ))}
            </select>
          </label>

          <label className="settings-field">
            <span>Tamaño de subtítulos</span>
            <select
              value={current.ccSize || 'md'}
              disabled={saving === 'ccSize'}
              onChange={(e) => update({ ccSize: e.target.value }, 'Tamaño de subtítulos guardado')}
            >
              {CC_SIZES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </label>
        </section>

        <section className="card settings-card">
          <div className="settings-card-head">
            <span className="settings-ico"><Icon name="play" size={18} /></span>
            <div>
              <h2>Reproducción</h2>
              <p className="card-sub">Controla cómo se recuerda y reanuda lo que estás viendo.</p>
            </div>
          </div>

          <label className="settings-toggle">
            <span>
              <strong>Reanudar donde lo dejaste</strong>
              <small>Continúa desde la última posición guardada al volver a abrir una película o serie.</small>
            </span>
            <input
              type="checkbox"
              checked={current.autoResume !== false}
              disabled={saving === 'autoResume'}
              onChange={(e) => update({ autoResume: e.target.checked }, e.target.checked ? 'Reanudación activada' : 'Reanudación desactivada')}
            />
          </label>

          <div className="settings-reset-row">
            <div>
              <strong>Historial de progreso</strong>
              <small>Borra las posiciones guardadas de todas las películas. Al volver a reproducir empezarán desde el principio.</small>
            </div>
            <button className="btn btn-ghost btn-sm danger-text" onClick={resetProgress} disabled={progressResetting}>
              {progressResetting ? <Spinner size={14} /> : <Icon name="trash" size={14} />}
              <span>Borrar progreso</span>
            </button>
          </div>
        </section>

        {providers.length > 0 && (
          <section className="card settings-card settings-card-wide">
            <div className="settings-card-head">
              <span className="settings-ico"><Icon name="search" size={18} /></span>
              <div>
                <h2>Fuentes de búsqueda</h2>
                <p className="card-sub">Elige qué buscadores de torrents usar al buscar.</p>
              </div>
            </div>
            <div className="settings-providers">
              {providers.map((p) => {
                const on = selectedProviders.includes(p.id)
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`provider-chip ${on ? 'on' : ''}`}
                    onClick={() => toggleProvider(p.id)}
                    aria-pressed={on}
                  >
                    <span className="provider-check"><Icon name={on ? 'check' : 'plus'} size={13} /></span>
                    <span>{p.label}</span>
                  </button>
                )
              })}
            </div>
          </section>
        )}

        {info && (
          <section className="card settings-card settings-card-wide">
            <div className="settings-card-head">
              <span className="settings-ico"><Icon name="info" size={18} /></span>
              <div>
                <h2>Servidor</h2>
                <p className="card-sub">{info.name} v{info.version} · {info.primaryUrl || 'localhost'}</p>
              </div>
            </div>
            <div className="settings-tags">
              <span className={`badge ${info.hasFfmpeg ? 'status-ok' : 'status-warn'}`}>ffmpeg {info.hasFfmpeg ? 'disponible' : 'no detectado'}</span>
              <span className={`badge ${info.hasMpv ? 'status-ok' : 'status-warn'}`}>mpv {info.hasMpv ? 'disponible' : 'no detectado'}</span>
              <span className="badge ghost">{info.platform}</span>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
