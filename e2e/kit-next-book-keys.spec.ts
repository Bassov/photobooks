import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's keys in the whole book (redesign stage rd-book, item B4): Designer spec `rd-book` 3 (FlatplanCell's
// focus: outline 2 px ink, offset 4, radius 3), 4.7 (every cell takes focus, one Tab stop; ← → reading order, ↑ ↓
// the column, Home and End; Enter opens; `S`, Del, Alt ↑ and Alt ↓ on spreads; the status line after a move; the
// Shortcuts sheet's 31 rows), 6 (B4) and the hand-off 4.7 (`33` row 1); rd-cover-3 4.10.3 (the cell is the one Tab
// stop, its `:focus-visible` is the focus). Scenario WB04 on `#/full/spread-list-panel`; real keys; sizes ≤ 0.5 px,
// colours exact.

const NEXT = '/uikit/next/'
const SLUG = 'spread-list-panel'
const INK = 'rgb(18, 19, 17)'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(cells(page).first()).toBeVisible()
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
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const book = (page: Page) => page.getByRole('region', { name: 'Whole book' })
const grid = (page: Page) => book(page).getByRole('list')
const cells = (page: Page) => grid(page).getByRole('listitem')
const spreads = (page: Page) =>
  grid(page).locator('.pk-fp-cell[data-kind="spread"]')
const cell = (page: Page, name: string) =>
  grid(page).getByRole('listitem', { name, exact: true })
const paperOf = (c: Locator) => c.locator('.pk-fp-paper')
const shuffleOf = (c: Locator) =>
  c.getByRole('button', { name: /^Shuffle pages/ })
const moreOf = (c: Locator) => c.locator('.pk-fp-end [aria-haspopup]')
const focused = (page: Page) => grid(page).locator('.pk-fp-cell:focus')
const toast = (page: Page) => page.locator('.pk-toast')
const status = (page: Page) => page.locator('.pk-fp-status')

/** The name of the cell with the focus (its `aria-label`), or null when the focus is outside the book's cells. */
const focusName = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement
    return el?.classList.contains('pk-fp-cell')
      ? el.getAttribute('aria-label')
      : null
  })

/** The spreads' names in reading order. */
const names = (page: Page) =>
  spreads(page).evaluateAll((els) =>
    els.map((e) => e.getAttribute('aria-label') ?? ''),
  )

/** A spread's look (its layout and photos, not its page numbers), to follow it to another place. */
const looks = (page: Page) =>
  spreads(page).evaluateAll((els) =>
    els.map((el) =>
      [
        el.querySelector('.pk-spread')?.getAttribute('data-layout') ?? '',
        ...[...el.querySelectorAll('img')].map((i) => i.getAttribute('src')),
      ].join(' '),
    ),
  )
/** The look of the spread with the focus: its place among the spreads. */
const focusedLook = async (page: Page) => {
  const at = await spreads(page).evaluateAll((els) =>
    els.indexOf(document.activeElement as HTMLElement),
  )
  return (await looks(page))[at]
}

test('WB04: pages 11–12 has the focus: the ring 2 px ink 4 px away, radius 3, around paper and label row; its right end shown', async ({
  page,
}) => {
  await open(page, 'Keyboard focus')
  const c = cell(page, 'Pages 11–12')
  await expect(c).toBeFocused()
  expect(await c.evaluate((el) => el.matches(':focus-visible'))).toBe(true)
  // the sixth spread: row 2, column 3 of `02` (19 + 2 × 284, 80 + 143.75: the book scrolls, 24 above), 266 × 123.75
  const b = await box(c)
  near(b.x, 587, 'cell x')
  near(b.y, 223.75, 'cell y')
  near(b.width, 266, 'cell width')
  near(b.height, 123.75, 'cell height')
  expect(await css(c, 'outline-style')).toBe('solid')
  expect(await css(c, 'outline-width')).toBe('2px')
  expect(await css(c, 'outline-color')).toBe(INK)
  expect(await css(c, 'outline-offset')).toBe('4px')
  expect(await css(c, 'border-radius')).toBe('3px')
  // the row shows `Shuffle` and "…" as under the pointer (hand-off 4.7); the paper does not lift
  await expect(shuffleOf(c)).toBeVisible()
  await expect(moreOf(c)).toBeVisible()
  expect(await css(paperOf(c), 'transform')).toBe('none')
  // no other cell is ringed
  const ringed = await cells(page).evaluateAll((els) =>
    els
      .filter((e) => getComputedStyle(e).outlineStyle !== 'none')
      .map((e) => e.getAttribute('aria-label')),
  )
  expect(ringed).toEqual(['Pages 11–12'])
})

