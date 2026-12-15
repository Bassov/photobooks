import {
  builtInPrintProfiles,
  pageCountRange,
  pageNumberPosition,
  pageNumberingOf,
  pagesOf,
  unplacedAssetIds,
  type Book,
  type BookOp,
  type PageNumberFormat,
  type PrintProfile,
  type PrintProfileIssue,
} from '../../core'
import { bookPageNumberPosition } from '../../core/pageNumbers'
import {
  PAGE_SIZES,
  type BookSettingsValue,
  type BookSettingsViewProps,
  type NumberFormat,
  type Orientation,
  type PageSizeId,
} from '../kitCover'
import { shopKey } from './shopWords'

/** The kit's print shop (`cover/shop.ts`), as Book settings takes it. */
export type Shop = BookSettingsViewProps['shops'][number]
/** The kit's Pages stepper range. */
export type PagesRange = NonNullable<BookSettingsViewProps['pages']>

/** W × H typed into Book settings: the size reads `Custom` while the book keeps them, also when they equal a named
 *  size (Designer spec rd-cover 4.7). */
export interface Pinned {
  w: number
  h: number
}

/** The book's turn by its sides; a square reads portrait. */
const turnOf = (w: number, h: number): Orientation =>
  w > h ? 'landscape' : 'portrait'

/** The named size with these sides either way round, else `custom`. */
export function sizeOf(w: number, h: number): PageSizeId {
  const named = PAGE_SIZES.find(
    ({ mm }) =>
      mm !== undefined &&
      ((mm[0] === w && mm[1] === h) || (mm[0] === h && mm[1] === w)),
  )
  return named?.id ?? 'custom'
}

/** The kit's `Format` and the book's numbering format (rd-prod-w5 §8 P37c). */
const FORMAT_OF: Readonly<Record<NumberFormat, PageNumberFormat>> = {
  arabic: 'decimal',
  roman: 'lower-roman',
  'roman-caps': 'upper-roman',
}

const KIT_FORMAT: Readonly<Record<PageNumberFormat, NumberFormat>> = {
  decimal: 'arabic',
  'lower-roman': 'roman',
  'upper-roman': 'roman-caps',
}

/** Page numbers as Book settings reads them: `Show` on when any master shows its numbers; the place, start, format
 *  and first page are the book's, kept while numbers are off. */
function numbersOf(book: Book): BookSettingsValue['numbers'] {
  const numbering = pageNumberingOf(book)
  return {
    show: (book.parents ?? []).some(
      (parent) => pageNumberPosition(parent) !== null,
    ),
    position: bookPageNumberPosition(book),
    start: numbering.start,
    format: KIT_FORMAT[numbering.format],
    skipFirst: numbering.skipFirst,
  }
}

/**
 * The book as Book settings reads it (rd-prod-w5 §8 P37b, P37c): the page in whole mm, its named size and turn, the
 * pages, the endpapers, the page numbers, the shop it names (`shopKey` of its `printIssues`), its own bleed, the
 * cover's material and lamination.
 */
export function valueOf(
  book: Book,
  profile: PrintProfile,
  issues: readonly PrintProfileIssue[],
  pinned: Pinned | null = null,
): BookSettingsValue {
  const w = Math.round(book.settings.trim.widthMm)
  const h = Math.round(book.settings.trim.heightMm)
  const custom = pinned !== null && pinned.w === w && pinned.h === h
  return {
    size: custom ? 'custom' : sizeOf(w, h),
    orientation: turnOf(w, h),
    w,
    h,
    pages: pagesOf(book.spreads.length),
    endpapers: book.settings.endpapers.enabled,
    numbers: numbersOf(book),
    shop: shopKey(profile, issues),
    // the book's own: a bleed outside its shop's range is the kit's bleed warning
    bleed: book.settings.bleedMm,
    material: book.cover.style.material,
    lamination: book.cover.style.finish,
  }
}

/** What a change of Book settings keeps for the next read: a W × H typed as `Custom`, else nothing. */
export const pinnedOf = (next: BookSettingsValue): Pinned | null =>
  next.size === 'custom' ? { w: next.w, h: next.h } : null

/** The page-number ops of a change: `Show` and `Position` for every master, start, format and first page for the
 *  book's numbering. */
