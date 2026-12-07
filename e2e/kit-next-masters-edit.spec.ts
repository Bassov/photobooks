import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's master being edited (redesign stage rd-masters, item M8): Designer spec `rd-masters` 3 (`EditBand`:
// the table's width × 40 at its top, ink, `Editing master A` 600 13 --paper at x 16, 8 px, the second sentence 400
// --paper 72 %, `Done` 60 × 26, radius 6, --paper ground, ink 600 12.5, 10 px from the right end; `MasterSurface`:
// table 1140 × 844, no photos line, spread 1056 × 396 at 42, 262 at Fit, the pager `Master A`), 4.4 (opened from
// the row and a tag's `Edit master A`; `Done` and Esc back to the opener; the pager's arrows off at the ends), 5
// (ME01, ME02 the table) and 6 (M8); Studio `10`, `10b`. 1440 × 900, ≤ 0.5 px, colours exact.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const PAPER = 'rgb(243, 244, 242)'
const PAPER_72 = 'rgba(243, 244, 242, 0.72)'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/parent-spreads?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
}

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what}: ${String(got)} vs ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

async function at(
  loc: Locator,
  want: { x?: number; y?: number; width: number; height: number },
  what: string,
) {
  const b = await box(loc)
  if (want.x !== undefined) near(b.x, want.x, `${what} x`)
  if (want.y !== undefined) near(b.y, want.y, `${what} y`)
  near(b.width, want.width, `${what} width`)
  near(b.height, want.height, `${what} height`)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const band = (page: Page) => page.locator('.pk-band')
const done = (page: Page) => band(page).getByRole('button', { name: 'Done' })
const pager = (page: Page) => page.locator('.pk-pager')
const previous = (page: Page) =>
  pager(page).getByRole('button', { name: 'Previous spread' })
const next = (page: Page) =>
  pager(page).getByRole('button', { name: 'Next spread' })
const row = (page: Page) => page.locator('.pk-mrow')
const cell = (page: Page, letter: string) =>
  row(page).locator(`.pk-mcell[data-letter="${letter}"]`)
const focusedName = (page: Page) =>
  page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '')

function paintIs(
  px: number[] | undefined,
  rgb: readonly number[],
  what: string,
) {
  for (let k = 0; k < 3; k++)
    expect(Math.abs((px?.[k] ?? 0) - (rgb[k] ?? 0)), what).toBeLessThanOrEqual(
      2,
    )
}

test('ME01: the band, Done, the spread at Fit, the pager, no photos line', async ({
  page,
}) => {
  await open(page, 'Master A')
  // the table runs to the window's foot: no photos line
  await at(
    page.locator('.pk-frame-table'),
    { x: 0, y: 56, width: 1140, height: 844 },
    'table',
  )
  await expect(page.getByRole('region', { name: 'Photos' })).toBeHidden()

  await at(band(page), { x: 0, y: 56, width: 1140, height: 40 }, 'band')
  await expect(band(page)).toHaveAttribute('role', 'status')
  expect(await css(band(page), 'background-color')).toBe(INK)
  const word = band(page).locator('b')
  await expect(word).toHaveText('Editing master A')
  expect(await css(word, 'font-weight')).toBe('600')
  expect(await css(word, 'font-size')).toBe('13px')
  expect(await css(word, 'color')).toBe(PAPER)
  near((await box(word)).x, 16, 'name x')
  const said = band(page).locator('span')
  await expect(said).toHaveText('Changes appear on 11 spreads')
  expect(await css(said, 'font-weight')).toBe('400')
  expect(await css(said, 'color')).toBe(PAPER_72)
  near(
    (await box(said)).x - ((await box(word)).x + (await box(word)).width),
    8,
    'gap',
  )

  await at(done(page), { x: 1070, width: 60, height: 26 }, 'Done')
  near((await box(done(page))).y, 56 + 7, 'Done y')
  expect(await css(done(page), 'border-radius')).toBe('6px')
  expect(await css(done(page), 'background-color')).toBe(PAPER)
  expect(await css(done(page), 'color')).toBe(INK)
  expect(await css(done(page), 'font-weight')).toBe('600')
  expect(await css(done(page), 'font-size')).toBe('12.5px')
  // painted: the band's ink and Done's paper ground on the screen
  const [inkPx, donePx] = await pixelsAt(band(page), [
    { x: 600, y: 20 },
    { x: 1070 + 4, y: 20 },
  ])
  paintIs(inkPx, [18, 19, 17], 'band ink')
  paintIs(donePx, [243, 244, 242], 'Done ground')

  await at(
    page.locator('.pk-design-paper'),
    { x: 42, y: 262, width: 1056, height: 396 },
    'spread',
  )
  await expect(page.locator('.pk-pager-label')).toHaveText('Master A')
  await expect(previous(page)).toBeDisabled()
  await expect(next(page)).toBeEnabled()
  // the master's own texts on it: A's running heads and page numbers
  await expect(
    page.locator('.pk-master-edit .pk-text-frame[data-style="caption"]'),
  ).toHaveCount(2)
  await expect(page.locator('.pk-mo-chip')).toHaveCount(2)
})

