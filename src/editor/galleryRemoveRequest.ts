import { getPlacementCountSnapshot, removeAssetFromGallery } from './bookStore'
import { createFlagStore } from './flagStore'
import { getSelectedAssetId, setSelectedAssetId } from './gallerySelection'
import { setEditorStatus } from './editorStatus'

/** Every request / confirm notifies, even with an unchanged id. */
const pending = createFlagStore<string | null>(null, () => false)

export const getPendingGalleryRemoveId = pending.get
export const subscribePendingGalleryRemove = pending.subscribe

export function cancelGalleryRemove(): void {
  if (pending.get() !== null) {
    pending.set(null)
  }
}

function removeNow(assetId: string, name: string): void {
  if (getSelectedAssetId() === assetId) {
    setSelectedAssetId(null)
  }
  removeAssetFromGallery(assetId)
  setEditorStatus(`${name} removed from the gallery — the file stays on disk`)
}

/** Remove now when unplaced; otherwise ask first (placed frames will empty). */
export function requestGalleryRemove(assetId: string, name: string): void {
  if (getPlacementCountSnapshot(assetId) > 0) {
    pending.set(assetId)
    return
  }
  removeNow(assetId, name)
}

export function confirmGalleryRemove(name: string): void {
  const assetId = pending.get()
  pending.set(null)
  if (assetId !== null) {
    removeNow(assetId, name)
  }
}
