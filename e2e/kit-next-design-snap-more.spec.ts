import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Guide snap, the lying snap line and equal gaps in Design in the new kit (redesign stage rd-design, item D5):
// Designer spec `rd-design` 3 (rows SnapLine, SnapLabel, GapMeasure), 4.5, 5 (GR04, GR05) and 6 D5; hand-off
// `rd-design` 4.5, `37` row 3. Pages 7–8 at Fit, 1440 × 900, ≤ 0.5 px; colours exact.

const NEXT = '/uikit/next/'
const SLUG = 'layout-grids-render-snap'
/** 1 mm of the 560 × 210 mm spread at Fit (1056 × 396 at 42, 223). */
const MM = 1056 / 560
const X = (mm: number) => 42 + mm * MM
const Y = (mm: number) => 223 + mm * MM
/** The lying guide: 06's top, 18.9 mm down (Designer Spec rd-demo-book 4). */
const GUIDE_Y = Y(18.9)
/** Page 8's lower left frame (`hand-1`), moved up onto the guide (06's top, Designer Spec rd-demo-book 4): columns
 *  1–2 of the right page. */
const HAND = { x: X(301), y: GUIDE_Y, width: 77 * MM, height: 84.5 * MM }
/** GR05's row on page 7 (over 05): the empty `row` at 35 mm, the third photo (89, 60 mm wide, its middle clear of
 *  the page's middle) at 117 mm, `s2` at 182 mm, 5 mm apart. */
const ROW = { y: Y(107.5), height: 84.5 * MM }
const LOOSE = { x: X(117), ...ROW, width: 60 * MM }
const GAPS = [
  [X(112), X(117)],
  [X(177), X(182)],
] as const
const MAGENTA = 'rgb(229, 0, 126)'
const MAGENTA_RGB: readonly number[] = [229, 0, 126]

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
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

const selectedLine = (page: Page) =>
  page.locator('.pk-frame-outline[data-state="selected"]')
const snapLine = (page: Page) => page.locator('.pk-snap-line')
const snapLabel = (page: Page) => page.locator('.pk-snap-label')
const gapMarks = (page: Page) => page.locator('.pk-gap-mark')
const table = (page: Page) => page.locator('.pk-design-table')
const toggle = (page: Page, name: string) =>
  page
    .getByRole('toolbar', { name: 'Spread' })
    .getByRole('button', { name, exact: true })

/** The label's look (Designer spec 3 `SnapLabel`). */
async function expectLabelLook(label: Locator) {
  await expect(label).toHaveCSS('background-color', MAGENTA)
  await expect(label).toHaveCSS('color', 'rgb(244, 245, 241)')
  await expect(label).toHaveCSS('font-weight', '500')
  await expect(label).toHaveCSS('font-size', '11px')
  await expect(label).toHaveCSS('border-radius', '3px')
}

/** The lying line on the guide from the spine (570) to the frame's right end at `right`, `guide` 41 × 19 8 px left of
 *  its left end, centred on the line's pixel. */
async function expectGuideLine(page: Page, right: number) {
  await expect(snapLine(page)).toHaveCount(1)
  await expect(snapLine(page)).toHaveAttribute('data-axis', 'h')
  await expectBox(snapLine(page), {
    x: X(280),
    y: GUIDE_Y - 1,
    width: right - X(280),
    height: 1,
  })
  await expect(snapLine(page)).toHaveCSS('background-color', MAGENTA)
  await expect(snapLabel(page)).toHaveCount(1)
  await expect(snapLabel(page)).toHaveText('guide')
  await expectBox(snapLabel(page), {
    x: X(280) - 8 - 41,
    y: GUIDE_Y - 0.5 - 19 / 2,
    width: 41,
    height: 19,
  })
  await expectLabelLook(snapLabel(page))
}

/** The pixel at a client point, as a probe point of the table. */
const at = (t: Box, x: number, y: number) => ({
  x: Math.floor(x) + 0.5 - t.x,
  y: Math.floor(y) + 0.5 - t.y,
})
/** The 3 × 3 pixels around a client point: the camera's layer rasterises a 1 px line up to a pixel off its box. */
const around = (t: Box, x: number, y: number) =>
  [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => at(t, x + dx, y + dy)))

/** Paint, from one clipped screenshot of the table: the label's ground exactly magenta; each `marks` point has a
 *  near-magenta pixel around it (a 1 px tick), each `clear` point none. */
async function expectPainted(
  page: Page,
  marks: readonly (readonly [number, number])[],
  clear: readonly (readonly [number, number])[],
) {
  const t = await box(table(page))
  const l = await box(snapLabel(page))
  const [ground, ...rest] = await pixelsAt(table(page), [
    at(t, l.x + 3, l.y + 3),
    ...[...marks, ...clear].flatMap(([x, y]) => around(t, x, y)),
  ])
  expect(ground?.slice(0, 3), 'label ground').toEqual(MAGENTA_RGB)
  for (const [i, [x, y]] of [...marks, ...clear].entries()) {
    const nine = rest.slice(i * 9, i * 9 + 9)
    expect(
      // a 1 px line on a fractional pixel paints part magenta over the paper: red and blue well over green
      nine.some(([r = 0, g = 0, b = 0]) => r - g >= 80 && b - g >= 30),
      `magenta around ${String(x)}, ${String(y)}: ${nine.map(String).join(' ')}`,
    ).toBe(i < marks.length)
  }
}

