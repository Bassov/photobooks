import type { Book } from '../../../../core'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import {
  resetBookStore,
  type AssetSessionMeta,
} from '../../../../editor/bookStore'
import {
  patchRelinkStatus,
  resetRelinkStore,
} from '../../../../editor/relink/statusStore'

/** The test book's spreads: page 1, a pair, the last page. */
export const PAPER_TEST_IDS = {
  first: 'pt-first',
  pair: 'pt-pair',
  last: 'pt-last',
} as const

/** The test book (rd-prod-w2 §5 W1, W2, W4). */
function testBook(): Book {
  return makeBook({
    id: 'paper-test',
    title: 'Лето у моря',
    settings: {
      pageColor: '#fbf7ef',
      // 1.5 px per mm on the test page and no bleed: every frame on whole px.
      trim: { widthMm: 280, heightMm: 210 },
      bleedMm: 0,
    },
    frameStyles: {
      framed: {
        strokeMm: 1,
        strokeColor: '#2f3a33',
        matMm: 4,
        matColor: '#ffffff',
        cornerRadiusMm: 3,
      },
    },
    assets: { photo: {}, turned: {}, gone: {}, late: {} },
    gallery: ['photo', 'turned', 'gone', 'late'],
    spreads: [
      makeSpread({
        id: PAPER_TEST_IDS.first,
        frames: [
          makeFrame({
            id: 'first-empty',
            rect: { x: 40, y: 30, width: 200, height: 150 },
          }),
        ],
      }),
      makeSpread({
        id: PAPER_TEST_IDS.pair,
        frames: [
          makeFrame({
            id: 'photo',
            assetId: 'photo',
            rect: { x: 20, y: 20, width: 120, height: 90 },
          }),
          makeFrame({
            id: 'empty',
            rect: { x: 160, y: 20, width: 90, height: 70 },
            z: 1,
          }),
          makeFrame({
            id: 'missing',
            assetId: 'gone',
            rect: { x: 20, y: 125, width: 90, height: 60 },
            z: 2,
          }),
          makeFrame({
            id: 'waiting',
            assetId: 'late',
            rect: { x: 130, y: 110, width: 90, height: 70 },
            z: 3,
          }),
          makeFrame({
            id: 'turned',
            assetId: 'turned',
            rect: { x: 330, y: 30, width: 130, height: 95 },
            rotationDeg: 8,
            frameStyleId: 'framed',
            z: 4,
          }),
          makeFrame({
            id: 'title',
            kind: 'text',
            content: { type: 'static', text: 'Лето у моря' },
            styleId: 'body',
            rect: { x: 330, y: 150, width: 200, height: 20 },
            z: 5,
          }),
          makeFrame({
            id: 'heading',
            kind: 'text',
            content: { type: 'static', text: 'Привет' },
            styleId: 'title',
            rect: { x: 330, y: 172, width: 200, height: 20 },
            z: 6,
          }),
        ],
      }),
      makeSpread({
        id: PAPER_TEST_IDS.last,
        frames: [
          // Full-bleed on the last (left) page: P24p's `under` lies beneath.
          makeFrame({
            id: 'bleed',
            assetId: 'photo',
            rect: { x: 0, y: 0, width: 280, height: 210 },
          }),
        ],
      }),
    ],
  })
}

/** A photo with detail (a gradient, rings, a bar): pixels worth comparing. */
async function photoUrl(hue: number): Promise<string> {
  const canvas = document.createElement('canvas')
  canvas.width = 600
  canvas.height = 450
  const ctx = canvas.getContext('2d')
  if (ctx === null) {
    throw new Error('no 2d context')
  }
  const sky = ctx.createLinearGradient(0, 0, 600, 450)
  sky.addColorStop(0, `hsl(${String(hue)} 60% 70%)`)
  sky.addColorStop(1, `hsl(${String(hue + 140)} 55% 35%)`)
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 600, 450)
  for (let ring = 0; ring < 6; ring += 1) {
    ctx.strokeStyle = ring % 2 === 0 ? '#ffffff' : '#1d1d1b'
    ctx.lineWidth = 9
    ctx.beginPath()
    ctx.arc(300, 225, 30 + ring * 28, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.fillStyle = '#c8402a'
  ctx.fillRect(40, 380, 520, 30)
  const blob = await new Promise<Blob | null>((done) => {
    canvas.toBlob(done, 'image/png')
  })
  if (blob === null) {
    throw new Error('no photo blob')
  }
  const url = URL.createObjectURL(blob)
  // Decoded before the page draws: a photo decoded after the first raster
  // repaints only its own rect, and the turned frame's border edges there
  // anti-alias apart from a whole raster (±16 on ~400 px), so two draws of
  // the same paper differ byte for byte (polka-paper-under-flake).
  const decoded = new Image()
  decoded.src = url
  await decoded.decode()
  return url
}

function meta(name: string): AssetSessionMeta {
  return {
    name,
    correctedWidth: 600,
    correctedHeight: 450,
    orientation: 1,
    aspect: 600 / 450,
  }
}

/**
 * The test book into the book store: a photo, an empty frame, a gone file
 * (with a stale picture), a picture on its way (none), a turned styled
 * photo and two Cyrillic text frames.
 */
export async function loadPaperTestBook(): Promise<void> {
  const [photo, turned] = await Promise.all([photoUrl(30), photoUrl(200)])
  resetRelinkStore()
  resetBookStore({
    book: testBook(),
    sessionMeta: new Map([
      ['photo', meta('photo.png')],
      ['turned', meta('turned.png')],
      ['gone', meta('gone.png')],
      ['late', meta('late.png')],
    ]),
    previewUrls: new Map([
      ['photo', photo],
      ['turned', turned],
      ['gone', photo],
    ]),
    importRunning: false,
    importExpectedCount: 0,
  })
  patchRelinkStatus('gone', 'missing')
}
