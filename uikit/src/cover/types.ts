/* The cover's model (Designer spec rd-cover 2, 3, 4.4; rd-cover-1 4.9): the types the cover's parts take and the
   text places' words. Plain data, no sample: the kit's sample cover is `demo/cover.ts`'s. */

import type { FontWords } from "./fontWords"

/** The four designs, in the bar's order (Studio `coverBar`: A, B, C, D). */
export type CoverDesign = "A" | "B" | "C" | "D"

/** The cover's photo: a book photo, its ratio and the title's colour over it. */
export interface CoverPhoto {
  id: string
  src: string
  alt: string
  /** Where the photo is anchored in its place, as fractions (the engine's `focus`). */
  focus: { x: number; y: number }
  /** The file is no longer in the book's folder. */
  missing?: boolean
  ratio: number
  /** The title's colour over this photo where it lies under the title (engine `onPhoto`). */
  onPhoto: "ink" | "white"
  /** The photo's tone where the title lies (a hex colour), when the caller has measured it. */
  tone?: string
}

/** The photo's place drawn bare: the cover has no photo, or its file is missing. */
export type CoverPhotoState = "none" | "missing"

/** rd-book's `Crop` (SpreadPaper), the same shape: zoom in %, the move in fractions of the place, quarter turns. */
export interface CoverCrop {
  zoom: number
  x: number
  y: number
  turn: number
}

/** Why a book's added font did not load (rd-cover-1 4.9.5): its file was not found, or cannot be read. */
export type FontLoss = "gone" | "unread"

/** A font the book holds from a file: the row's words (its own name), its private family, the file's name; `state`
 *  when its file did not load as the book opened. */
export interface AddedFont {
  name: string
  family: string
  file: string
  state?: FontLoss
}

/** What the Title font list says at its foot (the warning block of Book settings): its first sentence (600) and
 *  the rest. */
export type FontFoot = FontWords

/** A file being read: its name, and whether the row shows busy yet (after 120 ms). */
export interface FontReading {
  file: string
  shown: boolean
}

/** The reader of font files as the list draws it: the read under way, the status line's words, a count of the
 *  fonts that came in with the name of the last (the list moves focus to it), the words of a file refused while
 *  the list was open (C18: the foot's alert, until the list closes or another file is chosen), and the way in. */
export interface FontReader {
  reading: FontReading | null
  said: string
  landed: { n: number; name: string }
  refused: FontWords | null
  read: (file: File) => void
}

/** A face the Title font list offers: its name, its CSS family, whether the book uses it (`In this book`) or it is
 *  one of the others (`More fonts`). A font added from a file is the book's (`Cover.fonts`). */
export interface CoverFont {
  name: string
  family: string
  italic?: boolean
  inBook?: boolean
}

export interface Cover {
  design: CoverDesign
  /** The cloth's colour (`--cloth`). */
  colour: string
  /** The type stamped on the cloth (`--stamp`, engine `stampOn`). */
  ink: string
  title: string
  /** The back's text. */
  back: string
  photo: CoverPhoto
  /** The photo's place with nothing in it (hand-off rd-cover 4.2): `none` the cover has no photo, `missing` its file
   *  is gone. The photo is kept (*Type only* keeps it too); none: the photo is there. */
  photoState?: CoverPhotoState
  /** The book id of the cover's photo once its missing file was removed from the book in a review: out of every
   *  screen's tray and every frame. None: nothing was removed. */
  removed?: string
  /** The spine's own text once edited (`""` when cleared by hand); none: the spine says the title. */
  spine?: string
  /** The title font picked in the Cover bar (a face's name or an added font's); none: the design's own face. */
  font?: string
  /** The fonts added to the book from files: under `In this book` after the built-in ones. */
  fonts?: readonly AddedFont[]
  /** The photo's crop in its place (Zoom, a drag, Rotate, as in a frame); none: as placed. */
  crop?: CoverCrop
}

/** A text place the Cover screen types in place. */
export type TextPlace = "title" | "back"

/** A place whose text is typed: the two in place and the spine's (in its field). */
export type TypedPlace = TextPlace | "spine"

/** What a text place (the title, the back, the spine) takes of the Cover screen's text state (`useCoverText`):
 *  whether it is typed, whether its box and ring are light, whether it starts under the pointer, and what it does. */
export interface CoverTextState {
  /** The place is being typed. */
  typing: boolean
  /** The typing box and the focus ring are light (rd-cover-2 4.10.1). */
  light: boolean
  /** The place starts under the pointer (a scenario's still); the real pointer takes over. */
  defaultHover?: boolean
  onBegin: () => void
  /** Each letter as typed: the cover shows it at once. */
  onDraft: (text: string) => void
}

/** The text a place holds: no line breaks (Enter keeps; a pasted break is a space). */
export const oneLine = (text: string) => text.replace(/\r\n|\r|\n/g, " ")

/** Per place: its name (`Back text: Bangkok…`, spec 4.8), the words of an empty place, the step a change makes. An
 *  empty spine draws nothing (hand-off rd-cover 4.4): its words are its name's only. */
export const PLACES: Record<TypedPlace, { name: string; empty: string; step: string }> = {
  title: { name: "Front title", empty: "Add a title", step: "Change the title" },
  back: { name: "Back text", empty: "Add text on the back", step: "Change the back text" },
  spine: { name: "Spine text", empty: "Add text on the spine", step: "Change the spine text" },
}
