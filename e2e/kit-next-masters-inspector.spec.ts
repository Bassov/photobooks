import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's master panel (redesign stage rd-masters, item M9): Designer spec `rd-masters` 3 (`MasterInspector`:
// header 65.9 `Master A` `Default, used on 53 spreads`; `Name` 77, field 268 × 28; `Grid` 336.2 with no `From
// master` / `Custom`, two blocks and `Same on all sides`; `Page numbers` 131.1, the note and `Change in Book
// settings`, 101.1 with the switch off), 4.4 (what changes on a master shows at once in its picture in the row and
// on the spreads that take it; page numbers off: the `#` chips leave), 5 (ME01, ME02 the panel, ME09), 6 (M9);
// hand-off 4.4 `10b` (B's numbers). 1440 × 900, ≤ 0.5 px.

const NEXT = '/uikit/next/'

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

const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const header = (page: Page) => panel(page).locator('.pk-insp-h')
const sections = (page: Page) => panel(page).locator('.pk-sec')
const field = (page: Page, name: string) =>
  panel(page).getByRole('textbox', { name, exact: true })
const numbersSwitch = (page: Page) =>
  panel(page).getByRole('switch', { name: 'Show on this master' })
const sameSwitch = (page: Page) =>
  panel(page).getByRole('switch', { name: 'Same on all sides' })
const rowCell = (page: Page, letter: string) =>
  page.locator(`.pk-mrow .pk-mcell[data-letter="${letter}"]`)
const spreadCell = (page: Page, i: number) =>
  page.locator('.pk-fp-cell[data-kind="spread"]').nth(i)
const done = (page: Page) =>
  page.locator('.pk-band').getByRole('button', { name: 'Done' })

async function heights(page: Page) {
  const hs: number[] = []
  for (const s of await sections(page).all()) hs.push((await box(s)).height)
  return hs
}

/** The grid's column edges, by paint: a scan across the left page of `under` (rd-design `GridUnder`, inset 0 on
 *  the paper) at `y` (a fraction of its height) counts the runs of the columns' 1 px cyan lines (`rgba(0, 163, 224,
 *  .4)`; the margin box's lines fall on the outer ones). Two runs a column. `side` `r`: the right page instead. */
async function columnEdges(under: Locator, y: number, side: 'l' | 'r' = 'l') {
  const b = await box(under)
  const at = Math.round(b.height * y)
  const from = side === 'l' ? 1 : Math.ceil(b.width / 2) + 1
  const xs = Array.from(
    { length: Math.floor(b.width / 2) - 2 },
    (_, i) => from + i,
  )
  const px = await pixelsAt(
    under,
    xs.map((x) => ({ x, y: at })),
  )
  let runs = 0
  let inRun = false
  for (const p of px) {
    const cyan = (p[2] ?? 0) - (p[0] ?? 0) > 40
    if (cyan && !inRun) runs++
    inRun = cyan
  }
  return runs
}

