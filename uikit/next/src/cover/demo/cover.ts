import { COVER_PHOTO, type Photo } from "../../book/demo/book"
import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { fullSizeOf } from "../CoverPhoto/fullSize"
import type { AddedFont } from "./fonts"

/* The cover of the kit's sample book (Designer spec rd-cover 2, 3; Studio engine.js `coverFrom`, `renderCover`,
   `setTitle`, `emWidth`, `stampOn`; _cover.js `coverBar`, `BACK_TEXT`). Values copied, nothing imported from the
   Studio, the product or another stage's demo. The photo's state (C4: bare and missing) is here; later items add the
   crop (C7). The spine's own text is C6's. The book's added fonts are `fonts.ts`'s (C16). */

/** The four designs, in the bar's order (Studio `coverBar`: A, B, C, D). */
export type CoverDesign = "A" | "B" | "C" | "D"

/** A design's name (the bar's tooltip, the hand-off's words). */
export const DESIGNS: readonly { id: CoverDesign; name: string }[] = [
  { id: "A", name: "Photo all over" },
  { id: "B", name: "Cloth with a photo" },
  { id: "C", name: "Type only" },
  { id: "D", name: "Photo with a title band" },
]

/** The bar's six colours (spec 3 `CoverBar`): the book's own first. */
export const COLOURS = ["#4a776c", "#1f5a73", "#829394", "#cdb88f", "#eee6df", "#1d1d1f"] as const

/** The cover's photo: the sample book's photo 07 and its 3 : 2 frame (the plate of *Cloth with a photo*). */
export interface CoverPhoto extends Photo {
  ratio: number
  /** The title's colour over this photo where it lies under the title (engine `onPhoto`). */
  onPhoto: "ink" | "white"
}

/** The photo's place drawn bare: the cover has no photo, or its file is missing. */
export type CoverPhotoState = "none" | "missing"

export interface Cover {
  design: CoverDesign
  /** The cloth's colour (`--cloth`). */
  colour: string
  /** The type stamped on the cloth (`--stamp`, engine `stampOn`). */
  ink: string
  title: string
  /** The back's text (`Add text on the back` when empty is the Cover screen's, C5). */
  back: string
  photo: CoverPhoto
  /** The photo's place with nothing in it (C4, hand-off rd-cover 4.2): `none` the cover has no photo, `missing` its
   *  file is gone. The photo is kept (*Type only* keeps it too); none: the photo is there. */
  photoState?: CoverPhotoState
  /** The book id of the cover's photo once its missing file was removed from the book in a review (M237): out of
   *  every screen's tray and every frame. None: nothing was removed. */
  removed?: string
  /** The spine's own text once edited (C6; `""` when cleared by hand); none: the spine says the title. */
  spine?: string
  /** The title font picked in the Cover bar (a `FONTS` name or an added font's); none: the design's own face
   *  (`designFont`). */
  font?: string
  /** The fonts added to the book from files (C16, `fonts.ts`): under `In this book` after the built-in ones. */
  fonts?: readonly AddedFont[]
  /** The photo's crop in its place (C7: Zoom, a drag, Rotate, as in a frame); none: as placed. */
  crop?: CoverCrop
}

/** rd-book's `Crop` (SpreadPaper), the same shape: zoom in %, the move in fractions of the place, quarter turns. */
export interface CoverCrop {
  zoom: number
  x: number
  y: number
  turn: number
}

/** What a step of the cover's photo changes (C7): the photo, its state, its crop. */
export interface CoverPhotoShot {
  photo: CoverPhoto
  photoState?: CoverPhotoState | undefined
  crop?: CoverCrop | undefined
}

export const photoShot = (cover: Cover): CoverPhotoShot => ({
  photo: cover.photo,
  photoState: cover.photoState,
  crop: cover.crop,
})

/** The cover with a photo step's side put back; an absent state or crop is dropped. */
export function withPhotoShot(cover: Cover, shot: CoverPhotoShot): Cover {
  const { photoState: _state, crop: _crop, ...rest } = cover
  return {
    ...rest,
    photo: shot.photo,
    ...(shot.photoState ? { photoState: shot.photoState } : {}),
    ...(shot.crop ? { crop: shot.crop } : {}),
  }
}

/** A face the Title font list offers (Studio kit.js `FONT_FACES`): its name, its CSS family, whether the book uses
 *  it (`In this book`) or it is one of the others (`More fonts`). Lora, Fraunces and Inter are self-hosted at 400
 *  (`public/fonts/fonts.css`, as the mock-ups load them), so each row is set in its own face. A font added from a
 *  file is the book's (`Cover.fonts`). */
