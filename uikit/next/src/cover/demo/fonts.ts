import { createContext, type CSSProperties, useEffect } from "react"
import type { Step } from "../../frame/demo/state"
import { type Cover, FONTS } from "./cover"

/* The book's added fonts (Designer spec rd-cover-1 2, 4.9.1, 4.9.5; Studio hand-off rd-cover-1 4.3): a font file
   added to the book is one face under a private family name (`pk-added-<n>`), declared weight 400, upright,
   whatever the file's own; text in it is set at that weight with nothing synthesised, so the file's own weight and
   slope show. The title's face is resolved in one place (`titleFace`): the cover, the spine, the four designs in
   the bar and the whole book's Cover cell draw what it returns. Later items add the reading of a chosen file
   (C17), the refusals (C18), a font that did not load (C19). */

/** A font the book holds from a file: the row's words (its own name, `fontName.ts`), its private family, the
 *  file's name. */
export interface AddedFont {
  name: string
  family: string
  file: string
}

/** The private family of the book's n-th added font. */
export const addedFamily = (n: number) => `pk-added-${String(n)}`

/** The kit's sample of an added font (rd-cover-1 2): Lato Regular, copied whole from the Studio with its licence.
 *  Only the scenarios that show an added font fetch it. */
export const SAMPLE_FONT_URL = "./fonts/sample/Lato-Regular.ttf"
export const LATO: AddedFont = { name: "Lato", family: addedFamily(1), file: "Lato-Regular.ttf" }

/** The book's added fonts, for the Title font list's `In this book` (the Cover screen provides them). */
export const BookFontsContext = createContext<readonly AddedFont[]>([])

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

/** The title's face, as the cover, the spine, the bar's designs and the Cover cell set it: an added font's face,
 *  a built-in font's family (and its italic); none while no font is picked (the design's own face, CoverFace.css). */
export function titleFace(cover: Cover): CSSProperties | null {
  const added = addedFont(cover, cover.font)
  if (added) return addedStyle(added)
  const built = FONTS.find((f) => f.name === cover.font)
  return built ? { fontFamily: built.family, fontStyle: built.italic ? "italic" : "normal" } : null
}

/** The cover with the title set in a font, or in the design's own face (`undefined`). */
export function withFont(cover: Cover, font: string | undefined): Cover {
  const next = { ...cover }
  delete next.font
  return font === undefined ? next : { ...next, font }
}

/** The title's font before and after a step of the history. */
export interface FontChange {
  before: string | undefined
  after: string | undefined
}

/** Setting the title in a font is one step of Undo; adding the font to the list is not (rd-cover-1 4.9.1). */
export const fontStep = (before: string | undefined, after: string | undefined): Step & { font: FontChange } => ({
  name: "Change the title font",
  font: { before, after },
})

/** Makes a face of a font file's bytes and adds it to the document under its private family. */
export async function addFace(family: string, bytes: ArrayBuffer): Promise<void> {
  const face = new FontFace(family, bytes, { weight: "400", style: "normal" })
  await face.load()
  document.fonts.add(face)
}

const faces = new Map<string, Promise<void>>()

/** The faces of the book's added fonts, read once per family: the kit's book holds the sample only. */
export function useBookFaces(fonts: readonly AddedFont[] | undefined) {
  useEffect(() => {
    for (const font of fonts ?? []) {
      if (font.file !== LATO.file || faces.has(font.family)) continue
      const read = fetch(SAMPLE_FONT_URL)
        .then((r) => r.arrayBuffer())
        .then((bytes) => addFace(font.family, bytes))
        .catch(() => {
          faces.delete(font.family)
        })
      faces.set(font.family, read)
    }
  }, [fonts])
}
