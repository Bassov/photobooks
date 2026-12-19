import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { tryCacheKeyFromAsset } from '../../assets/cacheKey'
import type { Book } from '../../core'
import { getAssetCacheKey } from '../../editor/bookStore'
import {
  ensureThumb,
  getThumbUrl,
  subscribeThumb,
} from '../../editor/thumbCache'
import { useCachedCoverUrl } from '../../editor/useCachedCoverUrl'
import { useSharpUrl } from './useSharpUrl'

const none = () => () => undefined

/**
 * The address of a cover or endpaper photo: a sharp tier wide enough for the place once it is decoded (M321,
 * `useSharpUrl`); until then the sharpest image the DerivedCache holds for its file (the shelf's tile reads the
 * same), else the tray's thumb of it (M309). The DerivedCache is read once per file and misses while a dropped
 * photo's bytes are still on their way (or for good when the session never encoded them), so the thumb — asked for
 * here as a tray tile asks, and drawn the moment it lands — keeps the picture from waiting on the sharp one.
 */
export function usePhotoUrl(
  book: Book,
  assetId: string | undefined,
): string | undefined {
  const asset = assetId === undefined ? undefined : book.assets[assetId]
  const cached = useCachedCoverUrl(
    asset === undefined ? undefined : tryCacheKeyFromAsset(asset),
  )
  const subscribe = useCallback(
    (fn: () => void) =>
      assetId === undefined ? none() : subscribeThumb(assetId, fn),
    [assetId],
  )
  const read = () => (assetId === undefined ? undefined : getThumbUrl(assetId))
  const thumb = useSyncExternalStore(subscribe, read, read)
  useEffect(() => {
    if (assetId !== undefined) ensureThumb(assetId, getAssetCacheKey(assetId))
  }, [assetId])
  const sharp = useSharpUrl(assetId)
  return sharp ?? cached ?? thumb
}
