import { findBookFrame } from '../core'
import { getBookStoreSnapshot, subscribeBookStore } from './bookStore'
import { createFlagStore } from './flagStore'

export interface CropTarget {
  spreadId: string
  frameId: string
}

type Target = (CropTarget & { assetId: string }) | null

const target = createFlagStore<Target>(
  null,
  (a, b) =>
    a?.spreadId === b?.spreadId &&
    a?.frameId === b?.frameId &&
    a?.assetId === b?.assetId,
)

function findAssetId(spreadId: string, frameId: string): string | undefined {
  return findBookFrame(getBookStoreSnapshot().book, spreadId, frameId)?.assetId
}

export function getCropTarget(): CropTarget | null {
  return target.get()
}

/** Stable per-frame key (`spreadId/frameId`) or `''` outside crop mode. */
export function getCropTargetKey(): string {
  const current = target.get()
  return current === null ? '' : `${current.spreadId}/${current.frameId}`
}

export function subscribeCropMode(listener: () => void): () => void {
  return target.subscribe(listener)
}

/** Enter crop mode on a filled frame; no-op for empty / unknown frames. */
export function enterCropMode(spreadId: string, frameId: string): void {
  const assetId = findAssetId(spreadId, frameId)
  if (assetId === undefined) {
    return
  }
  target.set({ spreadId, frameId, assetId })
}

export function exitCropMode(): void {
  target.set(null)
}

subscribeBookStore(() => {
  const current = target.get()
  if (
    current !== null &&
    findAssetId(current.spreadId, current.frameId) !== current.assetId
  ) {
    exitCropMode()
  }
})
