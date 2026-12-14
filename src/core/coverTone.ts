/**
 * The cover's tone rule (hand-off rd-cover-2 §4.1): a port of the kit's
 * `uikit/src/cover/demo/tone.ts` and the engine's `stampOn`
 * (`uikit/src/cover/demo/cover.ts`). `#rrggbb` strings in, numbers / colours
 * out. One rule for the screen and the print; the old tree's `coverInk`
 * (`src/render/coverTitleFace.ts`) stays as it is.
 */

import { COVER_INK, COVER_ON_INK, COVER_WHITE } from './cover'

/** The kit's ink and the light that stands in for it on a dark ground. */
export const INK = COVER_INK
export const ON_INK = COVER_ON_INK

type Rgb = readonly [number, number, number]

function rgbOf(hex: string): Rgb {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ]
}

function hexOf(rgb: Rgb): string {
  const byte = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0')
  return '#' + rgb.map(byte).join('')
}

function linear(channel: number): number {
  const v = channel / 255
  return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
}

/** WCAG relative luminance of a `#rrggbb` colour. */
export function luminance(hex: string): number {
  const [r, g, b] = rgbOf(hex)
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
}

/** `a` at weight `t` over `b`, each channel rounded to 8 bits. */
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
  return mixHex(colour, COVER_WHITE, 0.72)
}

export interface Words {
  tone: 'ink' | 'on-ink'
  alpha: 0.62 | 1
}

/** The endpaper's words on a tint: ink at 62 % when that holds 3 : 1, else the stronger of ink and light at 100 %. */
export function wordsOn(tint: string): Words {
  if (contrast(mixHex(INK, tint, 0.62), tint) >= 3) {
    return { tone: 'ink', alpha: 0.62 }
  }
  return contrast(INK, tint) >= contrast(ON_INK, tint)
    ? { tone: 'ink', alpha: 1 }
    : { tone: 'on-ink', alpha: 1 }
}

function hslOf(hex: string): Rgb {
  const [r, g, b] = rgbOf(hex).map((v) => v / 255) as unknown as Rgb
  const mx = Math.max(r, g, b)
  const mn = Math.min(r, g, b)
  const l = (mx + mn) / 2
  if (mx === mn) {
    return [0, 0, l]
  }
  const d = mx - mn
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn)
  const h =
    mx === r
      ? (g - b) / d + (g < b ? 6 : 0)
      : mx === g
        ? (b - r) / d + 2
        : (r - g) / d + 4
  return [h / 6, s, l]
}

function hexOfHsl(h: number, s: number, l: number): string {
  const f = (n: number) => {
    const k = (n + h * 12) % 12
    const a = s * Math.min(l, 1 - l)
    return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))
  }
  return hexOf([f(0), f(8), f(4)])
}

/** The type stamped on a cloth (engine `stampOn`): a pale tint of the cloth on a dark one, a deep one on a light one. */
export function stampOn(cloth: string): string {
  const [h, s] = hslOf(cloth)
  return luminance(cloth) > 0.36
    ? hexOfHsl(h, Math.min(s, 0.4), 0.16)
    : hexOfHsl(h, Math.min(s, 0.35), 0.9)
}
