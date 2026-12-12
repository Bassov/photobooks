import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's master menu in the Masters row (redesign stage rd-masters, item M3): Designer spec `rd-masters` 3
// (`MasterCell` "…" 24 × 22, `--tint-on` while open; `MasterMenu` 216 × 107, 6 px under "…", right edges together;
// rows `Rename`, `Default for new spreads` with the 13 px tick on the default, a rule, `Delete`, `--ink-3` on the
// default; its tooltip 234 × 28, 6 px right of the menu, centred on the row), 4.1 (the default moved says so in the
// status line for 2.5 s; Delete asks nothing, its toast by count, `Undo`; the letters after it stay; the off row
// out of the arrow order carries its sentence as its description), 5 (MR03, MR04, MR06, MR07), 6 (M3); hand-off
// 4.1, Studio `09b`, `47`. 1440 × 900, ≤ 0.5 px, colours exact.

const NEXT = '/uikit/next/'
const MR03 = 'Master menu'
const MR04 = 'The default master: Delete off'
const MR06 = 'Default moved to B'
const MR07 = 'Master deleted, with Undo'
const INK = 'rgb(18, 19, 17)'
const INK_3 = 'rgb(142, 146, 139)'
const TINT_ON = 'rgba(18, 19, 17, 0.1)'
const DEFAULT_FIRST = 'Make another master the default first'
const DEFAULT_ROW = 'Default for new spreads'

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

const cells = (page: Page) => page.locator('.pk-mrow .pk-mcell')
const cellOf = (page: Page, letter: string) =>
  page.locator(`.pk-mrow .pk-mcell[data-letter="${letter}"]`)
const more = (page: Page, letter: string) =>
  cellOf(page, letter).locator('.pk-mcell-label > .pk-iconbtn')
const menu = (page: Page) => page.getByRole('menu')
const item = (page: Page, name: string) =>
  menu(page).getByRole('menuitem', { name })
const ticks = (page: Page) => menu(page).locator('[data-checked]')
const toast = (page: Page) => page.locator('.pk-toast')
const tag = (page: Page, pages: string) =>
  page.locator(`.pk-fp-grid .pk-mtag[aria-label^="Master of pages ${pages}:"]`)
const line = (page: Page) => page.locator('.pk-fp-status')

/** The menu under its "…": 216 × 107, 6 px under it, right edges together. */
async function underMore(page: Page, letter: string) {
  const b = await box(more(page, letter))
  const m = await box(menu(page))
  near(b.width, 24, '… width')
  near(b.height, 22, '… height')
  near(m.width, 216, 'menu width')
  near(m.height, 107, 'menu height')
  near(m.y, b.y + b.height + 6, 'menu 6 px under …')
  near(m.x + m.width, b.x + b.width, 'right edges together')
  return m
}

/** Opens a master's menu from its "…". */
async function menuOf(page: Page, letter: string) {
  // a menu still closing would make `menu()` match two; open only once it is gone
  await expect(menu(page)).toHaveCount(0)
  await more(page, letter).click()
  await expect(menu(page)).toBeVisible()
}

async function closeMenu(page: Page) {
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)
}

test('MR03: B’s menu at 540, 268: three rows and a rule, the tick on A only', async ({
  page,
}) => {
  await open(page, MR03)
  const m = await underMore(page, 'B')
  near(m.x, 540, 'menu x')
  near(m.y, 268, 'menu y')
  await expect(menu(page).getByRole('menuitem')).toHaveText([
    'Rename',
    DEFAULT_ROW,
    'Delete',
  ])
  await expect(menu(page).getByRole('separator')).toHaveCount(1)
  // B is under the pointer (lifted), its "…" open on --tint-on; B is not the default: no tick, Delete on
  near(
    (await box(cellOf(page, 'B').locator('.pk-master-paper'))).y,
    100,
    'B lifted',
  )
  await expect(more(page, 'B')).toHaveAttribute('aria-expanded', 'true')
  expect(await css(more(page, 'B'), 'background-color')).toBe(TINT_ON)
  await expect(ticks(page)).toHaveCount(0)
  await expect(item(page, 'Delete')).not.toHaveAttribute(
    'aria-disabled',
    'true',
  )
  expect(await css(item(page, 'Delete'), 'color')).toBe(INK)
  await closeMenu(page)
  await expect(more(page, 'B')).not.toHaveAttribute('aria-expanded', 'true')

  // A, the default: the tick on its middle row, 13 px at the right
  await menuOf(page, 'A')
  await underMore(page, 'A')
  await expect(ticks(page)).toHaveCount(1)
  const t = await box(item(page, DEFAULT_ROW).locator('[data-checked] svg'))
  near(t.width, 13, 'tick width')
  const row = await box(item(page, DEFAULT_ROW))
  expect(t.x + t.width).toBeGreaterThan(row.x + row.width - 12)
  await closeMenu(page)

  // a right click on the cell opens its menu too
  await cellOf(page, 'B').locator('.pk-master-paper').click({ button: 'right' })
  await underMore(page, 'B')
})