test('ME01: the panel beside the band: header 65.9, Name 77, Grid 336.2, Page numbers 131.1', async ({
  page,
}) => {
  await open(page, 'Master A')
  const p = await box(panel(page))
  near(p.x, 1140, 'panel x')
  near(p.width, 300, 'panel width')
  const h = await box(header(page))
  near(h.y, 56, 'header y')
  near(h.height, 65.9, 'header height')
  await expect(header(page)).toContainText('Master A')
  await expect(header(page)).toContainText('Default, used on 53 spreads')

  await expect(sections(page)).toHaveCount(3)
  await expect(sections(page).nth(0)).toContainText('Name')
  await expect(sections(page).nth(1)).toContainText('Grid')
  await expect(sections(page).nth(2)).toContainText('Page numbers')
  const [name, grid, numbers] = await heights(page)
  near(name ?? 0, 77, 'Name')
  near(grid ?? 0, 336.2, 'Grid')
  near(numbers ?? 0, 131.1, 'Page numbers')

  const nameField = panel(page).locator('.pk-sec').nth(0).locator('.pk-fld')
  const f = await box(nameField)
  near(f.width, 268, 'Name field width')
  near(f.height, 28, 'Name field height')
  await expect(field(page, 'Name')).toHaveValue('Default')

  // a master's grid is its own: no `From master` / `Custom`, no `Reset to master`
  await expect(panel(page).getByText('From master')).toHaveCount(0)
  await expect(panel(page).getByText('Custom')).toHaveCount(0)
  await expect(panel(page).getByText('Reset to master')).toHaveCount(0)
  await expect(sameSwitch(page)).toBeChecked()
  for (const [label, v] of [
    ['Columns', '6'],
    ['Rows', '4'],
    ['Gutter', '5'],
    ['Row gap', '5'],
    ['Top', '18'],
    ['Bottom', '18'],
    ['Inside', '18'],
    ['Outside', '18'],
  ] as const)
    await expect(field(page, label), label).toHaveValue(v)

  await expect(numbersSwitch(page)).toBeChecked()
  await expect(sections(page).nth(2)).toContainText(
    'In the outer corners, as 1, 2, 3',
  )
  await expect(
    panel(page).getByRole('link', { name: 'Change in Book settings' }),
  ).toBeVisible()
})

test("ME02: master B's numbers: 6, 3, 5, 5; 76, 18, 18, 18; Same on all sides off; page numbers off", async ({
  page,
}) => {
  await open(page, 'Master B')
  await expect(header(page)).toContainText('Master B')
  await expect(header(page)).toContainText('Chapter opener, used on 1 spread')
  await expect(field(page, 'Name')).toHaveValue('Chapter opener')
  for (const [label, v] of [
    ['Columns', '6'],
    ['Rows', '3'],
    ['Gutter', '5'],
    ['Row gap', '5'],
    ['Top', '76'],
    ['Bottom', '18'],
    ['Inside', '18'],
    ['Outside', '18'],
  ] as const)
    await expect(field(page, label), label).toHaveValue(v)
  await expect(sameSwitch(page)).not.toBeChecked()
  await expect(numbersSwitch(page)).not.toBeChecked()
  await expect(sections(page).nth(2)).toContainText(
    'Its spreads print no page numbers',
  )
  await expect(panel(page).getByRole('link')).toHaveCount(0)
  near((await heights(page))[2] ?? 0, 101.1, 'Page numbers off')
})

test('ME09: page numbers switched off: 101.1, the note, no link, no chips', async ({
  page,
}) => {
  await open(page, 'Page numbers switched off')
  await expect(header(page)).toContainText('Master A')
  await expect(numbersSwitch(page)).not.toBeChecked()
  near((await heights(page))[2] ?? 0, 101.1, 'Page numbers')
  await expect(sections(page).nth(2)).toContainText(
    'Its spreads print no page numbers',
  )
  await expect(panel(page).getByRole('link')).toHaveCount(0)
  await expect(page.locator('.pk-mo-chip')).toHaveCount(0)
  // the master's running heads stay
  await expect(
    page.locator('.pk-master-edit .pk-text-frame[data-style="caption"]'),
  ).toHaveCount(2)
})

