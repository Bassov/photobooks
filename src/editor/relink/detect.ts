import type { Asset } from '../../core'
import { getAssetSource } from '../../photo/assetSources'
import { getBookStoreSnapshot } from '../bookStore'
import {
  photoFolderCheckRunning,
  withheldPhotoRootId,
} from '../photoRootSession'
import {
  dropRelinkStatuses,
  replaceRelinkStatuses,
  setRelinkDialogOpen,
  type RelinkStatus,
} from './statusStore'

/** A gallery photo with durable identity, no live session File, and not in a folder Chrome withholds. */
export function isMissingAsset(
  asset: Asset | undefined,
  assetId: string,
  withheld: string | null,
): boolean {
  if (asset === undefined) {
    return false
  }
  const hasIdentity =
    asset.contentHash !== undefined ||
    asset.relativePath !== undefined ||
    asset.sourceRootId !== undefined
  if (!hasIdentity) {
    return false
  }
  if (getAssetSource(assetId) !== undefined) {
    return false
  }
  // with no withheld folder (null) no photo's root (a string or none) is it
  return asset.sourceRootId !== withheld
}

/**
 * Mark only the photos whose File just attached: each one that is no longer missing loses its mark.
 * A file attaching costs that file's photo, not a walk of the whole gallery (relink-detect-linear). The caller
 * (`syncRelinkAutoDetect`) calls it only out of an import, like the full detect.
 */
export function detectAttachedAssets(assetIds: ReadonlySet<string>): void {
  const assets = getBookStoreSnapshot().book.assets
  const withheld = withheldPhotoRootId()
  const found: string[] = []
  for (const assetId of assetIds) {
    if (!isMissingAsset(assets[assetId], assetId, withheld)) {
      found.push(assetId)
    }
  }
  dropRelinkStatuses(found)
}

/**
 * Mark gallery assets that have durable identity but no live session File as
 * `missing`. Clears prior statuses first. Opens the dialog when any problem
 * remains (unless `openDialog` is false).
 */
export function detectMissingAssets(options?: { openDialog?: boolean }): {
  missing: number
} {
  const openDialog = options?.openDialog !== false
  const store = getBookStoreSnapshot()
  // Mid-import gallery/hash updates race AssetSource registration; do not
  // wipe statuses or paint false hatches until import settles.
  if (store.importRunning) {
    return { missing: 0 }
  }
  const next = new Map<string, RelinkStatus>()
  // the folder check has not ended: a photo with no file yet is not known yet, and an earlier mark goes
  if (photoFolderCheckRunning()) {
    replaceRelinkStatuses(next)
    return { missing: 0 }
  }
  const book = store.book
  // a folder Chrome asks again for: its photos wait for `Allow access`, they are not missing
  const withheld = withheldPhotoRootId()

  for (const assetId of book.gallery) {
    if (isMissingAsset(book.assets[assetId], assetId, withheld)) {
      next.set(assetId, 'missing')
    }
  }

  replaceRelinkStatuses(next)
  const missing = next.size
  if (openDialog && missing > 0) {
    setRelinkDialogOpen(true)
  }
  return { missing }
}
