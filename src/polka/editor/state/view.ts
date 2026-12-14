import { useSyncExternalStore } from 'react'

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

/** `‹ Whole book`: from a spread, the cover or an endpaper back to the whole book. */
export function back(): void {
  if (state.view !== 'book') set(WHOLE_BOOK)
}

/** @public P12: a frame of the open spread picked (null: none). */
export function pickFrame(frameId: string | null): void {
  if (state.view === 'spread' && state.pickedFrame !== frameId) {
    set({ ...state, pickedFrame: frameId })
  }
}

/** The editor is left: the next book opens on the whole book. */
export function resetView(): void {
  if (state !== WHOLE_BOOK) set(WHOLE_BOOK)
}
