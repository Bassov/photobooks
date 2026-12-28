import { setThumbUrl } from '../../editor/thumbCache'
import type { SampleWidth } from '../kitSample'
import type { SampleSource } from './sampleSource'

/**
 * The host's file the sample's thumbs are made of: sharp on a tray tile, the
 * Photo panel and a frame on the page at Fit, a tenth of the 3840 px decode.
 */
export const SAMPLE_THUMB_WIDTH: SampleWidth = 640

/** Host reads in flight at once: the tray's first tiles land first. */
export const SAMPLE_THUMB_CONCURRENCY = 4

export interface WarmSampleThumbsOptions {
  /** Photo ids (`"01"`…`"91"`) in the order to read them. */
  ids: readonly string[]
  /** The sample's asset id of photo `id`. */
  assetIdOf: (id: string) => string
  /** False once the sample is no longer the open book: reads stop, nothing more lands. */
  isCurrent: () => boolean
  /** One photo's read ended (landed or failed): the making's reading counts it. */
  onRead?: () => void
}

/**
 * The sample's assets carry no file identity (nothing of the sample is
 * saved), so they have no DerivedCache key and the thumb cache never reads or
 * decodes them. Their thumbs come from the host instead: each photo's
 * `SAMPLE_THUMB_WIDTH` file, already an image the page can draw, goes into the
 * session's thumb store (no cache key: no OPFS write). A failed read leaves
 * that photo waiting; the others still land.
 */
export async function warmSampleThumbs(
  source: Pick<SampleSource, 'readPhoto'>,
  { ids, assetIdOf, isCurrent, onRead }: WarmSampleThumbsOptions,
): Promise<void> {
  let next = 0
  const lane = async (): Promise<void> => {
    for (let id = ids[next]; id !== undefined && isCurrent(); id = ids[next]) {
      next += 1
      const read = await source.readPhoto(id, SAMPLE_THUMB_WIDTH)
      const bytes = read.ok ? await read.value.arrayBuffer() : undefined
      // Asked after the last await: a book opened during the body read gets none of the sample's thumbs.
      if (read.ok && bytes !== undefined && isCurrent()) {
        setThumbUrl(assetIdOf(id), bytes, read.value.type)
      }
      onRead?.()
    }
  }
  await Promise.all(
    Array.from({ length: SAMPLE_THUMB_CONCURRENCY }, () => lane()),
  )
}
