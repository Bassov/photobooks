import {
  applyBookOp,
  overrideParentFrame,
  removeSpread,
  type Book,
  type BookOp,
  type Frame,
} from '../core'
import {
  makePainterFixture,
  PAINTER_ASSET_IDS,
} from '../core/testing/painterFixture'
import { resetBookStore } from '../editor/bookStore'
import { seedPrintProfilesFromQuery } from '../editor/printProfilesStore'
import { seedSiteSettingsFromQuery } from '../editor/siteSettingsStore'
import { retainAssetSource } from '../photo/assetSources'
import { painterSourceFile } from './painterSourceFile'

/** The first `count` spreads override the Master A logo with a local copy. */
function withLogoOverrides(book: Book, count: number): Book {
  return book.spreads
    .slice(0, count)
    .reduce(
      (next, spread) =>
        overrideParentFrame(next, spread.id, 'painter-parent-logo'),
      book,
    )
}

/** Every painter asset records a `px` × 3/4 `px` source, so print profiles flag low-res photos. */
function withPixelSize(book: Book, px: number): Book {
  if (!(px > 0)) {
    return book
  }
  const assets = { ...book.assets }
  for (const assetId of PAINTER_ASSET_IDS) {
    assets[assetId] = {
      ...assets[assetId],
      widthPx: px,
      heightPx: Math.round((px * 3) / 4),
    }
  }
  return { ...book, assets }
}

/** Only the first `count` spreads (booklet-imposition: short books); none or all → unchanged. */
function withSpreadCount(book: Book, count: number): Book {
  if (!(count > 0)) {
    return book
  }
  return book.spreads
    .slice(count)
    .reduce((next, spread) => removeSpread(next, spread.id), book)
}

/** Master A with a horizontal guide at mid height and a vertical one on the right page. */
function withMasterGuides(book: Book): Book {
  return {
    ...book,
    parents: book.parents?.map((parent) =>
      parent.id === 'painter-parent-a'
        ? {
            ...parent,
            guides: [
              {
                id: 'painter-parent-guide-h',
                orientation: 'horizontal',
                offsetMm: 150,
              },
              {
                id: 'painter-parent-guide-v',
                orientation: 'vertical',
                offsetMm: 420,
              },
            ],
          }
        : parent,
    ),
  }
}

/** Spread 2 of the painter fixture: four filled image frames. */
export const PAINTER_CAPTION_SPREAD_ID = 'painter-spread-1'

/**
 * EXIF-like metadata on the painter photos, and a live caption
 * (`{title} · {date}`) over the lower part of each of spread 2's `count`
 * image frames, anchored to it.
 */
function withLiveCaptions(book: Book, count: number): Book {
  if (count <= 0) {
    return book
  }
  const assets: Book['assets'] = Object.fromEntries(
    PAINTER_ASSET_IDS.map((assetId, index) => [
      assetId,
      {
        ...book.assets[assetId],
        capturedAt: `2025-07-${String(10 + index)}T08:35:00`,
        meta: { title: `Photo ${assetId}`, camera: 'Canon EOS R5' },
      },
    ]),
  )
  const frames = book.spreads
    .filter((spread) => spread.id === PAINTER_CAPTION_SPREAD_ID)
    .flatMap((spread) => spread.frames.slice(0, count))
  return frames.reduce(
    (next, frame, index) => {
      const id = `painter-caption-${String(index)}`
      const { x, y, width, height } = frame.rect
      const at = { spreadId: PAINTER_CAPTION_SPREAD_ID, frameId: id }
      const ops: BookOp[] = [
        {
          type: 'addTextFrame',
          spreadId: PAINTER_CAPTION_SPREAD_ID,
          rect: { x, y: y + height - 12, width, height: 10 },
          id,
        },
        { type: 'editText', ...at, text: '{title} · {date}' },
        { type: 'setTextLive', ...at, live: true },
      ]
      return ops.reduce(applyBookOp, next)
    },
    { ...book, assets },
  )
}

/** Spread 2's designed state (`&designed=1`, rd-prod-w2 §9 P21, the kit's `designed-spread`). */
export const PAINTER_DESIGNED = {
  spreadId: 'painter-spread-1',
  whiteMat: 0,
  hairline: 1,
  turned: 2,
  turnDeg: 4,
  titleId: 'painter-title',
  bodyId: 'painter-body',
} as const

