import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's Masters row (redesign stage rd-masters, item M2): Designer spec `rd-masters` 3 (`MastersRow` 1402 ×
// 210 at y 68, head 30, 6, cells 159, 14, hairline; folded 35 with `2 masters`, 14 under it; `MasterCell` 360 ×
// 159, the paper 360 × 135, the letter and the name 600 12.5 8 px apart, 8 px, the count 11 / 400 --ink-3; under the
// pointer the paper 4 px up on the whole book's hover shadow; `NewMasterCell` 180 × 135, hover ink 3.5 % and a
// --edge-hover edge), 4.1 (cells 18 apart, `New master` last; the next letter), 5 (MR01, MR02) and 6 (M2); Studio
// `09`, `47`. 1440 × 900, ≤ 0.5 px, colours exact.

const NEXT = '/uikit/next/'
const MR01 = 'Masters row'
const MR02 = 'Under the pointer'
const INK = 'rgb(18, 19, 17)'
const INK_3 = 'rgb(142, 146, 139)'
const HOVER_SHADOW =
  'rgba(18, 19, 17, 0.42) 0px 0px 0px 1px, rgba(18, 19, 17, 0.16) 0px 3px 6px 0px, rgba(18, 19, 17, 0.5) 0px 22px 36px -12px'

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
const cells = (page: Page) => row(page).locator('.pk-mcell')
const newMaster = (page: Page) =>
  row(page).getByRole('button', { name: 'New master' })
const head = (page: Page) => row(page).getByRole('button', { name: 'Masters' })

test('MR01: the row above the whole book, two masters and New master', async ({
  page,
}) => {
  await open(page, MR01)
  const r = await box(row(page))
  near(r.x, 19, 'row x')
  near(r.y, 68, 'row y')
  near(r.width, 1402, 'row width')
  near(r.height, 210, 'row height')
  near((await box(page.locator('.pk-fp-grid'))).y, 294, 'grid y')
  expect(await css(row(page), 'border-bottom')).toBe(
    '1px solid rgba(18, 19, 17, 0.1)',
  )

  // head: Masters with its mark, the hint at the right end
  await expect(head(page)).toHaveAttribute('aria-expanded', 'true')
  const hb = await box(head(page))
  near(hb.height, 18.9, 'head button height')
  near(hb.x, 19, 'head button x')
  const hint = row(page).locator('.pk-mrow-hint')
  await expect(hint).toHaveText(
    'Drag onto a spread, or use the tag on a spread',
  )
  const hi = await box(hint)
  near(hi.x + hi.width, 19 + 1402, 'hint right end')

  // the cells: 360 × 159 at 19 and 397, New master 180 × 135 at 775
  await expect(cells(page)).toHaveCount(2)
  for (const [i, x] of [
    [0, 19],
    [1, 397],
  ] as const) {
    const c = await box(cells(page).nth(i))
    near(c.x, x, `cell ${String(i)} x`)
    near(c.y, 104, `cell ${String(i)} y`)
    near(c.width, 360, `cell ${String(i)} width`)
    near(c.height, 159, `cell ${String(i)} height`)
    const p = await box(cells(page).nth(i).locator('.pk-master-paper'))
    near(p.height, 135, `paper ${String(i)} height`)
  }
  const nm = await box(newMaster(page))
  near(nm.x, 775, 'New master x')
  near(nm.y, 104, 'New master y')
  near(nm.width, 180, 'New master width')
  near(nm.height, 135, 'New master height')

  // the label: A 8 Default 8 used on 53 spreads (--ink-3)
  const a = cells(page).first()
  await expect(a.locator('.pk-mcell-label')).toHaveText(
    'ADefaultused on 53 spreads',
  )
  await expect(cells(page).nth(1).locator('.pk-mcell-count')).toHaveText(
    'used on 1 spread',
  )
  const letter = await box(a.locator('.pk-mcell-name > i'))
  const name = await box(a.locator('.pk-mcell-name > span'))
  const count = await box(a.locator('.pk-mcell-count'))
  near(name.x - (letter.x + letter.width), 8, 'letter to name')
  near(count.x - (name.x + name.width), 8, 'name to count')
  expect(await css(a.locator('.pk-mcell-count'), 'color')).toBe(INK_3)
  expect(await css(a.locator('.pk-mcell-name'), 'color')).toBe(INK)
  expect(await css(a.locator('.pk-mcell-name'), 'font-weight')).toBe('600')
  expect(await css(a.locator('.pk-mcell-name'), 'font-size')).toBe('12.5px')
  expect(await css(a.locator('.pk-mcell-count'), 'font-size')).toBe('11px')
  // at rest: no lift
  near((await box(a.locator('.pk-master-paper'))).y, 104, 'paper at rest')
})

