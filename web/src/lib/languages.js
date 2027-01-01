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

export const LANGUAGE_OPTIONS = Object.entries(LANGUAGE_META).map(([value, meta]) => ({ value, ...meta }))

export function languageFlags (codes) {
  return (codes || []).map((c) => LANGUAGE_META[c]?.flag).filter(Boolean)
}

export function languageLabels (codes) {
  return (codes || []).map((c) => LANGUAGE_META[c]?.label || c)
}
