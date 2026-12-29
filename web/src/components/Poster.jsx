import { useEffect, useState } from 'react'
import { Icon } from '../lib/icons.jsx'

export function Poster ({ art, title, category, className = '' }) {
  const src = art?.poster || null
  const [failed, setFailed] = useState(false)
  useEffect(() => { setFailed(false) }, [src])

  const loading = art === null || art === undefined
  const showImg = !!src && !failed
  const icon = category === 'audio' ? 'music' : category === 'tv' ? 'tv' : category === 'anime' ? 'film' : 'film'

  return (
    <div className={`poster ${className} ${loading ? 'is-loading' : ''}`}>
      {showImg ? (
        <img
          src={src}
          alt={art?.title || title || 'Carátula'}
          loading="lazy"
          referrerPolicy="no-referrer"
          draggable="false"
          onError={() => setFailed(true)}
        />
      ) : loading ? (
        <div className="poster-skeleton" aria-hidden="true">
          <Icon name={icon} size={26} />
        </div>
      ) : (
        <div className={`poster-fallback cat-${category || 'other'}`}>
          <Icon name={icon} size={28} />
          <span>{title || art?.title || 'PedroFlix'}</span>
        </div>
      )}
      {showImg && <span className="poster-shine" aria-hidden="true" />}
    </div>
  )
}