export interface CoverFont {
  name: string
  family: string
  italic?: boolean
  inBook?: boolean
}

export const FONTS: readonly CoverFont[] = [
  { name: "Schibsted Grotesk", family: "'Schibsted Grotesk', sans-serif", inBook: true },
  { name: "Newsreader", family: "'Newsreader', serif", inBook: true },
  { name: "Newsreader Italic", family: "'Newsreader', serif", italic: true },
  { name: "Lora", family: "'Lora', serif" },
  { name: "Fraunces", family: "'Fraunces', serif" },
  { name: "Inter", family: "'Inter', sans-serif" },
]

/** The face a design sets its title in (CoverFace.css): *Cloth with a photo* the book face's italic, the others the
 *  interface face. */
export const designFont = (design: CoverDesign) => (design === "B" ? "Newsreader Italic" : "Schibsted Grotesk")

/** The title's font: the one picked, else the design's own. */
export const fontOf = (cover: Cover) => cover.font ?? designFont(cover.design)

/** The sample book's page, 28 × 21 cm: a face's width over its height. */
export const ASPECT = 280 / 210

export const BACK_TEXT ="For Mum, who taught us to swim."

/** The cover's photo, drawn from its full-size file (M205). */
export const PHOTO: CoverPhoto = { ...COVER_PHOTO, src: fullSizeOf(COVER_PHOTO.src), ratio: 1.5, onPhoto: "ink" }

/** The sunset from the tray (salt-water 38) as the cover's photo: the Studio's engine sets a white title on it
 *  (rd-cover-2 hand-off 6, `41` row 3; its manifest's lum and tex: not busy, the low left dark). CV39. */
export const SUNSET: CoverPhoto = {
  id: "salt-water/38",
  src: fullSizeOf("./tiles/salt-water-38.webp"),
  alt: "Orange horizon over dark blue rippled water",
  focus: { x: 0.468, y: 0.522 },
  ratio: 1.5,
  onPhoto: "white",
}

const INK = "#121311"
const WHITE = "#ffffff"

const rgbOf = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]

const hexOf = (rgb: readonly number[]) =>
  "#" + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")

const lin = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : Math.pow((v / 255 + 0.055) / 1.055, 2.4))
const luminanceOf = (hex: string) => {
  const [r, g, b] = rgbOf(hex)
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

function hslOf(hex: string): [number, number, number] {
  const [r, g, b] = rgbOf(hex).map((v) => v / 255) as [number, number, number]
  const mx = Math.max(r, g, b)
  const mn = Math.min(r, g, b)
  const l = (mx + mn) / 2
  if (mx === mn) return [0, 0, l]
  const d = mx - mn
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn)
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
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
  return luminanceOf(cloth) > 0.36 ? hexOfHsl(h, Math.min(s, 0.4), 0.16) : hexOfHsl(h, Math.min(s, 0.35), 0.9)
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

/** A cover of the sample book in a design and a colour (the Studio's `E.setCover` for these two). */
export function coverOf(design: CoverDesign = "A", colour: string = COLOURS[0]): Cover {
  return { design, colour, ink: stampOn(colour), title: SAMPLE_BOOK.title, back: BACK_TEXT, photo: PHOTO }
}

/** A scenario's cover before its still (C4): the design and colour picked in the bar and the photo's state. A
 *  scenario spreads it into its start; the demo's start of every kind is read through it. */
export interface CoverAt {
  design?: CoverDesign
  colour?: string
  photoState?: CoverPhotoState
  /** Another photo on the front than the sample's own (CV39: the sunset). */
  coverPhoto?: CoverPhoto
}

/** The cover a scenario starts with: the sample book's in its design and colour, its photo, bare as it says. */
export function coverAt(start: CoverAt): Cover {
  const picked = coverOf(start.design, start.colour)
  const cover = start.coverPhoto ? { ...picked, photo: start.coverPhoto } : picked
  return start.photoState ? { ...cover, photoState: start.photoState } : cover
}

/** The sample book's cover: *Photo all over* on the book's green (Studio `11`). */
export const COVER: Cover = coverOf()

/** The cover after the review's cross or Relink on its missing file (M232, M237): relinked, its photo is back;
 *  removed, its place is bare and the file is out of the book (`removed`), so every screen leaves it out of its
 *  tray and frames. */
export function coverFixed(cover: Cover, fix: "relinked" | "removed"): Cover {
  if (fix === "removed") return { ...cover, photoState: "none", removed: cover.photo.id }
  const { photoState: _state, ...rest } = cover
  return rest
}
