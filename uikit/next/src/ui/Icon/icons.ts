/* The kit's icons: Studio editor/full/kit.js `I` and `I2`, drawings unchanged. Each is the inside of
   an <svg>: a 16-unit drawing (viewBox 0 0 16 16) or, where the Studio drew on 24 units, a 24-unit
   one (stroke 2). Strokes use currentColor (base.css `svg`). No lucide in this tree. */

/** The same drawing, turned a quarter. */
const T = (d: string) => `<g transform="rotate(90 8 8)">${d}</g>`
/** The same drawing, mirrored. */
const M = (d: string) => `<g transform="translate(16 0) scale(-1 1)">${d}</g>`
const alignL =
  '<path d="M2.5 2v12"/><rect x="5" y="4" width="8" height="3" rx=".5"/><rect x="5" y="9" width="5" height="3" rx=".5"/>'
const alignC =
  '<path d="M8 2v12"/><rect x="3.5" y="4" width="9" height="3" rx=".5"/><rect x="5.5" y="9" width="5" height="3" rx=".5"/>'
const distH = '<path d="M2.5 2v12M13.5 2v12"/><rect x="6" y="4.5" width="4" height="7" rx=".5"/>'
const rot = '<path d="M3 4.3v3.4h3.4"/><path d="M3.4 7.5a5 5 0 1 1 1.3 4.2"/>'
const flip = '<path d="M8 2.5v11"/><path d="M5.6 5 2.6 11h3z"/><path d="M10.4 5l3 6h-3z"/>'

