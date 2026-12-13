import { findBookFrame } from '../core'
import { getBookStoreSnapshot, subscribeBookStore } from './bookStore'
import {
  cropOf,
  getEditorSelection,
  setCropSelection,
  subscribeEditorSlice,
  type CropSelection,
} from './editorSelection'

export interface CropTarget {
  spreadId: string
  frameId: string
}

/**
 * Crop mode is a view over `editorSelection`: the crop rides on no selection
 * or on its own frame selected alone, so a cover, an endpaper, Book settings
 * or another frame selected ends it.
 */
function findAssetId(spreadId: string, frameId: string): string | undefined {
  return findBookFrame(getBookStoreSnapshot().book, spreadId, frameId)?.assetId
}

export function getCropTarget(): CropTarget | null {
  return cropOf(getEditorSelection()) ?? null
}

/** Stable per-frame key (`spreadId/frameId`) or `''` outside crop mode. */
export function getCropTargetKey(): string {
  const current = getCropTarget()
  return current === null ? '' : `${current.spreadId}/${current.frameId}`
}

export function subscribeCropMode(listener: () => void): () => void {
  return subscribeEditorSlice(cropOf, listener)
}

function sameCrop(a: CropSelection | undefined, b: CropSelection): boolean {
  return (
    a?.spreadId === b.spreadId &&
    a.frameId === b.frameId &&
    a.assetId === b.assetId
  )
}

/**
 * Enter crop mode on a filled frame; no-op for empty / unknown frames. A
 * selection of just that frame stays; any other selection is dropped.
 */
export function enterCropMode(spreadId: string, frameId: string): void {
  const assetId = findAssetId(spreadId, frameId)
  if (assetId === undefined) {
    return
  }
  const crop = { spreadId, frameId, assetId }
  if (sameCrop(cropOf(getEditorSelection()), crop)) {
    return
  }
  setCropSelection(crop)
}

/** Leave crop mode; the crop frame stays selected when it was. */
export function exitCropMode(): void {
  setCropSelection(null)
}

subscribeBookStore(() => {
  const current = cropOf(getEditorSelection())
  if (
    current !== undefined &&
    findAssetId(current.spreadId, current.frameId) !== current.assetId
  ) {
    exitCropMode()
  }
})
