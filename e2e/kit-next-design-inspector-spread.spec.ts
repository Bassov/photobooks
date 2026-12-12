import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The inspector of a spread with nothing selected in the new kit (redesign stage rd-design, item D12): Designer
// spec `rd-design` 3 (rows MasterSection, GridSection, BackgroundSection), 4.7, 5 (IN02, GS01–GS04) and 6 D12.
// Numbers are the Studio's `06`, `06c` and `38` as the Designer measured them (shared/design/rd-design/
// out-measure.txt) at 1440 × 900, ≤ 0.5 px; colours exact.

const NEXT = '/uikit/next/'
/** The inspector's left edge: the window less its 300. */
const LEFT = 1140
const SURFACE: readonly number[] = [250, 251, 248]
/** `--hair` (ink 10 %) over `--surface`. */
const HAIR: readonly number[] = [227, 228, 225]
const INK_2 = 'rgb(91, 95, 89)'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario = 'Spread', slug = 'inspector') {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

type Box = Record<'x' | 'y' | 'width' | 'height', number>

/** Box against expected values (absent keys are not checked), each ≤ 0.5 px. */
async function expectBox(loc: Locator, want: Partial<Box>) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(b[k as keyof typeof b] - v),
      `${loc.toString()} ${k} ${String(b[k as keyof typeof b])} ≠ ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

/** Each channel within 2 of the wanted colour. */
function expectNear(
  probed: readonly number[] | undefined,
  want: readonly number[],
) {
  expect(probed, 'no pixel').toBeDefined()
  for (let i = 0; i < 3; i++)
    expect(
      Math.abs((probed?.[i] ?? -1) - (want[i] ?? 0)),
      `channel ${String(i)} of ${String(probed)}`,
    ).toBeLessThanOrEqual(2)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const section = (page: Page, name: string) =>
  panel(page)
    .locator('section.pk-sec')
    .filter({ has: page.getByRole('heading', { level: 3, name, exact: true }) })
const field = (page: Page, name: string) =>
  section(page, 'Grid').getByRole('textbox', { name })
/** A field's box (the outlined `.pk-fld` around its input). */
const fieldBox = (page: Page, name: string) =>
  section(page, 'Grid')
    .locator('.pk-fld')
    .filter({ has: page.getByRole('textbox', { name }) })
const fieldLabel = (page: Page, name: string) =>
  section(page, 'Grid').locator('.pk-label').filter({ hasText: name })
const source = (page: Page, name: string) =>
  section(page, 'Grid').getByRole('radio', { name, exact: true })

test.describe('kit next: the inspector of a spread (rd-design D12)', () => {
  test('IN02: Spread, Master 199 with two changes, Grid Custom 404.2, Background 73', async ({
    page,
  }) => {
    await open(page)
    await expect(panel(page).getByRole('heading', { level: 2 })).toHaveText(
      'Spread',
    )
    // the sample book at rest (Designer Spec rd-demo-book 4): pages 7–8 have no empty frame
    await expect(panel(page).locator('.pk-insp-sub')).toHaveText('Pages 7–8')
    // Master: the select 170 × 28 at x 16, `Edit master` 90 × 28 at x 194
    const master = section(page, 'Master')
    await expectBox(master, { height: 199 })
    await expectBox(master.locator('.pk-select-btn'), {
      x: LEFT + 16,
      width: 170,
      height: 28,
    })
    await expect(master.locator('.pk-select-btn')).toContainText('A Default')
    await expectBox(master.getByRole('button', { name: 'Edit master' }), {
      x: LEFT + 194,
      width: 90,
      height: 28,
    })
    const sub = master.locator('.pk-insp-subhead')
    await expect(sub).toHaveText('Changed on this spread')
    await expectBox(sub, { height: 20 })
    expect(await css(sub, 'color')).toBe(INK_2)
    expect(await css(sub, 'font-size')).toBe('12px')
    const rows = master.locator('.pk-insp-change')
    await expect(rows).toHaveText([
      'Running head, leftmoved',
      'Page number, righthidden',
    ])
    await expectBox(rows.first(), { height: 24 })
    const reset = rows.first().getByRole('button')
    await expectBox(reset, { x: LEFT + 262, width: 22, height: 22 })
    expect(await css(reset, 'border-radius')).toBe('6px')
    await expectBox(reset.locator('svg'), { width: 13, height: 13 })
    await expect(
      master.getByRole('link', { name: 'Reset to master' }),
    ).toBeVisible()
    // Grid, Custom: the two blocks of four, the word over its 130 × 28 field
    const grid = section(page, 'Grid')
    await expectBox(grid, { height: 404.2 })
    await expectBox(grid.locator('.pk-seg'), { width: 268, height: 30 })
    await expect(source(page, 'Custom')).toBeChecked()
    await expectBox(fieldBox(page, 'Columns'), {
      x: LEFT + 16,
      width: 130,
      height: 28,
    })
    await expectBox(fieldBox(page, 'Rows'), { x: LEFT + 154, width: 130 })
    await expectBox(grid.locator('.pk-insp-grid').first(), { height: 107.6 })
    const label = fieldLabel(page, 'Columns')
    expect(await css(label, 'font-weight')).toBe('500')
    expect(await css(label, 'font-size')).toBe('12px')
    expect(await css(label, 'color')).toBe(INK_2)
    const [l, f] = [await box(label), await box(fieldBox(page, 'Columns'))]
    expect(Math.abs(f.y - (l.y + l.height) - 5)).toBeLessThanOrEqual(0.5)
    await expect(grid.locator('.pk-insp-subhead')).toHaveText('Margins')
    // the inside margin is the spread's own: 21 against the master's 18, the dot beside its word
    await expect(field(page, 'Inside')).toHaveValue('21')
    await expectBox(fieldLabel(page, 'Inside').locator('.pk-insp-dot'), {
      width: 5,
      height: 5,
    })
    await expect(grid.locator('.pk-insp-dot')).toHaveCount(1)
    await expect(field(page, 'Columns')).toBeEditable()
    await expect(
      grid.getByRole('switch', { name: 'Same on all sides' }),
    ).not.toBeChecked()
    await expect(
      grid.getByRole('link', { name: 'Reset to master' }),
    ).toBeVisible()
    // Background: one row of six swatches, 24 round, the first chosen
    const bg = section(page, 'Background')
    await expectBox(bg, { height: 73 })
    const swatches = bg.getByRole('radio')
    await expect(swatches).toHaveCount(6)
    await expectBox(swatches.first(), { x: LEFT + 16, width: 24, height: 24 })
    await expectBox(swatches.nth(1), { x: LEFT + 48 })
    await expect(swatches.first()).toBeChecked()
    await swatches.nth(1).click()
    await expect(swatches.nth(1)).toBeChecked()
    await expect(swatches.first()).not.toBeChecked()
  })

  test('GS02: From master reads the master’s numbers (--ink-2, --hair edge, not typed), 338.2; Custom copies them', async ({
    page,
  }) => {
    await open(page)
    await source(page, 'From master').click()
    const grid = section(page, 'Grid')
    await expectBox(grid, { height: 338.2 })
    await expect(field(page, 'Inside')).toHaveValue('18')
    await expect(grid.locator('.pk-insp-dot')).toHaveCount(0)
    await expect(grid.getByRole('switch')).toHaveCount(0)
    await expect(grid.getByRole('link')).toHaveCount(0)
    const fld = fieldBox(page, 'Gutter')
    // the field's colours ease in (--t-state): read them once they stand
    await expect.poll(() => css(fld, 'color')).toBe(INK_2)
    await expect
      .poll(() => css(fld, 'box-shadow'))
      .toBe('rgba(18, 19, 17, 0.1) 0px 0px 0px 1px inset')
    for (const name of ['Columns', 'Rows', 'Gutter', 'Top', 'Outside'])
      await expect(field(page, name)).not.toBeEditable()
    // the edge by paint: the hairline at the field's left side, the ground inside
    const p = await box(panel(page))
    const b = await box(fld)
    const mid = b.y + b.height / 2 - p.y
    const [edge, inside] = await pixelsAt(panel(page), [
      { x: b.x - p.x, y: mid },
      { x: b.x - p.x + 4, y: mid },
    ])
    expectNear(edge, HAIR)
    expectNear(inside, SURFACE)
    // Custom copies the master's numbers and opens the fields
    await source(page, 'Custom').click()
    await expectBox(grid, { height: 404.2 })
    await expect(field(page, 'Inside')).toHaveValue('18')
    await expect(field(page, 'Inside')).toBeEditable()
    await expect(grid.locator('.pk-insp-dot')).toHaveCount(0)
    await expect
      .poll(() => css(fieldBox(page, 'Gutter'), 'color'))
      .toBe('rgb(18, 19, 17)')
    // `Reset to master` goes back to the master's numbers
    await grid.getByRole('link', { name: 'Reset to master' }).click()
    await expect(source(page, 'From master')).toBeChecked()
  })

  test('GS04: Columns 99 becomes 12 on leaving and the grid under the spread follows', async ({
    page,
  }) => {
    await open(page)
    const cols = page.locator('.pk-grid-under .pk-grid-col')
    await expect(cols).toHaveCount(12)
    await field(page, 'Columns').fill('99')
    await field(page, 'Columns').press('Tab')
    await expect(field(page, 'Columns')).toHaveValue('12')
    await expect(cols).toHaveCount(24)
    // a margin moves the margin box; Same on all sides sets the four
    await field(page, 'Gutter').fill('-4')
    await field(page, 'Gutter').press('Enter')
    await expect(field(page, 'Gutter')).toHaveValue('0')
    await section(page, 'Grid').locator('.pk-switch-track').click()
    await expect(
      section(page, 'Grid').getByRole('switch', { name: 'Same on all sides' }),
    ).toBeChecked()
    await field(page, 'Top').fill('30')
    await field(page, 'Top').press('Enter')
    for (const name of ['Bottom', 'Inside', 'Outside'])
      await expect(field(page, name)).toHaveValue('30')
    // 30 mm of 210 at the spread's 396 px: the margin box starts 56.6 px under the paper's top
    const paper = await box(page.locator('.pk-grid-under'))
    const margin = await box(page.locator('.pk-grid-margin').first())
    expect(Math.abs(margin.y - paper.y - (30 * 396) / 210)).toBeLessThanOrEqual(
      0.5,
    )
  })

  test('Master at rest is 77; a spread with no master (GS03) reads None, Grid 374.2', async ({
    page,
  }) => {
    await open(page)
    const master = section(page, 'Master')
    // one reset takes its row; the link takes the rest
    await master.locator('.pk-insp-change').first().getByRole('button').click()
    await expect(master.locator('.pk-insp-change')).toHaveCount(1)
    await master.getByRole('link', { name: 'Reset to master' }).click()
    await expect(master.locator('.pk-insp-change')).toHaveCount(0)
    await expect(master.locator('.pk-insp-subhead')).toHaveCount(0)
    await expectBox(master, { height: 77 })
    // None: Edit master and From master off, the grid the spread's own from the book's numbers
    await master.locator('.pk-select-btn').click()
    await page.getByRole('option', { name: 'None' }).click()
    await expect(master.locator('.pk-select-btn')).toContainText('None')
    await expect(
      master.getByRole('button', { name: 'Edit master' }),
    ).toBeDisabled()
    await expect(source(page, 'From master')).toBeDisabled()
    await expect(source(page, 'Custom')).toBeChecked()
    const grid = section(page, 'Grid')
    await expectBox(grid, { height: 374.2 })
    await expect(grid.getByRole('link')).toHaveCount(0)
    await expect(
      grid.getByRole('switch', { name: 'Same on all sides' }),
    ).toBeChecked()
    await expect(field(page, 'Inside')).toHaveValue('18')
    await expect(field(page, 'Inside')).toBeEditable()
    await expect(grid.locator('.pk-insp-dot')).toHaveCount(0)
    // what the master adds leaves the spread
    await expect(page.locator('.pk-master-item')).toHaveCount(0)
  })

  test('GS01–GS04 turn the Grid settings page built from their scenario files', async ({
    page,
  }) => {
    for (const name of [
      'Spread grid, Custom',
      'From master',
      'A spread with no master',
      'A number outside its range',
    ]) {
      await open(page, name, 'layout-grids-settings')
      await expect(page.locator('.pk-grid-under')).toBeVisible()
    }
  })
})