function numberOps(
  was: BookSettingsValue['numbers'],
  now: BookSettingsValue['numbers'],
): BookOp[] {
  const ops: BookOp[] = []
  if (now.show !== was.show) {
    ops.push({ type: 'setBookPageNumbers', show: now.show })
  }
  if (now.position !== was.position) {
    ops.push({ type: 'setBookPageNumbers', position: now.position })
  }
  if (now.start !== was.start) {
    ops.push({ type: 'setPageNumbering', patch: { start: now.start } })
  }
  if (now.format !== was.format) {
    ops.push({
      type: 'setPageNumbering',
      patch: { format: FORMAT_OF[now.format] },
    })
  }
  if (now.skipFirst !== was.skipFirst) {
    ops.push({ type: 'setPageNumbering', patch: { skipFirst: now.skipFirst } })
  }
  return ops
}

/**
 * The ops a change of Book settings writes, in the groups' order: the page's size, the pages, the endpapers, the page
 * numbers, the shop (with the library's `customs`; it takes the shop's bleed, D4), the cover's material and
 * lamination. The kit's bleed on a pick is the shop's: no op of its own.
 */
export function opsOf(
  value: BookSettingsValue,
  next: BookSettingsValue,
  customs: readonly PrintProfile[],
): BookOp[] {
  const ops: BookOp[] = []
  if (next.w !== value.w || next.h !== value.h) {
    ops.push({ type: 'setTrim', widthMm: next.w, heightMm: next.h })
  }
  if (next.pages !== value.pages) {
    ops.push({ type: 'setPageCount', pages: next.pages })
  }
  if (next.endpapers !== value.endpapers) {
    ops.push({ type: 'setEndpapersEnabled', enabled: next.endpapers })
  }
  ops.push(...numberOps(value.numbers, next.numbers))
  if (next.shop !== value.shop) {
    ops.push({ type: 'setPrintProfile', id: next.shop, customs })
  }
  if (next.material !== value.material) {
    ops.push({ type: 'setCoverStyle', patch: { material: next.material } })
  }
  if (next.lamination !== value.lamination) {
    ops.push({ type: 'setCoverStyle', patch: { finish: next.lamination } })
  }
  return ops
}

/** The book's bleed held inside its shop's range (a shop with one bleed: that one). */
const bleedOf = (book: Book, profile: PrintProfile): number =>
  Math.min(
    profile.bleedMaxMm,
    Math.max(profile.bleedMinMm, book.settings.bleedMm),
  )

/** A shop's name as the list shows it: no middot (`Lulu · Photo book` → `Lulu Photo book`). */
const nameOf = (name: string) => name.replace(/\s*·\s*/gu, ' ').trim()

/** A print profile as the kit's shop: the book's bleed in its range (the bleed a pick gives the book, D4), safe
 *  margin, page counts, page sides and spine rule; `Your own` unless built in. */
export function shopOf(book: Book, profile: PrintProfile): Shop {
  const width = profile.spine.width
  return {
    id: profile.id,
    name: nameOf(profile.name),
    own: !builtInPrintProfiles().some((built) => built.id === profile.id),
    bleed: bleedOf(book, profile),
    safe: profile.safeMarginMm,
    pages: { least: profile.pageCount.min, most: profile.pageCount.max },
    side: { least: profile.trimMinMm, most: profile.trimMaxMm },
    spine:
      width.kind === 'formula'
        ? { kind: 'rule', base: width.baseMm, perPage: width.perPageMm }
        : {
            kind: 'table',
            rows: width.rows.map((r) => ({ upTo: r.maxPages, mm: r.widthMm })),
          },
  }
}

/**
 * The shops Book settings lists: built in, then the library's `customs` (`Your own`). The book's `profile` stands for
 * its own entry (its overrides count); a book printing from the snapshot of a shop the library no longer holds keeps
 * that shop at the end, so the kit's warnings are `printIssues`'.
 */
export function shopsOf(
  book: Book,
  profile: PrintProfile,
  customs: readonly PrintProfile[],
): Shop[] {
  const listed = [...builtInPrintProfiles(), ...customs]
  const held = listed.some((p) => p.id === profile.id)
  return [...listed, ...(held ? [] : [profile])].map((p) =>
    shopOf(book, p.id === profile.id ? profile : p),
  )
}

/** The Pages stepper's least, most and step for the book's shop (`pageCountRange`). */
export function pagesRange(profile: PrintProfile): PagesRange {
  const { min, max, step } = pageCountRange(profile)
  return { least: min, most: max, step }
}

/** Fewer pages: the spreads that went and the photos they held that are now in the tray (placed nowhere else). */
export function takenOf(
  before: Book,
  after: Book,
): { spreads: number; photos: number } {
  const loose = new Set(unplacedAssetIds(before))
  const photos = unplacedAssetIds(after).filter((id) => !loose.has(id)).length
  return {
    spreads: Math.max(0, before.spreads.length - after.spreads.length),
    photos,
  }
}
