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
 * The Masters tab: the left panel lists masters and the canvas shows one
 * parent (`null` → the first parent).
 */
export interface MastersContext {
  readonly parentId: string | null
}

/**
 * What the editor has selected: one kind at a time, so a cover with an
 * endpaper or Book settings with frames cannot be represented. Setting a kind
 * replaces the previous one. Crop mode rides on `none` (a double-click drops
 * the selection) or on `frames` holding just the crop frame; any other kind
 * ends it. The Masters tab rides on `none`, `frames` (master frames) and
 * `book` (opened from a master's page-number hint); a cover or endpaper
 * cannot be selected in Masters.
 */
export type EditorSelection =
  | {
      readonly kind: 'none'
      readonly crop?: CropSelection
      readonly masters?: MastersContext
    }
  | {
      readonly kind: 'frames'
      readonly frames: FrameSelection
      readonly crop?: CropSelection
      readonly masters?: MastersContext
    }
  | { readonly kind: 'cover' }
  | { readonly kind: 'endpaper'; readonly side: EndpaperSide }
  | { readonly kind: 'book'; readonly masters?: MastersContext }

export type EditorSelectionKind = EditorSelection['kind']

type Listener = () => void

function noSelection(): EditorSelection {
  return { kind: 'none' }
}

/** Nothing selected, with the crop and Masters context that ride on it. */
function noneWith(
  crop: CropSelection | undefined,
  masters: MastersContext | undefined,
): EditorSelection {
  return {
    kind: 'none',
    ...(crop === undefined ? {} : { crop }),
    ...(masters === undefined ? {} : { masters }),
  }
}

/** The crop part of the selection; undefined outside crop mode. */
export function cropOf(selection: EditorSelection): CropSelection | undefined {
  return selection.kind === 'none' || selection.kind === 'frames'
    ? selection.crop
    : undefined
}

/** The Masters context of the selection; undefined on the Pages tab. */
export function mastersOf(
  selection: EditorSelection,
): MastersContext | undefined {
  return selection.kind === 'cover' || selection.kind === 'endpaper'
    ? undefined
    : selection.masters
}

/** `next` in the Masters context `masters` when its kind can carry one. */
function carryMasters(
  next: EditorSelection,
  masters: MastersContext | undefined,
): EditorSelection {
  if (
    masters === undefined ||
    next.kind === 'cover' ||
    next.kind === 'endpaper' ||
    next.masters !== undefined
  ) {
    return next
  }
  return { ...next, masters }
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
 * `next` selects the crop frame alone; any other selection ends it. Frames,
 * Book settings or nothing stay in the Masters context; a cover or endpaper
 * leaves it.
 */
export function setEditorSelection(next: EditorSelection): void {
  const current = store.get()
  const crop = cropOf(current)
  const carried = carryMasters(next, mastersOf(current))
  if (
    crop !== undefined &&
    carried.kind === 'frames' &&
    carried.crop === undefined &&
    holdsCropFrame(carried.frames, crop)
  ) {
    store.set({ ...carried, crop })
    return
  }
  store.set(carried)
}

/**
 * Puts crop mode on `crop`, or ends it (null). A selection of just the crop
 * frame stays (also after the crop ends); any other selection is dropped.
 */
export function setCropSelection(crop: CropSelection | null): void {
  const current = store.get()
  const masters = mastersOf(current)
  if (crop === null) {
    if (cropOf(current) !== undefined) {
      store.set(
        current.kind === 'frames'
          ? carryMasters({ kind: 'frames', frames: current.frames }, masters)
          : noneWith(undefined, masters),
      )
    }
    return
  }
  store.set(
    current.kind === 'frames' && holdsCropFrame(current.frames, crop)
      ? carryMasters({ kind: 'frames', frames: current.frames, crop }, masters)
      : noneWith(crop, masters),
  )
}

/**
 * Clears the selection when its kind is one of `kinds`; another kind stays.
 * Crop mode outlives a cleared frame selection (it keeps its own frame), and
 * the Masters context stays.
 */
export function clearEditorSelection(
  kinds: readonly EditorSelectionKind[],
): void {
  const current = store.get()
  if (!kinds.includes(current.kind)) {
    return
  }
  store.set(noneWith(cropOf(current), mastersOf(current)))
}

/**
 * Enters the Masters context (or picks another parent in it), or leaves it
 * (null). A frame, crop or Book settings belongs to the canvas it was picked
 * on, so any change drops the selection; re-picking the shown parent does too
 * but keeps the context object (tab listeners stay quiet).
 */
export function setMastersContext(next: MastersContext | null): void {
  const current = store.get()
  const was = mastersOf(current)
  if (next === null) {
    if (was !== undefined) {
      store.set(noSelection())
    }
    return
  }
  const kept = was?.parentId === next.parentId ? was : next
  if (
    current.kind === 'none' &&
    current.crop === undefined &&
    current.masters === kept
  ) {
    return
  }
  store.set(noneWith(undefined, kept))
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
