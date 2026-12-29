import { useEffect, useMemo, useRef, useState } from "react"
import { SAMPLE_BOOK, SAMPLE_PHOTOS } from "../../frame/demo/sampleBook"
import type { ToastQueue } from "../../ui/ToastRegion/ToastRegion"
import type { MissingFile, MissingReviewProps, ReviewState } from "../MissingReview/MissingReview"
import type { RemovePhotosDialogProps } from "../RemovePhotosDialog/RemovePhotosDialog"
import { bookPhotoId, type SampleBook } from "./book"
import { removedToast } from "./useTrayRemove"

/* rd-book B14: the review of missing files in the demo (hand-off 4.8, Spec MF02–MF05). The sample's other folder,
   `Thailand selects`, holds the first missing file: `Look in another folder…` looks through it (the folder picker is
   the browser's, so the demo goes straight to the search) and finds that one; `Check the folder again` reads the
   book's own folder and finds nothing. Relink puts the found photos back; a row's cross removes its photo from the
   book after B15's question. Neither is in the undo history (as removing from the tray, spec 4.9). */

/** Where a review scenario starts: open at rest (MF02), looking (MF03, holds), one found (MF04), one relinked with
 *  its toast (MF05). */
export type ReviewStart = "open" | "looking" | "found" | "relinked"

/** The sample's other folder, where the first missing file is (Studio `33` row 2). */
export const OTHER_FOLDER = "Thailand selects"

/** A search runs this long in the demo before it says what it found. */
export const LOOK_MS = 1600

/** The plain toast after Relink (hand-off 4.8). */
export const relinkedToast = (n: number) => (n === 1 ? "1 photo relinked" : `${String(n)} photos relinked`)

/** The plain toast when the book's own folder still lacks them. */
export const stillMissingToast = (folder: string) => `The files are still not in ${folder}`

const fileOf = (id: string) => SAMPLE_PHOTOS.find((p) => bookPhotoId(p.id) === id)?.file ?? id

/** The row of the cover's missing file: its own id, so a frame holding the same photo keeps its row. */
export const COVER_ROW = "cover"

/** What became of the cover's missing file in the review: relinked, or removed from the book. */
export type CoverFix = "relinked" | "removed"

/** The missing photos of `book` in its order: the file, its pages, and the folder it was found in. The cover's
 *  (`cover`, its photo's book id; rd-cover 4.2, M232) comes first, `cover` where a frame's pages stand. */
function missingFiles(book: SampleBook, found: ReadonlySet<string>, cover: string | null): MissingFile[] {
  const where = (id: string) => (found.has(id) ? OTHER_FOLDER : undefined)
  // a file on the cover and in a frame has one row, the cover's (M237, Designer)
  const frames = book.spreads.flatMap((s) =>
    s.photos.flatMap((p) =>
      p?.missing && p.id !== cover
        ? [{ id: p.id, file: fileOf(p.id), where: `pages ${s.pages}`, found: where(p.id) }]
        : [],
    ),
  )
  return cover === null
    ? frames
    : [{ id: COVER_ROW, file: fileOf(cover), where: "cover", found: where(COVER_ROW) }, ...frames]
}

/** The pages of the spreads whose frames hold the photo of book id `id` (none when `id` is `null`). */
const framePages = (book: SampleBook, id: string | null): string[] =>
  id === null ? [] : book.spreads.flatMap((s) => (s.photos.some((p) => p?.id === id) ? [s.pages] : []))

/** The demo's review: `fix` applies what was relinked and removed to a book; `tray` goes to the tray (the link opens
 *  the review), `dialog` is B15's question for a row's cross, `open` opens the review (the opening toast's
 *  `Review`). `cover` is the cover's missing photo (`coverGone`); its row relinked or removed is `onCover`'s. */
