import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Moving and sizing a frame in Design in the new kit (redesign stage rd-design, item D4): Designer spec `rd-design`
// 3 (rows SnapLine, SnapLabel, FrameOutline), 4.1, 4.5, 4.10, 5 (FH03, FH04, GR03, GR06) and 6 D4; addendum
// `rd-design-1` 4.1 (a small frame's hits keep working while dragging). Numbers are the Studio's `05` at
// 1440 × 900, ≤ 0.5 px; colours exact.

const NEXT = '/uikit/next/'
/** 1 mm of the 560 × 210 mm spread at Fit (1056 × 396 at 42, 223). */
const MM = 1056 / 560
const SPREAD = { x: 42, y: 223 }
/** The hero on page 7: columns 3–6, rows 1–2 (kit.js `F.hero`). */
const HERO = {
  x: 42 + 100 * MM,
  y: 223 + 18 * MM,
  width: 159 * MM,
  height: 84.5 * MM,
}
/** `s1` under it: columns 3–4, rows 3–4. */
const S1 = { x: HERO.x, y: 223 + 107.5 * MM, width: 77 * MM, height: 84.5 * MM }
/** The upright snap line: the margin box (18 mm in, 174 mm tall) and 0.02 of the spread above and below: 344 px. */
const LINE = {
  y: SPREAD.y + (18 / 210 - 0.02) * 396,
  height: (174 / 210 + 0.04) * 396,
}
const MAGENTA = 'rgb(229, 0, 126)'
const INK: readonly number[] = [18, 19, 17]

/** Each handle (where on the frame) dragged outwards by 17 px across and 8 px up or 18 px down, away from column,
 *  row, margin and frame edges (the hero's bottom stands 5 mm over `s1`), and how the frame's box changes: the
 *  handle's edges follow, the others stay. */