test('WB04 by paint: the ring is drawn 4 to 6 px outside the cell on each side, and gone with the focus', async ({
  page,
}) => {
  await open(page, 'Keyboard focus')
  const c = cell(page, 'Pages 11–12')
  await expect(c).toBeFocused()
  const s = await box(book(page))
  const b = await box(c)
  // the middle of each side of the ring: 5 px out (between offset 4 and 4 + 2)
  const sides = [
    { x: b.x - 5 - s.x, y: b.y + b.height / 2 - s.y },
    { x: b.x + b.width + 5 - s.x, y: b.y + b.height / 2 - s.y },
    { x: b.x + b.width / 2 - s.x, y: b.y - 5 - s.y },
    { x: b.x + b.width / 2 - s.x, y: b.y + b.height + 5 - s.y },
  ]
  for (const p of await pixelsAt(book(page), sides))
    for (const v of p.slice(0, 3)) expect(v).toBeLessThan(40)
  // Tab takes the focus out of the book: the table's light ground there again
  await page.keyboard.press('Tab')
  await expect(c).not.toBeFocused()
  for (const p of await pixelsAt(book(page), sides))
    for (const v of p.slice(0, 3)) expect(v).toBeGreaterThan(200)
})

test('one Tab stop: Tab leaves the book in one step, Shift Tab comes back to the cell last focused', async ({
  page,
}) => {
  await open(page, 'Keyboard focus')
  await expect(grid(page).locator('[tabindex="0"]')).toHaveCount(1)
  await expect(cell(page, 'Pages 11–12')).toHaveAttribute('tabindex', '0')
  // the right end's buttons are out of the Tab order
  for (const btn of await grid(page).getByRole('button').all())
    await expect(btn).toHaveAttribute('tabindex', '-1')
  await page.keyboard.press('Tab')
  expect(await focusName(page)).toBeNull()
  expect(
    await grid(page).evaluate((g) => g.contains(document.activeElement)),
  ).toBe(false)
  await page.keyboard.press('Shift+Tab')
  expect(await focusName(page)).toBe('Pages 11–12')
  // walk to another cell: it becomes the Tab stop
  await page.keyboard.press('ArrowRight')
  expect(await focusName(page)).toBe('Pages 13–14')
  await expect(grid(page).locator('[tabindex="0"]')).toHaveCount(1)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Shift+Tab')
  expect(await focusName(page)).toBe('Pages 13–14')
})

test('Tab enters the book at the first spread when no cell had the focus', async ({
  page,
}) => {
  await open(page, 'Book')
  await expect(grid(page).locator('[tabindex="0"]')).toHaveCount(1)
  const first = spreads(page).first()
  await expect(first).toHaveAttribute('tabindex', '0')
  await expect(first).toHaveAttribute('aria-label', 'Pages 1–2')
  await expect(cell(page, 'Cover')).toHaveAttribute('tabindex', '-1')
})

test('← → walk in reading order, ↑ ↓ keep the column, Home and End the first and last spread', async ({
  page,
}) => {
  await open(page, 'Keyboard focus')
  const all = await cells(page).evaluateAll((els) =>
    els.map((e) => e.getAttribute('aria-label') ?? ''),
  )
  const sp = await names(page)
  const at = all.indexOf('Pages 11–12')
  await page.keyboard.press('ArrowLeft')
  expect(await focusName(page)).toBe(all[at - 1])
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  expect(await focusName(page)).toBe(all[at + 1])
  await page.keyboard.press('ArrowLeft')
  // five columns at 1440: ↑ and ↓ go five cells back and on
  await page.keyboard.press('ArrowUp')
  expect(await focusName(page)).toBe(all[at - 5])
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  expect(await focusName(page)).toBe(all[at + 5])
  // no cell below in the column: the focus stays (twelve rows: nine more to the last)
  for (let k = 0; k < 9; k++) await page.keyboard.press('ArrowDown')
  const low = await focusName(page)
  await page.keyboard.press('ArrowDown')
  expect(await focusName(page)).toBe(low)
  await page.keyboard.press('Home')
  expect(await focusName(page)).toBe(sp[0])
  await page.keyboard.press('End')
  expect(await focusName(page)).toBe(sp.at(-1))
  // the walk goes past the spreads to the endpaper and the back cover, and stops at the book's end
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  expect(await focusName(page)).toBe('Back cover')
  await page.keyboard.press('ArrowRight')
  expect(await focusName(page)).toBe('Back cover')
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  expect(await focusName(page)).toBe('Cover')
  await page.keyboard.press('ArrowLeft')
  expect(await focusName(page)).toBe('Cover')
  // the focus from the keyboard shows the ring on the cell it reached
  expect(await css(focused(page), 'outline-width')).toBe('2px')
})

test('Enter opens the spread; on the cover it does nothing here', async ({
  page,
}) => {
  await open(page, 'Keyboard focus')
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  expect(await focusName(page)).toBe('Cover')
  await page.keyboard.press('Enter')
  await expect(book(page)).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  expect(await focusName(page)).toBe('Pages 11–12')
  await page.keyboard.press('Enter')
  await expect(book(page)).toHaveCount(0)
  await expect(page.locator('.pk-pager-label').first()).toContainText('11–12')
})