test('MR01: the row folds to its head, New master adds C', async ({ page }) => {
  await open(page, MR01)
  await newMaster(page).click()
  // New master opens C (r67 M221); Done brings the row back with C third
  const band = page.locator('.pk-band')
  await expect(band.locator('b')).toHaveText('Editing master C')
  await band.getByRole('button', { name: 'Done' }).click()
  await expect(band).toHaveCount(0)
  await expect(cells(page)).toHaveCount(3)
  const c = cells(page).nth(2)
  await expect(c.locator('.pk-mcell-label')).toHaveText('CUntitlednot used yet')
  near((await box(c)).x, 775, 'C x')
  near((await box(newMaster(page))).x, 1153, 'New master after C')

  await head(page).click()
  await expect(head(page)).toHaveAttribute('aria-expanded', 'false')
  await expect(row(page).locator('.pk-mrow-hint')).toHaveText('3 masters')
  await expect(cells(page).first()).toBeHidden()
  const r = await box(row(page))
  near(r.height, 35, 'folded row height')
  near((await box(page.locator('.pk-fp-grid'))).y, 117, 'grid y folded')

  await head(page).click()
  await expect(cells(page)).toHaveCount(3)
  near((await box(row(page))).height, 210, 'open again')
})

test('MR01: folded with the sample book says 2 masters', async ({ page }) => {
  await open(page, MR01)
  await head(page).click()
  await expect(row(page).locator('.pk-mrow-hint')).toHaveText('2 masters')
  near((await box(row(page))).height, 35, 'folded row height')
})

test('MR01: the row papers show (clipped screenshot pixels)', async ({
  page,
}) => {
  await open(page, MR01)
  const paper = cells(page).first().locator('.pk-master-paper')
  // A: white page ground in the outer margin; the cyan margin line at 18 mm; the `#` chip's ink
  const [ground = [], line = []] = await pixelsAt(paper, [
    { x: 5, y: 67 },
    { x: (18 / 560) * 360, y: 67 },
  ])
  for (let k = 0; k < 3; k++)
    expect(
      Math.abs((ground[k] ?? 0) - 255),
      `ground ${String(k)}`,
    ).toBeLessThanOrEqual(2)
  expect((line[2] ?? 0) - (line[0] ?? 0), 'cyan line').toBeGreaterThan(20)
  // B: the chapter title's ink
  const b = cells(page).nth(1).locator('.pk-master-paper')
  const title = await box(cells(page).nth(1).locator('.pk-text-frame'))
  const pb = await box(b)
  const across = await pixelsAt(
    b,
    Array.from({ length: 30 }, (_, k) => ({
      x: title.x - pb.x + 2 + k,
      y: title.y - pb.y + title.height / 2,
    })),
  )
  expect(
    Math.min(...across.map((p) => p[0] ?? 255)),
    'B title ink',
  ).toBeLessThan(180)
})

test('MR02: a master under the pointer lifts on the hover shadow; New master hover', async ({
  page,
}) => {
  await open(page, MR02)
  const paper = cells(page).first().locator('.pk-master-paper')
  await expect.poll(async () => (await box(paper)).y).toBeCloseTo(100, 0)
  near((await box(paper)).y, 100, 'paper lifted 4 px')
  await expect.poll(() => css(paper, 'box-shadow')).toBe(HOVER_SHADOW)
  // B stays at rest
  near(
    (await box(cells(page).nth(1).locator('.pk-master-paper'))).y,
    104,
    'B at rest',
  )

  // the first real move hands over: New master under the pointer
  await newMaster(page).hover()
  await expect
    .poll(() => css(newMaster(page), 'background-color'))
    .toBe('rgba(18, 19, 17, 0.035)')
  expect(await css(newMaster(page), 'box-shadow')).toBe(
    'rgba(18, 19, 17, 0.3) 0px 0px 0px 1px inset',
  )
  await expect.poll(async () => (await box(paper)).y).toBeCloseTo(104, 0)

  // a master under the real pointer lifts the same way
  const bPaper = cells(page).nth(1).locator('.pk-master-paper')
  await bPaper.hover()
  await expect.poll(async () => (await box(bPaper)).y).toBeCloseTo(100, 0)
  await expect.poll(() => css(bPaper, 'box-shadow')).toBe(HOVER_SHADOW)
})

test('New master: the kit focus ring; Arrange shows no row', async ({
  page,
}) => {
  await open(page, MR01)
  await newMaster(page).focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  expect(await css(newMaster(page), 'outline-color')).toBe(INK)
  expect(await css(newMaster(page), 'outline-style')).toBe('solid')
  expect(await css(newMaster(page), 'outline-width')).toBe('2px')
  expect(await css(newMaster(page), 'outline-offset')).toBe('2px')
  await page
    .getByRole('radiogroup', { name: 'Mode' })
    .getByRole('radio', { name: 'Arrange' })
    .click()
  await expect(row(page)).toHaveCount(0)
})
