import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../lib/api.js'
import { Icon, Spinner } from '../lib/icons.jsx'
import { CATEGORY_LABELS, formatBytes } from '../lib/format.js'
import { useArtwork } from '../lib/artwork.js'
import { useInView } from '../lib/useInView.js'
import { Poster } from './Poster.jsx'
import { TitleModal } from './TitleModal.jsx'
import { LibraryModal } from './LibraryModal.jsx'
import { LangFlags } from './LangFlags.jsx'

const SUGGESTIONS = ['Sintel', 'Big Buck Bunny', 'Tears of Steel', 'Ubuntu', 'Arch Linux', 'Blender Open Movies']
const CATEGORIES = ['all', 'movie', 'tv', 'anime', 'audio', 'other']

const FEATURED = [
  { title: 'Sintel', year: 2010, category: 'movie', tagline: 'Una guerrera solitaria cruza un mundo hostil para reencontrarse con su dragón.' },
  { title: 'Big Buck Bunny', year: 2008, category: 'movie', tagline: 'Un conejo bonachón da una lección a los abusones del bosque.' },
  { title: 'Tears of Steel', year: 2012, category: 'movie', tagline: 'Un grupo de rebeldes usa la memoria para salvar el futuro.' },
  { title: 'Night of the Living Dead', year: 1968, category: 'movie', tagline: 'Los muertos se levantan y un grupo de desconocidos se refugia en una granja.' },
  { title: 'His Girl Friday', year: 1940, category: 'movie', tagline: 'Una editora y su exmarido periodista se enfrentan entre titulares.' },
  { title: 'Charade', year: 1963, category: 'movie', tagline: 'Una viuda descubre que su marido escondía un secreto y un hombre misterioso la ayuda.' }
]

const CATEGORY_PRIORITY = { movie: 4, anime: 3, tv: 2, audio: 1, other: 0 }
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function TitleCard ({ group, downloadsByHash, onOpen }) {
  const [ref, inView] = useInView('500px')
  const art = useArtwork({ title: group.title, year: group.year, category: group.category, enabled: inView })
  const owned = group.releases.some((r) => downloadsByHash.has(r.infoHash))
  const best = group.releases[0]
  const languages = [...new Set(group.releases.flatMap((r) => r.languages || []))]
  return (
    <button ref={ref} className="title-card" onClick={() => onOpen(group)} title={`${group.title} — ${group.releases.length} versiones`}>
      <div className="title-card-poster">
        <Poster art={inView ? art : undefined} title={group.title} category={group.category} />
        <span className={`badge cat-${group.category} title-card-cat`}>{CATEGORY_LABELS[group.category] || 'Otros'}</span>
        {owned && <span className="title-card-owned"><Icon name="check" size={12} /> En tu lista</span>}
        <span className="title-card-hover">
          <span className="title-card-play"><Icon name="play" size={22} /></span>
          <span className="title-card-versions">{group.releases.length} {group.releases.length === 1 ? 'versión' : 'versiones'}</span>
        </span>
      </div>
      <div className="title-card-info">
        <strong title={group.title}>{group.title}</strong>
        <span>{group.year ? `${group.year} · ` : ''}{best?.seeders || 0} seeds <LangFlags codes={languages} /></span>
      </div>
    </button>
  )
}

function LibraryCard ({ download, onOpen }) {
  const [ref, inView] = useInView('300px')
  const art = useArtwork({ name: download.name, category: download.category, enabled: inView })
  const pct = Math.round((download.progress || 0) * 100)
  return (
    <button ref={ref} className="shelf-card" onClick={() => onOpen(download)} title={download.name}>
      <div className="shelf-poster">
        <Poster art={inView ? art : undefined} title={download.name} category={download.category} />
        {!download.completed && (
          <span className="shelf-progress"><span style={{ width: `${pct}%` }} /></span>
        )}
        <span className="shelf-play"><Icon name="play" size={20} /></span>
      </div>
      <strong title={download.name}>{download.name}</strong>
      <span className="shelf-meta">
        {download.completed ? 'Listo para ver' : download.status === 'paused' ? `En pausa · ${pct}%` : `Descargando · ${pct}%`}
        <LangFlags codes={download.languages} />
      </span>
    </button>
  )
}

