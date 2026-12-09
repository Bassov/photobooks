import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's masters, Designer parity round 84 (stage rd-masters; M258; hand-off rd-design 4.7). The Spread
// panel's Grid source on pages 7–8: `Custom` on a master takes that master's numbers and its `Same on all sides`
// (a); `None` starts from the book's numbers with the switch on, as rd-design's spread with no master does (b);
// numbers the spread gave up do not come back with `None` (c). A master change's toast `Undo` still gives the grid
// back as it was (M257).

const NEXT = '/uikit/next/'
const LIST = 'The list, a row under the pointer'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/master-items?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(el: Locator) {
  const b = await el.boundingBox()
  expect(b).not.toBeNull()
  return b ?? { x: 0, y: 0, width: 0, height: 0 }
}

const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const select = (page: Page) => panel(page).locator('.pk-select-btn')
const grid = (page: Page) =>
  panel(page)
    .locator('section.pk-sec')
    .filter({
      has: page.getByRole('heading', { level: 3, name: 'Grid', exact: true }),
    })
/** A Grid field by its label (a number against its master's adds `differs from master B`). */
const field = (page: Page, name: string) =>
  grid(page).getByRole('textbox', { name })
const source = (page: Page, name: string) =>
  grid(page).getByRole('radio', { name, exact: true })
const same = (page: Page) =>
  grid(page).getByRole('switch', { name: 'Same on all sides' })
const dots = (page: Page) => grid(page).locator('.pk-insp-dot')

async function take(page: Page, name: RegExp | string) {
  await select(page).click()
  await page.getByRole('option', { name }).click()
}

async function type(page: Page, label: string, value: string) {
  const f = field(page, label)
  await f.fill(value)
  await f.press('Enter')
}

async function expectMargins(page: Page, values: readonly string[]) {
  for (const [i, label] of ['Top', 'Bottom', 'Inside', 'Outside'].entries())
    await expect(field(page, label), label).toHaveValue(values[i] ?? '')
}

async function expectBook(page: Page) {
  for (const [label, v] of [
    ['Columns', '6'],
    ['Rows', '4'],
    ['Gutter', '5'],
    ['Row gap', '5'],
  ] as const)
    await expect(field(page, label), label).toHaveValue(v)
  await expectMargins(page, ['18', '18', '18', '18'])
}

test("M258 a: B taken, Custom reads B's 76 18 18 18 with the switch off; Bottom 20 gives 76 20 18 18, one dot", async ({
  page,
}) => {
  await open(page, LIST)
  await take(page, 'B Chapter opener')
  await expect(source(page, 'From master')).toBeChecked()

  await source(page, 'Custom').click()
  await expect(source(page, 'Custom')).toBeChecked()
  await expectMargins(page, ['76', '18', '18', '18'])
  await expect(same(page)).not.toBeChecked()
  await expect(dots(page)).toHaveCount(0)

  await type(page, 'Bottom', '20')
  await expectMargins(page, ['76', '20', '18', '18'])
  await expect(dots(page)).toHaveCount(1)
  await expect(field(page, 'Bottom')).toHaveAccessibleName(
    /differs from master B/,
  )
})

test("M258 b: None from A's Custom Inside 21 reads the book's 6 4 5 5 / 18 18 18 18, the switch on, 374.19 tall; Bottom 20 sets the four", async ({
  page,
}) => {
  await open(page, LIST)
  await expect(source(page, 'Custom')).toBeChecked()
  await expect(field(page, 'Inside')).toHaveValue('21')
  await expect(same(page)).not.toBeChecked()

  await take(page, 'None')
  await expect(select(page)).toContainText('None')
  await expect(source(page, 'Custom')).toBeChecked()
  await expect(source(page, 'From master')).toBeDisabled()
  await expectBook(page)
  await expect(same(page)).toBeChecked()
  await expect(grid(page).getByText('Reset to master')).toHaveCount(0)
  const h = (await box(grid(page))).height
  expect(Math.abs(h - 374.19), `Grid ${String(h)} tall`).toBeLessThanOrEqual(
    0.5,
  )

  await type(page, 'Bottom', '20')
  await expectMargins(page, ['20', '20', '20', '20'])
  await expect(dots(page)).toHaveCount(0)
})

test('M258 c: Inside 21 given up by Reset to master does not come back with None', async ({
  page,
}) => {
  await open(page, LIST)
  await expect(field(page, 'Inside')).toHaveValue('21')
  await grid(page).getByText('Reset to master').click()
  await expect(source(page, 'From master')).toBeChecked()
  await take(page, 'None')
  await expect(select(page)).toContainText('None')
  await expectBook(page)
})

test('M258 c: Inside 21 given up by taking B does not come back with None', async ({
  page,
}) => {
  await open(page, LIST)
  await expect(field(page, 'Inside')).toHaveValue('21')
  await take(page, 'B Chapter opener')
  await expect(select(page)).toContainText('B Chapter opener')
  await take(page, 'None')
  await expect(select(page)).toContainText('None')
  await expectBook(page)
})

test('M257 kept: A Custom Inside 21, B taken, toast Undo: Custom Inside 21 again, the switch off', async ({
  page,
}) => {
  await open(page, LIST)
  await expect(field(page, 'Inside')).toHaveValue('21')
  await take(page, 'B Chapter opener')
  await expect(source(page, 'From master')).toBeChecked()

  await page
    .locator('.pk-toast:not([data-exiting])')
    .getByRole('button', { name: 'Undo' })
    .click()
  await expect(select(page)).toContainText('A Default')
  await expect(source(page, 'Custom')).toBeChecked()
  await expectMargins(page, ['18', '18', '21', '18'])
  await expect(same(page)).not.toBeChecked()
})
