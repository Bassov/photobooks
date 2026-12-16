import { pageLabel, type Book, type BookOp } from '../../../core'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  undoBook,
} from '../../../editor/bookStore'
import { placedInChangedSpreads } from '../../../editor/multiDrop'
import { getSavedTemplates } from '../../../editor/savedTemplates'
import { say } from '../state/toasts'
import { addedToast, FULL, MAX_ON_SPREAD, newSpreadToast } from './dropPlaces'

/** A drop the carry asks for (Spec rd-prod-w2 §9 P13). */
export type Drop =
  /** Tray photos onto a frame: one takes its place (`place` / `replace`), several fill from it (`fillSpread`). */
  | {
      kind: 'frame'
      spreadId: string
      frameId: string
      assetIds: readonly string[]
    }
  /** Tray photos onto the white of a page: they fill from its first empty frame (`fillSpread`). */
  | {
      kind: 'page'
      spreadId: string
      frameId: string
      assetIds: readonly string[]
    }
  /** A frame's photo onto another frame: the two swap (an empty one takes it). */
  | { kind: 'swap'; spreadId: string; from: string; to: string }
  /** A frame's photo onto the tray: taken out. */
  | { kind: 'out'; spreadId: string; frameId: string }
  /** Tray photos into a gap of the whole book: a new spread at `index`, laid out by `bestLayout`. */
  | { kind: 'gap'; index: number; assetIds: readonly string[] }
  /** Tray photos onto a spread that holds 6: nothing changes, the kit's sentence says why. */
  | { kind: 'full' }

function frameOf(book: Book, spreadId: string, frameId: string) {
  return book.spreads
    .find((s) => s.id === spreadId)
    ?.frames.find((f) => f.id === frameId)
}

/** How many photos the spread holds. */
function placedOn(book: Book, spreadId: string): number {
  const spread = book.spreads.find((s) => s.id === spreadId)
  return spread === undefined
    ? 0
    : spread.frames.filter((f) => f.assetId !== undefined).length
}

/** The carried photos a spread still takes: the first, up to 6 photos on it (a filled target gives its place). */
function room(
  book: Book,
  spreadId: string,
  frameId: string,
  ids: readonly string[],
) {
  const replaced = frameOf(book, spreadId, frameId)?.assetId !== undefined
  return ids.slice(
    0,
    Math.max(0, MAX_ON_SPREAD - placedOn(book, spreadId) + (replaced ? 1 : 0)),
  )
}

/** The book op of a drop, or null when it changes nothing. */
export function dropOp(book: Book, drop: Drop): BookOp | null {
  switch (drop.kind) {
    case 'frame':
    case 'page': {
      const { spreadId, frameId } = drop
      const assetIds = room(book, spreadId, frameId, drop.assetIds)
      const [only] = assetIds
      if (only === undefined) return null
      if (drop.kind === 'frame' && assetIds.length === 1) {
        const filled = frameOf(book, spreadId, frameId)?.assetId !== undefined
        return {
          type: filled ? 'replace' : 'place',
          spreadId,
          frameId,
          assetId: only,
        }
      }
      return { type: 'fillSpread', spreadId, frameId, assetIds }
    }
    case 'swap':
      return {
        type: 'swap',
        spreadIdA: drop.spreadId,
        frameIdA: drop.from,
        spreadIdB: drop.spreadId,
        frameIdB: drop.to,
      }
    case 'out':
      return { type: 'unplace', spreadId: drop.spreadId, frameId: drop.frameId }
    case 'gap':
      return drop.assetIds.length === 0
        ? null
        : {
            type: 'insertSpreadWithAssets',
            index: drop.index,
            assetIds: drop.assetIds.slice(0, MAX_ON_SPREAD),
            templates: getSavedTemplates(),
          }
    case 'full':
      return null
  }
}

/** The words after a drop of several photos, or the new spread's; none for one photo on a frame. */
function toastAfter(drop: Drop, before: Book, after: Book): string | null {
  if (drop.kind === 'full') return FULL
  if (drop.kind !== 'frame' && drop.kind !== 'page' && drop.kind !== 'gap')
    return null
  const carried = drop.assetIds.length
  const added = placedInChangedSpreads(before, after, new Set(drop.assetIds))
  if (drop.kind === 'gap') {
    if (added === 0) return null
    return newSpreadToast(pageLabel(drop.index, after.spreads.length), added)
  }
  return carried > 1 ? addedToast(added, carried) : null
}

/** A fresh history key: each drop is its own step, never merged with the last one. */
function stepKey(): string {
  return `carry:${crypto.randomUUID()}`
}

/**
 * Carries out a drop: one book op, one undo step named by the op (`Place photo`, `Replace photo`, `Fill spread`,
 * `Swap photos`, `Remove photo`, `Insert spread`), then the kit's toast when there are words to say.
 */
export function drop(target: Drop): void {
  const before = getBookStoreSnapshot().book
  const op = dropOp(before, target)
  if (op !== null) dispatchBookOp(op, stepKey())
  const after = getBookStoreSnapshot().book
  const text = toastAfter(target, before, after)
  if (text === null) return
  say(
    target.kind === 'gap'
      ? { key: 'carry', text, undo: undoBook }
      : { key: 'carry', text },
  )
}
