import type { CSSProperties } from 'react'
import { pagesOf, pagesText } from '../../core'
import { LOCK_BANNER_MESSAGE } from '../../editor/session/bookLockController'
import {
  displayBookTitle,
  type BookSummary,
  type StorageFailureCode,
} from '../../project'
import { COVER_TITLE_FACES, coverInk } from '../../render/coverTitleFace'
import type { ToastQueue } from '../kit'
import {
  bookLine,
  matchBooks,
  type Sortable,
  type SortKey,
  sortBooks,
  type TileBook,
} from '../kitStart'
import { START_ERROR_KEY } from './startState'

/** The kit's tile height: a cover is 160 tall (Spec rd-prod-w1 §6). */
const COVER_H = 160

/** Places while the first listing of this tab is read: five, 213 wide (§2 B13). */
const FIRST_PLACES: readonly number[] = [213, 213, 213, 213, 213]

/** One library's listing and when it came back (the tiles' `edited <when>`). */
export interface Listing {
  books: readonly BookSummary[]
  at: number
}

/** A library book as the kit's tile and sort read it. */
export interface ShelfBook extends TileBook, Sortable {
  id: string
  /** The line under the title. */
  line: string
  summary: BookSummary
}

/** Page proportions from the page's mm; a book with no size read is 1 : 1. */
export function pageOf(summary: BookSummary): { w: number; h: number } {
  const { pageWidthMm: w = 0, pageHeightMm: h = 0 } = summary
  return w > 0 && h > 0 ? { w, h } : { w: 1, h: 1 }
}

/** `<n> pages, edited <when>` (the kit's `bookLine`); no time known: `<n> pages`. */
export function shelfLine(summary: BookSummary, now: number): string {
  const pages = pagesOf(summary.spreadCount ?? 0)
  return summary.editedAtMs === undefined
    ? pagesText(pages)
    : bookLine(pages, summary.editedAtMs, now)
}

/** The listing as tiles. `created` is the listing's own order (the product's
 *  key for `Created`: newest last, so the kit's newest-first sort reverses it). */
export function toShelfBooks(
  listing: readonly BookSummary[],
  now: number,
): ShelfBook[] {
  return listing.map((summary, index) => {
    const page = pageOf(summary)
    return {
      id: summary.id,
      title: displayBookTitle(summary.title),
      page,
      coverW: Math.round((COVER_H * page.w) / page.h),
      edited: summary.editedAtMs ?? 0,
      created: index,
      line: shelfLine(summary, now),
      summary,
    }
  })
}

/** The kit's sort, then its search. */
export function shelfOrder(
  books: readonly ShelfBook[],
  sort: SortKey,
  query: string,
): readonly ShelfBook[] {
  return matchBooks(sortBooks(books, sort), query)
}

/** The words of the toast for a session command that failed (§2 "Errors"),
 *  or `null` when another screen says it: Chrome asks again (A03). */
export function failureText(
  code: StorageFailureCode,
  fallback: string,
  storageUnavailable: string,
): string | null {
  switch (code) {
    case 'permission-required':
      return null
    case 'storage-unavailable':
      return storageUnavailable
    case 'locked-elsewhere':
      return LOCK_BANNER_MESSAGE
    default:
      return fallback
  }
}

/** A listing that failed: `not-found` is A04 (the session marks the folder
 *  missing); anything else is a toast over the grid as it was. */
export function listingFailureText(
  code: StorageFailureCode,
  storageUnavailable: string,
): string | null {
  return code === 'not-found'
    ? null
    : failureText(code, 'Could not list books.', storageUnavailable)
}

/** A session command's failure as Start's one error toast (§2 "Errors");
 *  storage-unavailable carries `Try again` when there is a `retry`. */
export function sayFailure(
  toasts: ToastQueue,
  code: StorageFailureCode,
  text: string | null,
  retry?: () => void,
): void {
  if (text === null) {
    return
  }
  toasts.add({
    key: START_ERROR_KEY,
    text,
    ...(code === 'storage-unavailable' && retry !== undefined
      ? { action: { label: 'Try again', onAction: retry } }
      : {}),
  })
}

/** The last listing of this tab: the places of a later read (§2 B13). */
let lastListed: readonly BookSummary[] | null = null

export function rememberListing(books: readonly BookSummary[]): void {
  lastListed = books
}

export function lastListing(): readonly BookSummary[] | null {
  return lastListed
}

/** Test seam: a fresh tab. */
export function forgetListingForTests(): void {
  lastListed = null
}

/** The title drawn on the cover: an empty one reads `Untitled book`. */
export const tileTitle = (summary: BookSummary): string =>
  displayBookTitle(summary.title)

/** The title's size, ink and face by the rule of
 *  `src/render/bookObjectLayout.ts`: 14 % of the cover's short side; light
 *  on a photo, `coverInk` on the cloth; the book's own Title font. */
export function tileTitleStyle(
  summary: BookSummary,
  width: number,
  onPhoto: boolean,
): CSSProperties {
  const face = COVER_TITLE_FACES[summary.coverTitleFont ?? 'serif-italic']
  const fill = summary.coverBackFill
  const ink = onPhoto
    ? 'var(--on-ink)'
    : fill === undefined
      ? undefined
      : coverInk(fill)
  return {
    fontSize: Math.round(Math.min(width, COVER_H) * 0.14),
    ...(ink === undefined ? {} : { color: ink }),
    fontFamily: face.family,
    fontStyle: face.style,
    fontWeight: face.weight,
  }
}

/** The cloth: the book's back fill, else the kit's. */
export function clothStyle(summary: BookSummary): CSSProperties {
  const fill = summary.coverBackFill
  return fill === undefined ? {} : { backgroundColor: fill }
}

/** The cover picture: `coverCenter` as `object-position`. */
export function pictureStyle(summary: BookSummary): CSSProperties {
  const c = summary.coverCenter
  return c === undefined
    ? {}
    : { objectPosition: `${String(c.x * 100)}% ${String(c.y * 100)}%` }
}

/** Where the books stand while a listing is read: one place per book of the
 *  last listing, or five 213 wide when this tab has none (§2 B13). */
export function placesOf(
  last: readonly BookSummary[] | null,
): readonly { id: string; width: number }[] {
  return last === null
    ? FIRST_PLACES.map((width, i) => ({ id: `place-${String(i)}`, width }))
    : toShelfBooks(last, 0).map((b) => ({ id: b.id, width: b.coverW }))
}
