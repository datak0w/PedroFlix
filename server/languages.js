export const LANGUAGE_META = {
  spa: { label: 'Español', flag: '🇪🇸' },
  lat: { label: 'Español latino', flag: '🇲🇽' },
  eng: { label: 'Inglés', flag: '🇬🇧' },
  ita: { label: 'Italiano', flag: '🇮🇹' },
  fra: { label: 'Francés', flag: '🇫🇷' },
  deu: { label: 'Alemán', flag: '🇩🇪' },
  por: { label: 'Portugués', flag: '🇵🇹' },
  rus: { label: 'Ruso', flag: '🇷🇺' },
  jpn: { label: 'Japonés', flag: '🇯🇵' },
  kor: { label: 'Coreano', flag: '🇰🇷' },
  zho: { label: 'Chino', flag: '🇨🇳' },
  ara: { label: 'Árabe', flag: '🇸🇦' },
  hin: { label: 'Hindi', flag: '🇮🇳' },
  tur: { label: 'Turco', flag: '🇹🇷' },
  pol: { label: 'Polaco', flag: '🇵🇱' },
  nld: { label: 'Neerlandés', flag: '🇳🇱' },
  swe: { label: 'Sueco', flag: '🇸🇪' },
  nor: { label: 'Noruego', flag: '🇳🇴' },
  dan: { label: 'Danés', flag: '🇩🇰' },
  fin: { label: 'Finés', flag: '🇫🇮' },
  ell: { label: 'Griego', flag: '🇬🇷' },
  heb: { label: 'Hebreo', flag: '🇮🇱' },
  ukr: { label: 'Ucraniano', flag: '🇺🇦' },
  cat: { label: 'Catalán', flag: '🏳️' },
  eus: { label: 'Euskera', flag: '🏳️' },
  glg: { label: 'Gallego', flag: '🏳️' },
  mul: { label: 'Varios idiomas', flag: '🌐' }
}

export const LANGUAGE_OPTIONS = Object.entries(LANGUAGE_META).map(([value, meta]) => ({ value, label: meta.label, flag: meta.flag }))

const WORD_ALIASES = {
  spa: ['spanish', 'espanol', 'español', 'castellano', 'castilian', 'spa', 'esp'],
  lat: ['latino', 'latam', 'latin spanish', 'spanish latino'],
  eng: ['english', 'ingles', 'inglés', 'eng', 'ing', 'sdh'],
  ita: ['italian', 'italiano', 'ita', 'ital'],
  fra: ['french', 'francais', 'français', 'frances', 'francés', 'fra', 'fre'],
  deu: ['german', 'deutsch', 'aleman', 'alemán', 'deu', 'ger'],
  por: ['portuguese', 'portugues', 'português', 'portugués', 'por', 'pob', 'brazilian'],
  rus: ['russian', 'ruso', 'rus'],
  jpn: ['japanese', 'japones', 'japonés', 'jpn'],
  kor: ['korean', 'coreano', 'kor'],
  zho: ['chinese', 'chino', 'mandarin', 'cantonese', 'zho', 'chi'],
  ara: ['arabic', 'arabe', 'árabe', 'ara'],
  hin: ['hindi', 'hin'],
  tur: ['turkish', 'turco', 'tur'],
  pol: ['polish', 'polaco', 'pol'],
  nld: ['dutch', 'neerlandes', 'neerlandés', 'holandes', 'holandés', 'nld', 'dut'],
  swe: ['swedish', 'sueco', 'swe'],
  nor: ['norwegian', 'noruego', 'nor'],
  dan: ['danish', 'danes', 'dan'],
  fin: ['finnish', 'finlandes', 'finlandés', 'fin'],
  ell: ['greek', 'griego', 'ell', 'gre'],
  heb: ['hebrew', 'hebreo', 'heb'],
  ukr: ['ukrainian', 'ucraniano', 'ukr'],
  cat: ['catalan', 'catalán', 'cat'],
  eus: ['basque', 'euskera', 'vasco', 'eus', 'baq'],
  glg: ['galician', 'gallego', 'glg']
}

const SHORT_CODES = {
  es: 'spa', en: 'eng', it: 'ita', fr: 'fra', de: 'deu', ge: 'deu', pt: 'por', ru: 'rus',
  ja: 'jpn', ko: 'kor', zh: 'zho', ar: 'ara', hi: 'hin', tr: 'tur', pl: 'pol',
  nl: 'nld', sv: 'swe', no: 'nor', da: 'dan', fi: 'fin', el: 'ell', he: 'heb',
  uk: 'ukr', ca: 'cat', eu: 'eus', gl: 'glg'
}

const ORDER = Object.keys(LANGUAGE_META)

function normalize (text) {
  let s = String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
  s = s.replace(/\b(sub(?:s|titles?|titulado)?)[\s._-]*(esp|spa|es|eng|en|ing|ita|it|ital|fra|fr|deu|ger|de|por|pt|rus|ru)\b/g, '$1 $2')
  return s
    .replace(/[._\-/\\[\](){}|,+:;]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function detectLanguages (...texts) {
  const raw = texts.filter(Boolean).map(String).join(' ')
  if (!raw.trim()) return []
  const norm = normalize(raw)
  const found = new Set()
  for (const [code, aliases] of Object.entries(WORD_ALIASES)) {
    for (const alias of aliases) {
      if (alias.length <= 3) {
        const re = new RegExp(`(?:^| )${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?: |$)`)
        if (re.test(norm)) { found.add(code); break }
      } else {
        const re = new RegExp(`(?:^| )${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?: |$)`)
        if (re.test(norm)) { found.add(code); break }
      }
    }
  }
  // Códigos cortos tipo ES, EN, IT... (en mayúsculas o entre corchetes/paréntesis)
  for (const [short, code] of Object.entries(SHORT_CODES)) {
    const upper = new RegExp(`(?:^|[^A-Za-z])${short.toUpperCase()}(?:$|[^A-Za-z])`)
    const bracket = new RegExp(`[\\[\\(._-]${short}(?:[\\]\\)\\._-]|$)`, 'i')
    if (upper.test(raw) || bracket.test(raw)) { found.add(code) }
  }
  // Varios códigos de 2 letras en el nombre (ej. "En Fr Ge Es It Pt Ru")
  const rawTokens = raw.split(/[^A-Za-z]+/).filter((t) => t.length === 2)
  const codeTokens = rawTokens.filter((t) => {
    const lower = t.toLowerCase()
    return SHORT_CODES[lower] && (t === t.toUpperCase() || /^[A-Z][a-z]$/.test(t))
  })
  if (codeTokens.length >= 2) {
    for (const t of codeTokens) found.add(SHORT_CODES[t.toLowerCase()])
  }
  // Detección explícita de español latino
  if (/\b(latino|latam|latin spanish)\b/i.test(norm)) found.add('lat')
  // Multi/dual sin idiomas explícitos
  if (/\b(multi|multilenguaje|multisub|dual audio|dual)\b/i.test(norm) && found.size === 0) found.add('mul')
  return ORDER.filter((c) => found.has(c))
}

export function languageFlags (codes) {
  return (codes || []).map((c) => LANGUAGE_META[c]?.flag).filter(Boolean)
}
