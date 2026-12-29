const P = {
  search: <><circle cx="11" cy="11" r="7" /><path d="m20.5 20.5-3.8-3.8" /></>,
  download: <><path d="M12 3v12" /><path d="m7 11 5 5 5-5" /><path d="M4 20h16" /></>,
  play: <path d="M7.5 4.8v14.4L20 12 7.5 4.8Z" fill="currentColor" stroke="none" />,
  pause: <><rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none" /><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none" /></>,
  tv: <><rect x="2.5" y="5" width="19" height="12.5" rx="2.5" /><path d="M8 21h8" /><path d="M12 17.5V21" /></>,
  monitor: <><rect x="2.5" y="4" width="19" height="13" rx="2.2" /><path d="M8.5 21h7" /><path d="M12 17v4" /></>,
  cast: <><path d="M3 5.5A1.5 1.5 0 0 1 4.5 4h15A1.5 1.5 0 0 1 21 5.5v12a1.5 1.5 0 0 1-1.5 1.5H15" /><path d="M3 15a6 6 0 0 1 6 6" /><path d="M3 11a10 10 0 0 1 10 10" /><path d="M3 20h.01" /></>,
  home: <><path d="m3 10.5 9-7 9 7" /><path d="M5.5 9.5V20h13V9.5" /><path d="M10 20v-5.5h4V20" /></>,
  back: <><path d="m9 7-5 5 5 5" /><path d="M4 12h11a5 5 0 0 1 5 5v1" /></>,
  arrowUp: <path d="m6 15 6-6 6 6" />,
  arrowDown: <path d="m6 9 6 6 6-6" />,
  arrowLeft: <path d="m15 6-6 6 6 6" />,
  arrowRight: <path d="m9 6 6 6-6 6" />,
  ok: <><circle cx="12" cy="12" r="8.5" /><path d="m8.5 12.2 2.4 2.4 4.6-5" /></>,
  volume: <><path d="M4 9.5h3l4.5-3.5v12L7 14.5H4z" /><path d="M15.5 9a4.2 4.2 0 0 1 0 6" /><path d="M18 6.5a7.7 7.7 0 0 1 0 11" /></>,
  mute: <><path d="M4 9.5h3l4.5-3.5v12L7 14.5H4z" /><path d="m16 9.5 5 5" /><path d="m21 9.5-5 5" /></>,
  skipBack: <><path d="M11 6v12L4 12l7-6Z" fill="currentColor" stroke="none" /><path d="M20 6v12l-7-6 7-6Z" fill="currentColor" stroke="none" /></>,
  skipForward: <><path d="M13 6v12l7-6-7-6Z" fill="currentColor" stroke="none" /><path d="M4 6v12l7-6-7-6Z" fill="currentColor" stroke="none" /></>,
  stop: <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none" />,
  expand: <><path d="M8 3H3v5" /><path d="m3 3 6 6" /><path d="M16 3h5v5" /><path d="m21 3-6 6" /><path d="M8 21H3v-5" /><path d="m3 21 6-6" /><path d="M16 21h5v-5" /><path d="m21 21-6-6" /></>,
  refresh: <><path d="M20 11a8 8 0 0 0-14-4.5L4 8.5" /><path d="M4 4v4.5h4.5" /><path d="M4 13a8 8 0 0 0 14 4.5l2-2" /><path d="M20 20v-4.5h-4.5" /></>,
  trash: <><path d="M4 7h16" /><path d="M9 7V4.5h6V7" /><path d="M6.5 7 7.5 20h9l1-13" /><path d="M10 11v5" /><path d="M14 11v5" /></>,
  link: <><path d="M10 13.5a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2" /><path d="M14 10.5a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2" /></>,
  qr: <><rect x="3.5" y="3.5" width="7" height="7" rx="1.4" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.4" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.4" /><path d="M13.5 13.5h3v3h-3z" /><path d="M20.5 13.5v3" /><path d="M20.5 20.5h-4v-4" /><path d="M13.5 20.5h.01" /></>,
  close: <><path d="m6 6 12 12" /><path d="m18 6-12 12" /></>,
  plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
  film: <><rect x="4" y="3.5" width="16" height="17" rx="2.5" /><path d="M8 3.5v17" /><path d="M16 3.5v17" /><path d="M4 8.5h4" /><path d="M4 15.5h4" /><path d="M16 8.5h4" /><path d="M16 15.5h4" /></>,
  music: <><path d="M9 18V6l10-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="16.5" cy="16" r="2.5" /></>,
  subtitles: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M7 11h4" /><path d="M13.5 11H17" /><path d="M7 14.5h7" /></>,
  hardDrive: <><rect x="3" y="6" width="18" height="12" rx="2.5" /><path d="M3 13h18" /><path d="M7 16.5h.01" /><path d="M11 16.5h2" /></>,
  wifi: <><path d="M3.5 9.5a13 13 0 0 1 17 0" /><path d="M6.5 13a8.5 8.5 0 0 1 11 0" /><path d="M9.5 16.3a4 4 0 0 1 5 0" /><path d="M12 20h.01" /></>,
  power: <><path d="M12 3v8" /><path d="M6.3 6.8a8 8 0 1 0 11.4 0" /></>,
  menu: <><path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h16" /></>,
  source: <><rect x="3" y="5" width="18" height="14" rx="2.4" /><path d="m11 9.5 4 2.5-4 2.5v-5Z" fill="currentColor" stroke="none" /></>,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  copy: <><rect x="8.5" y="8.5" width="11" height="12" rx="2.2" /><path d="M15.5 8.5v-2a2.2 2.2 0 0 0-2.2-2.2H6.7A2.2 2.2 0 0 0 4.5 6.5v8.6a2.2 2.2 0 0 0 2.2 2.2h1.8" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5" /><path d="M12 7.5h.01" /></>,
  alert: <><path d="M12 3.8 21 19.5H3L12 3.8Z" /><path d="M12 9.5v4.5" /><path d="M12 16.8h.01" /></>,
  rewind: <><path d="M11 6v12L4 12l7-6Z" fill="currentColor" stroke="none" /><path d="M20 6v12l-7-6 7-6Z" fill="currentColor" stroke="none" /></>,
  fastForward: <><path d="M13 6v12l7-6-7-6Z" fill="currentColor" stroke="none" /><path d="M4 6v12l7-6-7-6Z" fill="currentColor" stroke="none" /></>,
  check: <path d="m5 12.5 4.5 4.5L19 7" />,
  rocket: <><path d="M12 15.5 8.5 12c1.5-4 4.5-7 9.5-8.5-.5 5-3 8.5-6 10Z" /><path d="M8.5 12H5l2-3.5h3.5" /><path d="M12 15.5V19l3.5-2V13.5" /><circle cx="14.7" cy="8.8" r="1.3" /></>,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  layers: <><path d="m12 3.5 9 4.7-9 4.7-9-4.7 9-4.7Z" /><path d="m3.5 12.5 8.5 4.5 8.5-4.5" /><path d="m3.5 16.5 8.5 4.5 8.5-4.5" /></>,
  seed: <><path d="M12 21v-8" /><path d="M12 13c0-4 2.5-7 7-7 0 4-2.5 7-7 7Z" /><path d="M12 16c0-3-2-5.5-5.5-5.5 0 3 2 5.5 5.5 5.5Z" /></>,
  star: <path d="m12 3.6 2.6 5.3 5.9.9-4.3 4.1 1 5.9L12 17l-5.2 2.8 1-5.9-4.3-4.1 5.9-.9L12 3.6Z" fill="currentColor" stroke="none" />,
  sliders: <><path d="M4 6h9" /><path d="M17 6h3" /><circle cx="15" cy="6" r="2" /><path d="M4 12h3" /><path d="M11 12h9" /><circle cx="9" cy="12" r="2" /><path d="M4 18h7" /><path d="M15 18h5" /><circle cx="13" cy="18" r="2" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.65 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1.03-1.56V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9c.25.6.83 1 1.49 1.03H21a2 2 0 1 1 0 4h-.09A1.7 1.7 0 0 0 19.4 15Z" /></>
}

export function Icon ({ name, size = 20, className = '', strokeWidth = 1.8 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {P[name] || P.info}
    </svg>
  )
}

export function Logo ({ className = '' }) {
  return <span className={`pf-logo ${className}`} aria-label="PedroFlix">PEDROFLIX</span>
}

export function Spinner ({ size = 18 }) {
  return <span className="spinner" style={{ width: size, height: size }} aria-hidden="true" />
}
