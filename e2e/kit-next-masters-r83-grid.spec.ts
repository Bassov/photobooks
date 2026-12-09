import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's masters, Designer parity round 83 (stage rd-masters; M257; hand-off rd-design 4.7, Spec rd-masters
// 4.2 `Undo`). The Spread panel's grid of pages 7–8 is the spread's, not the panel's: it reads one way until the
// user or a master change alters it, through a pick that takes the panel away and back (a), and a master change's
// toast `Undo` gives it back as it was (b); a typed number stays (c). A spread that takes another master reads
// `From master`.

const NEXT = '/uikit/next/'
const LIST = 'The list, a row under the pointer'
const ON_B = 'Master changed from the inspector'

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
const paper = (page: Page) => page.locator('.pk-design-paper')
const select = (page: Page) => panel(page).locator('.pk-select-btn')
const grid = (page: Page) =>
  panel(page)
    .locator('section.pk-sec')
    .filter({
      has: page.getByRole('heading', { level: 3, name: 'Grid', exact: true }),
    })
/** A Grid field by its label (a number of the spread's own against its master's adds `differs from master A`; no
 *  label is a part of another). */
const field = (page: Page, name: string) =>
  grid(page).getByRole('textbox', { name })
const source = (page: Page, name: string) =>
  grid(page).getByRole('radio', { name, exact: true })
const keptFrame = (page: Page) =>
  paper(page).locator('.pk-master-text[data-kept]')
const item = (page: Page, id: string) =>
  paper(page).locator(`.pk-master-item[data-item="${id}"]`)

async function take(page: Page, name: RegExp | string) {
  await select(page).click()
  await page.getByRole('option', { name }).click()
}

const LABELS = [
  'Columns',
  'Rows',
  'Gutter',
  'Row gap',
  'Top',
  'Bottom',
  'Inside',
  'Outside',
] as const

async function expectGrid(page: Page, values: readonly string[]) {
  for (const [i, label] of LABELS.entries())
    await expect(field(page, label), label).toHaveValue(values[i] ?? '')
}

/** B's own numbers, read: 6 3 5 5 / 76 18 18 18, no `Same on all sides`, no `Reset to master`. */
async function expectFromB(page: Page) {
  await expect(source(page, 'From master')).toBeChecked()
  await expectGrid(page, ['6', '3', '5', '5', '76', '18', '18', '18'])
  await expect(grid(page).getByText('Same on all sides')).toHaveCount(0)
  await expect(grid(page).getByText('Reset to master')).toHaveCount(0)
}

/** Picks the element (a click on a point of it no frame covers), the Spread panel steps aside; Esc lets it go. */
async function pickAndLetGo(page: Page, el: Locator) {
  const t = await box(el)
  const y = t.y + t.height / 2
  const xs = [t.x + t.width / 2, t.x + 4, t.x + t.width - 4]
  const x = await el.evaluate(
    (e, [ys, ...cand]) =>
      cand.find((c) => e.contains(document.elementFromPoint(c, ys) ?? null)),
    [y, ...xs] as const,
  )
  expect(x, 'a point on it no frame covers').toBeDefined()
  await page.mouse.click(x ?? t.x, y)
  await expect(grid(page)).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(grid(page)).toBeVisible()
}

test('M257 a: on B a text picked and let go, the Grid still reads From master 6 3 5 5 / 76 18 18 18, 338.19 tall', async ({
  page,
}) => {
  await open(page, ON_B)
  await expect(select(page)).toContainText('B Chapter opener')
  await expectFromB(page)
  const before = (await box(grid(page))).height
  expect(Math.abs(before - 338.19)).toBeLessThanOrEqual(0.5)

  await pickAndLetGo(page, keptFrame(page))
  await expect(select(page)).toContainText('B Chapter opener')
  await expectFromB(page)
  const after = (await box(grid(page))).height
  expect(Math.abs(after - 338.19)).toBeLessThanOrEqual(0.5)
})

test('M257 b: on A Custom Inside 21, B taken, toast Undo: master A and Grid Custom Inside 21 again', async ({
  page,
}) => {
  await open(page, LIST)
  await expect(select(page)).toContainText('A Default')
  await expect(source(page, 'Custom')).toBeChecked()
  await expect(field(page, 'Inside')).toHaveValue('21')

  // B taken from Custom reads From master, B's numbers
  await take(page, 'B Chapter opener')
  await expect(select(page)).toContainText('B Chapter opener')
  await expectFromB(page)

  await page
    .locator('.pk-toast:not([data-exiting])')
    .getByRole('button', { name: 'Undo' })
    .click()
  await expect(select(page)).toContainText('A Default')
  await expect(source(page, 'Custom')).toBeChecked()
  await expect(field(page, 'Inside')).toHaveValue('21')
  await expect(grid(page).getByText('Reset to master')).toBeVisible()
})

test('M257 c: on A Columns typed 8, the left head picked and let go: Columns 8', async ({
  page,
}) => {
  await open(page, LIST)
  await expect(source(page, 'Custom')).toBeChecked()
  const cols = field(page, 'Columns')
  await cols.fill('8')
  await cols.press('Enter')
  await expect(cols).toHaveValue('8')

  await pickAndLetGo(page, item(page, 'head-l'))
  await expect(select(page)).toContainText('A Default')
  await expect(source(page, 'Custom')).toBeChecked()
  await expect(field(page, 'Columns')).toHaveValue('8')
  await expect(field(page, 'Inside')).toHaveValue('21')
})
