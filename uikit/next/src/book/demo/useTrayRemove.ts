import { useEffect, useMemo, useRef, useState } from "react"
import { SAMPLE_BOOK, SAMPLE_PHOTOS } from "../../frame/demo/sampleBook"
import type { ToastQueue } from "../../ui/ToastRegion/ToastRegion"
import type { RemovedPhoto } from "../RemovePhotosDialog/RemovePhotosDialog"
import { BOOK, type SampleBook } from "./book"

/* rd-book B15: removing photos from the tray in the demo (hand-off 4.9, spec 4.9). The tray and the book are the
   demo's own copy; removing is outside the undo history, so the toast has no Undo. */

/** Where a removing scenario starts: the tiles picked, a tile under the pointer, the photos already removed (their
 *  toast standing) and the photos the dialog asks about. Ids are the tray's (`08`). */
export interface RemoveStart {
  picked?: readonly string[]
  hovered?: string
  removed?: readonly string[]
  asking?: readonly string[]
}

/** The tiles close up in 240 ms (hand-off 4.9; `--t-move`). */
export const LEAVE_MS = 240

/** The toast after photos left the book: no Undo (spec 4.9). */
export const removedToast = (n: number) =>
  n === 1 ? "1 photo removed from the book" : `${String(n)} photos removed from the book`

/** The book's id of a tray photo: the sample tray numbers the series `salt-water`. */
const bookId = (trayId: string) => `salt-water/${trayId}`

/** salt-water/11, the tall photo, has no 160 px rendition: 12 stands in for it on pages 7–8 (`book.ts`). */
const STANDS_IN: Readonly<Record<string, string>> = { "11": "12" }

/** The pages of the spread whose frame holds a tray photo, or `null` when it is in no frame. */
function pagesOf(book: SampleBook, id: string): string | null {
  const ids = [bookId(id), ...(STANDS_IN[id] ? [bookId(STANDS_IN[id])] : [])]
  return book.spreads.find((s) => s.photos.some((p) => p !== null && ids.includes(p.id)))?.pages ?? null
}

/** The book without those photos: their frames empty. */
function without(book: SampleBook, ids: readonly string[]): SampleBook {
  const out = new Set(ids.map(bookId))
  return { ...book, spreads: book.spreads.map((s) => ({ ...s, photos: s.photos.map((p) => (p && out.has(p.id) ? null : p)) })) }
}

/** The demo's tray and book, and removing: photos in no frame leave at once (the tiles close up in 240 ms, the
 *  toast counts them); if any is in a frame the dialog asks first, Cancel changes nothing, confirming empties their
 *  frames and they leave the same way. */
export function useTrayRemove(start: RemoveStart, queue: ToastQueue) {
  const [gone, setGone] = useState<readonly string[]>(start.removed ?? [])
  const [book, setBook] = useState(BOOK)
  const [leaving, setLeaving] = useState<readonly string[]>([])
  const [asking, setAsking] = useState<readonly string[] | null>(start.asking ?? null)
  const timers = useRef<number[]>([])
  const photos = useMemo(() => SAMPLE_PHOTOS.filter((p) => !gone.includes(p.id)), [gone])
  const inFrame = (id: string) => photos.find((p) => p.id === id)?.placed ?? false

  // a scenario that starts after the removing: its toast stands
  const [first] = useState(start.removed)
  useEffect(() => {
    if (!first?.length) return
    const key = queue.add({ text: removedToast(first.length) })
    return () => queue.close(key)
  }, [first, queue])
  useEffect(() => {
    const list = timers.current
    return () => list.forEach((t) => window.clearTimeout(t))
  }, [])

  const leave = (ids: readonly string[]) => {
    setLeaving((was) => [...was, ...ids])
    queue.add({ text: removedToast(ids.length) })
    timers.current.push(
      window.setTimeout(() => {
        setGone((was) => [...was, ...ids])
        setLeaving((was) => was.filter((id) => !ids.includes(id)))
      }, LEAVE_MS),
    )
  }

  const remove = (ids: readonly string[]) => {
    if (ids.some(inFrame)) setAsking(ids)
    else leave(ids)
  }

  const asked: readonly RemovedPhoto[] = (asking ?? []).map((id) => ({ pages: inFrame(id) ? pagesOf(book, id) : null }))

  return {
    photos,
    book,
    leaving,
    remove,
    folder: SAMPLE_BOOK.folder,
    dialog: {
      photos: asked,
      isOpen: asking !== null,
      onOpenChange: (open: boolean) => {
        if (!open) setAsking(null)
      },
      onConfirm: () => {
        if (!asking) return
        setBook((b) => without(b, asking))
        leave(asking)
        setAsking(null)
      },
    },
  }
}
