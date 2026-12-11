import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'
import { previewLayer, readerAt } from './fixtures/previewReader'
import { photoSrc } from '../uikit/next/src/sample/photos'
import { BASE } from '../uikit/next/src/sample/thailand.data'

// Item rd-demo-r69-photos (Designer parity rd-demo 2026-12-08, review M226, tracker M229): photographs on the paper
// are drawn from their full-size files, not the tray's 160 px tiles (Studio `03`, `03g`, `06c`, `57b` use
// `salt-water/<nn>-1600.webp`; the Thailand book's host has the same files as `<BASE><nn>-1600.webp`, its tiles as
// `<BASE><nn>-160.webp`). The demo's spread in Arrange, in Design and in Preview, and the stage pages
// `pasteboard-workspace` and `designed-spread`; the tray keeps its tiles.

const NEXT = '/uikit/next/'
/** A file sharp enough for a photo shown up to ~1200 px wide. */
const FULL = 1200

test.use({ viewport: { width: 1440, height: 900 } })

const demo = (page: Page) => page.locator('main[data-page="demo"] .pk-demo')
const bar = (page: Page) => page.locator('.pk-demo-part header.pk-topbar')
const photoIn = (scope: Locator) =>
  scope.locator('.pk-slot[data-kind="photo"] img')

let errors: string[] = []

test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    errors.push(...(m.type() === 'error' ? [m.text()] : []))
  })
})

test.afterEach(async ({ page }) => {
  await page.waitForLoadState('networkidle')
  expect(errors).toEqual([])
})

async function openDemo(page: Page, place: string) {
  await page.goto(`${NEXT}#/demo?scenario=${encodeURIComponent(place)}&still=1`)
  await expect(demo(page)).toBeVisible()
  await expect(demo(page)).toHaveAttribute('data-place', place)
  await page.evaluate(() => document.fonts.ready)
}

async function openStage(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** The image's decoded file, once loaded. */
async function natural(img: Locator) {
  await expect
    .poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0)
  return img.evaluate((el) => {
    const i = el as HTMLImageElement
    return {
      w: i.naturalWidth,
      src: i.currentSrc,
      shown: Math.round(i.getBoundingClientRect().width),
    }
  })
}

/** Every photo drawn on this paper loads a full-size file. */
async function expectFull(imgs: Locator, where: string) {
  await expect(imgs.first()).toBeVisible()
  const all = await imgs.all()
  expect(all.length).toBeGreaterThan(0)
  for (const img of all) {
    const n = await natural(img)
    expect(n.src, `${where}: ${n.src}`).toMatch(/-1600\.webp$/)
    expect(
      n.w,
      `${where}: ${n.src} shown ${String(n.shown)}`,
    ).toBeGreaterThanOrEqual(FULL)
  }
}

/** Detail painted across a row of the image's box: the mean step between neighbouring pixels (a 160 px tile blown
 *  up to the paper is smooth). */
async function detail(img: Locator) {
  const r = await img.evaluate((el) => {
    const b = el.getBoundingClientRect()
    return { w: b.width, h: b.height }
  })
  const n = Math.min(240, Math.floor(r.w * 0.6))
  const pts = Array.from({ length: n }, (_, i) => ({
    x: r.w * 0.2 + i,
    y: r.h * 0.4,
  }))
  const px = await pixelsAt(img, pts)
  let sum = 0
  for (let i = 1; i < px.length; i++)
    for (let c = 0; c < 3; c++)
      sum += Math.abs((px[i]?.[c] ?? 0) - (px[i - 1]?.[c] ?? 0))
  return sum / (px.length - 1)
}

/** By paint: the photo as drawn, then the same box with its tray tile swapped in; the full file paints more detail. */
async function expectSharperThanTile(img: Locator) {
  const src = await img.getAttribute('src')
  const nn = /\/(\d{2})-1600\.webp$/.exec(src ?? '')?.[1]
  expect(src?.startsWith(BASE), `a sample photo: ${String(src)}`).toBe(true)
  expect(nn, `a sample photo: ${String(src)}`).toBeTruthy()
  const full = await detail(img)
  await img.evaluate(
    (el, tile) => {
      const i = el as HTMLImageElement
      i.src = tile
      return i.decode()
    },
    photoSrc(String(nn), 160),
  )
  const tile = await detail(img)
  expect(
    full,
    `detail full ${String(full)} vs tile ${String(tile)}`,
  ).toBeGreaterThan(tile * 1.3)
}

test.describe('M229: the paper draws the full-size files', () => {
  test('#/demo Spread: Arrange and Design draw the photos at 1600; the tray keeps its tiles', async ({
    page,
  }) => {
    await openDemo(page, 'Spread')
    const paper = page.locator('.pk-ontable-paper')
    await expectFull(photoIn(paper), 'Arrange')
    await expectSharperThanTile(photoIn(paper).first())

    // the tray: still the 160 px tiles
    const tiles = page.locator('.pk-tray-strip img')
    await expect(tiles.first()).toBeVisible()
    const tile = await natural(tiles.first())
    expect(tile.src.startsWith(BASE)).toBe(true)
    expect(tile.src).toMatch(/\/\d{2}-160\.webp$/)
    expect(tile.w).toBe(160)

    await bar(page)
      .getByRole('radiogroup', { name: 'Mode' })
      .getByRole('radio', { name: 'Design' })
      .click()
    await expectFull(photoIn(page.locator('.pk-design-paper')), 'Design')
  })

  test('#/demo Spread: Preview reads the spread from the 1600 files', async ({
    page,
  }) => {
    await openDemo(page, 'Spread')
    await bar(page)
      .getByRole('button', { name: 'Preview', exact: true })
      .click()
    await expect(previewLayer(page)).toBeVisible()
    const shown = await readerAt(page, 4)
    const imgs = shown.locator('.ps-pb-slot img')
    await expect(imgs.first()).toBeVisible()
    // the site's reader draws at 640 and sharpens to 1600 once the page is shown that large
    await expect
      .poll(() =>
        imgs.evaluateAll((els) =>
          Math.min(...els.map((e) => (e as HTMLImageElement).naturalWidth)),
        ),
      )
      .toBeGreaterThanOrEqual(FULL)
  })

  for (const [slug, scenario] of [
    ['pasteboard-workspace', 'Spread'],
    ['designed-spread', 'Spread'],
  ] as const)
    test(`stage ${slug} / ${scenario}: the paper draws the photos at 1600`, async ({
      page,
    }) => {
      await openStage(page, slug, scenario)
      const paper = page.locator('.pk-spread').first()
      await expectFull(photoIn(paper), slug)
    })

  test('the whole book: its cells keep the tray tiles (38 photos at once, a cell ~130 px wide)', async ({
    page,
  }) => {
    await openStage(page, 'drag-place-replace', 'Full spread')
    const imgs = photoIn(page.locator('.pk-fp-grid'))
    await expect(imgs.first()).toBeVisible()
    const srcs = await imgs.evaluateAll((els) =>
      els.map((e) => e.getAttribute('src') ?? ''),
    )
    expect(srcs.length).toBeGreaterThan(10)
    for (const src of srcs) {
      expect(src.startsWith(BASE)).toBe(true)
      expect(src).toMatch(/\/\d{2}-160\.webp$/)
    }
    expect((await natural(imgs.first())).w).toBe(160)
  })
})
