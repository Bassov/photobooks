import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { getAssetCacheKey } from '../../editor/bookStore'
import { sourceFileFor } from '../../editor/thumbMissDecode'
import { HIDPI_PREVIEW_EDGE } from '../../photo/imageTiers'
import { getTierUrl, requestTier, subscribeTier } from '../../photo/tierCache'

/**
 * The long edge asked for a cover or endpaper photo (M321): the top of the tier ladder. These places are the widest
 * a photo is drawn (the endpaper sheet spans the table, the front zooms past 150 %), and there are one or two of
 * them, so one step covers every box they draw (a source narrower than it is encoded at its own size).
 */
export const SHARP_EDGE = HIDPI_PREVIEW_EDGE

const none = () => () => undefined

/** The picture at `url` decoded, else `undefined` (it does not decode). While it is held, an `<img>` given the
 *  address is complete at once (the kit `Picture` draws it still): a decoded image nobody holds may leave the
 *  browser's memory cache, and the place then shows one empty frame while it loads again (M346 on CI). */
export async function decodedImage(
  url: string,
): Promise<HTMLImageElement | undefined> {
  const img = new Image()
  img.src = url
  try {
    await img.decode()
    return img
  } catch {
    return undefined
  }
}

/**
 * A sharp picture of `assetId` (M321), once it is decoded, else `undefined`. The tier cache encodes it from the
 * DerivedCache or the photo's file; `sourceFileFor` first holds the file the way the export and the thumb-miss
 * decode reach it (the sample trip's file, a granted folder's file after a reload), so the tier has a source.
 * The address is handed out only after it decodes, and the decoded image is held while it is handed out, so the
 * place swaps its thumb for it with no empty frame.
 */
export function useSharpUrl(assetId: string | undefined): string | undefined {
  const subscribe = useCallback(
    (fn: () => void) =>
      assetId === undefined ? none() : subscribeTier(assetId, SHARP_EDGE, fn),
    [assetId],
  )
  const read = () =>
    assetId === undefined ? undefined : getTierUrl(assetId, SHARP_EDGE)
  const url = useSyncExternalStore(subscribe, read, read)
  // the decoded picture is kept with its address: holding it keeps it in the browser's memory cache
  const [ready, setReady] = useState<{ url: string; img: HTMLImageElement }>()

  useEffect(() => {
    if (assetId === undefined || url !== undefined) return
    let live = true
    void sourceFileFor(assetId)
      .catch(() => undefined)
      .then(() => {
        if (live) requestTier(assetId, SHARP_EDGE, getAssetCacheKey(assetId))
      })
    return () => {
      live = false
    }
  }, [assetId, url])

  useEffect(() => {
    if (url === undefined) return
    let live = true
    void decodedImage(url).then((img) => {
      if (live && img !== undefined) setReady({ url, img })
    })
    return () => {
      live = false
    }
  }, [url])

  return url !== undefined && ready?.url === url ? url : undefined
}
