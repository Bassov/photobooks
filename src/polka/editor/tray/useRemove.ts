import { useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { pageLabel, type Book } from '../../../core'
import { dispatchBookOp, getBookStoreSnapshot } from '../../../editor/bookStore'
import { getPhotoRootSessionSnapshot } from '../../../editor/photoRootSession'
import { getRelinkStatuses } from '../../../editor/relink/statusStore'
import type { RemovedPhoto, RemovePhotosDialogProps } from '../../kitBook'
import type { TrayPhoto } from '../../kitFrame'
import { say } from '../state/toasts'

/* Removing photos from the tray (Spec rd-prod-w2 §8 P19, the kit's `tray-photos`): the tray reports the ids, photos
   in a frame ask first, then one `removeManyFromGallery`. Removing is outside the undo history, so the toast has no
   Undo. */

/** The tiles close up in 240 ms (the kit's `--t-move`); then they leave the tray's photos. */
export const LEAVE_MS = 240

/** The toast after photos left the book (the kit's words). */
export function removedText(n: number): string {
  return n === 1
    ? '1 photo removed from the book'
    : `${String(n)} photos removed from the book`
}

/** The pages of the first spread whose frame holds the photo, or `null` when no spread's frame does: the cover and
 *  endpapers do not count, as the tray's tick does not (plan §7.4). */
export function pagesOf(book: Book, assetId: string): string | null {
  const i = book.spreads.findIndex((s) =>
    s.frames.some((f) => f.assetId === assetId),
  )
  return i < 0 ? null : pageLabel(i, book.spreads.length)
}

/** The photo's file is missing from the book's folder, as the missing files list reads it; a folder that only waits
 *  for access holds its files still. */
export function fileMissing(assetId: string): boolean {
  return (
    getPhotoRootSessionSnapshot().photoAccessPhase !== 'permission-required' &&
    getRelinkStatuses().get(assetId) === 'missing'
  )
}

/** A photo the question asks about: its pages and whether its file is missing. */
export function removedPhoto(book: Book, assetId: string): RemovedPhoto {
  const pages = pagesOf(book, assetId)
  return fileMissing(assetId) ? { pages, missing: true } : { pages }
}

/** A tile closing up: its photo as the tray last had it and its place in the tray's photos. */
interface Leaver {
  photo: TrayPhoto
  at: number
}

/** The tray's photos with the leaving ones back in their places. */
export function withLeaving(
  photos: readonly TrayPhoto[],
  leaving: readonly Leaver[],
): readonly TrayPhoto[] {
  if (leaving.length === 0) return photos
  const out = photos.filter((p) => !leaving.some((l) => l.photo.id === p.id))
  for (const l of [...leaving].sort((a, b) => a.at - b.at))
    out.splice(l.at, 0, l.photo)
  return out
}

/** The tile focus goes to once `ids` left: the first after the first of them that stays, else the last before. */
export function nextTile(
  strip: Element | null,
  ids: readonly string[],
): HTMLElement | null {
  const rows = [...(strip?.querySelectorAll<HTMLElement>('[data-photo]') ?? [])]
  const stays = (el: HTMLElement) => !ids.includes(el.dataset.photo ?? '')
  const first = rows.findIndex((el) => !stays(el))
  if (first < 0) return null
  // none stays after the first leaving: the last that stays is before it
  return (
    rows.slice(first).find(stays) ?? [...rows].reverse().find(stays) ?? null
  )
}

/** The kit dialog's state, less the folder. */
export type RemoveDialog = Omit<RemovePhotosDialogProps, 'folder'>

/** Removing from the tray: `remove` is the `Tray`'s `onRemove`; `photos` and `leaving` go back to it, `dialog` to
 *  the `RemoveHost`. `strip` finds the tray's root, where focus lands on the next tile once the tiles left. */
export function useRemove(
  photos: readonly TrayPhoto[],
  strip: () => Element | null,
): {
  photos: readonly TrayPhoto[]
  leaving: readonly string[]
  remove: (ids: readonly string[]) => void
  dialog: RemoveDialog
} {
  const [asking, setAsking] = useState<{
    ids: readonly string[]
    photos: readonly RemovedPhoto[]
  } | null>(null)
  const [leaving, setLeaving] = useState<readonly Leaver[]>([])
  const shown = withLeaving(photos, leaving)
  // the same list while the same tiles leave: the strip's rows are cached per photo for as long as what they read
  // besides it keeps its identity, so a new list per render drew every row of thousands again for each portion of a
  // folder being read (read-leaves-the-editor-free)
  const leavingIds = useMemo(() => leaving.map((l) => l.photo.id), [leaving])
  // the closing-up timers still pending, each with tiles leaving: cleared when the tray goes, so none touches its
  // state or the page after
  const timers = useRef(new Set<number>())
  const busy = leaving.length > 0
  useEffect(() => {
    if (!busy) return
    const pending = timers.current
    return () => {
      for (const id of pending) window.clearTimeout(id)
    }
  }, [busy])

  const go = (ids: readonly string[]) => {
    const next = nextTile(strip(), ids)
    const leavers = shown.flatMap((photo, at) =>
      ids.includes(photo.id) ? [{ photo, at }] : [],
    )
    dispatchBookOp({ type: 'removeManyFromGallery', assetIds: ids })
    say({ key: 'tray-remove', text: removedText(ids.length) })
    // no tile of theirs is in the tray: nothing closes up and focus stays
    if (leavers.length === 0) return
    setLeaving((was) => [...was, ...leavers])
    const id = window.setTimeout(() => {
      timers.current.delete(id)
      flushSync(() => {
        setLeaving((was) => was.filter((l) => !ids.includes(l.photo.id)))
      })
      // the focused tile left with them: focus would fall to the page
      if (document.activeElement === document.body) next?.focus()
    }, LEAVE_MS)
    timers.current.add(id)
  }

  const remove = (ids: readonly string[]) => {
    const book = getBookStoreSnapshot().book
    const asked = ids.map((id) => removedPhoto(book, id))
    if (asked.some((p) => p.pages !== null)) setAsking({ ids, photos: asked })
    else go(ids)
  }

  return {
    photos: shown,
    leaving: leavingIds,
    remove,
    dialog: {
      photos: asking?.photos ?? [],
      isOpen: asking !== null,
      onOpenChange: (open) => {
        if (!open) setAsking(null)
      },
      onConfirm: () => {
        if (asking === null) return
        setAsking(null)
        go(asking.ids)
      },
    },
  }
}