/** Body's words: more than its box holds, so Arrange marks it with the quiet `+`. */
const BODY_WORDS = Array.from(
  { length: 30 },
  () => 'A morning by the water, the light low over the hills.',
).join(' ')

/**
 * Spread 2 after a visit to Design: frame 1 in White mat, frame 2 in
 * Hairline, frame 3 turned 4°, a Title over frame 4's top and a Body over its
 * lower part, its words running past its box.
 */
function withDesignedSpread(book: Book): Book {
  return book.spreads
    .filter((spread) => spread.id === PAINTER_DESIGNED.spreadId)
    .flatMap((spread) => spread.frames.slice(0, 4).flatMap(designOps))
    .reduce(applyBookOp, book)
}

/** What Design did to the `index`th frame of spread 2 (the 4-grid's four). */
function designOps(frame: Frame, index: number): BookOp[] {
  const { spreadId } = PAINTER_DESIGNED
  const at = { spreadId, frameId: frame.id }
  if (index === PAINTER_DESIGNED.whiteMat) {
    return [{ type: 'applyFrameStyle', ...at, styleId: 'white-mat' }]
  }
  if (index === PAINTER_DESIGNED.hairline) {
    return [{ type: 'applyFrameStyle', ...at, styleId: 'hairline' }]
  }
  if (index === PAINTER_DESIGNED.turned) {
    return [
      { type: 'rotateFrame', ...at, rotationDeg: PAINTER_DESIGNED.turnDeg },
    ]
  }
  const last = frame.rect
  const title = { spreadId, frameId: PAINTER_DESIGNED.titleId }
  const body = { spreadId, frameId: PAINTER_DESIGNED.bodyId }
  return [
    {
      type: 'addTextFrame',
      spreadId,
      rect: {
        x: last.x + 6,
        y: last.y + 6,
        width: last.width - 12,
        height: 14,
      },
      id: title.frameId,
    },
    { type: 'editText', ...title, text: 'By the water' },
    { type: 'setTextStyle', ...title, styleId: 'title' },
    {
      type: 'addTextFrame',
      spreadId,
      rect: {
        x: last.x + 6,
        y: last.y + last.height - 30,
        width: last.width - 12,
        height: 24,
      },
      id: body.frameId,
    },
    { type: 'editText', ...body, text: BODY_WORDS },
    { type: 'setTextStyle', ...body, styleId: 'body' },
  ]
}

/**
 * Replace the in-memory book with the painter fixture and its preview URLs.
 * `&parent=a` makes Master A the book default, so all 40 spreads use it;
 * `&overrides=<n>` then has the first n spreads override its logo,
 * `&guides=a` gives Master A two guides and `&captions=<n>` puts n live
 * captions on spread 2, `&designed=1` designs spread 2 (`withDesignedSpread`);
 * `&px=<n>` records an n px wide source on every
 * painter asset, `&printProfiles=kit` adds the kit's sample profile and
 * `&spreads=<n>` keeps the first n spreads.
 */
export function loadPainterFixture(search = window.location.search): void {
  const fixture = makePainterFixture()
  const params = new URLSearchParams(search)
  const sized = withSpreadCount(fixture.book, Number(params.get('spreads')))
  const captioned = withLiveCaptions(
    withPixelSize(sized, Number(params.get('px') ?? 0)),
    Number(params.get('captions') ?? 0),
  )
  const designed =
    params.get('designed') === '1' ? withDesignedSpread(captioned) : captioned
  const base =
    params.get('guides') === 'a' ? withMasterGuides(designed) : designed
  const book =
    params.get('parent') === 'a'
      ? withLogoOverrides(
          { ...base, defaultParentId: 'painter-parent-a' },
          Number(params.get('overrides') ?? 0),
        )
      : base
  resetBookStore({
    book,
    sessionMeta: new Map(),
    previewUrls: fixture.previewUrls,
    importRunning: false,
    importExpectedCount: 0,
  })
  for (const assetId of PAINTER_ASSET_IDS) {
    retainAssetSource(assetId, painterSourceFile(assetId), { cover: true })
  }
  seedPrintProfilesFromQuery(search)
  seedSiteSettingsFromQuery(search)
}
