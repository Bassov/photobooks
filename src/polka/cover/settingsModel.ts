import {
  pageCountRange,
  pagesOf,
  unplacedAssetIds,
  type Book,
  type BookOp,
  type PrintProfile,
} from '../../core'
import {
  PAGE_SIZES,
  REST,
  type BookSettingsValue,
  type BookSettingsViewProps,
  type Orientation,
  type PageSizeId,
} from '../kitCover'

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

/**
 * The book as Book settings reads it (rd-prod-w5 §8 P37b): the page in whole mm, its named size and turn, the pages,
 * the endpapers, the shop, the cover's material and lamination. Page numbers are P37c's: the kit's at rest.
 */
export function valueOf(
  book: Book,
  profile: PrintProfile,
  pinned: Pinned | null = null,
): BookSettingsValue {
  const w = Math.round(book.settings.trim.widthMm)
  const h = Math.round(book.settings.trim.heightMm)
  const custom = pinned !== null && pinned.w === w && pinned.h === h
  return {
    ...REST,
    size: custom ? 'custom' : sizeOf(w, h),
    orientation: turnOf(w, h),
    w,
    h,
    pages: pagesOf(book.spreads.length),
    endpapers: book.settings.endpapers.enabled,
    shop: profile.id,
    bleed: bleedOf(book, profile),
    material: book.cover.style.material,
    lamination: book.cover.style.finish,
  }
}

/** What a change of Book settings keeps for the next read: a W × H typed as `Custom`, else nothing. */
export const pinnedOf = (next: BookSettingsValue): Pinned | null =>
  next.size === 'custom' ? { w: next.w, h: next.h } : null

/** The ops a change of Book settings writes, in the groups' order: the page's size, the pages, the endpapers. */
export function opsOf(
  value: BookSettingsValue,
  next: BookSettingsValue,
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
  return ops
}

/** The book's bleed held inside its shop's range (a shop with one bleed: that one). */
const bleedOf = (book: Book, profile: PrintProfile): number =>
  Math.min(
    profile.bleedMaxMm,
    Math.max(profile.bleedMinMm, book.settings.bleedMm),
  )

/** The book's print profile as the kit's shop: the book's bleed in its range, safe margin, page counts, page sides
 *  and spine rule. */
export function shopOf(book: Book, profile: PrintProfile): Shop {
  const width = profile.spine.width
  return {
    id: profile.id,
    name: profile.name,
    own: profile.basedOn !== undefined,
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
