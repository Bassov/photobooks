import type { Asset } from '../../core'
import {
  getRegisteredAssetSource,
  openSessionOnlyBook,
} from '../../editor/projectSession'
import { fileName, PHOTOS } from '../kitSample'
import {
  createSampleSource,
  type SampleReadFailureCode,
  type SampleSourceOptions,
} from './sampleSource'
import { warmSampleThumbs } from './sampleThumbs'

export const SAMPLE_TITLE = 'Thailand, summer 2026'
/** The kit's 28 × 21 cm. */
export const SAMPLE_TRIM = { widthMm: 280, heightMm: 210 } as const
/** The asset-source root the sample's photos live under (this tab only). */
export const SAMPLE_ROOT_ID = 'kit-sample'
/** The kit's first photograph (ids run `"01"`…`"91"`): its smallest file is the reachability gate. */
const GATE_PHOTO = '01'

export type OpenSampleBookResult =
  { ok: true } | { ok: false; code: SampleReadFailureCode | 'book-open' }

/** The book's asset id of the kit's photo `id`. */
const sampleAssetId = (id: string): string => `sample-${id}`

/** The sample's asset records in the kit's order: identity is the path only. */
function sampleAssets(): (readonly [string, Asset])[] {
  return PHOTOS.map((photo) => [
    sampleAssetId(photo.id),
    {
      sourceRootId: SAMPLE_ROOT_ID,
      relativePath: fileName(photo.id),
      widthPx: photo.w,
      heightPx: photo.h,
      mime: 'image/webp',
    },
  ])
}

/**
 * Open the kit's sample trip as a book with no library (Designer Spec
 * rd-prod-w1 §9). The first photo's smallest file is read first: a host that
 * is down, missing or slow fails here and the surface stays. Nothing is saved.
 */
export async function openSampleBook(
  options: SampleSourceOptions = {},
): Promise<OpenSampleBookResult> {
  const source = createSampleSource(options)
  const gate = await source.readPhoto(GATE_PHOTO, 160)
  if (!gate.ok) {
    return gate
  }
  const opened = openSessionOnlyBook({
    title: SAMPLE_TITLE,
    trim: SAMPLE_TRIM,
    assets: sampleAssets(),
    rootId: SAMPLE_ROOT_ID,
    source,
  })
  // No identity, no DerivedCache key: the thumbs come from the host (M288).
  // A book that did not open never registered `source`: nothing is read.
  void warmSampleThumbs(source, {
    ids: PHOTOS.map((photo) => photo.id),
    assetIdOf: sampleAssetId,
    isCurrent: () => getRegisteredAssetSource(SAMPLE_ROOT_ID) === source,
  })
  return opened
}