test('A Columns change redraws the master, its picture in the row and a spread that takes it (paint)', async ({
  page,
}) => {
  await open(page, 'Master A')
  const surface = page.locator('.pk-master-stage .pk-grid-under')
  expect(await columnEdges(surface, 0.37), 'master, 6 columns').toBe(12)

  await field(page, 'Columns').fill('4')
  await field(page, 'Columns').press('Enter')
  await expect(field(page, 'Columns')).toHaveValue('4')
  await expect(surface.locator('.pk-grid-col')).toHaveCount(8)
  expect(await columnEdges(surface, 0.37), 'master, 4 columns').toBe(8)

  // the row's picture of A follows; B's keeps its own
  await done(page).click()
  const a = rowCell(page, 'A').locator('.pk-grid-under')
  const b = rowCell(page, 'B').locator('.pk-grid-under')
  await expect(a.locator('.pk-grid-col')).toHaveCount(8)
  expect(await columnEdges(a, 0.37), 'row picture of A').toBe(8)
  expect(await columnEdges(b, 0.6), 'row picture of B').toBe(12)

  // pages 11–12 take A's grid: opened in Design they draw four columns a page (under the photos, read below them:
  // the Thailand book bleeds 09 over all of page 11, so page 12 under 10, whose bottom is at 0.878)
  await spreadCell(page, 5).locator('.pk-fp-paper').click()
  const taking = page.locator('.pk-master-taking')
  await expect(taking).toHaveAttribute('data-spread', '11–12')
  const under = taking.locator('.pk-grid-under')
  await expect(under.locator('.pk-grid-col')).toHaveCount(8)
  expect(await columnEdges(under, 0.9, 'r'), 'pages 11–12').toBe(8)

  // back to the whole book: the change is kept
  await page.getByRole('button', { name: 'Whole book' }).click()
  await expect(rowCell(page, 'A').locator('.pk-grid-col')).toHaveCount(8)
})

test('The page-number switch hides the chips on the master (paint), its picture and its spreads', async ({
  page,
}) => {
  await open(page, 'Master A')
  const chip = page.locator('.pk-mo-chip').first()
  const c = await box(chip)
  const stage = page.locator('.pk-master-stage')
  const s = await box(stage)
  const centre = { x: c.x + c.width / 2 - s.x, y: c.y + c.height / 2 - s.y }
  const below = { x: centre.x, y: c.y + c.height + 3 - s.y }
  const [on] = await pixelsAt(stage, [centre])
  const [paper] = await pixelsAt(stage, [below])
  expect(
    Math.abs((on?.[0] ?? 0) - (paper?.[0] ?? 0)) +
      Math.abs((on?.[1] ?? 0) - (paper?.[1] ?? 0)),
    'the chip paints over the paper',
  ).toBeGreaterThan(20)

  // the switch's input is visually hidden (React Aria): the press goes to its row
  await panel(page).getByText('Show on this master').click()
  await expect(numbersSwitch(page)).not.toBeChecked()
  await expect(page.locator('.pk-mo-chip')).toHaveCount(0)
  near((await heights(page))[2] ?? 0, 101.1, 'Page numbers off')
  const [off] = await pixelsAt(stage, [centre])
  for (let k = 0; k < 3; k++)
    expect(
      Math.abs((off?.[k] ?? 0) - (paper?.[k] ?? 0)),
      'the paper where the chip was',
    ).toBeLessThanOrEqual(2)

  await done(page).click()
  await expect(rowCell(page, 'A').locator('.pk-master-paper')).toBeVisible()
  await expect(rowCell(page, 'A').locator('.pk-mp-chip')).toHaveCount(0)
  await expect(rowCell(page, 'A').locator('.pk-text-frame')).toHaveCount(2)

  await spreadCell(page, 5).locator('.pk-fp-paper').click()
  const taking = page.locator('.pk-master-taking')
  await expect(taking).toBeVisible()
  await expect(
    taking.locator('.pk-master-item[data-kind="number"]'),
  ).toHaveCount(0)
})

test('The Name field renames the master: Enter keeps, Esc restores and stays', async ({
  page,
}) => {
  await open(page, 'Master B')
  const name = field(page, 'Name')
  await name.fill('Openers')
  await name.press('Escape')
  await expect(name).toHaveValue('Chapter opener')
  await expect(page.locator('.pk-band')).toBeVisible()

  await name.fill('  Openers  ')
  await name.press('Enter')
  await expect(header(page)).toContainText('Openers, used on 1 spread')
  await done(page).click()
  await expect(rowCell(page, 'B')).toContainText('Openers')
})
