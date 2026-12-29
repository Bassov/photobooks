import { useSyncExternalStore } from 'react'
import { getSpreadIdsSnapshot } from '../../../editor/bookStore'

/** What the table shows: the whole book, one spread, the cover or an endpaper (Spec rd-prod-w2 §4, w5). */
export type EditorView = 'book' | 'spread' | 'cover' | 'endpaper'
/** @public An endpaper: inside the front or the back cover. */
export type EndpaperSide = 'front' | 'back'

export interface ViewState {
  view: EditorView
  /** The open spread (view `spread`), else null. */
  spreadId: string | null
  /** The open endpaper (view `endpaper`), else null. */
  endpaper: EndpaperSide | null
  /** The frame picked on the open spread, else null. */
  pickedFrame: string | null
}

const WHOLE_BOOK: ViewState = {
  view: 'book',
  spreadId: null,
  endpaper: null,
  pickedFrame: null,
}

let state: ViewState = WHOLE_BOOK
const listeners = new Set<() => void>()
/** The open spread's place among the spreads as it was opened. */
let openedAt = 0

function set(next: ViewState): void {
  state = next
  for (const fn of listeners) fn()
}

/** @public outside React (keys, P11b's plan). */
export function getView(): ViewState {
  return state
}

/** @public outside React (keys, P11b's plan). */
export function subscribeView(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function useView(): ViewState {
  return useSyncExternalStore(subscribeView, getView, getView)
}

/** @public P11b, P12: one spread on the table. */
export function open(spreadId: string): void {
  openedAt = Math.max(0, getSpreadIdsSnapshot().indexOf(spreadId))
  set({ ...WHOLE_BOOK, view: 'spread', spreadId })
}

/** @public P34a: the cover on the table. */
export function openCover(): void {
  set({ ...WHOLE_BOOK, view: 'cover' })
}

/** @public P36a: an endpaper on the table. */
export function openEndpaper(side: EndpaperSide): void {
  set({ ...WHOLE_BOOK, view: 'endpaper', endpaper: side })
}

/** The cell the whole book was last left for: the cover, an endpaper, or a spread with its place among the spreads
 *  when it was opened (the place stands in for it once it is gone, e.g. taken away by Undo). */
export type LeftAt =
  | { kind: 'cover' }
  | { kind: 'endpaper'; side: EndpaperSide }
  | { kind: 'spread'; spreadId: string; index: number }

/** What the next whole book focuses as it mounts (`back`); null on a book opened anew. Not part of the view's
 *  state: no listener cares, the whole book reads it once as it mounts. */
let leftAt: LeftAt | null = null

/** @public P11b: the cell to give the focus to as the whole book mounts, else null. */
export function getLeftAt(): LeftAt | null {
  return leftAt
}

/** The cell to focus among the book's spreads `ids` now: the spread by its id, else the one in its place (the last
 *  one past the end); the cover or an endpaper by name; undefined on a book opened anew or with no spread left. */
export function focusOf(
  at: LeftAt | null,
  ids: readonly string[],
): number | 'cover' | EndpaperSide | undefined {
  if (at === null) return undefined
  if (at.kind === 'cover') return 'cover'
  if (at.kind === 'endpaper') return at.side
  const i = ids.indexOf(at.spreadId)
  if (i >= 0) return i
  return ids.length === 0 ? undefined : Math.min(at.index, ids.length - 1)
}

/** The cell of a view off the whole book: the cover, its endpaper, else its spread (where it stands now, else where
 *  it stood as it was opened). */
function leftFrom(view: ViewState): LeftAt {
  if (view.view === 'cover') return { kind: 'cover' }
  if (view.endpaper !== null) return { kind: 'endpaper', side: view.endpaper }
  const spreadId = view.spreadId ?? ''
  const index = getSpreadIdsSnapshot().indexOf(spreadId)
  return { kind: 'spread', spreadId, index: index < 0 ? openedAt : index }
}

/** `‹ Whole book` and Esc: from a spread, the cover or an endpaper back to the whole book, which focuses that cell
 *  (the last one looked at, not the first opened). */
export function back(): void {
  if (state.view === 'book') return
  leftAt = leftFrom(state)
  set(WHOLE_BOOK)
}

/** @public P12: a frame of the open spread picked (null: none). */
export function pickFrame(frameId: string | null): void {
  if (state.view === 'spread' && state.pickedFrame !== frameId) {
    set({ ...state, pickedFrame: frameId })
  }
}

/** The editor is left: the next book opens on the whole book, at its cover. */
export function resetView(): void {
  leftAt = null
  if (state !== WHOLE_BOOK) set(WHOLE_BOOK)
}
