import { useEffect, useSyncExternalStore } from 'react'
import {
  getSinglePageSide,
  getSpreadPageCount,
  pageLabel,
  type ResolvedSpread,
} from '../../../core'
import {
  getAssetCacheKey,
  getSpreadIdsSnapshot,
  getSpreadPaintSnapshot,
  subscribeBookStore,
  subscribeSpread,
} from '../../../editor/bookStore'
import { holdDisplayTiers } from '../../../editor/holdDisplayTiers'
import {
  getProblemRevisionSnapshot,
  missingAssetChecker,
} from '../../../editor/relink/hatch'
import { subscribeRelink } from '../../../editor/relink/statusStore'
import {
  assetIdsOnSpread,
  desiredTiersForItems,
  positiveDevicePixelRatio,
  resolveSpreadPreviewUrl,
  subscribeAssetIds,
  thumbSnapshotFor,
  tierDisplayKeyFor,
  tierNumberFromKey,
} from '../../../editor/spreadPreviewKeys'
import {
  getThumbUrl,
  isThumbAbsent,
  subscribeThumb,
  warmThumb,
} from '../../../editor/thumbCache'
import {
  getTierDisplaySnapshot,
  subscribeTierDisplay,
} from '../../../editor/tierDisplay'
import { setSpreadVisibleAssetIds } from '../../../photo/assetPool'
import { selectImageTier } from '../../../photo/imageTiers'
import { THUMB_MAX_EDGE } from '../../../photo/photoEdges'

/**
 * The sharp tier a picture drawn `cssPx` long at `dpr` needs, or 0 when the 320 px thumb already covers it: a small
 * cell of the whole book draws its thumb and asks for no 1280 px picture (no encode, no storage write or read).
 */
export function tierPastThumb(cssPx: number, dpr: number): number {
  return cssPx * dpr <= THUMB_MAX_EDGE ? 0 : selectImageTier(cssPx, dpr)
}

/**
 * The sharp tiers a cell holds: a photo whose thumb is there keeps only what its thumb does not cover (`pastThumb`,
 * 0 for none); one with no thumb known (none in memory, none stored) holds its covering tier (`covering`),
 * so the cell, and a surface that shows the same photo first (the Preview's cover), draw it before the thumb comes.
 */
export function sharpTiersPastThumb(
  covering: ReadonlyMap<string, number>,
  pastThumb: ReadonlyMap<string, number>,
  hasThumb: (assetId: string) => boolean,
): Map<string, number> {
  const sharp = new Map<string, number>()
  for (const [assetId, tier] of covering) {
    const need = hasThumb(assetId) ? (pastThumb.get(assetId) ?? tier) : tier
    if (need > 0) sharp.set(assetId, need)
  }
  return sharp
}

/** A single page's side of the fold; `undefined` for a pair. */
export type PaperSide = 'left' | 'right' | undefined

export interface PaperState {
  resolved: ResolvedSpread
  /** Paper px per book mm: the spread's width (a pair's) over its pair of pages. */
  pxPerMm: number
  side: PaperSide
  /** `1`, `2–3`, `110`: the kit's `PaperBox` `pages`. */
  pages: string
  previewUrlFor: (assetId: string) => string | undefined
  tierFor: (assetId: string) => number | undefined
  isMissingAsset: (assetId: string) => boolean
}

/**
 * A single page stands on its side of the fold (page 1 right, the last page
 * left; rd-prod-w2-1 §6); the only spread of a one-spread book is page 1.
 */
export function sideOf(index: number, count: number): PaperSide {
  if (index < 0) {
    return undefined
  }
  const side = getSinglePageSide(index, count)
  if (side !== null) {
    return side
  }
  return getSpreadPageCount(index, count) === 1 ? 'right' : undefined
}

