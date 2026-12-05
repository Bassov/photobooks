// The cover's tone rule (redesign stage rd-cover, item C21; hand-off rd-cover-2 section 4.1, spec 4.10.4).
// A port of the Studio's kit.js helpers and engine.js `luminance`: hex strings in, numbers/booleans out.
// Self-contained on purpose: C5, C6, C7 and C9 import it; it imports nothing.

/** The kit's ink and the light that stands in for it on a dark ground. */
export const INK = '#121311'
export const ON_INK = '#f4f5f1'

const rgbOf = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]

const hexOf = (rgb: readonly number[]) =>
  '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')

const linear = (channel: number) => {
  const v = channel / 255
  return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
}

/** WCAG relative luminance of a `#rrggbb` colour. */
export function luminance(hex: string): number {
  const [r, g, b] = rgbOf(hex)
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
}

/** `a` at weight `t` over `b`, each channel rounded to 8 bits (as the Studio's `mixHex`). */
export function mixHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = rgbOf(a)
  const [br, bg, bb] = rgbOf(b)
  const mix = (p: number, q: number) => p * t + q * (1 - t)
  return hexOf([mix(ar, br), mix(ag, bg), mix(ab, bb)])
}

/** WCAG contrast ratio of two colours, ≥ 1, order-free. */
export function contrast(a: string, b: string): number {
  const la = luminance(a)
  const lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/** A ground is dark (its marks go light) when ink on it falls under 3 : 1. */
export function lightOn(ground: string): boolean {
  return contrast(INK, ground) < 3
}

/** The endpaper's tint of a book colour: 72 % of the colour over white. */
export function tintOf(colour: string): string {
  return mixHex(colour, '#ffffff', 0.72)
}

export type Words = { tone: 'ink' | 'on-ink'; alpha: 0.62 | 1 }

/** The endpaper's words on a tint: ink at 62 % when that holds 3 : 1, else the stronger of ink and light at 100 %. */
export function wordsOn(tint: string): Words {
  if (contrast(mixHex(INK, tint, 0.62), tint) >= 3) return { tone: 'ink', alpha: 0.62 }
  return contrast(INK, tint) >= contrast(ON_INK, tint)
    ? { tone: 'ink', alpha: 1 }
    : { tone: 'on-ink', alpha: 1 }
}
