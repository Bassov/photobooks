import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { readBook } from './fixtures/polkaAudit'
import { openProduct } from './fixtures/polkaBookSettings'

// whole-book-keeps-its-place: back from a spread, the cover or an endpaper, the whole book has that cell (the last
// one looked at) in view and focused, found at once (no scroll from the top on screen); the arrows and Alt ↑ ↓ go
// on from it. The ring is drawn for the keyboard only.

test.use({ viewport: { width: 1440, height: 900 } })

const plan = (page: Page) => page.locator('section.pk-flatplan')
const cells = (page: Page) => page.locator('.pk-fp-grid > .pk-fp-cell')
const spreads = (page: Page) =>
  page.locator('.pk-fp-grid > .pk-fp-cell[data-kind="spread"]')
const onTable = (page: Page) => page.locator('.pk-ontable .pk-spread')
const wholeBook = (page: Page) =>
  page
    .locator('header.pk-topbar')
    .getByRole('button', { name: 'Whole book', exact: true })

/** Pages 60–61 of a 120-page book: spread 30 (page 1 is spread 0). */
const FROM = 30
/** Five spreads on: pages 70–71. */
const TO = FROM + 5

async function open(page: Page) {
  await openProduct(page, { widthMm: 280, heightMm: 210, pages: 120 })
  await expect(spreads(page)).toHaveCount(61)
}

/** Spread `at` opened by a click on its paper, then turned five spreads on with → (Arrange's keys). */
async function openAndTurn(page: Page, at: number) {
  await spreads(page).nth(at).locator('.pk-fp-paper').click()
  await expect(onTable(page)).toHaveAttribute(
    'aria-label',
    `Pages ${String(2 * at)}–${String(2 * at + 1)}`,
  )
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight')
  await expect(onTable(page)).toHaveAttribute(
    'aria-label',
    `Pages ${String(2 * (at + 5))}–${String(2 * (at + 5) + 1)}`,
  )
}

/** The whole book's scroll on every frame from now until it is back and 20 frames drawn. */
async function watchScroll(page: Page) {
  await page.evaluate(() => {
    const seen: number[] = []
    ;(window as unknown as { seenScroll: number[] }).seenScroll = seen
    let after = 0
    const tick = () => {
      const el = document.querySelector('section.pk-flatplan')
      if (el) {
        seen.push(el.scrollTop)
        after += 1
      }
      if (after < 20) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
}

const seenScroll = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { seenScroll: number[] }).seenScroll,
  )

async function expectFocusedInView(page: Page, cell: Locator) {
  await expect(cell).toBeFocused()
  const view = await plan(page).boundingBox()
  const box = await cell.boundingBox()
  if (view === null || box === null) throw new Error('not drawn')
  expect(box.y).toBeGreaterThanOrEqual(view.y)
  expect(box.y + box.height).toBeLessThanOrEqual(view.y + view.height)
  expect(box.x).toBeGreaterThanOrEqual(view.x)
  expect(box.x + box.width).toBeLessThanOrEqual(view.x + view.width)
}

/** The paint 5 px left of `cell`, mid height: the focus ring's line there (2 px ink, 4 px away). */
async function ringPaint(page: Page, cell: Locator): Promise<number[]> {
  const view = await plan(page).boundingBox()
  const box = await cell.boundingBox()
  if (view === null || box === null) throw new Error('not drawn')
  const [px] = await pixelsAt(plan(page), [
    { x: box.x - view.x - 5, y: box.y - view.y + box.height / 2 },
  ])
  if (px === undefined) throw new Error('no pixel')
  return px
}

async function blurred(page: Page, cell: Locator): Promise<number[]> {
  await page.evaluate(() => {
    ;(document.activeElement as HTMLElement | null)?.blur()
  })
  return ringPaint(page, cell)
}

test('back from pages 70–71 by "Whole book": that cell in view and focused at once; → goes on, Alt ↓ moves it; no ring for the mouse', async ({
  page,
}) => {
  await open(page)
  await openAndTurn(page, FROM)
  await watchScroll(page)
  await wholeBook(page).click()
  const cell = spreads(page).nth(TO)
  await expectFocusedInView(page, cell)
  // found in one go: the first frame of the whole book already stands where it stays
  await expect.poll(async () => (await seenScroll(page)).length).toBe(20)
  const scrolls = await seenScroll(page)
  expect(scrolls[0]).toBeGreaterThan(0)
  expect(new Set(scrolls).size).toBe(1)
  // the papers in view are drawn
  await expect(cell.locator('.po-paper')).toBeVisible()

  // a mouse click: the cell has the focus, no ring is drawn
  expect(await cell.evaluate((el) => el.matches(':focus-visible'))).toBe(false)
  const withFocus = await ringPaint(page, cell)
  expect(withFocus).toEqual(await blurred(page, cell))

  // the keys go on from it at once
  await cell.focus()
  await page.keyboard.press('ArrowRight')
  await expect(spreads(page).nth(TO + 1)).toBeFocused()
  const before = (await readBook(page)).spreads.map((s) => s.id)
  await page.keyboard.press('Alt+ArrowDown')
  const moved = [...before]
  moved.splice(TO + 1, 2, before[TO + 2] ?? '', before[TO + 1] ?? '')
  await expect
    .poll(async () => (await readBook(page)).spreads.map((s) => s.id))
    .toEqual(moved)
})

test('back by Esc: the cell last looked at is in view and focused, the ring drawn; → and Alt ↓ work at once', async ({
  page,
}) => {
  await open(page)
  await openAndTurn(page, FROM)
  await page.keyboard.press('Escape')
  const cell = spreads(page).nth(TO)
  await expectFocusedInView(page, cell)
  expect(await cell.evaluate((el) => el.matches(':focus-visible'))).toBe(true)
  const ring = await ringPaint(page, cell)
  expect(ring).not.toEqual(await blurred(page, cell))
  await cell.focus()

  const before = (await readBook(page)).spreads.map((s) => s.id)
  await page.keyboard.press('Alt+ArrowDown')
  const moved = [...before]
  moved.splice(TO, 2, before[TO + 1] ?? '', before[TO] ?? '')
  await expect
    .poll(async () => (await readBook(page)).spreads.map((s) => s.id))
    .toEqual(moved)
  // the moved spread keeps the focus; → goes on to the one after its new place
  await expect(spreads(page).nth(TO + 1)).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(spreads(page).nth(TO + 2)).toBeFocused()
})

test('back from the cover: the cover cell is focused, → goes to the endpaper', async ({
  page,
}) => {
  await open(page)
  await cells(page).first().locator('.pk-fp-paper .pk-cover').first().click()
  await expect(spreads(page)).toHaveCount(0)
  await page.keyboard.press('Escape')
  const cover = cells(page).first()
  await expect(cover).toHaveAttribute('data-kind', 'cover')
  await expectFocusedInView(page, cover)
  await page.keyboard.press('ArrowRight')
  await expect(cells(page).nth(1)).toBeFocused()
  await expect(cells(page).nth(1)).toHaveAttribute('data-kind', 'endpaper')
})

test('Enter on a cell opens its spread with the focus on the table: the next Tab reaches the spread’s own controls', async ({
  page,
}) => {
  await open(page)
  await spreads(page).nth(2).focus()
  await page.keyboard.press('Enter')
  await expect(onTable(page)).toHaveAttribute('aria-label', 'Pages 4–5')
  await expect(page.locator('.po-table-spread')).toBeFocused()
  await page.keyboard.press('Tab')
  expect(
    await page.evaluate(
      () => document.activeElement?.closest('.pk-table') !== null,
    ),
  ).toBe(true)
})