function SuggestionCard ({ item, onOpen }) {
  const [ref, inView] = useInView('300px')
  const art = useArtwork({ title: item.title, year: item.year, category: item.category, enabled: inView })
  const meta = item.seeders
    ? `${item.seeders} seeds`
    : `${item.year ? `${item.year} · ` : ''}${CATEGORY_LABELS[item.category] || ''}`
  return (
    <button ref={ref} className="shelf-card" onClick={() => onOpen(item)} title={item.title}>
      <div className="shelf-poster">
        <Poster art={inView ? art : undefined} title={item.title} category={item.category} />
        <span className="shelf-play"><Icon name="play" size={20} /></span>
      </div>
      <strong title={item.title}>{item.title}</strong>
      <span className="shelf-meta">
        {meta}
        <LangFlags codes={item.languages} />
      </span>
    </button>
  )
}

export function SearchPage ({ downloads, player, play, navigate, addToast, settings }) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState([])
  const [errors, setErrors] = useState([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [category, setCategory] = useState('all')
  const [busy, setBusy] = useState(null)
  const [magnet, setMagnet] = useState('')
  const [magnetBusy, setMagnetBusy] = useState(false)
  const [selected, setSelected] = useState(null)
  const [librarySelectedId, setLibrarySelectedId] = useState(null)
  const [discoverSections, setDiscoverSections] = useState([])
  const inputRef = useRef(null)
  const searchIdRef = useRef(0)

  const downloadsByHash = useMemo(() => {
    const map = new Map()
    for (const d of downloads) map.set(d.infoHash, d)
    return map
  }, [downloads])

  const librarySelected = useMemo(
    () => (librarySelectedId ? downloads.find((d) => d.id === librarySelectedId) || null : null),
    [downloads, librarySelectedId]
  )

  const dayIndex = useMemo(() => Math.floor(Date.now() / 86400000), [])
  const featured = useMemo(() => FEATURED[dayIndex % FEATURED.length], [dayIndex])

  const continueItem = useMemo(() => {
    if (!player?.torrentId || !['playing', 'paused', 'loading'].includes(player.status)) return null
    const rec = downloads.find((d) => d.id === player.torrentId)
    return rec || { id: player.torrentId, name: player.title, category: 'movie' }
  }, [player, downloads])

  const heroCategory = continueItem ? continueItem.category : featured.category
  const heroArt = useArtwork({
    title: continueItem ? undefined : featured.title,
    name: continueItem ? continueItem.name : undefined,
    year: continueItem ? null : featured.year,
    category: heroCategory,
    details: true,
    enabled: !searched
  })

  useEffect(() => {
    let alive = true
    api.discover()
      .then((out) => {
        if (!alive) return
        if (Array.isArray(out?.sections)) setDiscoverSections(out.sections)
      })
      .catch(() => {})
    return () => { alive = false }
  }, [])

  const doSearch = async (query, langOverride = null) => {
    const text = String(query ?? q).trim()
    if (!text) {
      inputRef.current?.focus()
      return
    }
    setQ(text)
    setLoading(true)
    setSearched(true)
    setCategory('all')
    setSelected(null)
    const id = ++searchIdRef.current
    window.scrollTo({ top: 0, behavior: 'smooth' })
    try {
      const providers = Array.isArray(settings?.providers) && settings.providers.length ? settings.providers : null
      const lang = langOverride || (settings?.searchLang && settings.searchLang !== 'all' ? settings.searchLang : 'all')
      const out = await api.search({ q: text, providers, lang })
      if (id !== searchIdRef.current) return
      setResults(out.results || [])
      setErrors(out.errors || [])
    } catch (err) {
      if (id !== searchIdRef.current) return
      setResults([])
      setErrors([])
      addToast(err.message, 'error', 7000)
    } finally {
      if (id === searchIdRef.current) setLoading(false)
    }
  }

  const goHome = () => {
    searchIdRef.current += 1
    setSearched(false)
    setLoading(false)
    setResults([])
    setErrors([])
    setCategory('all')
    setQ('')
    setSelected(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const waitForMetadata = async (infoHash) => {
    addToast('Obteniendo metadatos del torrent…', 'info', 3500)
    for (let i = 0; i < 75; i++) {
      const list = await api.downloads()
      const rec = list.find((d) => d.infoHash === infoHash)
      if (rec?.files?.length) return rec
      if (rec?.error) throw new Error(rec.error)
      await sleep(1000)
    }
    throw new Error('No se pudieron obtener los metadatos. Puede que el torrent no tenga seeds suficientes.')
  }

  const addOnly = async (r) => {
    setBusy({ hash: r.infoHash, target: 'add' })
    try {
      const out = await api.addDownload({
        magnet: r.magnet,
        infoHash: r.infoHash,
        name: r.name,
        size: r.size,
        category: r.category,
        provider: r.provider
      })
      addToast(out.existed ? 'Ya estaba en tus descargas' : 'Añadido a descargas', out.existed ? 'info' : 'success')
    } catch (err) {
      addToast(err.message, 'error', 7000)
    } finally {
      setBusy(null)
    }
  }

  const playOrAdd = async (r, target) => {
    setBusy({ hash: r.infoHash, target })
    try {
      const existing = downloadsByHash.get(r.infoHash)
      let rec = existing
      if (!rec) {
        const out = await api.addDownload({
          magnet: r.magnet,
          infoHash: r.infoHash,
          name: r.name,
          size: r.size,
          category: r.category,
          provider: r.provider
        })
        rec = out.record
      }
      if (!rec?.files?.length) {
        rec = await waitForMetadata(r.infoHash)
      }
      const res = await play({ torrentId: rec.id, fileIndex: rec.primaryFile, target })
      if (res?.ok) {
        setSelected(null)
        navigate('reproductor')
        addToast(
          target === 'web' ? 'Reproduciendo en este dispositivo' : target === 'tv' ? 'Enviando a la Samsung TV…' : 'Reproduciendo en el ordenador',
          'success'
        )
      }
    } catch (err) {
      addToast(err.message, 'error', 7000)
    } finally {
      setBusy(null)
    }
  }

  const copyMagnet = async (r) => {
    try {
      await navigator.clipboard.writeText(r.magnet)
      addToast('Magnet copiado al portapapeles', 'success')
    } catch {
      addToast('No se pudo copiar el magnet', 'error')
    }
  }

  const submitMagnet = async (e) => {
    e.preventDefault()
    const value = magnet.trim()
    if (!value) return
    setMagnetBusy(true)
    try {
      const isHash = /^[a-fA-F0-9]{40}$/.test(value)
      const out = await api.addDownload(isHash ? { infoHash: value } : { magnet: value })
      addToast(out.existed ? 'Ya estaba en tus descargas' : 'Magnet añadido a descargas', out.existed ? 'info' : 'success')
      setMagnet('')
    } catch (err) {
      addToast(err.message, 'error', 7000)
    } finally {
      setMagnetBusy(false)
    }
  }

  const focusSearch = () => {
    inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setTimeout(() => inputRef.current?.focus(), 250)
  }

  const counts = useMemo(() => {
    const map = { all: results.length }
    for (const r of results) map[r.category] = (map[r.category] || 0) + 1
    return map
  }, [results])

  const { groups, filteredCount } = useMemo(() => {
    const list = category === 'all' ? results : results.filter((r) => r.category === category)
    const splitId = (r) => {
      const raw = String(r.groupId || `${r.cleanTitle || r.name}|${r.year || ''}`)
      const idx = raw.lastIndexOf('|')
      return idx === -1 ? [raw, ''] : [raw.slice(0, idx), raw.slice(idx + 1)]
    }
    const titleYears = new Map()
    for (const r of list) {
      const [titleKey, yearKey] = splitId(r)
      if (!yearKey) continue
      if (!titleYears.has(titleKey)) titleYears.set(titleKey, new Set())
      titleYears.get(titleKey).add(yearKey)
    }
    const map = new Map()
    for (const r of list) {
      const [titleKey, yearKey] = splitId(r)
      let effectiveYear = yearKey
      if (!effectiveYear) {
        const years = titleYears.get(titleKey)
        if (years && years.size === 1) effectiveYear = [...years][0]
      }
      const key = `${titleKey}|${effectiveYear}`
      let group = map.get(key)
      if (!group) {
        group = { key, title: r.cleanTitle || r.name, year: r.year || (effectiveYear ? Number(effectiveYear) : null), category: r.category, releases: [], seeds: 0 }
        map.set(key, group)
      }
      group.releases.push(r)
      group.seeds = Math.max(group.seeds, r.seeders || 0)
      if (!group.year && r.year) group.year = r.year
      if ((CATEGORY_PRIORITY[r.category] || 0) > (CATEGORY_PRIORITY[group.category] || 0)) {
        group.category = r.category
      }
    }
    const arr = [...map.values()]
    for (const group of arr) {
      group.releases.sort((a, b) => (b.seeders || 0) - (a.seeders || 0) || (b.size || 0) - (a.size || 0))
    }
    arr.sort((a, b) =>
      (CATEGORY_PRIORITY[b.category] || 0) - (CATEGORY_PRIORITY[a.category] || 0) ||
      (b.seeds || 0) - (a.seeds || 0)
    )
    return { groups: arr, filteredCount: list.length }
  }, [results, category])

  const clearSearch = () => {
    if (searched) {
      goHome()
      setTimeout(() => inputRef.current?.focus(), 0)
    } else {
      setQ('')
      inputRef.current?.focus()
    }
  }

  const handleQueryChange = (value) => {
    setQ(value)
    if (!value && searched) goHome()
  }

  const searchForm = (
    <form className="search-form" onSubmit={(e) => { e.preventDefault(); doSearch(q) }}>
      <Icon name="search" size={22} className="search-leading" />
      <input
        ref={inputRef}
        type="search"
        value={q}
        onChange={(e) => handleQueryChange(e.target.value)}
        placeholder="Busca películas, series, anime…"
        autoComplete="off"
        autoCorrect="off"
        spellCheck="false"
        aria-label="Buscar en PedroFlix"
      />
      {q && (
        <button type="button" className="icon-btn search-clear" onClick={clearSearch} aria-label="Borrar búsqueda" title="Borrar búsqueda">
          <Icon name="close" size={17} />
        </button>
      )}
      <button className="btn btn-primary search-submit" type="submit" disabled={loading || !q.trim()}>
        {loading ? <Spinner /> : <Icon name="search" size={18} />}
        <span>Buscar</span>
      </button>
    </form>
  )

  const heroBg = heroArt?.backdrop || heroArt?.poster || null
  const heroTitle = continueItem
    ? (heroArt?.title || player.title || continueItem.name)
    : (heroArt?.title || featured.title)
  const overviewText = continueItem
    ? (player.paused ? 'En pausa · Continúa donde lo dejaste.' : 'Reproduciendo ahora · Vuelve al reproductor para seguir viéndolo.')
    : (heroArt?.overview || featured.tagline)

  return (
    <div className={`page search-page ${searched ? 'is-searching' : 'is-home'}`}>
      {!searched && (
        <>
          <section className={`billboard ${heroBg ? 'has-art' : ''}`}>
            <div
              className={`billboard-bg ${heroArt?.backdrop ? '' : 'is-poster'}`}
              style={heroBg ? { backgroundImage: `url(${heroBg})` } : undefined}
              aria-hidden="true"
            />
            <div className="billboard-vignette" aria-hidden="true" />
            <div className="billboard-content">
              <div className="billboard-copy">
                <div className="eyebrow"><span className="pf-bar" /> {continueItem ? 'Continuar viendo' : 'Destacado en PedroFlix'}</div>
                <h1>{heroTitle}</h1>
                <div className="billboard-meta">
                  {!continueItem && featured.year ? <span>{featured.year}</span> : null}
                  <span className="badge ghost">{CATEGORY_LABELS[heroCategory] || 'Contenido'}</span>
                  {heroArt?.rating ? <span className="billboard-rating"><Icon name="star" size={14} /> {Number(heroArt.rating).toFixed(1)}</span> : null}
                  {heroArt?.cast ? <span className="billboard-cast">{heroArt.cast}</span> : null}
                </div>
                <p className="billboard-overview">{overviewText}</p>
                {continueItem && player.duration > 0 && (
                  <div className="billboard-progress">
                    <span style={{ width: `${Math.min(100, (player.position / player.duration) * 100)}%` }} />
                  </div>
                )}
                <div className="billboard-actions">
                  {continueItem ? (
                    <>
                      <button className="btn btn-primary btn-lg" onClick={() => navigate('reproductor')}>
                        <Icon name="play" size={20} />
                        <span>Reanudar</span>
                      </button>
                      <button className="btn btn-ghost btn-lg" onClick={() => navigate('descargas')}>
                        <Icon name="download" size={18} />
                        <span>Mis descargas</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button className="btn btn-primary btn-lg" onClick={() => doSearch(featured.title)}>
                        <Icon name="search" size={19} />
                        <span>Buscar versiones</span>
                      </button>
                      <button className="btn btn-ghost btn-lg" onClick={focusSearch}>
                        <Icon name="play" size={18} />
                        <span>Explorar</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
              {heroArt?.poster ? (
                <div className="billboard-poster">
                  <Poster art={heroArt} title={heroTitle} category={heroCategory} />
                </div>
              ) : null}
            </div>
          </section>

          <div className="home-search">
            {searchForm}
          </div>

          <section className="home-section">
            <div className="section-head">
              <h2>Búsquedas populares</h2>
            </div>
            <div className="suggestions">
              {SUGGESTIONS.map((s) => (
                <button key={s} className="chip" onClick={() => doSearch(s)}>{s}</button>
              ))}
            </div>
          </section>

          {downloads.length > 0 && (
            <section className="home-section shelf-section">
              <div className="section-head">
                <h2>Mi biblioteca</h2>
                <button className="shelf-more" onClick={() => navigate('descargas')}>
                  <span>Ver todo</span>
                  <Icon name="arrowRight" size={15} />
                </button>
              </div>
              <div className="shelf-row">
                {downloads.slice(0, 14).map((d) => (
                  <LibraryCard key={d.id} download={d} onOpen={(item) => { setSelected(null); setLibrarySelectedId(item.id) }} />
                ))}
              </div>
            </section>
          )}

          {discoverSections.map((section) => (
            <section className="home-section shelf-section" key={section.id}>
              <div className="section-head">
                <div className="section-head-title">
                  <h2>{section.title}</h2>
                  {section.subtitle ? <span className="section-sub">{section.subtitle}</span> : null}
                </div>
              </div>
              <div className="shelf-row">
                {(section.items || []).map((item) => (
                  <SuggestionCard
                    key={`${section.id}:${item.title}:${item.year || ''}`}
                    item={item}
                    onOpen={(it) => doSearch(it.title, it.lang || null)}
                  />
                ))}
              </div>
            </section>
          ))}

          <div className="home-features">
            <div className="home-feature">
              <span className="home-feature-ico"><Icon name="search" size={20} /></span>
              <div><strong>Busca en varias fuentes</strong><span>TPB, Torrents CSV y Nyaa a la vez, agrupados por título.</span></div>
            </div>
            <div className="home-feature">
              <span className="home-feature-ico"><Icon name="download" size={20} /></span>
              <div><strong>Descarga y reproduce a la vez</strong><span>Streaming secuencial con WebTorrent, sin esperar al final.</span></div>
            </div>
            <div className="home-feature">
              <span className="home-feature-ico"><Icon name="cast" size={20} /></span>
              <div><strong>Móvil, PC o tu TV</strong><span>Elige pantalla en un toque y controla todo desde el móvil.</span></div>
            </div>
          </div>

          <details className="magnet-box">
            <summary><Icon name="link" size={16} /> <span>Añadir un magnet o infoHash manualmente</span><Icon name="chevronDown" size={16} className="mag-chev" /></summary>
            <form className="magnet-form" onSubmit={submitMagnet}>
              <input
                type="text"
                value={magnet}
                onChange={(e) => setMagnet(e.target.value)}
                placeholder="magnet:?xt=urn:btih:…  o  infoHash de 40 caracteres"
                spellCheck="false"
                autoComplete="off"
                aria-label="Magnet o infoHash"
              />
              <button className="btn btn-ghost btn-sm" type="submit" disabled={magnetBusy || !magnet.trim()}>
                {magnetBusy ? <Spinner size={15} /> : <Icon name="plus" size={15} />}
                <span>Añadir</span>
              </button>
            </form>
          </details>
        </>
      )}

      {searched && (
        <>
          <div className="search-header">
            <button className="back-home" onClick={goHome} aria-label="Volver al inicio">
              <Icon name="arrowLeft" size={20} />
              <span>Inicio</span>
            </button>
            {searchForm}
          </div>

          <div className="filters-row">
            <div className="filter-chips" role="tablist" aria-label="Filtrar por categoría">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  role="tab"
                  aria-selected={category === c}
                  className={`chip filter-chip ${category === c ? 'active' : ''}`}
                  onClick={() => { setCategory(c); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
                >
                  {CATEGORY_LABELS[c]}
                  {counts[c] ? <span className="chip-count">{counts[c]}</span> : null}
                </button>
              ))}
            </div>
            <span className="results-count muted">
              {loading ? 'Buscando…' : `${groups.length} título${groups.length === 1 ? '' : 's'} · ${filteredCount} ${filteredCount === 1 ? 'versión' : 'versiones'}`}
            </span>
          </div>

          {errors.length > 0 && !loading && (
            <p className="source-warning"><Icon name="info" size={14} /> Algunas fuentes no respondieron: {errors.map((e) => e.provider).join(', ')}. Se muestran los resultados disponibles.</p>
          )}

          {loading && (
            <div className="poster-grid">
              {Array.from({ length: 12 }).map((_, i) => (
                <div key={i} className="title-card is-skeleton" aria-hidden="true">
                  <div className="title-card-poster"><div className="poster-skeleton"><Icon name="film" size={24} /></div></div>
                  <div className="title-card-info"><span className="skeleton s-line" /><span className="skeleton s-line short" /></div>
                </div>
              ))}
            </div>
          )}

          {!loading && searched && groups.length === 0 && (
            <div className="empty-state">
              <span className="empty-ico"><Icon name="search" size={26} /></span>
              <h2>Sin resultados para «{q}»</h2>
              <p>Prueba con menos palabras, revisa la ortografía o cambia de categoría.</p>
              <div className="suggestions center">
                {SUGGESTIONS.slice(0, 4).map((s) => <button key={s} className="chip" onClick={() => doSearch(s)}>{s}</button>)}
              </div>
            </div>
          )}

          {!loading && groups.length > 0 && (
            <div className="poster-grid">
              {groups.map((g) => (
                <TitleCard key={g.key} group={g} downloadsByHash={downloadsByHash} onOpen={setSelected} />
              ))}
            </div>
          )}
        </>
      )}

      <p className="legal-note">PedroFlix no aloja ni distribuye contenido: solo consulta fuentes públicas y descarga usando BitTorrent. Usa la aplicación de forma responsable y respeta la legislación de tu país.</p>

      {selected && (
        <TitleModal
          group={selected}
          downloadsByHash={downloadsByHash}
          playOrAdd={playOrAdd}
          addOnly={addOnly}
          copyMagnet={copyMagnet}
          busy={busy}
          navigate={navigate}
          onClose={() => setSelected(null)}
        />
      )}

      {librarySelected && (
        <LibraryModal
          download={librarySelected}
          player={player}
          play={play}
          navigate={navigate}
          addToast={addToast}
          onClose={() => setLibrarySelectedId(null)}
        />
      )}
    </div>
  )
}
