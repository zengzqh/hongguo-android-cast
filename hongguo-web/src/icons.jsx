import React from 'react';

const shapes = {
  play: <path d="M8 5.8c0-1.1 1.2-1.8 2.2-1.2l10 6.2a1.4 1.4 0 0 1 0 2.4l-10 6.2A1.4 1.4 0 0 1 8 18.2z" fill="currentColor" stroke="none" />,
  compass: <><circle cx="12" cy="12" r="9"/><path d="m15.8 8.2-2.3 5.3-5.3 2.3 2.3-5.3z"/></>,
  flame: <path d="M12 22c4.4 0 7-3 7-7 0-3-1.8-5.6-4.2-7.3.3 2.3-.6 3.3-1.3 4.1.1-3.3-2.2-6.8-4.8-8.8.3 3.3-1 5.4-2.7 7.4C4.4 12.3 4 14 4 15.5 4 19 7.2 22 12 22Z"/>,
  search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.3 4.3"/></>,
  heart: <path d="M20.8 8.7c0 4.6-8.8 9.8-8.8 9.8S3.2 13.3 3.2 8.7A4.8 4.8 0 0 1 12 6.2a4.8 4.8 0 0 1 8.8 2.5Z"/>,
  history: <><path d="M3 11a9 9 0 1 1 2.7 7M3 5v6h6"/><path d="M12 7v5l3 2"/></>,
  info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></>,
  chevron: <path d="m9 5 7 7-7 7"/>,
  down: <path d="m6 9 6 6 6-6"/>,
  arrow: <><path d="M4 12h15m-6-6 6 6-6 6"/></>,
  external: <><path d="M13 5h6v6m0-6-9 9"/><path d="M19 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5"/></>,
  refresh: <><path d="M20 11a8 8 0 1 0-2.3 6.7M20 4v7h-7"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  film: <><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16m10-16v16M3 8h4m10 0h4M3 16h4m10 0h4"/></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.3"/><rect x="14" y="3" width="7" height="7" rx="1.3"/><rect x="3" y="14" width="7" height="7" rx="1.3"/><rect x="14" y="14" width="7" height="7" rx="1.3"/></>,
  sparkles: <><path d="M12 2 9.5 9.5 2 12l7.5 2.5L12 22l2.5-7.5L22 12l-7.5-2.5zM19 3v4m-2-2h4"/></>,
  tv: <><rect x="3" y="6" width="18" height="13" rx="2"/><path d="m8 3 4 3 4-3m-4 16v2m-4 0h8"/></>,
  cloud: <><path d="M7 18h10a4 4 0 1 0-.6-8 5 5 0 0 0-9.5-1A4.5 4.5 0 0 0 7 18Z"/><path d="m9 13 6 6m0-6-6 6"/></>,
  download: <><path d="M12 3v12m-4-4 4 4 4-4M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></>,
  github: <><path d="M9 19c-4 1.2-4-2-6-2m12 5v-3.6c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6A4.7 4.7 0 0 0 18.7 7a4.3 4.3 0 0 0-.1-3s-1-.3-3.3 1.2a11 11 0 0 0-6 0C7 3.7 6 4 6 4a4.3 4.3 0 0 0-.1 3A4.7 4.7 0 0 0 4.6 10.4c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.6 2V22"/></>,
  menu: <path d="M4 6h16M4 12h16M4 18h16"/>,
  check: <path d="m5 12 4 4L19 6"/>,
  trash: <><path d="M4 7h16m-10 4v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  list: <><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></>,
  user: <><circle cx="12" cy="8" r="3.5"/><path d="M4.5 20v-2a5 5 0 0 1 5-5h5a5 5 0 0 1 5 5v2"/></>,
  users: <><path d="M16 20v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m16 0v-2a4 4 0 0 0-3-3.9M15 4.2a3.5 3.5 0 0 1 0 6.6"/><circle cx="10" cy="7.5" r="3.5"/></>,
  settings: <><path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1m0-12.8-2.1 2.1m-8.6 8.6-2.1 2.1"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></>,
  shield: <><path d="M12 3 4.5 6v5c0 4.7 2.7 7.7 7.5 10 4.8-2.3 7.5-5.3 7.5-10V6z"/><path d="m8.5 12 2.3 2.3 4.7-4.7"/></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/></>,
  logout: <><path d="M10 17l5-5-5-5m5 5H3m9-8h5a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-5"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  edit: <><path d="m15 5 4 4M4 20l4.3-.8L20 7.5a2.8 2.8 0 0 0-4-4L4.3 15.2z"/></>,
  eye: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/></>,
  eyeOff: <><path d="m3 3 18 18M10 6.2c.7-.1 1.3-.2 2-.2 6.5 0 10 6 10 6a15 15 0 0 1-3 3.3M6.2 7.2A16 16 0 0 0 2 12s3.5 6 10 6c1.8 0 3.4-.4 4.8-1.1M10 10a2.8 2.8 0 0 0 4 4"/></>,
};

export default function Icon({ name, size = 20, className = '', ...props }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className} {...props}>{shapes[name] || shapes.film}</svg>;
}