/**
 * One spread of the book store as the paper draws it: the engine's snapshot
 * (`subscribeSpread`), the picture tiers shown (`tierDisplay`) over the
 * thumbs (`thumbCache`), the files gone (relink), and its pages. `widthPx`
 * is a pair's width: a single page is half of it.
 */
export function usePaper(
  spreadId: string,
  widthPx: number,
): PaperState | undefined {
  const snapshot = useSyncExternalStore(
    (listener) => subscribeSpread(spreadId, listener),
    () => getSpreadPaintSnapshot(spreadId),
  )
  const spreadIds = useSyncExternalStore(
    subscribeBookStore,
    getSpreadIdsSnapshot,
  )
  const assetIds =
    snapshot === undefined ? [] : assetIdsOnSpread(snapshot.resolved.items)
  // Per-spread keys: a tier or thumb of another spread re-renders nothing here.
  const tierKey = useSyncExternalStore(subscribeTierDisplay, () =>
    tierDisplayKeyFor(assetIds, getTierDisplaySnapshot().urls),
  )
  const thumbKey = useSyncExternalStore(
    (listener) => subscribeAssetIds(assetIds, subscribeThumb, listener),
    () => thumbSnapshotFor(assetIds, getThumbUrl),
  )
  // the photos with no thumb known (none in memory, none stored): they hold their covering tier. It changes only
  // when a thumb comes or a read finds none stored, not when a URL is made again or a stored thumb is read in.
  const absentKey = useSyncExternalStore(
    (listener) => subscribeAssetIds(assetIds, subscribeThumb, listener),
    () =>
      assetIds
        .filter((assetId) => isThumbAbsent(assetId, getAssetCacheKey(assetId)))
        .join('\n'),
  )
  const relinkRevision = useSyncExternalStore(
    subscribeRelink,
    getProblemRevisionSnapshot,
  )
  const index = spreadIds.indexOf(spreadId)
  const side = sideOf(index, spreadIds.length)
  const pxPerMm =
    snapshot === undefined
      ? 0
      : widthPx /
        (snapshot.resolved.spreadWidthMm * (side === undefined ? 1 : 2))

  useEffect(() => {
    // No spread: the last one's release (below) already let its tiers go.
    if (snapshot === undefined) {
      return
    }
    const items = snapshot.resolved.items
    const onSpread = assetIdsOnSpread(items)
    setSpreadVisibleAssetIds(spreadId, onSpread)
    // the thumb first: a hot one is only touched, else it is read from the DerivedCache; a miss is not decoded here
    // (the tray's lanes make it), so a book edit redraws its cells without a decode per photo
    for (const assetId of onSpread) {
      warmThumb(assetId, getAssetCacheKey(assetId))
    }
    const dpr = positiveDevicePixelRatio()
    const release = holdDisplayTiers(
      spreadId,
      sharpTiersPastThumb(
        desiredTiersForItems(items, 1, dpr, pxPerMm, selectImageTier),
        desiredTiersForItems(items, 1, dpr, pxPerMm, tierPastThumb),
        // read after the warm: a thumb only stored, or one being read in, already covers the cell
        (assetId) => !isThumbAbsent(assetId, getAssetCacheKey(assetId)),
      ),
    )
    return () => {
      release()
      setSpreadVisibleAssetIds(spreadId, [])
    }
  }, [snapshot, spreadId, pxPerMm, absentKey])

  // a master (wave 4) has a snapshot but no place among the spreads: a pair with no pages
  if (snapshot === undefined) {
    return undefined
  }
  return {
    resolved: snapshot.resolved,
    pxPerMm,
    side,
    pages: index < 0 ? '' : pageLabel(index, spreadIds.length),
    previewUrlFor: (assetId) =>
      resolveSpreadPreviewUrl(
        assetId,
        tierKey,
        thumbKey,
        snapshot.previewUrlFor(assetId),
      ),
    tierFor: (assetId) => tierNumberFromKey(tierKey, assetId),
    isMissingAsset: missingAssetChecker(relinkRevision),
  }
}