test('MR04: the default master’s Delete is off, its tooltip beside the menu', async ({
  page,
}) => {
  await open(page, MR04)
  const m = await underMore(page, 'A')
  const del = item(page, 'Delete')
  await expect(del).toHaveAttribute('aria-disabled', 'true')
  expect(await css(del, 'color')).toBe(INK_3)
  await expect(del).toHaveAccessibleDescription(DEFAULT_FIRST)

  // the tooltip: 234 × 28, its left edge 6 px right of the menu, centred on the row
  const tip = page.getByRole('tooltip')
  await expect(tip).toHaveText(DEFAULT_FIRST)
  const tb = await box(tip)
  const db = await box(del)
  near(tb.width, 234, 'tooltip width')
  near(tb.height, 28, 'tooltip height')
  near(tb.x, m.x + m.width + 6, 'tooltip 6 px right of the menu')
  near(tb.y + tb.height / 2, db.y + db.height / 2, 'centred on the row')

  // painted: the tooltip's ink beside the menu, the menu's surface under the row
  const [[ink = 255] = []] = await pixelsAt(tip, [{ x: 4, y: tb.height / 2 }])
  expect(ink, 'the tooltip in ink').toBeLessThan(60)
  const [[paper = 0] = []] = await pixelsAt(menu(page), [
    { x: m.width - 3, y: db.y - m.y + db.height / 2 },
  ])
  expect(paper, 'the menu’s surface beside it').toBeGreaterThan(200)

  // inert: a click does nothing, A stays; the row is out of the arrow order
  await del.click({ force: true })
  await expect(menu(page)).toBeVisible()
  await expect(cells(page)).toHaveCount(2)
  await item(page, 'Rename').hover()
  await page.keyboard.press('ArrowDown')
  await expect(item(page, DEFAULT_ROW)).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(del).not.toBeFocused()

  // under the pointer: gone when the pointer leaves the row, back after the wait
  await item(page, 'Rename').hover()
  await expect(tip).toHaveCount(0)
  await del.hover({ force: true })
  await expect(tip).toBeVisible()
  await closeMenu(page)
  await expect(tip).toHaveCount(0)
})

test('MR06: the default moved to B: the tick moves, the line stands 2.5 s', async ({
  page,
}) => {
  await open(page, MR06)
  await expect(line(page)).toHaveText('New spreads take master B now')
  near((await box(line(page))).height, 28, 'line height')
  expect(await css(line(page).locator('b'), 'font-weight')).toBe('600')
  expect(await css(line(page).locator('b'), 'color')).toBe(INK)
  await expect(line(page)).toHaveCount(0, { timeout: 5000 })
  // the spreads keep their master
  await expect(tag(page, '3–4')).toHaveText('A')
  await expect(tag(page, '1–2')).toHaveText('B')

  await menuOf(page, 'B')
  await expect(ticks(page)).toHaveCount(1)
  await expect(item(page, 'Delete')).toHaveAttribute('aria-disabled', 'true')
  await closeMenu(page)
  await menuOf(page, 'A')
  await expect(ticks(page)).toHaveCount(0)
  await expect(item(page, 'Delete')).not.toHaveAttribute(
    'aria-disabled',
    'true',
  )

  // back to A from its menu: the line says so, centred at the table's top, for 2.5 s
  await item(page, DEFAULT_ROW).click()
  await expect(menu(page)).toHaveCount(0)
  await expect(line(page)).toHaveText('New spreads take master A now')
  const shown = Date.now()
  const l = await box(line(page))
  near(l.y, 56 + 12, 'line 12 px under the table’s top')
  near(l.x + l.width / 2, 720, 'line centred')
  await expect(line(page)).toHaveCount(0, { timeout: 5000 })
  const stood = Date.now() - shown
  expect(stood, 'the line stands about 2.5 s').toBeGreaterThan(2000)
  expect(stood).toBeLessThan(3500)

  // on the default the row does nothing and says nothing
  await menuOf(page, 'A')
  await item(page, DEFAULT_ROW).click()
  await expect(line(page)).toHaveCount(0)
})

