import { pageLabel } from '../../core/pages'
import {
  getBookStoreSnapshot,
  getSpreadEmptyFrameCount,
  getSpreadPaintSnapshot,
} from '../../editor/bookStore'
import { missingAssetChecker } from '../../editor/relink/hatch'
import { frameShowsMissing } from '../../render/spreadMissing'

/** The book's cover: the front face, the plan's first cell. */
interface PlanCoverCell {
  readonly kind: 'cover'
  readonly key: 'cover'
  readonly label: 'Cover'
}

/** An endpaper, before the first spread (`front`) or after the last (`back`). */
interface PlanEndpaperCell {
  readonly kind: 'endpaper'
  readonly key: 'endpaper-front' | 'endpaper-back'
  readonly side: 'front' | 'back'
  readonly label: 'Endpaper'
}

/** One spread, labelled by its pages (`1`, `2–3`, …, a single last page). */
export interface PlanSpreadCell {
  readonly kind: 'spread'
  /** The spread id (stable across moves). */
  readonly key: string
  readonly spreadId: string
  /** The spread's place in `book.spreads`. */
  readonly index: number
  readonly label: string
  /** The spread's own photo frames with no photo placed. */
  readonly empty: number
  /** The spread's painted frames whose file is missing. */
  readonly missing: number
}

export type PlanCell = PlanCoverCell | PlanEndpaperCell | PlanSpreadCell

const COVER: PlanCoverCell = { kind: 'cover', key: 'cover', label: 'Cover' }

function endpaper(side: 'front' | 'back'): PlanEndpaperCell {
  return { kind: 'endpaper', key: `endpaper-${side}`, side, label: 'Endpaper' }
}

function missingFrames(
  spreadId: string,
  isMissing: (assetId: string) => boolean,
): number {
  // Stryker disable next-line OptionalChaining,ArrayDeclaration: planCells only passes ids of spreads already in the book
  const items = getSpreadPaintSnapshot(spreadId)?.resolved.items ?? []
  return items.filter((item) => frameShowsMissing(item.assetId, isMissing))
    .length
}

/**
 * The editor's book as the whole-book plan, in reading order: the cover, the
 * front endpaper, one cell per spread, the back endpaper (the endpapers only
 * when the book has them on). `problemRevision` is the relink store's
 * `getProblemRevisionSnapshot()`; the caller re-reads on book or relink change.
 */
export function planCells(problemRevision: string): readonly PlanCell[] {
  const { book } = getBookStoreSnapshot()
  const isMissing = missingAssetChecker(problemRevision)
  const endpapers = book.settings.endpapers.enabled
  const count = book.spreads.length
  const spreads = book.spreads.map((spread, index): PlanSpreadCell => ({
    kind: 'spread',
    key: spread.id,
    spreadId: spread.id,
    index,
    label: pageLabel(index, count),
    empty: getSpreadEmptyFrameCount(spread.id),
    missing: missingFrames(spread.id, isMissing),
  }))
  return endpapers
    ? [COVER, endpaper('front'), ...spreads, endpaper('back')]
    : [COVER, ...spreads]
}
