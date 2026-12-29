import type { Asset } from '../../core'
import { setAssetSessionMeta } from '../../editor/bookStore'
import {
  getRegisteredAssetSource,
  openSessionOnlyBook,
} from '../../editor/projectSession'
import {
  beginMaking,
  clearMaking,
  enterMakingSorting,
  getMakingSnapshot,
  reportMakingRead,
  subscribeMaking,
} from '../../editor/session/makingStore'
import { fileName, PHOTOS } from '../kitSample'
import { placeMadeBook } from './placeMadeBook'
import {
  createSampleSource,
  type SampleReadFailureCode,
  type SampleSource,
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

/** The sample's asset records in the kit's order: identity is the path; the kit's description is the title. */
function sampleAssets(): (readonly [string, Asset])[] {
  return PHOTOS.map((photo) => [
    sampleAssetId(photo.id),
    {
      sourceRootId: SAMPLE_ROOT_ID,
      relativePath: fileName(photo.id),
      widthPx: photo.w,
      heightPx: photo.h,
      mime: 'image/webp',
      meta: { title: photo.alt },
    },
  ])
}

/** Each photo's file name (`03.webp`) for the tray and the making's name order, as a folder's photos get theirs. */
function nameSamplePhotos(): void {
  for (const photo of PHOTOS) {
    setAssetSessionMeta(sampleAssetId(photo.id), {
      name: fileName(photo.id),
      correctedWidth: photo.w,
      correctedHeight: photo.h,
      orientation: 1,
      aspect: photo.w / photo.h,
    })
  }
}

/** Resolves once `Skip` is pressed on the making; `stop` lets go of the making store. */
function whenSkipped(): { skipped: Promise<void>; stop: () => void } {
  let stop = (): void => undefined
  const skipped = new Promise<void>((resolve) => {
    stop = subscribeMaking(() => {
      if (getMakingSnapshot()?.skipped === true) resolve()
    })
  })
  return { skipped, stop }
}

/**
 * The making of the sample (Spec rd-prod-w2 §11; it demonstrates a finished
 * book, so it is the one book the app lays out: a folder's book starts
 * empty): reading is the host's thumbs landing, then the sort and the fill.
 * Its photos are in the book from the start, so `Skip` places them at once
 * and their thumbs go on landing. A sample left before its
 * reading ends places nothing; its making is forgotten unless another making
 * took its place.
 */
async function makeSampleBook(source: SampleSource): Promise<void> {
  const total = PHOTOS.length
  const isCurrent = () => getRegisteredAssetSource(SAMPLE_ROOT_ID) === source
  let read = 0
  beginMaking(total)
  const skip = whenSkipped()
  // No identity, no DerivedCache key: the thumbs come from the host (M288).
  const warmed = warmSampleThumbs(source, {
    ids: PHOTOS.map((photo) => photo.id),
    assetIdOf: sampleAssetId,
    isCurrent,
    onRead: () => {
      if (!isCurrent()) return
      read += 1
      reportMakingRead(read, total)
    },
  })
  try {
    await Promise.race([warmed, skip.skipped])
  } finally {
    skip.stop()
  }
  if (!isCurrent()) {
    // still the sample's reading (a folder's making would have begun afresh)
    const now = getMakingSnapshot()
    if (now?.phase === 'reading' && now.read === read && now.total === total)
      clearMaking()
    return
  }
  enterMakingSorting()
  placeMadeBook()
}

/**
 * Open the kit's sample trip as a book with no library (Designer Spec
 * rd-prod-w1 §9) and make it: read, sorted and laid out. The first photo's
 * smallest file is read first: a host that is down, missing or slow fails here
 * and the surface stays. Nothing is saved.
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
  // A book that did not open never registered `source`: nothing is read.
  if (opened.ok) {
    nameSamplePhotos()
    void makeSampleBook(source)
  }
  return opened
}