export function useMissingReview(
  start: ReviewStart | undefined,
  base: SampleBook,
  queue: ToastQueue,
  cover: string | null,
  onCover: (fix: CoverFix) => void,
) {
  const [open, setOpen] = useState(start !== undefined)
  const [state, setState] = useState<ReviewState>(start === "looking" ? "looking" : "rest")
  const [looking, setLooking] = useState(OTHER_FOLDER)
  // a scenario's start: the first missing photo found (MF04), or found and relinked (MF05)
  // (a frame's file, not the cover's one in a frame: M237)
  const [first] = useState(() => missingFiles(base, new Set(), cover).find((f) => f.id !== COVER_ROW)?.id)
  const [found, setFound] = useState<ReadonlySet<string>>(
    () => new Set(start === "found" && first !== undefined ? [first] : []),
  )
  const [relinked, setRelinked] = useState<ReadonlySet<string>>(
    () => new Set(start === "relinked" && first !== undefined ? [first] : []),
  )
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set())
  const [asking, setAsking] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const fix = useMemo(
    () => (book: SampleBook): SampleBook =>
      removed.size === 0 && relinked.size === 0
        ? book
        : {
            ...book,
            spreads: book.spreads.map((s) => ({
              ...s,
              photos: s.photos.map((p) =>
                p && removed.has(p.id) ? null : p && relinked.has(p.id) ? { ...p, missing: false } : p,
              ),
            })),
          },
    [removed, relinked],
  )

  // MF05 opens on Relink's toast
  useEffect(() => {
    if (start !== "relinked") return
    const key = queue.add({ text: relinkedToast(1) })
    return () => queue.close(key)
  }, [start, queue])

  const search = (folder: string, finds: boolean, files: readonly MissingFile[]) => {
    window.clearTimeout(timer.current)
    setLooking(folder)
    setState("looking")
    timer.current = window.setTimeout(() => {
      setState("rest")
      const first = files.find((f) => f.found === undefined)?.id
      if (finds && first !== undefined) setFound((x) => new Set([...x, first]))
      else queue.add({ text: stillMissingToast(SAMPLE_BOOK.folder) })
    }, LOOK_MS)
  }

  /** The review's props for the book as it stands (`book` already fixed). */
  const review = (book: SampleBook): MissingReviewProps => {
    const files = missingFiles(book, found, cover)
    return {
      folder: SAMPLE_BOOK.folder,
      files,
      state,
      looking,
      onLook: () => {
        search(OTHER_FOLDER, found.size === 0, files)
      },
      onCheck: () => {
        search(SAMPLE_BOOK.folder, false, files)
      },
      onStop: () => {
        window.clearTimeout(timer.current)
        setState("rest")
      },
      onRelink: () => {
        const n = found.size
        // the cover's file relinked is back in its frames too (M237)
        const back = cover !== null && found.has(COVER_ROW) ? [cover] : []
        setRelinked((x) => new Set([...x, ...found, ...back]))
        if (found.has(COVER_ROW)) onCover("relinked")
        setFound(new Set())
        queue.add({ text: relinkedToast(n) })
        // with none left the link leaves the tray, and its review with it
        if (n === files.length) setOpen(false)
      },
      onRemove: (id) => {
        // a frame's photo, or the cover's that also stands in a frame, asks B15's question first (hand-off 4.9, M237)
        if (id !== COVER_ROW || framePages(book, cover).length > 0) {
          setAsking(id)
          return
        }
        // the cover's photo is in no frame: it leaves without B15's question (hand-off 4.9), its place bare
        onCover("removed")
        queue.add({ text: removedToast(1) })
        if (files.length === 1) setOpen(false)
      },
    }
  }

  const dialog = (book: SampleBook): RemovePhotosDialogProps => {
    const files = missingFiles(book, found, cover)
    const f = files.find((x) => x.id === asking)
    // the cover's row asks with the pages of the frame its file stands in
    const pages = asking === COVER_ROW ? framePages(book, cover)[0] : f?.where.replace(/^pages /, "")
    return {
      // the row's file is missing: the question does not say it stays in the folder
      photos: pages === undefined ? [] : [{ pages, missing: true }],
      folder: SAMPLE_BOOK.folder,
      isOpen: asking !== null,
      onOpenChange: (o) => {
        if (!o) setAsking(null)
      },
      onConfirm: () => {
        if (asking === null) return
        const id = asking
        setAsking(null)
        // the cover's row removes its file: out of the tray and its frames, the cover's place bare (M237)
        const file = id === COVER_ROW ? cover : id
        if (file !== null) setRemoved((x) => new Set([...x, file]))
        if (id === COVER_ROW) onCover("removed")
        queue.add({ text: removedToast(1) })
        if (files.length === 1) setOpen(false)
      },
    }
  }

  return { open, setOpen, fix, removed, review, dialog }
}
