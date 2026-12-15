import { useEffect, useSyncExternalStore } from 'react'
import { getSpreadPaintSnapshot, subscribeSpread } from '../../editor/bookStore'
import { holdDisplayTiers } from '../../editor/holdDisplayTiers'
import {
  assetIdsOnSpread,
  desiredTiersForItems,
  positiveDevicePixelRatio,
  resolveSpreadPreviewUrl,
  subscribeAssetIds,
  thumbSnapshotFor,
  tierDisplayKeyFor,
  tierNumberFromKey,
} from '../../editor/spreadPreviewKeys'
import { getThumbUrl, subscribeThumb } from '../../editor/thumbCache'
import {
  getTierDisplaySnapshot,
  subscribeTierDisplay,
} from '../../editor/tierDisplay'
import { selectImageTier } from '../../photo/imageTiers'
import { SpreadView } from '../../render/SpreadView'
import type { Book as CoreBook } from '../../core'
import { PageFace } from '../../site/SiteSlide'

/**
 * One spread of the book store as it prints (`SpreadView chrome="none"`), `width` px for a pair, with the editor's
 * own pictures: the tier shown, else the thumb. Its tiers are held under `hold`, apart from the editor's.
 */
function PreviewSpread({
  spreadId,
  width,
  trimWidthMm,
  hold,
}: {
  spreadId: string
  width: number
  trimWidthMm: number
  hold: string
}) {
  const snapshot = useSyncExternalStore(
    (listener) => subscribeSpread(spreadId, listener),
    () => getSpreadPaintSnapshot(spreadId),
  )
  const assetIds =
    snapshot === undefined ? [] : assetIdsOnSpread(snapshot.resolved.items)
  const tierKey = useSyncExternalStore(subscribeTierDisplay, () =>
    tierDisplayKeyFor(assetIds, getTierDisplaySnapshot().urls),
  )
  const thumbKey = useSyncExternalStore(
    (listener) => subscribeAssetIds(assetIds, subscribeThumb, listener),
    () => thumbSnapshotFor(assetIds, getThumbUrl),
  )
  const pxPerMm = width / (2 * trimWidthMm)
  useEffect(() => {
    if (snapshot === undefined) return
    return holdDisplayTiers(
      hold,
      desiredTiersForItems(
        snapshot.resolved.items,
        1,
        positiveDevicePixelRatio(),
        pxPerMm,
        selectImageTier,
      ),
    )
  }, [snapshot, hold, pxPerMm])
  if (snapshot === undefined) return null
  return (
    <SpreadView
      spreadId={spreadId}
      resolved={snapshot.resolved}
      previewUrlFor={(assetId) =>
        resolveSpreadPreviewUrl(
          assetId,
          tierKey,
          thumbKey,
          snapshot.previewUrlFor(assetId),
        )
      }
      tierFor={(assetId) => tierNumberFromKey(tierKey, assetId)}
      pxPerMm={pxPerMm}
      lowDpiBadge={false}
      chrome="none"
    />
  )
}

/**
 * Page `side` of spread `spread` as the site's `PageFace` draws it, `res` px wide; the page is the editor's spread
 * (`PreviewSpread`), its tiers held per page.
 */
export function PreviewPage({
  book,
  spread,
  side,
  res,
}: {
  book: CoreBook
  spread: number
  side: 'left' | 'right'
  res: number
}) {
  const { widthMm } = book.settings.trim
  const hold = `polka-preview:${book.spreads[spread]?.id ?? ''}:${side}`
  return (
    <PageFace
      book={book}
      images={{}}
      spread={spread}
      side={side}
      pw={res}
      renderSlide={(slide, w) => {
        const id = book.spreads[slide - 1]?.id
        return id === undefined ? null : (
          <PreviewSpread
            spreadId={id}
            width={w}
            trimWidthMm={widthMm}
            hold={hold}
          />
        )
      }}
    />
  )
}