test.describe('GR04 Snap on a guide', () => {
  test('the lying line from the spine to the photo’s right end, `guide` 8 px left of it, the top edge left open', async ({
    page,
  }) => {
    await open(page, 'Snap on a guide')
    await expectBox(selectedLine(page), HAND)
    await expect(selectedLine(page)).toHaveAttribute('data-open', 't')
    await expectGuideLine(page, HAND.x + HAND.width)
    // paint: the label's ground; the 1 × 9 tick at the line's left end, 4 px above and below the line (where the
    // line is not), the line itself mid-way; nothing 9 px above the tick, or past the line's left end
    const mid = (X(280) + HAND.x + HAND.width) / 2
    await expectPainted(
      page,
      [
        [X(280), GUIDE_Y - 4],
        [X(280), GUIDE_Y + 3],
        [mid, GUIDE_Y - 1],
      ],
      [
        [X(280), GUIDE_Y - 10],
        [X(280) - 4, GUIDE_Y - 1],
      ],
    )
  })

  test('a drag catches the guide within 6 px and lets it go past; Guides off, nothing catches', async ({
    page,
  }) => {
    await open(page, 'Snap on a guide')
    const mid = { x: HAND.x + HAND.width / 2, y: HAND.y + HAND.height / 2 }
    // 30 px across keeps every upright edge clear of a column, a frame and the page's middle; 28 px down every lying
    // edge clear of a row, a margin and a frame's edge. 1 px under the guide the top is the nearer to it (its middle
    // is 2 px from row 2's top, the margin, 18 mm, 2.7 px from its top)
    await page.mouse.move(mid.x, mid.y)
    await page.mouse.down()
    await page.mouse.move(mid.x + 30, mid.y + 28, { steps: 6 })
    await expect(snapLine(page)).toHaveCount(0)
    await expectBox(selectedLine(page), { x: HAND.x + 30, y: HAND.y + 28 })
    await page.mouse.move(mid.x + 30, mid.y + 1, { steps: 4 })
    await expectBox(selectedLine(page), { x: HAND.x + 30, y: HAND.y })
    await expectGuideLine(page, HAND.x + 30 + HAND.width)
    await page.mouse.up()
    await expect(snapLine(page)).toHaveCount(0)
    await expect(snapLabel(page)).toHaveCount(0)

    // Guides off: the guide catches nothing; 06's top, under it, still does (rd-design 4.5)
    await toggle(page, 'Guides').click()
    await page.mouse.move(mid.x + 30, mid.y)
    await page.mouse.down()
    await page.mouse.move(mid.x + 30, mid.y + 28, { steps: 6 })
    await page.mouse.move(mid.x + 30, mid.y + 1, { steps: 4 })
    await expectBox(selectedLine(page), { y: HAND.y })
    await expect(snapLabel(page)).toHaveText('frame edge')
    await page.mouse.up()
  })
})

test.describe('GR05 Equal gaps', () => {
  test('a measure with 9 px ticks in each gap, one `equal gaps, 5 mm` 104 wide 8 px under the frames, centred under the first gap', async ({
    page,
  }) => {
    await open(page, 'Equal gaps')
    await expectBox(selectedLine(page), LOOSE)
    await expect(snapLine(page)).toHaveCount(0)
    const midY = Y(107.5 + 84.5 / 2)
    await expect(gapMarks(page)).toHaveCount(2)
    for (const [i, [x0, x1]] of GAPS.entries()) {
      await expectBox(gapMarks(page).nth(i), {
        x: x0,
        y: midY - 1,
        width: x1 - x0,
        height: 1,
      })
      await expect(gapMarks(page).nth(i)).toHaveCSS('background-color', MAGENTA)
    }
    await expect(snapLabel(page)).toHaveCount(1)
    await expect(snapLabel(page)).toHaveText('equal gaps, 5 mm')
    await expectBox(snapLabel(page), {
      x: (GAPS[0][0] + GAPS[0][1]) / 2 - 104 / 2,
      y: ROW.y + ROW.height + 8,
      width: 104,
      height: 19,
    })
    await expectLabelLook(snapLabel(page))
    // paint: the label's ground; both ticks of the second measure 4 px above its line, nothing 10 px above them
    const [x0, x1] = GAPS[1]
    await expectPainted(
      page,
      [
        [x0, midY - 4],
        [x1 - 1, midY - 4],
      ],
      [
        [x0, midY - 10],
        [x1 - 1, midY - 10],
      ],
    )
  })

  test('the photo dragged away loses the measures, back within 6 px it holds at equal gaps', async ({
    page,
  }) => {
    await open(page, 'Equal gaps')
    const mid = { x: LOOSE.x + LOOSE.width / 2, y: LOOSE.y + LOOSE.height / 2 }
    await page.mouse.move(mid.x, mid.y)
    await page.mouse.down()
    await page.mouse.move(mid.x - 20, mid.y, { steps: 6 })
    await expect(gapMarks(page)).toHaveCount(0)
    await expectBox(selectedLine(page), { x: LOOSE.x - 20 })
    // 3 px off: a neighbour's edge is 5 mm (9.4 px) from the place, so within 6 px of the photo's edge only from 3.4
    // px on, and an edge comes before equal gaps (rd-design 4.5)
    await page.mouse.move(mid.x - 3, mid.y, { steps: 4 })
    await expectBox(selectedLine(page), LOOSE)
    await expect(gapMarks(page)).toHaveCount(2)
    // its top also stands on its neighbours' (a lying line, rd-design 4.5)
    await expect(snapLabel(page).filter({ hasText: /^equal gaps/ })).toHaveText(
      'equal gaps, 5 mm',
    )
    await page.mouse.up()
    await expect(gapMarks(page)).toHaveCount(0)
    await expect(snapLabel(page)).toHaveCount(0)
  })
})
