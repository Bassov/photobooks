import type { Locator, Page } from '@playwright/test'
import { photoOf } from '../uikit/src/sample/photos'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { SAMPLE_ORIGIN, standInFor } from './fixtures/samplePhotos'

// M288 (item design-r96-sample-photos, Designer parity rd-prod-w3 p1): the sample book's photos are drawn. The
// sample's assets have no file identity, so no DerivedCache key: their thumbs come from the host's 640 px files.
// As the Designer's steps: `?ui=polka`, `Try the sample trip`, Design, `Show photos`; the making fills the book
// (M299, item design-r101-sample-making) where `Fill empty frames` used to. Within
// 10 s every tray tile in view has a decoded picture that paints its photo, a selected photo frame's Photo panel
// thumb is an `img` that paints, and the frame on the page paints the photo. The host is routed to the stand-ins
// (`samplePhotos.ts`: each file the photo's `dominant`, `#111111` in the top-left eighth).

const SIZE = { width: 1440, height: 900 }
/** The sample's spread: two pages of 280 × 210 mm. */
const SPREAD_MM = { width: 560, height: 210 }
/** Screenshot colour vs the stand-in's palette colour, per channel. */
const TOLERANCE = 8

interface Frame {
  id: string
  kind?: string
  rect: { x: number; y: number; width: number; height: number }
  assetId?: string
}
interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __photobooksProject?: {
    getSnapshot: () => { surface: string }
    getBookStoreSnapshot: () => { book: { spreads: { frames: Frame[] }[] } }
  }
}

const rgb = (hex: string): number[] =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/** `assetId`'s stand-in colour (`sample-NN` → photo `NN`). */
const dominantOf = (assetId: string): number[] =>
  rgb(photoOf(assetId.replace(/^sample-/, '')).dominant)

const near = (got: number[] | undefined, want: number[]): boolean =>
  got !== undefined &&
  want.every((v, i) => Math.abs((got[i] ?? -999) - v) <= TOLERANCE)

/** Points well inside a box: off its centre (handles) and off the stand-in's dark top-left eighth. */
const inside = (w: number, h: number) => [
  { x: w * 0.62, y: h * 0.62 },
  { x: w * 0.8, y: h * 0.4 },
]

async function hostStandIns(page: Page) {
  await page.route(`${SAMPLE_ORIGIN}/**`, async (route) => {
    const png = standInFor(route.request().url())
    if (png === null) {
      await route.fulfill({ status: 404, body: '' })
      return
    }
    await route.fulfill({
      status: 200,
      contentType: 'image/png',
      headers: { 'access-control-allow-origin': '*' },
      body: png,
    })
  })
}

async function openSampleInDesign(page: Page) {
  await page.setViewportSize(SIZE)
  await hostStandIns(page)
  await page.goto('/?ui=polka')
  await page.getByRole('link', { name: 'Try the sample trip' }).click()
  await expect
    .poll(() =>
      page.evaluate(() => {
        const w = window as unknown as TestWindow
        return (
          w.__photobooksProject?.getSnapshot().surface === 'editor' &&
          w.__polkaFrame !== undefined
        )
      }),
    )
    .toBe(true)
  // the sample is made as a folder is (M299): the show plays out and leaves the book filled
  await expect(page.locator('.pk-table > .pk-making')).toHaveCount(0, {
    timeout: 60_000,
  })
  await page.evaluate(() => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(1)
  })
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
  await page
    .locator('.pk-mode')
    .getByRole('radio', { name: 'Design', exact: true })
    .click()
  await expect(page.locator('.pk-design-table')).toBeVisible()
}

const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')

/** The strip's edge fade (`.pk-tray[data-fade] .pk-tray-strip`'s mask). */
const STRIP_FADE = 36

/** The tray's tiles whose box is fully inside the tray strip's unfaded box. */
async function tilesInView(page: Page): Promise<Locator[]> {
  const strip = await tray(page).locator('.pk-tray-strip').boundingBox()
  if (strip === null) throw new Error('no tray strip')
  const tiles = await tray(page).locator('.pk-tray-strip [data-photo]').all()
  const shown: Locator[] = []
  for (const tile of tiles) {
    const b = await tile.boundingBox()
    if (
      b !== null &&
      b.width > 0 &&
      b.y >= strip.y &&
      b.y + b.height <= strip.y + strip.height &&
      b.x >= strip.x + STRIP_FADE &&
      b.x + b.width <= strip.x + strip.width - STRIP_FADE
    )
      shown.push(tile)
  }
  return shown
}