test('ME02: master B on the same table, one spread, the last arrow off', async ({
  page,
}) => {
  await open(page, 'Master B')
  await at(band(page), { x: 0, y: 56, width: 1140, height: 40 }, 'band')
  await expect(band(page).locator('b')).toHaveText('Editing master B')
  await expect(band(page).locator('span')).toHaveText(
    'Changes appear on 1 spread',
  )
  await at(done(page), { x: 1070, width: 60, height: 26 }, 'Done')
  await at(
    page.locator('.pk-design-paper'),
    { x: 42, y: 262, width: 1056, height: 396 },
    'spread',
  )
  await expect(page.getByRole('region', { name: 'Photos' })).toBeHidden()
  await expect(page.locator('.pk-pager-label')).toHaveText('Master B')
  await expect(previous(page)).toBeEnabled()
  await expect(next(page)).toBeDisabled()
  // B: its chapter title, no page numbers
  await expect(
    page.locator('.pk-master-edit .pk-text-frame[data-style="title"]'),
  ).toHaveText('Chapter title')
  await expect(page.locator('.pk-mo-chip')).toHaveCount(0)
})

test("the pager pages A ↔ B in the row's order", async ({ page }) => {
  await open(page, 'Master A')
  await next(page).click()
  await expect(band(page).locator('b')).toHaveText('Editing master B')
  await expect(page.locator('.pk-pager-label')).toHaveText('Master B')
  await expect(next(page)).toBeDisabled()
  await previous(page).click()
  await expect(band(page).locator('b')).toHaveText('Editing master A')
  await expect(previous(page)).toBeDisabled()
})

test('Done and Esc go back to the row with the master in focus; a click and Enter open it', async ({
  page,
}) => {
  await open(page, 'Master A')
  await done(page).click()
  await expect(band(page)).toHaveCount(0)
  await expect(row(page)).toBeVisible()
  await expect.poll(() => focusedName(page)).toMatch(/^Master A,/)

  await cell(page, 'B').click()
  await expect(band(page).locator('b')).toHaveText('Editing master B')
  await expect(page.locator('.pk-pager-label')).toHaveText('Master B')
  await page.keyboard.press('Escape')
  await expect(band(page)).toHaveCount(0)
  await expect.poll(() => focusedName(page)).toMatch(/^Master B,/)

  // Enter on the focused master opens it
  await page.keyboard.press('Enter')
  await expect(band(page).locator('b')).toHaveText('Editing master B')
  // the top bar's Whole book goes back too
  await page.getByRole('button', { name: 'Whole book' }).click()
  await expect(row(page)).toBeVisible()
  await expect(band(page)).toHaveCount(0)
})

test("a tag's Edit master A opens it; Done gives the tag its focus again", async ({
  page,
}) => {
  await open(page, 'Master A')
  await done(page).click()
  const tag = page.getByRole('button', {
    name: 'Master of pages 7–8: A Default',
  })
  await tag.click()
  await page.getByRole('menuitem', { name: 'Edit master A' }).click()
  await expect(band(page).locator('b')).toHaveText('Editing master A')
  await expect(band(page).locator('span')).toHaveText(
    'Changes appear on 11 spreads',
  )
  await done(page).click()
  await expect(band(page)).toHaveCount(0)
  await expect
    .poll(() => focusedName(page))
    .toBe('Master of pages 7–8: A Default')
})
