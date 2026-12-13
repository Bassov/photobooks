import { useSyncExternalStore } from 'react'
import { createFlagStore } from './flagStore'

export type EndpaperSide = 'front' | 'back'

/** Frames selected together; always on one spread, in selection order. */
export interface FrameSelection {
  spreadId: string
  frameIds: readonly string[]
}

/** The filled frame crop mode works on, with the photo it was entered on. */
export interface CropSelection {
  readonly spreadId: string
  readonly frameId: string
  readonly assetId: string
}

/**
 * What the editor has selected: one kind at a time, so a cover with an
 * endpaper or Book settings with frames cannot be represented. Setting a kind
 * replaces the previous one. Crop mode rides on `none` (a double-click drops
 * the selection) or on `frames` holding just the crop frame; any other kind
 * ends it.
 */
export type EditorSelection =
  | { readonly kind: 'none'; readonly crop?: CropSelection }
  | {
      readonly kind: 'frames'
      readonly frames: FrameSelection
      readonly crop?: CropSelection
    }
  | { readonly kind: 'cover' }
  | { readonly kind: 'endpaper'; readonly side: EndpaperSide }
  | { readonly kind: 'book' }

export type EditorSelectionKind = EditorSelection['kind']

type Listener = () => void

function noSelection(): EditorSelection {
  return { kind: 'none' }
}

/** The crop part of the selection; undefined outside crop mode. */
export function cropOf(selection: EditorSelection): CropSelection | undefined {
  return selection.kind === 'none' || selection.kind === 'frames'
    ? selection.crop
    : undefined
}

/** Whether `frames` is exactly the crop frame (crop may stay on it). */
function holdsCropFrame(frames: FrameSelection, crop: CropSelection): boolean {
  return (
    frames.spreadId === crop.spreadId &&
    frames.frameIds.length === 1 &&
    frames.frameIds[0] === crop.frameId
  )
}

// Each set stores a new object: listeners subscribe to slices
// (`subscribeEditorSlice`, `useEditorSelection`), which skip equal values.
const store = createFlagStore<EditorSelection>(noSelection())

export const getEditorSelection = store.get

/**
 * Replaces the selection, whatever kind it held. Crop mode stays only when
 * `next` selects the crop frame alone; any other selection ends it.
 */
export function setEditorSelection(next: EditorSelection): void {
  const crop = cropOf(store.get())
  if (
    crop !== undefined &&
    next.kind === 'frames' &&
    next.crop === undefined &&
    holdsCropFrame(next.frames, crop)
  ) {
    store.set({ ...next, crop })
    return
  }
  store.set(next)
}

/**
 * Puts crop mode on `crop`, or ends it (null). A selection of just the crop
 * frame stays (also after the crop ends); any other selection is dropped.
 */
export function setCropSelection(crop: CropSelection | null): void {
  const current = store.get()
  if (crop === null) {
    if (cropOf(current) !== undefined) {
      store.set(
        current.kind === 'frames'
          ? { kind: 'frames', frames: current.frames }
          : noSelection(),
      )
    }
    return
  }
  store.set(
    current.kind === 'frames' && holdsCropFrame(current.frames, crop)
      ? { kind: 'frames', frames: current.frames, crop }
      : { kind: 'none', crop },
  )
}

/**
 * Clears the selection when its kind is one of `kinds`; another kind stays.
 * Crop mode outlives a cleared frame selection (it keeps its own frame).
 */
export function clearEditorSelection(
  kinds: readonly EditorSelectionKind[],
): void {
  const current = store.get()
  if (!kinds.includes(current.kind)) {
    return
  }
  const crop = cropOf(current)
  store.set(crop === undefined ? noSelection() : { kind: 'none', crop })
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
