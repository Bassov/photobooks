import { unplacedAssetIds, type Book } from '../core'

/** A photo to put back: the empty frame and the photo. */
export interface PutBack {
  frameId: string
  assetId: string
}

/** The photos a layout change put aside, by spread, in frame order (this session's memory, not the book's). */
const aside = new Map<string, readonly string[]>()
let steps = 0

/** The photos placed on spread `spreadId` of `book`, in frame order. */
function placedOn(book: Book, spreadId: string): string[] {
  return book.spreads
    .filter((s) => s.id === spreadId)
    .flatMap((s) => s.frames.flatMap((frame) => frame.assetId ?? []))
}

/** The photos a layout change put aside on spread `spreadId` that may come back. */
export function putAsideOn(spreadId: string): readonly string[] {
  return aside.get(spreadId) ?? []
}

/** A history key of its own for a layout change that puts photos back: the change and its places are one step. */
export function putBackKey(spreadId: string): string {
  steps += 1
  return `layout-put-back:${spreadId}:${String(steps)}`
}

/**
 * The photos put aside on spread `spreadId` that are still in the tray, each into the next empty photo frame of
 * the spread in `book` (frame order); as many as there are empty frames.
 */
export function putBackPlan(
  book: Book,
  spreadId: string,
  photos: readonly string[],
): PutBack[] {
  const tray = new Set(unplacedAssetIds(book))
  const back = photos.filter((assetId) => tray.has(assetId))
  const empty = book.spreads
    .filter((s) => s.id === spreadId)
    .flatMap((s) => s.frames)
    .filter((frame) => frame.kind !== 'text' && frame.assetId === undefined)
  return empty.flatMap((frame, i) => {
    const assetId = back[i]
    return assetId === undefined ? [] : [{ frameId: frame.id, assetId }]
  })
}

/**
 * After a layout change of spread `spreadId` from `before` to `after`: the photos it sent to the tray (on the spread
 * before, in the tray after), then those put aside earlier that are still in the tray, are the spread's put-aside
 * photos.
 */
export function rememberPutAside(
  before: Book,
  after: Book,
  spreadId: string,
): void {
  const tray = new Set(unplacedAssetIds(after))
  aside.set(
    spreadId,
    [...placedOn(before, spreadId), ...putAsideOn(spreadId)].filter(
      (id, at, all) => tray.has(id) && all.indexOf(id) === at,
    ),
  )
}

/** Forget every spread's put-aside photos (tests). */
export function forgetPutAside(): void {
  aside.clear()
}
