import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { drawnTile } from './fixtures/trayStrip'
import { expect, test } from './fixtures/coverage'

// Photos in Design in the new kit (redesign stage rd-design, item D18): Designer spec `rd-design` 4.0, 4.8, 5
// (`photos-in-design` PD01–PD05), 6 D18; hand-off `rd-design` 4.7 *An empty frame*, 4.8 (`05`, `05e`, `39`).
// Pages 7–8, 1440 × 900, ≤ 0.5 px.

const NEXT = '/uikit/'
const PLACING = 'Click a photo in the tray for this frame. Esc leaves it empty'
const REPLACING = 'Click a photo in the tray for this frame. Esc keeps this one'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/photos-in-design?scenario=${encodeURIComponent(scenario)}`,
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
  await expect
    .poll(
      async () => {
        const b = await box(loc)
        return Object.entries(want).every(
          ([k, v]) => Math.abs(b[k as keyof typeof b] - v) <= 0.5,
        )
      },
      `${loc.toString()} ${JSON.stringify(want)} vs ${JSON.stringify(await loc.boundingBox())}`,
    )
    .toBe(true)
}

const tray = (page: Page) => page.locator('footer.pk-frame-tray')
const table = (page: Page) => page.locator('main.pk-frame-table')
const paper = (page: Page) => page.locator('.pk-design-paper')
const frame = (page: Page, id: string) => page.locator(`[data-frame="${id}"]`)
const tile = (page: Page, id: string) =>
  page.locator(`.pk-tray-strip [data-photo="${id}"]`)
/** A tile the strip may not draw yet (it draws the tiles near its view): scrolled to. */
const farTile = (page: Page, id: string) =>
  drawnTile(page.locator('.pk-tray-strip'), id)
/** A photo drawn on the spread, by its number, at any width of the sample book's host (`…/NN-160.webp`). */
const placed = (page: Page, nn: string) =>
  page.locator(`.pk-design-paper img[src*="/${nn}-"]`)
/** The tray's one unplaced photo in these scenarios (pages 7–8 as Arrange shows them hold 88 and 89, 90 is left). */
const SPARE = '90'
const status = (page: Page) => page.locator('.pk-table-status')
const show = (page: Page) => page.getByRole('button', { name: 'Show photos' })
const hide = (page: Page) => page.getByRole('button', { name: 'Hide photos' })
const head = (page: Page) => page.locator('.pk-frame-insp .pk-insp-h')
const pager = (page: Page) => page.getByRole('main', { name: 'Table' })

test('PD01: one line, 40 tall, the table 804; Show photos raises the tray', async ({
  page,
}) => {
  await open(page, 'One line')
  await expectBox(tray(page), { y: 860, height: 40 })
  await expectBox(table(page), { y: 56, height: 804 })
  // pages 7–8 as the book has them: 88, 89 and 90 unplaced
  await expect(tray(page)).toContainText('88 of 91 placed')
  await expect(hide(page)).toHaveCount(0)
  await show(page).click()
  await expectBox(tray(page), { y: 802, height: 98 })
  await expectBox(table(page), { height: 746 })
  await expect(page.locator('.pk-tray-strip')).toBeVisible()
})

test('PD02: photos shown, 98 tall, the table 746; Hide photos 114 × 28 at x 1310; the spread at 193', async ({
  page,
}) => {
  await open(page, 'Photos shown')
  await expectBox(tray(page), { y: 802, height: 98 })
  await expectBox(table(page), { y: 56, height: 746 })
  await expectBox(hide(page), { x: 1310, width: 114, height: 28 })
  await expectBox(page.locator('.pk-tray-fill'), { x: 976 })
  await expectBox(page.locator('.pk-tray-folder'), { x: 1135 })
  // the spread keeps its zoom and stands 29 px higher than at 804 (223): 194 (spec 4.0 reads 193 off the mock-up)
  await expectBox(paper(page), { y: 194, width: 1056 })
  await expect(tile(page, '07').locator('.pk-tile-mark')).toHaveCount(1)
  // the empty frame's inspector (`05e`)
  await expect(head(page).getByRole('heading', { level: 2 })).toHaveText(
    'Empty frame',
  )
  await expect(head(page)).toContainText('Page 8')
  await expectBox(page.getByRole('button', { name: 'Place photo…' }), {
    width: 103,
    height: 28,
  })
})

test('D18: the tray shown and hidden, painted; the choice is kept on reload', async ({
  page,
}) => {
  await open(page, 'Photos shown')
  const t = await box(table(page))
  // 20 px above the one-line tray, at the first tile's middle: the tray's tile shown, the table's ground hidden
  const first = await box(page.locator('.pk-tray-strip [role="row"]').first())
  const probe = { x: first.x + first.width / 2, y: 840 }
  const ground = { x: 700, y: 790 }
  const at = (p: { x: number; y: number }) => ({ x: p.x - t.x, y: p.y - t.y })
  const shown = await page.screenshot({
    clip: { x: probe.x, y: probe.y, width: 1, height: 1 },
  })
  await hide(page).click()
  await expectBox(tray(page), { y: 860, height: 40 })
  await expectBox(table(page), { height: 804 })
  await expect(page.locator('.pk-tray')).toHaveCount(0)
  const [hidden, under] = await pixelsAt(table(page), [at(probe), at(ground)])
  const far = (a: readonly number[], c: readonly number[]) =>
    Math.max(...a.slice(0, 3).map((v, i) => Math.abs(v - (c[i] ?? 0))))
  // hidden: the point is the table's ground, as a point just above it
  expect(far(hidden ?? [], under ?? [])).toBeLessThanOrEqual(6)
  // shown: the tile's photo painted there, unlike the ground
  const png = await page.screenshot({
    clip: { x: probe.x, y: probe.y, width: 1, height: 1 },
  })
  expect(png.equals(shown)).toBe(false)
  await page.reload()
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expectBox(tray(page), { height: 40 })
  await expect(show(page)).toBeVisible()
})

test('PD03: Place photo… picks; a click on a tile fills the frame and ends picking', async ({
  page,
}) => {
  await open(page, 'Place photo…')
  await expect(status(page)).toHaveText(PLACING)
  await expect(page.locator('.pk-tray')).toHaveAttribute('data-choose', '')
  await expect(placed(page, SPARE)).toHaveCount(0)
  await tile(page, SPARE).click()
  await expect(status(page)).toHaveCount(0)
  await expect(page.locator('.pk-tray')).not.toHaveAttribute('data-choose', '')
  // the photo in the empty frame's place
  await expect(placed(page, SPARE)).toHaveCount(1)
  const hand = await box(frame(page, 'hand-1'))
  const img = await box(placed(page, SPARE))
  expect(img.x).toBeLessThanOrEqual(hand.x + 0.5)
  expect(img.x + img.width).toBeGreaterThanOrEqual(hand.x + hand.width - 0.5)
  await expect(head(page).getByRole('heading', { level: 2 })).toHaveText(
    'Photo',
  )
  await expect(
    (await farTile(page, SPARE)).locator('.pk-tile-mark'),
  ).toHaveCount(1)
  await expect(tray(page)).toContainText('91 of 91 placed')
  // Undo gives the empty frame back
  await page.locator('.pk-design-table').focus()
  await page.keyboard.press('Control+z')
  await expect(placed(page, SPARE)).toHaveCount(0)
})

test('D18: from one line, Place photo… shows the photos; Esc ends picking and hides them again', async ({
  page,
}) => {
  // the empty frame stands on pages 7–8 as Arrange shows them: `Photos shown` with the tray hidden to one line
  await open(page, 'Photos shown')
  await hide(page).click()
  await expectBox(tray(page), { height: 40 })
  await frame(page, 'hand-1').click()
  await page.getByRole('button', { name: 'Place photo…' }).click()
  await expect(status(page)).toHaveText(PLACING)
  await expectBox(tray(page), { height: 98 })
  await page.keyboard.press('Escape')
  await expect(status(page)).toHaveCount(0)
  await expectBox(tray(page), { height: 40 })
  await expect(frame(page, 'hand-1')).toHaveAttribute('data-selected', '')
  // the frame menu's Replace photo… on a photo frame: Esc keeps this one
  await frame(page, 's1').click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Replace photo…' }).click()
  await expect(status(page)).toHaveText(REPLACING)
  await (await farTile(page, '22')).click()
  await expect(placed(page, '22')).toHaveCount(1)
  // 88, `s1`'s photo, gone from the spread
  await expect(placed(page, '88')).toHaveCount(0)
  await expectBox(tray(page), { height: 40 })
})

test('PD04: a placed photo under the pointer: On pages 9–10', async ({
  page,
}) => {
  await open(page, 'A placed photo under the pointer')
  const tip = page.getByRole('tooltip')
  // 07 stands on pages 9–10 of the sample book
  await expect(tip).toHaveText('On pages 9–10')
  const t = await box(tip)
  const b = await box(tile(page, '07'))
  expect(Math.abs(t.x + t.width / 2 - (b.x + b.width / 2))).toBeLessThanOrEqual(
    0.5,
  )
  expect(t.y + t.height).toBeLessThan(b.y)
  // live: an unplaced photo keeps its file name, a placed one on another spread names those pages
  await tile(page, SPARE).hover()
  await expect(tip).toHaveText(`${SPARE}.webp`)
  await tile(page, '01').hover()
  await expect(tip).toHaveText('On pages 3–4')
})

test('PD05: going to its place: 05 on pages 7–8, the hero selected', async ({
  page,
}) => {
  await open(page, 'Going to its place')
  await expect(pager(page)).toContainText('7–8 / 110')
  await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')
  await expect(page.locator('.pk-handle')).toHaveCount(8)
  await expectBox(tray(page), { height: 98 })
})

test('D18: a click on a placed photo shows its spread with the frame selected, and back', async ({
  page,
}) => {
  await open(page, 'Photos shown')
  // on this spread: the frame is selected (06 in the tall frame of page 8)
  await tile(page, '06').click()
  await expect(frame(page, 'tall')).toHaveAttribute('data-selected', '')
  // on another: that spread, its frame selected, the tray still shown (10 on pages 11–12)
  await tile(page, '10').click()
  await expect(pager(page)).toContainText('11–12 / 110')
  await expect(frame(page, 'frame-2')).toHaveAttribute('data-selected', '')
  await expectBox(tray(page), { height: 98 })
  // an unplaced photo is picked, nothing moves
  await tile(page, SPARE).click()
  await expect(pager(page)).toContainText('11–12 / 110')
  // back to pages 7–8 by the hero's photo
  await tile(page, '05').click()
  await expect(pager(page)).toContainText('7–8 / 110')
  await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')
})
