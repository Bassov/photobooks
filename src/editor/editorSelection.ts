import { useSyncExternalStore } from 'react'
import { createFlagStore } from './flagStore'

export type EndpaperSide = 'front' | 'back'

/** Frames selected together; always on one spread, in selection order. */
export interface FrameSelection {
  spreadId: string
  frameIds: readonly string[]
}

/**
 * What the editor has selected: one kind at a time, so a cover with an
 * endpaper or Book settings with frames cannot be represented. Setting a kind
 * replaces the previous one.
 */
export type EditorSelection =
  | { readonly kind: 'none' }
  | { readonly kind: 'frames'; readonly frames: FrameSelection }
  | { readonly kind: 'cover' }
  | { readonly kind: 'endpaper'; readonly side: EndpaperSide }
  | { readonly kind: 'book' }

export type EditorSelectionKind = EditorSelection['kind']

type Listener = () => void

const NO_SELECTION: EditorSelection = { kind: 'none' }

function sameSelection(a: EditorSelection, b: EditorSelection): boolean {
  if (a.kind === 'endpaper' && b.kind === 'endpaper') {
    return a.side === b.side
  }
  if (a.kind === 'frames' && b.kind === 'frames') {
    return a.frames === b.frames
  }
  return a.kind === b.kind
}

const store = createFlagStore<EditorSelection>(NO_SELECTION, sameSelection)

export const getEditorSelection = store.get

/** Replaces the selection (an equal one is a no-op). */
export const setEditorSelection = store.set

/** Clears the selection when its kind is one of `kinds`; another kind stays. */
export function clearEditorSelection(
  kinds: readonly EditorSelectionKind[],
): void {
  if (kinds.includes(store.get().kind)) {
    store.set(NO_SELECTION)
  }
}

/** Calls `listener` only when `select` of the selection changes (Object.is). */
export function subscribeEditorSlice(
  select: (selection: EditorSelection) => unknown,
  listener: Listener,
): () => void {
  let current = select(store.get())
  return store.subscribe(() => {
    const next = select(store.get())
    if (Object.is(next, current)) {
      return
    }
    current = next
    listener()
  })
}

/**
 * The slice `select` picks; re-renders only when it changes. `select` must
 * return a primitive or an object held by the selection (stable per state).
 */
export function useEditorSelection<T>(
  select: (selection: EditorSelection) => T,
): T {
  const read = (): T => select(store.get())
  return useSyncExternalStore(store.subscribe, read, read)
}