test('S shuffles the spread with the focus; on the cover it does nothing', async ({
  page,
}) => {
  await open(page, 'Keyboard focus')
  const c = cell(page, 'Pages 11–12')
  const before = await looks(page)
  await page.keyboard.press('s')
  await expect.poll(async () => (await looks(page))[5]).not.toBe(before[5])
  const after = await looks(page)
  // only that spread changed; the focus stays on it
  expect(after.filter((l, i) => l !== before[i])).toHaveLength(1)
  await expect(c).toBeFocused()
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('s')
  expect(await looks(page)).toEqual(after)
})

test('Del deletes the spread: the toast with Undo, the focus on the spread now in its place; Undo puts it back', async ({
  page,
}) => {
  await open(page, 'Keyboard focus')
  const before = await looks(page)
  const n = before.length
  await page.keyboard.press('Delete')
  await expect(spreads(page)).toHaveCount(n - 1)
  await expect(toast(page)).toContainText('Spread deleted.')
  // the next spread (was 13–14) is now pages 11–12 and has the focus
  expect(await focusName(page)).toBe('Pages 11–12')
  expect(await focusedLook(page)).toBe(before[6])
  await toast(page).getByRole('button', { name: 'Undo' }).click()
  await expect(spreads(page)).toHaveCount(n)
  expect(await looks(page)).toEqual(before)
})

test('Alt ↑ and Alt ↓ move the spread one place; the focus goes with it; the status line says where', async ({
  page,
}) => {
  await open(page, 'Keyboard focus')
  const before = await looks(page)
  await page.keyboard.press('Alt+ArrowUp')
  await expect(status(page)).toHaveText('Pages 11–12 moved before 9–10')
  const moved = await looks(page)
  expect(moved[4]).toBe(before[5])
  expect(moved[5]).toBe(before[4])
  expect(await focusName(page)).toBe('Pages 9–10')
  expect(await focusedLook(page)).toBe(before[5])
  // the status line at the table's top centre, 28 tall, rd-frame's line
  await expect(status(page)).toHaveAttribute('role', 'status')
  const sb = await box(status(page))
  near(sb.height, 28, 'status height')
  near(sb.x + sb.width / 2, 720, 'status centre')
  near(sb.y, 56 + 12, 'status top')
  await page.keyboard.press('Alt+ArrowDown')
  await expect(status(page)).toHaveText('Pages 9–10 moved after 11–12')
  expect(await looks(page)).toEqual(before)
  expect(await focusName(page)).toBe('Pages 11–12')
  // another key lets the line go
  await page.keyboard.press('ArrowRight')
  await expect(status(page)).toHaveCount(0)
  // the first spread goes no earlier, the cover does not move
  await page.keyboard.press('Home')
  await page.keyboard.press('Alt+ArrowUp')
  await expect(status(page)).toHaveCount(0)
  expect(await looks(page)).toEqual(before)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Alt+ArrowDown')
  expect(await focusName(page)).toBe('Cover')
  expect(await looks(page)).toEqual(before)
})

test('Del on the cover does nothing; Shift F10 opens the spread`s menu, Esc closes it', async ({
  page,
}) => {
  await open(page, 'Keyboard focus')
  const n = await spreads(page).count()
  await page.keyboard.press('Shift+F10')
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  await expect(menu.getByRole('menuitem')).toHaveText([
    'Add spread after',
    'Duplicate',
    'Delete',
  ])
  // the menu takes the focus once it stands; Esc closes it and the focus is back in the cell
  await expect
    .poll(() =>
      page.evaluate(() => !!document.activeElement?.closest('[role="menu"]')),
    )
    .toBe(true)
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect
    .poll(() => grid(page).evaluate((g) => g.contains(document.activeElement)))
    .toBe(true)
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Delete')
  await expect(spreads(page)).toHaveCount(n)
  await expect(toast(page)).toHaveCount(0)
})

test('the Shortcuts sheet has 35 rows: Open the spread, Previous, next spread and Shuffle the spread are back', async ({
  page,
}) => {
  await open(page, 'Keyboard focus')
  await page.keyboard.press('?')
  const sheet = page.getByRole('dialog', { name: 'Shortcuts', exact: true })
  await expect(sheet).toBeVisible()
  // 35 since rd-design D21 brought Design's missing keys (spec rd-design 4.12)
  await expect(sheet.locator('.pk-keyrow')).toHaveCount(35)
  const row = (what: string) =>
    sheet.locator('.pk-keyrow').filter({
      has: page.locator('.pk-keyrow-what').getByText(what, { exact: true }),
    })
  await expect(row('Open the spread').locator('kbd')).toHaveText(['Enter'])
  await expect(row('Previous, next spread').locator('kbd')).toHaveText([
    '←',
    '→',
  ])
  await expect(row('Shuffle the spread').locator('kbd')).toHaveText(['S'])
  // in the board's order (`02d`)
  const group = await sheet
    .locator('.pk-keycol')
    .nth(1)
    .locator('.pk-keyrow-what')
    .allTextContents()
  expect(group.slice(0, 6)).toEqual([
    'Open the spread',
    'Previous, next spread',
    'Move the spread',
    'Shuffle the spread',
    'Cycle the layouts',
    'Remove the photo or the spread',
  ])
})
