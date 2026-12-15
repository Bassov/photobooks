import { useEffect, useSyncExternalStore } from 'react'
import {
  getRelinkStatuses,
  subscribeRelink,
} from '../../../editor/relink/statusStore'
import {
  pageLabel,
  placementsOfAsset,
  type Book,
  type BookOp,
} from '../../../core'
import type { MissingFile } from '../../kitBook'

/** A relink status as the store keeps it (`missing`, `modified`, `ok`). */
type Statuses = ReadonlyMap<string, string>

/** A place's rank in the book's order: cover, front endpaper, spreads, back endpaper. */
function rankOf(book: Book, assetId: string): { rank: number; where: string } {
  // the cover's places come first: a file on the cover and in a frame has one row, the cover's (Spec rd-prod-w2 §8 X4)
  const first = placementsOfAsset(book, assetId)[0]
  if (first === undefined) return { rank: Infinity, where: 'in no frame' }
  if (first.kind === 'cover') return { rank: 0, where: 'cover' }
  if (first.kind === 'endpaper')
    return first.side === 'front'
      ? { rank: 1, where: 'endpaper' }
      : { rank: book.spreads.length + 2, where: 'endpaper' }
  const index = book.spreads.findIndex((s) => s.id === first.spreadId)
  const label = pageLabel(index, book.spreads.length)
  return {
    rank: index + 2,
    where: label.includes('–') ? `pages ${label}` : `page ${label}`,
  }
}

/** The file's own name: the last part of its path in the folder, else its id. */
export function fileName(book: Book, assetId: string): string {
  return book.assets[assetId]?.relativePath?.split('/').pop() ?? assetId
}

/**
 * The review's rows (kit `MissingFile`): the book's photos whose file is `missing`, in the book's order (by their
 * first place; photos in no frame last, in the tray's order). `found` holds the ids a search found, in `foundIn`.
 */
export function missingRows(
  book: Book,
  statuses: Statuses,
  found: ReadonlySet<string>,
  foundIn: string,
): MissingFile[] {
  const rows = book.gallery
    .filter((id) => statuses.get(id) === 'missing')
    .map((id, order) => ({ id, order, ...rankOf(book, id) }))
  rows.sort((a, b) => a.rank - b.rank || a.order - b.order)
  return rows.map(({ id, where }) => ({
    id,
    file: fileName(book, id),
    where,
    ...(found.has(id) ? { found: foundIn } : {}),
  }))
}

/** `Remove` on a row: the photo leaves every frame and the front cover (one undo step is the caller's key). */
export function removeOps(book: Book, assetId: string): BookOp[] {
  return placementsOfAsset(book, assetId).flatMap((p): BookOp[] => {
    if (p.kind === 'frame')
      return [{ type: 'unplace', spreadId: p.spreadId, frameId: p.frameId }]
    if (p.kind === 'cover' && p.panel === 'front')
      return [{ type: 'removeCoverPhoto' }]
    return []
  })
}

/** A folder's files, each carrying its path below the folder (`webkitRelativePath`) for the relink match. */
export async function folderFiles(
  directory: FileSystemDirectoryHandle,
  under = '',
): Promise<File[]> {
  const files: File[] = []
  for await (const entry of directory.values()) {
    const path = `${under}${entry.name}`
    if (entry.kind === 'directory') {
      files.push(
        ...(await folderFiles(entry as FileSystemDirectoryHandle, `${path}/`)),
      )
      continue
    }
    const file = await (entry as FileSystemFileHandle).getFile()
    Object.defineProperty(file, 'webkitRelativePath', { value: path })
    files.push(file)
  }
  return files
}

/** `1 photo` / `2 photos`. */
export const photosWord = (n: number): string =>
  n === 1 ? '1 photo' : `${String(n)} photos`

/** The toast after `Relink` (rd-book hand-off 4.8). */
export const relinkedText = (n: number): string => `${photosWord(n)} relinked`

/** The toast when the book's own folder still lacks them. */
export const stillMissingText = (folder: string): string =>
  `The files are still not in ${folder}`

let open = false
const listeners = new Set<() => void>()

/** The review's open state: the tray link's, the finish sheet's `Show`. */
export function isReviewOpen(): boolean {
  return open
}

export function setReviewOpen(next: boolean): void {
  if (open === next) return
  open = next
  for (const listener of listeners) listener()
}

/** The finish sheet's `Show` on the missing files' row. */
export function openReview(): void {
  setReviewOpen(true)
}

export function subscribeReview(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The tray link's open state (kit `Tray` `missingOpen`, `onMissingOpen`); the review closes once nothing is
 *  missing any more. */
export function useMissingTray(): {
  missingOpen: boolean
  onMissingOpen: (next: boolean) => void
} {
  const missingOpen = useSyncExternalStore(subscribeReview, isReviewOpen)
  const statuses = useSyncExternalStore(subscribeRelink, getRelinkStatuses)
  const missing = [...statuses.values()].includes('missing')
  useEffect(() => {
    if (!missing) setReviewOpen(false)
  }, [missing])
  return { missingOpen, onMissingOpen: setReviewOpen }
}
