import { createContext, type CSSProperties, useCallback, useEffect, useRef, useState } from "react"
import type { Step } from "../../frame/demo/state"
import { type Cover, FONTS } from "./cover"
import { fileKind, type Refusal } from "./fileKind"
import { fontNameOf } from "./fontName"
import { type FontWords, fontWords, refusedToast } from "./fontWords"

/* The book's added fonts (Designer spec rd-cover-1 2, 4.9.1, 4.9.5; Studio hand-off rd-cover-1 4.3): a font file
   added to the book is one face under a private family name (`pk-added-<n>`), declared weight 400, upright,
   whatever the file's own; text in it is set at that weight with nothing synthesised, so the file's own weight and
   slope show. The title's face is resolved in one place (`titleFace`): the cover, the spine, the four designs in
   the bar and the whole book's Cover cell draw what it returns. Later items add the reading of a chosen file
   (C17), the refusals (C18), a font that did not load (C19: `state`; the title in the first built-in face; the
   same file added again mends it). */

/** Why a book's added font did not load (rd-cover-1 4.9.5): its file was not found, or cannot be read. */
export type FontLoss = "gone" | "unread"

/** A font the book holds from a file: the row's words (its own name, `fontName.ts`), its private family, the
 *  file's name; `state` when its file did not load as the book opened (C19). */