/**
 * `ok` once every tray tile in view is decoded and paints its photo, else what is not. A placed tile is dimmed by
 * design (`.pk-tile[data-placed]`, opacity 0.38); the probe lifts the dim for its screenshot so the colour read is
 * the picture's own.
 */
async function trayState(page: Page): Promise<string> {
  const tiles = await tilesInView(page)
  if (tiles.length === 0) return 'no tile in view'
  const lift = await page.addStyleTag({
    content:
      '.pk-tile[data-placed] { opacity: 1 !important; transition: none !important; }',
  })
  const bad: string[] = []
  try {
    for (const tile of tiles) {
      const id = (await tile.getAttribute('data-photo')) ?? ''
      const img = tile.locator('img')
      if ((await img.count()) !== 1 || !(await decoded(img)))
        bad.push(`${id} not decoded`)
      else if (!(await paints(img, id))) bad.push(`${id} not painted`)
    }
  } finally {
    await lift.evaluate((el) => {
      el.parentNode?.removeChild(el)
    })
  }
  return bad.length === 0 ? 'ok' : bad.join(', ')
}

/** A placed photo frame of the open spread (Fill left none empty): its photo, its box and the paper's, in CSS px. */
async function placedFrame(page: Page) {
  const frames = await page.evaluate(
    () =>
      (
        window as unknown as TestWindow
      ).__photobooksProject?.getBookStoreSnapshot().book.spreads[1]?.frames ??
      [],
  )
  const frame = frames.find((f) => f.kind !== 'text' && f.assetId !== undefined)
  const paper = await page.locator('.pk-design-paper').boundingBox()
  if (frame?.assetId === undefined || paper === null)
    throw new Error('no placed photo frame on the paper')
  const box = {
    x: paper.x + (frame.rect.x / SPREAD_MM.width) * paper.width,
    y: paper.y + (frame.rect.y / SPREAD_MM.height) * paper.height,
    width: (frame.rect.width / SPREAD_MM.width) * paper.width,
    height: (frame.rect.height / SPREAD_MM.height) * paper.height,
  }
  return { assetId: frame.assetId, box, paper }
}

/** The `img` is decoded from a source (not the waiting ground). */
const decoded = (img: Locator) =>
  img.evaluate(
    (el) =>
      el instanceof HTMLImageElement &&
      el.currentSrc.length > 0 &&
      el.complete &&
      el.naturalWidth > 0,
  )

/** Every probe point of `box` paints `assetId`'s colour. */
async function paints(box: Locator, assetId: string): Promise<boolean> {
  const b = await box.boundingBox()
  if (b === null) return false
  const got = await pixelsAt(box, inside(b.width, b.height))
  return got.every((px) => near(px, dominantOf(assetId)))
}

test("M288: after Fill empty frames the tray, the Photo panel thumb and the page paint the sample's photos", async ({
  page,
}) => {
  await openSampleInDesign(page)
  const footer = page.locator('footer.pk-frame-tray')
  await footer.getByRole('button', { name: 'Show photos' }).click()
  // the making filled the book already (M299): `Fill empty frames` has nothing left to place
  await expect(tray(page).locator('.pk-tray-fill')).toBeVisible()
  await page.mouse.move(2, 2)

  // the tray: every tile in view, decoded and painting its photo
  await expect.poll(() => trayState(page), { timeout: 10_000 }).toBe('ok')

  const { assetId, box, paper } = await placedFrame(page)
  const onPage = () =>
    pixelsAt(
      page.locator('.pk-design-paper'),
      inside(box.width, box.height).map((p) => ({
        x: box.x - paper.x + p.x,
        y: box.y - paper.y + p.y,
      })),
    )
  // the frame on the page paints the photo
  await expect
    .poll(async () =>
      (await onPage()).every((px) => near(px, dominantOf(assetId))),
    )
    .toBe(true)

  // selected: the Photo panel's thumb is an img that paints the photo
  await page.mouse.click(box.x + box.width * 0.62, box.y + box.height * 0.62)
  const thumb = page.locator('.pk-insp-thumb img')
  await expect(thumb).toHaveCount(1)
  await expect.poll(() => decoded(thumb)).toBe(true)
  await page.mouse.move(2, 2)
  await expect.poll(() => paints(thumb, assetId)).toBe(true)
})