test('MR07: Delete asks nothing; the three sentences; Undo brings it all back', async ({
  page,
}) => {
  await open(page, MR07)
  // one spread: pages 1–2 take A
  await expect(toast(page)).toContainText(
    'Master B deleted. Pages 1–2 use master A now',
  )
  await expect(cells(page)).toHaveCount(1)
  await expect(tag(page, '1–2')).toHaveText('A')
  await expect(cellOf(page, 'A').locator('.pk-mcell-count')).toHaveText(
    'used on 54 spreads',
  )
  await toast(page).getByRole('button', { name: 'Undo' }).click()
  await expect(cells(page)).toHaveCount(2)
  await expect(cells(page).nth(1)).toHaveAttribute('data-letter', 'B')
  near((await box(cells(page).nth(1))).x, 397, 'B in its place')
  await expect(tag(page, '1–2')).toHaveText('B')
  await expect(cellOf(page, 'B').locator('.pk-mcell-count')).toHaveText(
    'used on 1 spread',
  )

  // none: a new master C deleted
  await page.getByRole('button', { name: 'New master' }).click()
  // New master opens C (r67 M221); Done brings the row back with C third
  const band = page.locator('.pk-band')
  await expect(band.locator('b')).toHaveText('Editing master C')
  await band.getByRole('button', { name: 'Done' }).click()
  await expect(band).toHaveCount(0)
  await menuOf(page, 'C')
  await item(page, 'Delete').click()
  await expect(toast(page)).toContainText('Master C deleted')
  await expect(toast(page)).not.toContainText('use master')
  // focus goes to the master before it (Spec 4.1), the cell itself since M4
  await expect(cellOf(page, 'B')).toBeFocused()
  await toast(page).getByRole('button', { name: 'Undo' }).click()
  await expect(cells(page)).toHaveCount(3)

  // several: B on four spreads; the letters after it stay
  for (const pages of ['3–4', '5–6', '9–10']) {
    await tag(page, pages).click()
    await item(page, 'B Chapter opener').click()
    // the tag menu closes (exit animation) before the next menu opens: one menu at a time
    await expect(menu(page)).toHaveCount(0)
    await expect(tag(page, pages)).toHaveText('B')
  }
  await menuOf(page, 'B')
  await item(page, 'Delete').click()
  await expect(toast(page)).toContainText(
    'Master B deleted. Its 4 spreads use master A now',
  )
  await expect(cells(page).nth(1)).toHaveAttribute('data-letter', 'C')
  await expect(cells(page).nth(1).locator('.pk-mcell-name')).toHaveText(
    'CUntitled',
  )
  for (const pages of ['1–2', '3–4', '5–6', '9–10'])
    await expect(tag(page, pages)).toHaveText('A')

  await toast(page).getByRole('button', { name: 'Undo' }).click()
  await expect(cells(page).locator('.pk-mcell-name > i')).toHaveText([
    'A',
    'B',
    'C',
  ])
  for (const pages of ['1–2', '3–4', '5–6', '9–10'])
    await expect(tag(page, pages)).toHaveText('B')
  await expect(cellOf(page, 'B').locator('.pk-mcell-count')).toHaveText(
    'used on 4 spreads',
  )
})