export interface AddedFont {
  name: string
  family: string
  file: string
  state?: FontLoss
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

/** The added font of this name whose file did not load, if the book holds one. */
export const lostFont = (fonts: readonly AddedFont[], name: string) =>
  fonts.find((f) => f.name === name && f.state !== undefined)

/** The book's fonts with `font` in: in the place of a font of its name (a mended one), else last. */
export function withAdded(fonts: readonly AddedFont[], font: AddedFont): AddedFont[] {
  return fonts.some((f) => f.name === font.name)
    ? fonts.map((f) => (f.name === font.name ? font : f))
    : [...fonts, font]
}

/** The title's face, as the cover, the spine, the bar's designs and the Cover cell set it: an added font's face,
 *  a built-in font's family (and its italic); none while no font is picked (the design's own face, CoverFace.css).
 *  An added font whose file did not load: the first built-in face, upright, at the design's own weight (C19). */
export function titleFace(cover: Cover): CSSProperties | null {
  const added = addedFont(cover, cover.font)
  if (added?.state) return { fontFamily: FONTS[0]?.family, fontStyle: "normal" }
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

/* Adding a file (rd-cover-1 4.9.1, 4.9.4, 4.9.6; hand-off 4.1–4.3): the file is read for real in the browser; the
   last row turns busy only when the read takes longer than 120 ms (the time of a state change). The kit's read is
   quicker than that, so the page's query `&read=<ms>` makes the reader wait that long before it answers. */

/** How long a read runs before the last row shows busy. */
export const BUSY_AFTER_MS = 120

/** The kit reader's wait before it answers: the page's `&read=<ms>` (in the hash's query), 0 by default. */
export function readDelay(hash = location.hash): number {
  const q = hash.indexOf("?")
  const ms = Number(q < 0 ? NaN : new URLSearchParams(hash.slice(q + 1)).get("read"))
  return Number.isFinite(ms) && ms > 0 ? ms : 0
}

/** What the list says at its foot (the warning block of Book settings): its first sentence (600) and the rest. */
export type FontFoot = FontWords

/** A file being read: its name, and whether the row shows busy yet (after 120 ms). */
export interface FontReading {
  file: string
  shown: boolean
}

/** What the reader answers: a font to add (none when its name is already in the list), the row's name, whether the
 *  title is set in it (not when another font was picked during the read). */
export type FontAnswer = (font: AddedFont | null, name: string, setTitle: boolean) => void

/** The reader as the list draws it: the read under way, the status line's words, a count of the fonts that came in
 *  with the name of the last (the list moves focus to it), the words of a file refused while the list was open
 *  (C18: the foot's alert, until the list closes or another file is chosen), and the way in. */
export interface FontReader {
  reading: FontReading | null
  said: string
  landed: { n: number; name: string }
  refused: FontWords | null
  read: (file: File) => void
}

/** Where a refusal goes (C18, rd-cover-1 4.9.4): the list open → its foot; closed → a plain toast with the triangle.
 *  `refused`: a scenario's refusal standing at the start (CV27–CV29). */
export interface RefusalWay {
  open: boolean
  onToast: (text: string) => void
  refused?: FontWords
}

const NO_WAY: RefusalWay = { open: true, onToast: () => undefined }

// private families of the files read in this page: the sample's scenarios hold `pk-added-1`
let nextFamily = 2

/** The row a name already has in the list, any case: a built-in font's or an added one's. */
export const rowNamed = (name: string, added: readonly AddedFont[]) => {
  const n = name.toLowerCase()
  return [...FONTS, ...added].find((f) => f.name.toLowerCase() === n)?.name
}

const wait = (ms: number) =>
  new Promise<void>((done) => {
    setTimeout(done, ms)
  })

/** The Cover screen's reader of font files (held by the Cover bar, so a read goes on while the list is closed).
 *  `title`: the title's font now; `added`: the book's added fonts; `onAnswer`: where an answer lands; `start`: a
 *  scenario's read that does not end (CV22, CV23); `way`: where a refused file is said (C18). One file at a time;
 *  a file that is not a font (`fileKind`) ends the read with nothing added and its words (`fontWords`). */
export function useFontReader(
  title: string,
  added: readonly AddedFont[],
  onAnswer: FontAnswer,
  start?: string,
  way: RefusalWay = NO_WAY,
): FontReader {
  const [reading, setReading] = useState<FontReading | null>(start ? { file: start, shown: true } : null)
  const [said, setSaid] = useState(start ? `Adding ${start}` : "")
  const [landed, setLanded] = useState({ n: 0, name: "" })
  const [refused, setRefused] = useState<FontWords | null>(way.refused ?? null)
  const { open, onToast } = way
  const live = useRef({ title, added, onAnswer, open, onToast, busy: start !== undefined, on: true })
  useEffect(() => {
    live.current = { ...live.current, title, added, onAnswer, open, onToast }
  })
  // the foot's warning goes when the list closes
  useEffect(() => {
    if (!open) setRefused(null)
  }, [open])
  useEffect(() => {
    live.current.on = true
    return () => {
      live.current.on = false
    }
  }, [])
  const read = useCallback((file: File) => {
    const now = live.current
    if (now.busy) return
    now.busy = true
    const before = now.title
    setReading({ file: file.name, shown: false })
    setSaid("")
    // a warning of an earlier file goes when the next file is chosen
    setRefused(null)
    const show = setTimeout(() => {
      setReading((r) => (r ? { ...r, shown: true } : r))
      setSaid(`Adding ${file.name}`)
    }, BUSY_AFTER_MS)
    const end = () => {
      clearTimeout(show)
      live.current.busy = false
      if (live.current.on) setReading(null)
    }
    // the answer that adds no font: in the open list's foot (focus on the row), else a toast
    const refuse = (kind: Refusal) => {
      end()
      const now = live.current
      if (!now.on) return
      setSaid("")
      if (now.open) setRefused(fontWords(kind, file.name))
      else now.onToast(refusedToast(kind, file.name))
    }
    void (async () => {
      await wait(readDelay())
      const bytes = await file.arrayBuffer()
      const kind = await fileKind(file.name, bytes)
      if (kind !== "font") {
        refuse(kind)
        return
      }
      const name = fontNameOf(bytes, file.name)
      const { added: has } = live.current
      const row = rowNamed(name, has)
      // a new font, or the file of a row that did not load (mending, C19): a face of its own
      const lost = row === undefined ? undefined : lostFont(has, row)
      let font: AddedFont | null = null
      if (row === undefined || lost) {
        const family = addedFamily(nextFamily++)
        await addFace(family, bytes)
        faces.set(family, Promise.resolve())
        font = { name: lost?.name ?? name, family, file: file.name }
      }
      const shown = row ?? name
      const setTitle = live.current.title === before
      end()
      if (!live.current.on) return
      live.current.onAnswer(font, shown, setTitle)
      setSaid(setTitle ? `${shown} added. The title is set in ${shown}` : `${shown} added`)
      setLanded((l) => ({ n: l.n + 1, name: shown }))
    })().catch(() => {
      // bytes the browser would not give or make a face of: the file cannot be read as a font
      refuse("broken")
    })
  }, [])
  return { reading, said, landed, refused, read }
}

const faces = new Map<string, Promise<void>>()

/** The faces of the book's added fonts, read once per family: the kit's book holds the sample only; a font whose
 *  file did not load fetches nothing. */
export function useBookFaces(fonts: readonly AddedFont[] | undefined) {
  useEffect(() => {
    for (const font of fonts ?? []) {
      if (font.state || font.file !== LATO.file || faces.has(font.family)) continue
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
