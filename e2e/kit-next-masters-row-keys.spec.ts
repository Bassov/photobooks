import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's Masters row, its names and keys (redesign stage rd-masters, item M4): Designer spec `rd-masters` 3
// (`NameInPlace` 22 tall, at least 168 wide, radius 6, --surface, inset 1.5 px ink, its left edge 1 px left of the
// name; the count not shown while it is open; `MasterCell` focus: 2 px ink, 4 px off), 4.1 (Rename: Enter or a press
// elsewhere keeps, Esc and an empty field leave the old name; Keys: one Tab stop, ← → ↑ ↓ Home End, Enter opens, F2
// renames, Shift F10 opens the menu, Del deletes, on the default the sentence in the status line; a cell is a button
// named by its master; a long name cut so that the count and "…" stay whole, 8 px apart, its tooltip the name;
// five masters: row 385, three a line), 5 (MR05, MR10, MR11) and 6 (M4); hand-off 4.1, Studio `47`, `mockup.png`.
// 1440 × 900, ≤ 0.5 px, colours exact.

const NEXT = '/uikit/next/'
const MR05 = 'Rename'
const MR10 = 'Three masters, one in focus'
const MR11 = 'Five masters, a long name'
const INK = 'rgb(18, 19, 17)'
const DEFAULT_FIRST = 'Make another master the default first'
const LONG = 'Chapter opener with a full-bleed photograph and a long title'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/masters-row?scenario=${encodeURIComponent(scenario)}`,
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

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const row = (page: Page) => page.locator('.pk-mrow')
const cells = (page: Page) => page.locator('.pk-mrow .pk-mcell')
const cellOf = (page: Page, letter: string) =>
  page.locator(`.pk-mrow .pk-mcell[data-letter="${letter}"]`)
const field = (page: Page) => page.locator('.pk-mrow .pk-mfld')
const nameOf = (page: Page, letter: string) =>
  cellOf(page, letter).locator('.pk-mcell-name > span')
const countOf = (page: Page, letter: string) =>
  cellOf(page, letter).locator('.pk-mcell-count')
const more = (page: Page, letter: string) =>
  cellOf(page, letter).locator('.pk-mcell-label > .pk-iconbtn')
const newMaster = (page: Page) => page.locator('.pk-mrow .pk-newmaster')
const menu = (page: Page) => page.getByRole('menu')
const line = (page: Page) => page.locator('.pk-fp-status')

test('MR05: the name typed in place, 22 tall, at least 168, inset ink; the count gone', async ({
  page,
}) => {
  await open(page, MR05)
  const b = cellOf(page, 'B')
  await expect(field(page)).toBeFocused()
  await expect(field(page)).toHaveValue('Chapter opener')
  await expect(field(page)).toHaveAccessibleName('Name of master B')
  // the whole name selected
  expect(
    await field(page).evaluate((el: HTMLInputElement) => [
      el.selectionStart,
      el.selectionEnd,
    ]),
  ).toEqual([0, 'Chapter opener'.length])
  const f = await box(field(page))
  near(f.height, 22, 'field height')
  expect(f.width).toBeGreaterThanOrEqual(168 - 0.5)
  // its left edge 1 px left of where the name began: the letter, 8 px, the name (A's row shows where)
  const letter = await box(b.locator('.pk-mcell-name > i'))
  near(f.x, letter.x + letter.width + 8 - 1, 'field left')
  // centred on the label row
  const label = await box(b.locator('.pk-mcell-label'))
  near(f.y + f.height / 2, label.y + label.height / 2, 'field centre')
  expect(await css(field(page), 'box-shadow')).toBe(
    `${INK} 0px 0px 0px 1.5px inset`,
  )
  expect(await css(field(page), 'border-radius')).toBe('6px')
  expect(await css(field(page), 'font-weight')).toBe('600')
  expect(await css(field(page), 'font-size')).toBe('12.5px')
  expect(await css(field(page), 'padding-left')).toBe('7px')
  await expect(countOf(page, 'B')).toHaveCount(0)
  await expect(countOf(page, 'A')).toHaveText('used on 53 spreads')
  // the inset painted: ink in the left edge's first pixels (the 1.5 px meets the pixel grid anywhere), the surface
  // past it
  const [inside = [], ...edge] = await pixelsAt(field(page), [
    { x: 4, y: 3 },
    ...[0, 1, 2].map((x) => ({ x, y: f.height / 2 })),
  ])
  expect(Math.min(...edge.map((p) => p[0] ?? 255)), 'inset ink').toBeLessThan(
    60,
  )
  expect(inside[0] ?? 0, 'surface inside').toBeGreaterThan(200)
})

test('MR05: Enter keeps the trimmed name; Esc and an empty field leave the old one', async ({
  page,
}) => {
  await open(page, MR05)
  const b = cellOf(page, 'B')
  await field(page).fill('  Openers  ')
  await page.keyboard.press('Enter')
  await expect(field(page)).toHaveCount(0)
  await expect(nameOf(page, 'B')).toHaveText('Openers')
  await expect(countOf(page, 'B')).toHaveText('used on 1 spread')
  await expect(b).toBeFocused()
  // F2 again: Esc leaves it
  await page.keyboard.press('F2')
  await expect(field(page)).toBeFocused()
  await page.keyboard.type('Something else')
  await page.keyboard.press('Escape')
  await expect(field(page)).toHaveCount(0)
  await expect(nameOf(page, 'B')).toHaveText('Openers')
  await expect(b).toBeFocused()
  // an empty field leaves it too
  await page.keyboard.press('F2')
  await field(page).fill('   ')
  await page.keyboard.press('Enter')
  await expect(nameOf(page, 'B')).toHaveText('Openers')
  // a press elsewhere keeps it; the tag menus read the new name
  await page.keyboard.press('F2')
  await field(page).fill('Opener')
  await page.locator('.pk-mrow-hint').click()
  await expect(field(page)).toHaveCount(0)
  await expect(nameOf(page, 'B')).toHaveText('Opener')
})

test('MR05: Rename in the master menu opens the field', async ({ page }) => {
  await open(page, MR10)
  await more(page, 'A').click()
  await menu(page).getByRole('menuitem', { name: 'Rename' }).click()
  await expect(field(page)).toBeFocused()
  await expect(field(page)).toHaveValue('Default')
  await expect(countOf(page, 'A')).toHaveCount(0)
  await page.keyboard.type('Body')
  await page.keyboard.press('Enter')
  await expect(nameOf(page, 'A')).toHaveText('Body')
})

test('MR10: C in focus, the ring 2 px ink 4 px off and painted; cells named', async ({
  page,
}) => {
  await open(page, MR10)
  const c = cellOf(page, 'C')
  await expect(c).toBeFocused()
  expect(await c.evaluate((el) => el.matches(':focus-visible'))).toBe(true)
  expect(await css(c, 'outline-style')).toBe('solid')
  expect(await css(c, 'outline-width')).toBe('2px')
  expect(await css(c, 'outline-color')).toBe(INK)
  expect(await css(c, 'outline-offset')).toBe('4px')
  expect(await css(c, 'border-radius')).toBe('3px')
  // the ring painted: 5 px left of the cell, half way down, is ink; 2 px left of the cell is not
  const cb = await box(c)
  const host = page.locator('.pk-mrow-cells')
  const hb = await box(host)
  const [ring = [], gap = []] = await pixelsAt(host, [
    { x: cb.x - hb.x - 5, y: cb.y - hb.y + cb.height / 2 },
    { x: cb.x - hb.x - 2, y: cb.y - hb.y + cb.height / 2 },
  ])
  expect(ring[0] ?? 255, 'ring ink').toBeLessThan(60)
  expect(gap[0] ?? 0, 'the 4 px gap').toBeGreaterThan(200)
  // one Tab stop
  await expect(page.locator('.pk-mrow-cells [tabindex="0"]')).toHaveCount(1)
  await expect(
    page.getByRole('group', { name: 'Masters' }).getByRole('button', {
      name: 'Master A, Default, used on 53 spreads, default for new spreads',
      exact: true,
    }),
  ).toHaveCount(1)
  await expect(
    page.getByRole('button', {
      name: 'Master B, Chapter opener, used on 1 spread',
      exact: true,
    }),
  ).toHaveCount(1)
  await expect(
    page.getByRole('button', {
      name: 'Master C, Untitled, not used yet',
      exact: true,
    }),
  ).toHaveCount(1)
})

test('MR10: arrows, Home and End walk the row; Tab leaves it at once', async ({
  page,
}) => {
  await open(page, MR10)
  await page.keyboard.press('ArrowLeft')
  await expect(cellOf(page, 'B')).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(newMaster(page)).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(newMaster(page)).toBeFocused()
  await page.keyboard.press('Home')
  await expect(cellOf(page, 'A')).toBeFocused()
  await page.keyboard.press('End')
  await expect(newMaster(page)).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(cellOf(page, 'C')).toBeFocused()
  // the stop moved with the focus: Shift Tab out and Tab back in lands on C
  await page.keyboard.press('Shift+Tab')
  await expect(cellOf(page, 'C')).not.toBeFocused()
  await page.keyboard.press('Tab')
  await expect(cellOf(page, 'C')).toBeFocused()
})

test('MR10: Enter opens C, F2 renames, Shift F10 opens the menu', async ({
  page,
}) => {
  await open(page, MR10)
  const c = cellOf(page, 'C')
  // Enter opens the master in focus (r67 M221); Esc comes back to the row, the focus on C
  const band = page.locator('.pk-band')
  await page.keyboard.press('Enter')
  await expect(band.locator('b')).toHaveText('Editing master C')
  await page.keyboard.press('Escape')
  await expect(band).toHaveCount(0)
  await expect(c).toBeFocused()
  await expect(field(page)).toHaveCount(0)
  await expect(menu(page)).toHaveCount(0)
  await page.keyboard.press('F2')
  await expect(field(page)).toBeFocused()
  await expect(field(page)).toHaveValue('Untitled')
  await page.keyboard.press('Escape')
  await expect(c).toBeFocused()
  await page.keyboard.press('Shift+F10')
  await expect(menu(page)).toBeVisible()
  await expect(more(page, 'C')).toHaveAttribute('aria-expanded', 'true')
  await expect(menu(page).getByRole('menuitem')).toHaveText([
    'Rename',
    'Default for new spreads',
    'Delete',
  ])
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)
  await expect(c).toBeFocused()
})

test('MR10: Del deletes C and focus goes to B; on A the sentence, nothing deleted', async ({
  page,
}) => {
  await open(page, MR10)
  await page.keyboard.press('Delete')
  await expect(cellOf(page, 'C')).toHaveCount(0)
  await expect(page.locator('.pk-toast')).toContainText('Master C deleted')
  await expect(cellOf(page, 'B')).toBeFocused()
  await page.keyboard.press('Home')
  await expect(cellOf(page, 'A')).toBeFocused()
  await page.keyboard.press('Delete')
  await expect(line(page)).toHaveText(DEFAULT_FIRST)
  await expect(cells(page)).toHaveCount(2)
  await expect(cellOf(page, 'A')).toBeFocused()
  await expect(line(page)).toHaveCount(0, { timeout: 4000 })
})

test('MR11: five masters, row 385, three a line; E cut, its count and "…" whole, 8 apart', async ({
  page,
}) => {
  await open(page, MR11)
  near((await box(row(page))).height, 385, 'row height')
  await expect(cells(page)).toHaveCount(5)
  const ys = await Promise.all(
    ['A', 'B', 'C', 'D', 'E'].map(async (l) => (await box(cellOf(page, l))).y),
  )
  near(ys[1] ?? 0, ys[0] ?? 0, 'B on the first line')
  near(ys[2] ?? 0, ys[0] ?? 0, 'C on the first line')
  near((ys[3] ?? 0) - (ys[0] ?? 0), 175, 'D on the second line')
  near(ys[4] ?? 0, ys[3] ?? 0, 'E on the second line')
  near(
    (await box(newMaster(page))).y,
    ys[3] ?? 0,
    'New master on the second line',
  )
  const name = nameOf(page, 'E')
  await expect(name).toHaveText(LONG)
  expect(
    await name.evaluate((el) => el.scrollWidth > el.clientWidth),
    'the name cut',
  ).toBe(true)
  expect(await css(name, 'text-overflow')).toBe('ellipsis')
  const count = countOf(page, 'E')
  await expect(count).toHaveText('used on 2 spreads')
  expect(
    await count.evaluate((el) => el.scrollWidth <= el.clientWidth),
    'the count whole',
  ).toBe(true)
  const n = await box(name)
  const k = await box(count)
  const m = await box(more(page, 'E'))
  near(k.x - (n.x + n.width), 8, 'name to count')
  near(m.x - (k.x + k.width), 8, 'count to "…"')
  near(m.width, 24, '"…" width')
  const cell = await box(cellOf(page, 'E'))
  near(m.x + m.width, cell.x + cell.width - 1, '"…" at the right end')
  // a short name is whole and its "…" stays at the right end
  expect(
    await nameOf(page, 'C').evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true)
})

test('MR11: the cut name is its tooltip; a whole name has none', async ({
  page,
}) => {
  await open(page, MR11)
  const tip = page.locator('.pk-tip', { hasText: LONG })
  // under the pointer, after the tooltip's wait: the whole name, above the cut one
  await cellOf(page, 'E').locator('.pk-master-paper').hover()
  await expect(tip).toBeVisible()
  await expect(tip).toHaveText(LONG)
  const t = await box(tip)
  const n = await box(nameOf(page, 'E'))
  expect(t.y + t.height, 'above the name').toBeLessThanOrEqual(n.y)
  await page.mouse.move(5, 5)
  await expect(tip).toHaveCount(0)
  // with the keyboard's focus it stands at once on a cut name, never on a whole one
  await page.keyboard.press('Tab')
  await cellOf(page, 'A').focus()
  await page.keyboard.press('End')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowUp')
  await expect(cellOf(page, 'B')).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(cellOf(page, 'C')).toBeFocused()
  await expect(page.locator('.pk-tip')).toHaveCount(0)
  await page.keyboard.press('ArrowDown')
  await expect(newMaster(page)).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(cellOf(page, 'E')).toBeFocused()
  await expect(tip).toBeVisible()
})