/** 16-unit drawings. */
export const ICONS16 = {
  undo: '<path d="M5.5 3 2.5 6l3 3"/><path d="M3 6h6.5a3.5 3.5 0 0 1 0 7H7"/>',
  redo: '<path d="m10.5 3 3 3-3 3"/><path d="M13 6H6.5a3.5 3.5 0 0 0 0 7H9"/>',
  more: '<circle cx="3.5" cy="8" r="1"/><circle cx="8" cy="8" r="1"/><circle cx="12.5" cy="8" r="1"/>',
  left: '<path d="M10 3 5 8l5 5"/>',
  right: '<path d="m6 3 5 5-5 5"/>',
  down: '<path d="m3 6 5 5 5-5"/>',
  plus: '<path d="M8 3v10M3 8h10"/>',
  x: '<path d="m4 4 8 8M12 4l-8 8"/>',
  bin: '<path d="M2.8 4.5h10.4M6.3 4.5V3h3.4v1.5M4.2 4.5l.6 8.3h6.4l.6-8.3M6.8 7v3.6M9.2 7v3.6"/>',
  shuffle:
    '<path d="M2 4.5h2.2c1.2 0 2.3.6 3 1.6l1.6 3.8c.7 1 1.8 1.6 3 1.6H14"/><path d="M2 11.5h2.2c.9 0 1.7-.3 2.3-.9M14 4.5h-2.2c-.9 0-1.7.3-2.3.9"/><path d="m12 2.5 2 2-2 2M12 9.5l2 2-2 2"/>',
  dup: '<rect x="5.5" y="5.5" width="8" height="8" rx="1"/><path d="M10.5 5.5v-2a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2"/>',
  frame: '<rect x="2.5" y="3.5" width="11" height="9" stroke-dasharray="2.4 1.7"/>',
  grid: '<rect x="2.5" y="2.5" width="11" height="11" rx="1"/><path d="M6.2 2.5v11M9.8 2.5v11M2.5 6.2h11M2.5 9.8h11"/>',
  guides: '<path d="M5 1.5v13M1.5 11h13"/>',
  ruler: '<rect x="1.5" y="5" width="13" height="6" rx="1"/><path d="M4.5 5v2.5M7 5v3.5M9.5 5v2.5M12 5v3.5"/>',
  rotL: rot,
  rotR: M(rot),
  reset: rot,
  flipH: flip,
  flipV: T(flip),
  alL: alignL,
  alC: alignC,
  alR: M(alignL),
  alT: T(M(alignL)),
  alM: T(alignC),
  alB: T(alignL),
  diH: distH,
  diV: T(distH),
  toFront: '<path d="M3 2.5h10"/><path d="M8 13.5V5.5M4.8 8.7 8 5.5l3.2 3.2"/>',
  forward: '<path d="M8 13V3.5M4.5 7 8 3.5 11.5 7"/>',
  backward: '<path d="M8 3v9.5M4.5 9 8 12.5 11.5 9"/>',
  toBack: '<path d="M3 13.5h10"/><path d="M8 2.5v8M4.8 7.3 8 10.5l3.2-3.2"/>',
  lock: '<rect x="3.5" y="7" width="9" height="6.5" rx="1"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/>',
  link: '<path d="M6.5 9.5 9.5 6.5"/><path d="M7 4.8 8.3 3.5a3 3 0 0 1 4.2 4.2L11.2 9"/><path d="M9 11.2 7.7 12.5a3 3 0 0 1-4.2-4.2L4.8 7"/>',
  search: '<circle cx="7" cy="7" r="4.2" style="fill:none;stroke:currentColor"/><path d="m10.2 10.2 3.3 3.3"/>',
  warn: '<path d="M8 2.5 14 13H2z"/><path d="M8 6.5v3M8 11.3v.1"/>',
  check: '<path d="m3.5 8.3 3 3 6-6.6"/>',
  folder: '<path d="M2 4.5h4l1.3 1.5H14v6.5H2z"/>',
  filter: '<path d="M2.5 3.5h11L9.5 8.5v4l-3 1v-5z"/>',
  sort: '<path d="M4.5 3v10M2.5 11l2 2 2-2M9 4.5h5M9 8h3.5M9 11.5h2"/>',
  spread: '<path d="M8 4v9.5M8 4c-1.2-1-3-1.4-5.5-1.2v9.5C5 12.1 6.8 12.5 8 13.5c1.2-1 3-1.4 5.5-1.2V2.8C11 2.6 9.2 3 8 4z"/>',
  image: '<rect x="2.5" y="3" width="11" height="10" rx="1"/><path d="m3 11 3.2-3.2 2.5 2.5 1.8-1.8 3 3"/><circle cx="10.5" cy="6" r="1"/>',
  multi: '<rect x="2.5" y="2.5" width="8" height="8" rx="1"/><rect x="5.5" y="5.5" width="8" height="8" rx="1"/>',
  arrow: '<path d="M3 8h10M9 4l4 4-4 4"/>',
  tl: '<path d="M2.5 4h11M2.5 8h7M2.5 12h9"/>',
  tc: '<path d="M2.5 4h11M4.5 8h7M3.5 12h9"/>',
  tr: '<path d="M2.5 4h11M6.5 8h7M4.5 12h9"/>',
  tri: '<path d="M8 2.2 14.6 13.6H1.4z" style="fill:currentColor;stroke:none"/><path d="M8 6.6v3.3M8 11.7v.1" style="stroke:var(--surface);stroke-width:1.5"/>',
  tick: '<path d="m3 8.4 3.2 3.2L13 4.6"/>',
  // I3 (rd-start): leaves the site, after the word
  out: '<path d="M6 3.5h6.5V10M12.5 3.5 4.5 11.5"/>',
  up: '<path d="m3 10 5-5 5 5"/>',
  // I2 (foundation)
  expand: '<path d="M9.5 2.5h4v4M13.5 2.5 9 7M6.5 13.5h-4v-4M2.5 13.5 7 9"/>',
  minus: '<path d="M3.5 8h9"/>',
  /** The triangle on an ink ground. */
  triInk:
    '<path d="M8 2.2 14.6 13.6H1.4z" style="fill:currentColor;stroke:none"/><path d="M8 6.6v3.3M8 11.7v.1" style="stroke:var(--ink);stroke-width:1.5"/>',
} as const

/** 24-unit drawings (Studio `svg24`, stroke 2). */
export const ICONS24 = {
  select:
    '<path d="M4.037 4.688a.495.495 0 0 1 .651-.651l16 6.5a.5.5 0 0 1-.063.947l-6.124 1.58a2 2 0 0 0-1.438 1.435l-1.579 6.126a.5.5 0 0 1-.947.063z"/>',
  text: '<path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/>',
  hand: '<path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2"/><path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
  magnet:
    '<path d="m6 15-4-4 6.75-6.77a7.79 7.79 0 0 1 11 11L13 22l-4-4 6.39-6.36a2.14 2.14 0 0 0-3-3L6 15"/><path d="m5 8 4 4"/><path d="m12 15 4 4"/>',
} as const

export type IconName = keyof typeof ICONS16 | keyof typeof ICONS24
