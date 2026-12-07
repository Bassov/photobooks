import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// A photo moved inside its frame in Design in the new kit (redesign stage rd-design, item D20): Designer spec
// `rd-design` 4.5 (Crop), 5 (`photos-in-design` PD10) and 6 D20; hand-off `rd-design` 4.5 *Crop* (`37` row 3).
// Pages 7–8 at Fit, 1440 × 900, ≤ 0.5 px.

const NEXT = '/uikit/next/'
/** 1 mm of the 560 × 210 mm spread at Fit (1056 × 396 at 42, 223). */
const MM = 1056 / 560
const SPREAD = { x: 42, y: 223 }
/** The hero on page 7: columns 3–6, rows 1–2 (kit.js `F.hero`). */
const HERO = {
  x: SPREAD.x + 100 * MM,
  y: SPREAD.y + 18 * MM,
  width: 159 * MM,
  height: 84.5 * MM,
}
const PD10 = 'The photo moved in its frame'
const MOVING = 'The photo moves inside its frame. The frame stays where it is'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string, slug = 'photos-in-design') {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want)) {
    expect(
      Math.abs(b[k as keyof typeof b] - v),
      `${loc.toString()} ${k}: ${String(b[k as keyof typeof b])} vs ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
  }
}

const frame = (page: Page, id: string) => page.locator(`[data-frame="${id}"]`)
const handles = (page: Page) => page.locator('.pk-handle')
const cropBox = (page: Page) => page.locator('[data-crop]')
/** The hero's photo as it stands under its frame: the only cropped photo on the spread. */
const photo = (page: Page) => page.locator('.pk-design-paper .pk-slot-crop')
const status = (page: Page) => page.locator('.pk-table-status')

/** The photo's box for a crop of the hero (rd-book's: scaled about the frame's middle, moved by frame fractions). */
const photoAt = (zoom: number, x: number, y: number) => {
  const z = zoom / 100
  return {
    x: HERO.x + x * HERO.width - ((z - 1) / 2) * HERO.width,
    y: HERO.y + y * HERO.height - ((z - 1) / 2) * HERO.height,
    width: z * HERO.width,
    height: z * HERO.height,
  }
}

/** The photo's box holds the frame's: no paper shows inside the frame. */
async function expectCovers(page: Page) {
  const p = await box(photo(page))
  expect(p.x).toBeLessThanOrEqual(HERO.x + 0.5)
  expect(p.y).toBeLessThanOrEqual(HERO.y + 0.5)
  expect(p.x + p.width).toBeGreaterThanOrEqual(HERO.x + HERO.width - 0.5)
  expect(p.y + p.height).toBeGreaterThanOrEqual(HERO.y + HERO.height - 0.5)
}

const center = { x: HERO.x + HERO.width / 2, y: HERO.y + HERO.height / 2 }

test('PD10: the hero in crop, no handles, its photo moved and zoomed, the status line', async ({
  page,
}) => {
  await open(page, PD10)
  await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')
  await expect(handles(page)).toHaveCount(0)
  await expect(
    page.locator('.pk-frame-outline[data-state="selected"]'),
  ).toHaveCount(1)
  await expectBox(frame(page, 'hero'), HERO)
  await expectBox(cropBox(page), HERO)
  await expect(cropBox(page)).toHaveCSS('cursor', 'grab')
  await expectBox(photo(page), photoAt(140, -0.12, 0.06))
  await expect(status(page)).toHaveText(MOVING)
})

test('D20: Enter on the selected photo frame enters crop, Esc ends it with the frame selected', async ({
  page,
}) => {
  await open(page, 'Frame selected', 'frame-selection-handles')
  await expect(handles(page)).toHaveCount(8)
  await page.locator('.pk-design-table').focus()
  await page.keyboard.press('Enter')
  await expect(cropBox(page)).toHaveCount(1)
  await expect(handles(page)).toHaveCount(0)
  await expect(status(page)).toHaveText(MOVING)
  await page.keyboard.press('Escape')
  await expect(cropBox(page)).toHaveCount(0)
  await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')
  await expect(handles(page)).toHaveCount(8)
  await expect(status(page)).toHaveCount(0)
  // an empty frame and a text frame start no crop
  await frame(page, 'hand-1').click()
  await page.keyboard.press('Enter')
  await expect(cropBox(page)).toHaveCount(0)
  await expect(handles(page)).toHaveCount(8)
  // a double click on the selected photo starts it too, Enter ends it
  await frame(page, 'hero').dblclick()
  await expect(cropBox(page)).toHaveCount(1)
  await page.keyboard.press('Enter')
  await expect(cropBox(page)).toHaveCount(0)
  await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')
})

test('D20: a drag moves the photo, never the frame, and stops where paper would show', async ({
  page,
}) => {
  await open(page, PD10)
  await page.mouse.move(center.x, center.y)
  await page.mouse.down()
  await page.mouse.move(center.x + 500, center.y + 300, { steps: 6 })
  await expect(cropBox(page)).toHaveCSS('cursor', 'grabbing')
  await page.mouse.up()
  // the photo's top left corner on the frame's
  await expectBox(photo(page), photoAt(140, 0.2, 0.2))
  await expectBox(frame(page, 'hero'), HERO)
  await expect(handles(page)).toHaveCount(0)
  await page.mouse.move(center.x, center.y)
  await page.mouse.down()
  await page.mouse.move(center.x - 900, center.y - 600, { steps: 6 })
  await page.mouse.up()
  await expectBox(photo(page), photoAt(140, -0.2, -0.2))
  await expectCovers(page)
  await expectBox(frame(page, 'hero'), HERO)
})

test('D20: arrows move the photo 1 % and 10 % of the frame, kept inside; the frame stays', async ({
  page,
}) => {
  await open(page, PD10)
  await page.locator('.pk-design-table').focus()
  await page.keyboard.press('ArrowRight')
  await expectBox(photo(page), photoAt(140, -0.11, 0.06))
  await page.keyboard.press('Shift+ArrowUp')
  await expectBox(photo(page), photoAt(140, -0.11, -0.04))
  for (let i = 0; i < 4; i += 1) await page.keyboard.press('Shift+ArrowRight')
  await expectBox(photo(page), photoAt(140, 0.2, -0.04))
  await expectCovers(page)
  await expectBox(frame(page, 'hero'), HERO)
  await expect(cropBox(page)).toHaveCount(1)
})

test('D20: a wheel over the photo zooms it, 100 % at the least, kept inside', async ({
  page,
}) => {
  await open(page, PD10)
  await page.mouse.move(center.x, center.y)
  await page.mouse.wheel(0, -100)
  await expect
    .poll(async () => (await box(photo(page))).width)
    .toBeCloseTo(1.54 * HERO.width, 0)
  await page.mouse.wheel(0, 3000)
  await expect
    .poll(async () => (await box(photo(page))).width)
    .toBeCloseTo(HERO.width, 0)
  await expectBox(photo(page), HERO)
  await expectBox(frame(page, 'hero'), HERO)
})

test('D20: a press elsewhere ends crop with the frame selected; no paper shows and nothing is drawn outside (paint)', async ({
  page,
}) => {
  const table = page.locator('.pk-design-table')
  // beside the hero, 10 px right of its edge, a quarter down (clear of its handles): the paper of page 7's margin
  const beside = { x: HERO.x + HERO.width + 10, y: HERO.y + HERO.height / 4 }
  // 24 points along each edge, 3 px inside the frame: where paper would show first
  const N = 24
  const along = (f: (t: number) => { x: number; y: number }) =>
    Array.from({ length: N }, (_, i) => f((i + 0.5) / N))
  const [l, t, r, b] = [
    HERO.x + 3,
    HERO.y + 3,
    HERO.x + HERO.width - 3,
    HERO.y + HERO.height - 3,
  ]
  const edges = [
    along((s) => ({ x: l, y: t + s * (b - t) })),
    along((s) => ({ x: r, y: t + s * (b - t) })),
    along((s) => ({ x: l + s * (r - l), y: t })),
    along((s) => ({ x: l + s * (r - l), y: b })),
  ]
  const at = async (points: { x: number; y: number }[]) => {
    const t = await box(table)
    return pixelsAt(
      table,
      points.map((p) => ({ x: p.x - t.x, y: p.y - t.y })),
    )
  }
  await open(page, 'Frame selected', 'frame-selection-handles')
  const [paper] = await at([beside])
  await open(page, PD10)
  // the photo at 400 % pushed to the right: it reaches far past the frame's right edge under the frame's clip
  await page.mouse.move(center.x, center.y)
  await page.mouse.wheel(0, -2000)
  await page.mouse.down()
  await page.mouse.move(center.x + 900, center.y, { steps: 4 })
  await page.mouse.up()
  await expectCovers(page)
  const [out, ...shown] = await at([beside, ...edges.flat()])
  // what the frame's edges would paint with no photo: the paper (and the grid under it)
  const img = photo(page).locator('img')
  await img.evaluate((el) => {
    el.style.visibility = 'hidden'
  })
  const bare = await at(edges.flat())
  await img.evaluate((el) => {
    el.style.visibility = ''
  })
  const far = (a: readonly number[], c: readonly number[]) =>
    Math.max(...a.slice(0, 3).map((v, i) => Math.abs(v - (c[i] ?? 0))))
  expect(
    far(out ?? [], paper ?? []),
    'nothing of the photo outside',
  ).toBeLessThanOrEqual(2)
  // paper showing along an edge would match the bare paint at nearly every point of it
  edges.forEach((_, e) => {
    const unlike = Array.from({ length: N }, (_, i) => e * N + i).filter(
      (k) => far(shown[k] ?? [], bare[k] ?? []) > 12,
    )
    expect(
      unlike.length,
      `edge ${String(e)}: no paper inside the frame`,
    ).toBeGreaterThanOrEqual(N * 0.75)
  })
  // a press on the paper ends crop and lets go of nothing
  await page.mouse.click(SPREAD.x + 50 * MM, SPREAD.y + 40 * MM)
  await expect(cropBox(page)).toHaveCount(0)
  await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')
  await expect(handles(page)).toHaveCount(8)
})
