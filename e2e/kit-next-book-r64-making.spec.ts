import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Checks motion end states (hover / press / fade / flight): run with motion on.
test.use({ reducedMotion: 'no-preference' })

// rd-book round 64 (Designer parity 2026-12-08, M203, M204) on `book-making` at 1440 × 900: hand-off rd-book 4.1
// (`02e`, `02f`). M203: the size button says the size alone until the pages are planned (the flight into the
// book), then the page count joins it. M204: Into the book's status line is `Sorted by date taken.` then
// `Laying out 26 pages` in 600, 275 × 28 at x 582.5 (Studio `02f`).

const NEXT = '/uikit/'
const SLUG = 'book-making'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string, hold: boolean) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}${hold ? '&hold=1' : ''}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const sizeParts = (page: Page) =>
  page.locator('header.pk-topbar .pk-size .pk-size-parts > span')
const making = (page: Page, phase: string) =>
  page.locator(`.pk-making[data-phase="${phase}"]`)
const status = (page: Page) =>
  page.locator('main.pk-frame-table .pk-table-status')

async function boxOf(l: Locator) {
  const box = await l.boundingBox()
  if (!box) throw new Error('no box')
  return box
}

/** The size button's painted words: the topmost element at the centre of each of its parts. */
async function paintedParts(page: Page) {
  return page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>(
        'header.pk-topbar .pk-size .pk-size-parts > span',
      ),
    ].map((el) => {
      const r = el.getBoundingClientRect()
      const hit = document.elementFromPoint(
        r.x + r.width / 2,
        r.y + r.height / 2,
      )
      return hit === el ? el.textContent : ''
    }),
  )
}

test('M203 Reading (`?hold=1`): the size button says `28 × 21 cm` alone', async ({
  page,
}) => {
  await open(page, 'Reading', true)
  await expect(making(page, 'read')).toHaveCount(1)
  await expect(page.locator('header.pk-topbar .pk-size')).toHaveText(
    '28 × 21 cm',
  )
  await expect(sizeParts(page)).toHaveText(['28 × 21 cm'])
  expect(await paintedParts(page)).toEqual(['28 × 21 cm'])
})

test('M203 Sorting (`?hold=1`): still the size alone, the pages are not planned yet', async ({
  page,
}) => {
  await open(page, 'Sorting', true)
  await expect(making(page, 'sort')).toHaveCount(1)
  await expect(sizeParts(page)).toHaveText(['28 × 21 cm'])
})

test('M203 Reading plays on: the page count joins the size as the photos fly into the book, and stays', async ({
  page,
}) => {
  await open(page, 'Reading', false)
  await expect(making(page, 'read')).toHaveCount(1)
  await expect(sizeParts(page)).toHaveText(['28 × 21 cm'])
  await expect(making(page, 'sort')).toHaveCount(1, { timeout: 20_000 })
  await expect(sizeParts(page)).toHaveText(['28 × 21 cm'])
  await expect(making(page, 'fly')).toHaveCount(1, { timeout: 20_000 })
  await expect(sizeParts(page)).toHaveText(['28 × 21 cm', '110 pages'])
  await expect(page.locator('.pk-making')).toHaveCount(0, { timeout: 20_000 })
  await expect(sizeParts(page)).toHaveText(['28 × 21 cm', '110 pages'])
  expect(await paintedParts(page)).toEqual(['28 × 21 cm', '110 pages'])
})

test('M203 Into the book (`?hold=1`): the size and the page count', async ({
  page,
}) => {
  await open(page, 'Into the book', true)
  await expect(making(page, 'fly')).toHaveCount(1)
  await expect(sizeParts(page)).toHaveText(['28 × 21 cm', '110 pages'])
})

test('M204 Into the book (`?hold=1`): `Sorted by date taken.` then `Laying out 26 pages` in 600, 275 × 28 at x 582.5', async ({
  page,
}) => {
  await open(page, 'Into the book', true)
  await expect(making(page, 'fly')).toHaveCount(1)
  const line = status(page)
  await expect(line).toHaveText('Sorted by date taken. Laying out 110 pages')
  const plan = line.locator('b')
  await expect(plan).toHaveText('Laying out 110 pages')
  await expect(plan).toHaveCSS('font-weight', '600')
  await expect(line).toHaveCSS('font-weight', '500')
  const box = await boxOf(line)
  // `110 pages`: one figure more than the Studio's `26 pages` (rd-demo-book 4)
  expect(Math.abs(box.width - 278)).toBeLessThanOrEqual(1)
  expect(Math.abs(box.height - 28)).toBeLessThanOrEqual(1)
  expect(Math.abs(box.x - 581)).toBeLessThanOrEqual(1)
  // painted: both sentences put dark glyph pixels on the line's mid row
  const at = await boxOf(plan)
  const split = at.x - box.x
  const row = Array.from({ length: Math.floor(box.width) - 24 }, (_, i) => ({
    x: 12 + i,
    y: box.height / 2,
  }))
  const px = await pixelsAt(line, row)
  const dark = (from: number, to: number) =>
    px.filter((p, i) => {
      const x = 12 + i
      return x >= from && x < to && Math.max(...p.slice(0, 3)) < 140
    }).length
  expect(dark(12, split)).toBeGreaterThan(10)
  expect(dark(split, box.width - 12)).toBeGreaterThan(10)
})
