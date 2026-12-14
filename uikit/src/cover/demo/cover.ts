import { COVER_PHOTO } from "../../book/demo/book"
import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { COVER_DESIGN } from "../../sample/book"
import { photoOf } from "../../sample/photos"
import { coverSrcOf } from "../CoverPhoto/fullSize"
import type { Cover, CoverCrop, CoverDesign, CoverFont, CoverPhoto, CoverPhotoState } from "../types"

/* The cover of the kit's sample book (Designer spec rd-cover 2, 3; Studio engine.js `coverFrom`, `stampOn`;
   _cover.js `coverBar`, `BACK_TEXT`). Values copied, nothing imported from the Studio, the product or another
   stage's demo. The cover's types are `../types.ts`'s, the designs' rules `../designs.ts`'s; here: the sample's
   colours, faces, photo and covers. The book's added fonts are `fonts.ts`'s (C16). */

export type { Cover, CoverCrop, CoverDesign, CoverFont, CoverPhoto, CoverPhotoState } from "../types"
export {
  ASPECT,
  DESIGNS,
  emWidth,
  setTitle,
  spineText,
  titleColour,
  titleCq,
  titleSize,
  weaveOf,
} from "../designs"

/** The bar's six colours (spec 3 `CoverBar`): the book's own first (`#324249`, hand-off rd-demo-book 4.8). */
export const COLOURS = [COVER_DESIGN.coverColor, "#1f5a73", "#829394", "#cdb88f", "#eee6df", "#1d1d1f"] as const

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

/** The faces the Title font list offers (Studio kit.js `FONT_FACES`). Lora, Fraunces and Inter are self-hosted at
 *  400 (`public/fonts/fonts.css`, as the mock-ups load them), so each row is set in its own face. */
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

export const BACK_TEXT: string = COVER_DESIGN.back

const coverPicture = photoOf(COVER_DESIGN.photo)

/** The cover's photo, 91, drawn from its full-size file (M205); its title white (hand-off rd-demo-book 4.8). */
export const PHOTO: CoverPhoto = {
  ...COVER_PHOTO,
  src: coverSrcOf(COVER_PHOTO.src),
  ratio: coverPicture.w / coverPicture.h,
  onPhoto: "white",
}

/** A cover photo the engine sets a white title on (CV39): the sample's own cover photo, 91. */
export const SUNSET: CoverPhoto = PHOTO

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
