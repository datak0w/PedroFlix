import { languageFlags, languageLabels } from '../lib/languages.js'

export function LangFlags ({ codes, className = '' }) {
  const flags = languageFlags(codes)
  if (!flags.length) return null
  const labels = languageLabels(codes).join(', ')
  return (
    <span className={`lang-flags ${className}`} title={labels} aria-label={labels}>
      {flags.map((flag, i) => <span key={`${flag}-${i}`} className="lang-flag">{flag}</span>)}
    </span>
  )
}
