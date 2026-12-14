import type { CSSProperties } from "react"
import type { AddedFont, Cover, CoverDesign, CoverFont } from "./types"

/* The four designs' rules (Designer spec rd-cover 2, 3; Studio engine.js `renderCover`, `setTitle`, `emWidth`):
   the title's lines, size and colour, the spine's text, the weave, the title's face. Pure: the faces a title may be
   set in are an argument, never the kit's sample list. */

/** A design's name (the bar's tooltip, the hand-off's words). */
export const DESIGNS: readonly { id: CoverDesign; name: string }[] = [
  { id: "A", name: "Photo all over" },
  { id: "B", name: "Cloth with a photo" },
  { id: "C", name: "Type only" },
  { id: "D", name: "Photo with a title band" },
]

/** The sample book's page, 28 × 21 cm: a face's width over its height. */
export const ASPECT = 280 / 210

const INK = "#121311"
const WHITE = "#ffffff"

const lin = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : Math.pow((v / 255 + 0.055) / 1.055, 2.4))
const luminanceOf = (hex: string) => {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

/** Rough advance widths (em) of the display grotesque at weight 800 with −0.04 em tracking (engine `emWidth`). */
export function emWidth(text: string): number {
  let w = 0
  for (const ch of text) {
    if (ch === " ") w += 0.24
    else if ("iljI.,:;'’!|".includes(ch)) w += 0.3
    else if ("ftr-".includes(ch)) w += 0.42
    else if ("mwMW".includes(ch)) w += 0.92
    else if (ch >= "A" && ch <= "Z") w += 0.7
    else if (ch >= "0" && ch <= "9") w += 0.62
    else w += 0.6
    w -= 0.04
  }
  return w
}

const WEAK_END = new Set(["a", "an", "the", "in", "on", "of", "to", "and", "with", "at", "for", "by", "from"])

/** *Type only*'s title broken into lines by sense and sized to the longest (engine `setTitle`): room in cqw of the
 *  front, size in cqw. */
export function setTitle(title: string, boxW: number, boxH: number): { lines: string[]; size: number } {
  const words = title.split(/\s+/).filter(Boolean).slice(0, 9)
  if (words.length === 0) return { lines: [], size: 0 }
  let best: { lines: string[]; size: number; q: number } | null = null
  const cuts = 1 << Math.max(0, words.length - 1)
  for (let mask = 0; mask < cuts; mask++) {
    const lines: string[] = []
    let cur = words[0] ?? ""
    for (let i = 1; i < words.length; i++) {
      if (mask & (1 << (i - 1))) {
        lines.push(cur)
        cur = words[i] ?? ""
      } else cur += " " + (words[i] ?? "")
    }
    lines.push(cur)
    if (lines.length > 4) continue
    const widths = lines.map(emWidth)
    const widest = Math.max(...widths)
    const size = Math.min(26, boxW / widest, boxH / (lines.length * 0.9))
    let q = size
    for (const line of lines.slice(0, -1)) {
      const last = (line.split(" ").pop() ?? "").toLowerCase().replace(/[^a-z]/g, "")
      if (WEAK_END.has(last)) q *= 0.72
      if (/[,:;]$/.test(line)) q *= 1.06
    }
    q *= 0.86 + 0.14 * (Math.min(...widths) / widest)
    if (!best || q > best.q) best = { lines, size, q }
  }
  return best ? { lines: best.lines, size: best.size } : { lines: [title], size: 0 }
}

/** The front title's size in px on a front `w` × `h` (engine `renderCover`): A `max(3.5cqw, 3.3cqh)`; B 150 / letters
 *  within 4.8–8.6 cqw; C the fit of `setTitle` in 81 cqw × 62 cqw of height; D 5.2 cqw, less for a long title. */
export function titleSize(design: CoverDesign, title: string, w: number, h: number): number {
  return (titleCq(design, title, w / h) * w) / 100 || Math.max(0.035 * w, 0.033 * h)
}

/** The title's size in cqw for B, C and D (0 for A, whose rule is in its CSS). `aspect` = the front's w / h. */
export function titleCq(design: CoverDesign, title: string, aspect: number): number {
  if (design === "B") return Math.max(4.8, Math.min(8.6, 150 / Math.max(10, title.length)))
  if (design === "C") return setTitle(title, 81, 62 / aspect).size
  if (design === "D") return Math.min(5.2 * Math.max(1, 0.92 / aspect), 62 / (emWidth(title) * 0.92))
  return 0
}

/** The title's colour on the front: on the photo the photo's (A), stamped on the cloth (B, C), ink on the band (D). */
export function titleColour(cover: Cover): string {
  // a bare place is the empty frame's light ground: the title on it is ink (hand-off rd-cover 4.2)
  if (cover.design === "A") return cover.photoState || cover.photo.onPhoto === "ink" ? INK : WHITE
  if (cover.design === "D") return INK
  return cover.ink
}

/** The spine's text (hand-off rd-cover 4.4): a new book's spine says the title; once edited it is its own. */
export const spineText = (cover: Cover): string => cover.spine ?? cover.title

/** The weave over a cloth: lighter on a light cloth (engine `--weave`). */
export const weaveOf = (cloth: string) => (luminanceOf(cloth) > 0.3 ? 0.012 : 0.035)

/** The built-in face of this name among `faces`; none for no name, an added font's name or a name not offered. */
export const fontOf = (name: string | undefined, faces: readonly CoverFont[]): CoverFont | undefined =>
  name === undefined ? undefined : faces.find((f) => f.name === name)

/** Text set in an added face: its private family (the interface face until the face has loaded), weight 400,
 *  upright, `font-synthesis: none`. */
export const addedStyle = (font: AddedFont): CSSProperties => ({
  fontFamily: `'${font.family}', var(--font-ui)`,
  fontWeight: 400,
  fontStyle: "normal",
  fontSynthesis: "none",
})

/** The added font of this name, if the book holds one. */
export const addedFont = (cover: Cover, name: string | undefined) =>
  name === undefined ? undefined : cover.fonts?.find((f) => f.name === name)

/** The added font of this name whose file did not load, if the book holds one. */
export const lostFont = (fonts: readonly AddedFont[], name: string) =>
  fonts.find((f) => f.name === name && f.state !== undefined)

/** The title's face, as the cover, the spine, the bar's designs and the Cover cell set it: an added font's face,
 *  a built-in font's family (and its italic) from `faces`; none while no font is picked (the design's own face,
 *  CoverFace.css). An added font whose file did not load: the first of `faces`, upright, at the design's own
 *  weight. */
export function titleFace(cover: Cover, faces: readonly CoverFont[]): CSSProperties | null {
  const added = addedFont(cover, cover.font)
  if (added?.state) return { fontFamily: faces[0]?.family, fontStyle: "normal" }
  if (added) return addedStyle(added)
  const built = fontOf(cover.font, faces)
  return built ? { fontFamily: built.family, fontStyle: built.italic ? "italic" : "normal" } : null
}
