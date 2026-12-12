import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's master tags in the whole book (redesign stage rd-masters, item M1): Designer spec `rd-masters` 3
// (`Flatplan` in Design: 12 px above, row gap 16; `MasterTagButton` at rest: 18 tall, min 20 wide, `None` 38,
// radius 4, mono 500 11; a letter ink on --surface with 1 px ink 26 % inside, `None` --ink-2 with a --hair edge; in
// the label its right edge 1 px inside the cell, 3 px under the row's top), 4.3 (no tag on the Cover, the endpapers
// and the back; Arrange unchanged), 5 (TG01) and 6 (M1); Studio `09` without the menu. 1440 × 900, ≤ 0.5 px,
// colours exact.

const NEXT = '/uikit/next/'
const TG01 = 'Tags in the whole book'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const SURFACE = 'rgb(250, 251, 248)'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page) {
  await page.goto(
    `${NEXT}#/full/master-tag?scenario=${encodeURIComponent(TG01)}`,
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

const css = (loc: Locator, props: readonly string[]) =>
  loc.evaluate(
    (el, ps) =>
      Object.fromEntries(
        ps.map((p) => [p, getComputedStyle(el).getPropertyValue(p)]),
      ),
    props,
  )

const grid = (page: Page) => page.locator('.pk-fp-grid')
const spreads = (page: Page) =>
  grid(page).locator('.pk-fp-cell[data-kind="spread"]')
const LOOK = [
  'color',
  'background-color',
  'box-shadow',
  'border-radius',
  'font-size',
  'font-weight',
  'padding',
] as const

/** Each spread's tag (Studio kit.js `MASTER_OF`): B on pages 1–2, `None` on 109–110, A elsewhere. */
const LETTER_LOOK = {
  color: INK,
  'background-color': SURFACE,
  'box-shadow': 'rgba(18, 19, 17, 0.26) 0px 0px 0px 1px inset',
}
const TAGS = Array.from({ length: 55 }, (_, i) => {
  const pages = `${String(2 * i + 1)}–${String(2 * i + 2)}`
  if (pages === '109–110')
    return {
      pages,
      text: 'None',
      name: 'none',
      width: 38,
      look: {
        color: INK_2,
        'background-color': 'rgba(0, 0, 0, 0)',
        'box-shadow': 'rgba(18, 19, 17, 0.1) 0px 0px 0px 1px inset',
      },
    }
  const b = pages === '1–2'
  return {
    pages,
    text: b ? 'B' : 'A',
    name: b ? 'B Chapter opener' : 'A Default',
    width: 20,
    look: LETTER_LOOK,
  }
})

test('TG01: the whole book in Design, a tag at the right end of every spread', async ({
  page,
}) => {
  await open(page)
  const table = page.getByRole('main', { name: 'Table' })
  // the whole book in Design has no inspector: the table keeps the frame's width, under the bar, over the line
  const t = await box(table)
  near(t.y, 56, 'table y')
  near(t.width, 1440, 'table width')
  near(t.height, 804, 'table height')
  await expect(
    page.getByRole('complementary', { name: 'Inspector' }),
  ).toBeHidden()

  // 12 px above the grid; its rows 16 apart (Arrange: 20)
  const g = await box(grid(page))
  near(g.y - t.y, 12, 'room above')
  expect(await css(grid(page), ['row-gap'])).toEqual({ 'row-gap': '16px' })
  const cells = grid(page).locator('.pk-fp-cell')
  const first = await box(cells.nth(0))
  const below = await box(cells.nth(5))
  near(below.y - (first.y + first.height), 16, 'row gap')

  const cellsOf = spreads(page)
  await expect(cellsOf).toHaveCount(55)
  await expect(grid(page).locator('.pk-mtag')).toHaveCount(55)
  for (const [i, want] of TAGS.entries()) {
    const cell = cellsOf.nth(i)
    await expect(cell).toHaveAttribute(
      'aria-label',
      new RegExp(`^Pages ${want.pages}`),
    )
    const tag = cell.locator('.pk-fp-end .pk-fp-tag > .pk-mtag')
    await expect(tag).toHaveCount(1)
    await expect(tag).toHaveText(want.text)
    await expect(tag).toHaveAccessibleName(
      `Master of pages ${want.pages}: ${want.name}`,
    )
    const c = await box(cell)
    const row = await box(cell.locator('.pk-fp-label'))
    const b = await box(tag)
    near(b.height, 18, `${want.pages} height`)
    near(b.width, want.width, `${want.pages} width`)
    near(b.x + b.width, c.x + c.width - 1, `${want.pages} right edge`)
    near(b.y - row.y, 3, `${want.pages} under the row's top`)
    expect(await css(tag, LOOK), want.pages).toEqual({
      ...want.look,
      'border-radius': '4px',
      'font-size': '11px',
      'font-weight': '500',
      padding: '0px 5px',
    })
  }
  expect(TAGS.filter((x) => x.width === 20)).toHaveLength(54)

  // the Cover, the endpapers and the back: no tag and no right end
  const others = grid(page).locator('.pk-fp-cell:not([data-kind="spread"])')
  await expect(others).toHaveCount(4)
  await expect(others.locator('.pk-mtag')).toHaveCount(0)
  await expect(others.locator('.pk-fp-end')).toHaveCount(0)

  // at rest the right end is the tag alone: Shuffle and "…" are away on every spread
  await page.mouse.move(720, 890)
  await expect(
    grid(page).locator('.pk-fp-end > :not(.pk-fp-tag):visible'),
  ).toHaveCount(0)

  // painted: pages 7–8's tag shows its --surface ground, its edge and its ink letter
  const tag = cellsOf.nth(3).locator('.pk-mtag')
  const tb = await box(tag)
  const [ground = [], edge = [], ...across] = await pixelsAt(tag, [
    { x: 3, y: tb.height / 2 },
    { x: 0, y: tb.height / 2 },
    ...Array.from({ length: 9 }, (_, k) => ({ x: 6 + k, y: tb.height / 2 })),
  ])
  // the ground is flat --surface, also near the top (the paper's shadow does not fall over it); the edge is 1 px
  // ink 26 % over --surface
  const [top = []] = await pixelsAt(tag, [{ x: 3, y: 3 }])
  for (const [got, want, tol] of [
    [ground, [250, 251, 248], 2],
    [top, [250, 251, 248], 2],
    [edge, [190, 191, 188], 4],
  ] as const)
    for (let k = 0; k < 3; k++)
      expect(
        Math.abs((got[k] ?? 0) - (want[k] ?? 0)),
        `${String(want)} ${String(k)}`,
      ).toBeLessThanOrEqual(tol)
  expect(
    Math.min(...across.map((p) => p[0] ?? 255)),
    'the letter in ink',
  ).toBeLessThan(110)
})

test('TG01: Arrange shows no tag, its gaps as rd-book', async ({ page }) => {
  await open(page)
  await expect(grid(page).locator('.pk-mtag')).toHaveCount(55)
  await page
    .getByRole('radiogroup', { name: 'Mode' })
    .getByRole('radio', { name: 'Arrange' })
    .click()
  await expect(grid(page)).not.toHaveAttribute('data-mode')
  await expect(grid(page).locator('.pk-mtag, .pk-fp-tag')).toHaveCount(0)
  expect(await css(grid(page), ['row-gap'])).toEqual({ 'row-gap': '20px' })
  await expect(spreads(page)).toHaveCount(55)
})