const D = { x: 17, up: 8, down: 18 }
const SIZING = (
  [
    [0, 0],
    [0.5, 0],
    [1, 0],
    [0, 0.5],
    [1, 0.5],
    [0, 1],
    [0.5, 1],
    [1, 1],
  ] as const
).map(([fx, fy]) => ({
  fx,
  fy,
  drag: {
    x: (fx === 0 ? -1 : 1) * D.x,
    y: fy === 1 ? D.down : fy === 0 ? -D.up : D.up,
  },
  grow: {
    x: fx === 0 ? -D.x : 0,
    y: fy === 0 ? -D.up : 0,
    width: fx === 0.5 ? 0 : D.x,
    height: fy === 0.5 ? 0 : fy === 0 ? D.up : D.down,
  },
}))

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, slug: string, scenario: string) {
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

const selectedLine = (page: Page) =>
  page.locator('.pk-frame-outline[data-state="selected"]')
const snapLine = (page: Page) => page.locator('.pk-snap-line')
const snapLabel = (page: Page) => page.locator('.pk-snap-label')
const table = (page: Page) => page.locator('.pk-design-table')

/** A drag with the first button from `a` by `d`, in steps; `hold` leaves the button down. */
async function drag(
  page: Page,
  a: { x: number; y: number },
  d: { x: number; y: number },
  hold = false,
) {
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  await page.mouse.move(a.x + d.x, a.y + d.y, { steps: 6 })
  if (!hold) await page.mouse.up()
}

/** The snap line on the left edge of a frame at `x`, with `column 3` 61 × 19 under it. */
async function expectColumn3(page: Page, x: number) {
  await expect(snapLine(page)).toHaveCount(1)
  await expectBox(snapLine(page), { x: x - 1, width: 1, ...LINE })
  await expect(snapLine(page)).toHaveCSS('background-color', MAGENTA)
  await expect(snapLabel(page)).toHaveText('column 3')
  await expectBox(snapLabel(page), {
    x: x - 0.5 - 61 / 2,
    y: LINE.y + LINE.height,
    width: 61,
    height: 19,
  })
  const label = snapLabel(page)
  await expect(label).toHaveCSS('background-color', MAGENTA)
  await expect(label).toHaveCSS('color', 'rgb(244, 245, 241)')
  await expect(label).toHaveCSS('font-weight', '500')
  await expect(label).toHaveCSS('font-size', '11px')
  await expect(label).toHaveCSS('border-radius', '3px')
  await expect(selectedLine(page)).toHaveAttribute('data-open', 'l')
}

/** Paint, from one clipped screenshot of the table: the label's ground, the open left edge, the drawn top edge. */
async function expectPaintedOpen(page: Page, frame: Box) {
  const t = await box(table(page))
  const l = await box(snapLabel(page))
  const midY = Math.floor(frame.y + frame.height / 2) + 0.5 - t.y
  const [ground, open, top] = await pixelsAt(table(page), [
    { x: Math.floor(l.x + 3) + 0.5 - t.x, y: Math.floor(l.y + 9) + 0.5 - t.y },
    // the pixel the 2 px line would fill whole just outside the left edge: no ink there
    { x: Math.floor(frame.x) - 1 + 0.5 - t.x, y: midY },
    // the top edge keeps its 2 px ink line (a quarter in, clear of the handles)
    {
      x: Math.floor(frame.x + frame.width / 4) + 0.5 - t.x,
      y: Math.floor(frame.y) - 1 + 0.5 - t.y,
    },
  ])
  expect(ground?.slice(0, 3), 'label ground').toEqual([229, 0, 126])
  const far = INK.some((c, i) => Math.abs((open?.[i] ?? c) - c) > 40)
  expect(far, `open edge pixel ${String(open)} is ink`).toBe(true)
  for (const [i, c] of INK.entries())
    expect(
      Math.abs((top?.[i] ?? -1) - c),
      `top edge ${String(top)}`,
    ).toBeLessThanOrEqual(2)
}

test.describe('FH03 Sizing, caught by a column', () => {
  test('the hero’s left edge on column 3: a 1 px magenta line 344 tall, `column 3` 61 × 19 under it, the edge left open', async ({
    page,
  }) => {
    await open(page, 'frame-selection-handles', 'Sizing, caught by a column')
    await expectBox(selectedLine(page), HERO)
    await expectColumn3(page, HERO.x)
    await expectPaintedOpen(page, HERO)
  })

  test('the left handle dragged within 6 px of column 3 catches it; let go, the line goes', async ({
    page,
  }) => {
    await open(page, 'frame-selection-handles', 'Frame selected')
    await expect(snapLine(page)).toHaveCount(0)
    const w = { x: HERO.x, y: HERO.y + HERO.height / 2 }
    await page.mouse.move(w.x, w.y)
    await page.mouse.down()
    await page.mouse.move(w.x - 30, w.y, { steps: 4 })
    await expect(snapLine(page)).toHaveCount(0)
    await expectBox(selectedLine(page), {
      x: HERO.x - 30,
      width: HERO.width + 30,
    })
    await page.mouse.move(w.x + 4, w.y, { steps: 4 })
    await expectBox(selectedLine(page), HERO)
    await expectColumn3(page, HERO.x)
    await page.mouse.up()
    await expect(snapLine(page)).toHaveCount(0)
    await expect(snapLabel(page)).toHaveCount(0)
    await expectBox(selectedLine(page), HERO)
    await expect(selectedLine(page)).not.toHaveAttribute('data-open')
  })
})

test.describe('FH04 Moving a frame', () => {
  test('`s1` travelling 12 mm down, its left edge held on column 3, the line and the handles with it', async ({
    page,
  }) => {
    await open(page, 'frame-selection-handles', 'Moving a frame')
    const s1 = { ...S1, y: S1.y + 12 * MM }
    await expectBox(selectedLine(page), s1)
    await expectBox(page.locator('[data-frame="s1"]'), s1)
    await expect(page.locator('.pk-handle')).toHaveCount(8)
    await expectBox(page.locator('.pk-handle').first(), {
      x: s1.x - 4.5,
      y: s1.y - 4.5,
    })
    await expectColumn3(page, s1.x)
  })

  test('a drag moves the hero after 3 px; the still goes at the press', async ({
    page,
  }) => {
    await open(page, 'frame-selection-handles', 'Sizing, caught by a column')
    const mid = { x: HERO.x + HERO.width / 2, y: HERO.y + HERO.height / 2 }
    // under 3 px: no move
    await drag(page, mid, { x: 2, y: 0 })
    await expect(snapLine(page)).toHaveCount(0)
    await expectBox(selectedLine(page), HERO)
    // 20 px down keeps its top, middle and bottom clear of the rows, the margins and `s1`'s top
    await drag(page, mid, { x: 20, y: 20 }, true)
    await expect(
      page.locator('.pk-frame-outline[data-state="hover"]'),
    ).toHaveCount(0)
    await page.mouse.up()
    const moved = { ...HERO, x: HERO.x + 20, y: HERO.y + 20 }
    await expectBox(selectedLine(page), moved)
    await expectBox(page.locator('[data-frame="hero"]'), moved)
    await expect(page.locator('[data-frame="hero"]')).toHaveAttribute(
      'data-selected',
      '',
    )
    await expect(snapLine(page)).toHaveCount(0)
  })

  test('Esc while dragging gives the frame back and keeps it selected', async ({
    page,
  }) => {
    await open(page, 'frame-selection-handles', 'Frame selected')
    await drag(
      page,
      { x: HERO.x + 100, y: HERO.y + 50 },
      { x: 30, y: 20 },
      true,
    )
    await expectBox(selectedLine(page), { x: HERO.x + 30 })
    await page.keyboard.press('Escape')
    await expectBox(selectedLine(page), HERO)
    await page.mouse.up()
    await expectBox(selectedLine(page), HERO)
    await expect(page.locator('[data-frame="hero"]')).toHaveAttribute(
      'data-selected',
      '',
    )
  })

  test('each of the eight handles sizes its edges, the others stay', async ({
    page,
  }) => {
    await open(page, 'frame-selection-handles', 'Frame selected')
    for (const s of SIZING) {
      const f = await box(page.locator('[data-frame="hero"]'))
      await drag(
        page,
        { x: f.x + s.fx * f.width, y: f.y + s.fy * f.height },
        s.drag,
      )
      await expectBox(page.locator('[data-frame="hero"]'), {
        x: f.x + s.grow.x,
        y: f.y + s.grow.y,
        width: f.width + s.grow.width,
        height: f.height + s.grow.height,
      })
    }
    await expect(snapLine(page)).toHaveCount(0)
  })
})

test.describe('A 5 × 5 mm frame while dragging', () => {
  test('its middle moves it, its corner sizes it', async ({ page }) => {
    await open(page, 'frame-selection-handles', 'Small frame, four corners')
    const small = page.locator('[data-frame="small"]')
    const b = await box(small)
    // 25 px up and then its bottom 30 px down keep its edges clear of the top margin (it stands on it)
    await drag(
      page,
      { x: b.x + b.width / 2, y: b.y + b.height / 2 },
      { x: -20, y: -25 },
    )
    await expectBox(small, {
      x: b.x - 20,
      y: b.y - 25,
      width: b.width,
      height: b.height,
    })
    const c = { x: b.x - 20 + b.width, y: b.y - 25 + b.height }
    await drag(page, { x: c.x + 3, y: c.y + 3 }, { x: 40, y: 30 })
    await expectBox(small, {
      x: b.x - 20,
      y: b.y - 25,
      width: b.width + 40,
      height: b.height + 30,
    })
  })
})

test.describe('GR03 Snap to a column', () => {
  test('the `05` picture: `column 3` under the line on the hero’s left edge', async ({
    page,
  }) => {
    await open(page, 'layout-grids-render-snap', 'Snap to a column')
    await expectColumn3(page, HERO.x)
  })
})

test.describe('GR06 Snap off', () => {
  test('a drag across column 3 catches nothing and paints no magenta', async ({
    page,
  }) => {
    await open(page, 'layout-grids-render-snap', 'Snap off')
    const w = { x: HERO.x, y: HERO.y + HERO.height / 2 }
    await page.mouse.move(w.x, w.y)
    await page.mouse.down()
    await page.mouse.move(w.x - 20, w.y, { steps: 4 })
    for (const dx of [-8, -4, 0, 4, 8, 20]) {
      await page.mouse.move(w.x + dx, w.y)
      await expect(snapLine(page)).toHaveCount(0)
      await expect(snapLabel(page)).toHaveCount(0)
      await expectBox(selectedLine(page), { x: HERO.x + dx })
    }
    await page.mouse.move(w.x + 4, w.y)
    const t = await box(table(page))
    const points = []
    for (let x = Math.floor(HERO.x) - 6; x <= Math.floor(HERO.x) + 6; x++)
      for (const y of [LINE.y + 2, w.y, LINE.y + LINE.height + 9])
        points.push({ x: x + 0.5 - t.x, y: Math.floor(y) + 0.5 - t.y })
    const px = await pixelsAt(table(page), points)
    const magenta = px.filter(
      ([r = 0, g = 0, b = 0]) => r > 180 && g < 80 && b > 80,
    )
    expect(magenta, 'magenta pixels').toEqual([])
    await page.mouse.up()
  })
})
