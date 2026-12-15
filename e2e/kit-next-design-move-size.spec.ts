import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Moving and sizing a frame in Design in the new kit (redesign stage rd-design, item D4): Designer spec `rd-design`
// 3 (rows SnapLine, SnapLabel, FrameOutline), 4.1, 4.5, 4.10, 5 (FH03, FH04, GR03, GR06) and 6 D4; addendum
// `rd-design-1` 4.1 (a small frame's hits keep working while dragging). Numbers are the Studio's `05` at
// 1440 × 900, ≤ 0.5 px; colours exact.

const NEXT = '/uikit/'
/** 1 mm of the 560 × 210 mm spread at Fit (1056 × 396 at 42, 223). */
const MM = 1056 / 560
const SPREAD = { x: 42, y: 223 }
/** The hero on page 7: 05, the whole page (0, 0, 280 × 210 mm). */
const HERO = { x: 42, y: 223, width: 280 * MM, height: 210 * MM }
/** The hero on pages 7–8 as Arrange shows them (`Hero + grid`): columns 3–6, rows 1–2 of page 7 (100, 18 mm;
 *  159 × 84.5 mm). */
const HERO_A = {
  x: 42 + 100 * MM,
  y: 223 + 18 * MM,
  width: 159 * MM,
  height: 84.5 * MM,
}
/** `s1` on page 8: 06 at 362.6, 18.9 mm, 114.8 × 172.2 mm; its left edge on the upright guide. */
const S1 = {
  x: 42 + 362.6 * MM,
  y: 223 + 18.9 * MM,
  width: 114.8 * MM,
  height: 172.2 * MM,
}
/** The frame FH03 and GR03 size, its left edge caught by a column (rule R2's `s2`, 88, at 182 mm: `column 5`). */
const S2 = {
  x: 42 + 182 * MM,
  y: 223 + 107.5 * MM,
  width: 77 * MM,
  height: 84.5 * MM,
}
/** Column 3 of page 7 (100 mm), where the hero's left handle is dragged to. */
const COLUMN_3 = 42 + 100 * MM
/** The upright snap line: the margin box (18 mm in, 174 mm tall) and 0.02 of the spread above and below: 344 px. */
const LINE = {
  y: SPREAD.y + (18 / 210 - 0.02) * 396,
  height: (174 / 210 + 0.04) * 396,
}
const MAGENTA = 'rgb(229, 0, 126)'
const INK: readonly number[] = [18, 19, 17]

/** Each handle (where on the frame) dragged outwards by 17 px across and 8 px up or 10 px down, with `Snap` off (the
 *  frames of pages 7–8 stand on columns, rows, margins and each other's edges), and how `s2`'s box changes: the
 *  handle's edges follow, the others stay (three downs keep its foot on the paper). */
const D = { x: 17, up: 8, down: 10 }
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

/** The snap line on the left edge of a frame at `x`, with its label under it: `column n` 61 × 19, `guide` 41 × 19. */
async function expectColumn3(
  page: Page,
  x: number,
  words = 'column 3',
  width = 61,
) {
  await expect(snapLine(page)).toHaveCount(1)
  await expectBox(snapLine(page), { x: x - 1, width: 1, ...LINE })
  await expect(snapLine(page)).toHaveCSS('background-color', MAGENTA)
  await expect(snapLabel(page)).toHaveText(words)
  await expectBox(snapLabel(page), {
    x: x - 0.5 - width / 2,
    y: LINE.y + LINE.height,
    width,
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
  test('`s2`’s left edge on column 5: a 1 px magenta line 344 tall, `column 5` 61 × 19 under it, the edge left open', async ({
    page,
  }) => {
    await open(page, 'frame-selection-handles', 'Sizing, caught by a column')
    await expectBox(selectedLine(page), S2)
    await expectColumn3(page, S2.x, 'column 5')
    await expectPaintedOpen(page, S2)
  })

  test('the left handle dragged within 6 px of column 3 catches it; let go, the line goes', async ({
    page,
  }) => {
    // the hero (05) fills page 7: its left handle on the paper's edge is pulled in to column 3 (100 mm)
    await open(page, 'frame-selection-handles', 'Frame selected')
    await expect(snapLine(page)).toHaveCount(0)
    const w = { x: HERO.x, y: HERO.y + HERO.height / 2 }
    const right = HERO.x + HERO.width
    await page.mouse.move(w.x, w.y)
    await page.mouse.down()
    await page.mouse.move(COLUMN_3 - 30, w.y, { steps: 4 })
    await expect(snapLine(page)).toHaveCount(0)
    await expectBox(selectedLine(page), {
      x: COLUMN_3 - 30,
      width: right - (COLUMN_3 - 30),
    })
    await page.mouse.move(COLUMN_3 + 4, w.y, { steps: 4 })
    const sized = { ...HERO, x: COLUMN_3, width: right - COLUMN_3 }
    await expectBox(selectedLine(page), sized)
    await expectColumn3(page, COLUMN_3)
    await page.mouse.up()
    await expect(snapLine(page)).toHaveCount(0)
    await expect(snapLabel(page)).toHaveCount(0)
    await expectBox(selectedLine(page), sized)
    await expect(selectedLine(page)).not.toHaveAttribute('data-open')
  })
})

test.describe('FH04 Moving a frame', () => {
  test('`s1` travelling 12 mm down, its left edge held on the guide, the line and the handles with it', async ({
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
    // Designer Spec rd-demo-book 4: the upright guide stands on 06's left edge (362.6 mm)
    await expectColumn3(page, s1.x, 'guide', 41)
  })

  test('a drag moves the hero after 3 px; the still goes at the press', async ({
    page,
  }) => {
    // pages 7–8 as Arrange shows them: the hero over the two small photos of page 7
    await open(page, 'frame-selection-handles', 'Sizing, caught by a column')
    const mid = {
      x: HERO_A.x + HERO_A.width / 2,
      y: HERO_A.y + HERO_A.height / 2,
    }
    // under 3 px: no move
    await drag(page, mid, { x: 2, y: 0 })
    await expect(snapLine(page)).toHaveCount(0)
    await expectBox(selectedLine(page), HERO_A)
    // 30 px right keeps its edges and middle clear of the columns, margins (16 px), guides and frames (8 px;
    // rd-prod-w3 KD6: at 20 px column 5 catches it now)
    await drag(page, mid, { x: 30, y: 0 }, true)
    await expect(
      page.locator('.pk-frame-outline[data-state="hover"]'),
    ).toHaveCount(0)
    await page.mouse.up()
    const moved = { ...HERO_A, x: HERO_A.x + 30 }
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
    // 44 px right: with the grid's 16 px pull (rd-prod-w3 KD6) the page-wide hero always catches a line across;
    // here its right edge catches page 8's inside margin, 21 mm right of where it stood
    await drag(page, { x: HERO.x + 100, y: HERO.y + 50 }, { x: 44, y: 0 }, true)
    await expectBox(selectedLine(page), { x: HERO.x + 21 * MM })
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
    // `Snap` off; `s1` (06) selected by a click (the hero fills page 7: its handles have no room outwards)
    await open(page, 'layout-grids-render-snap', 'Snap off')
    const s1 = page.locator('[data-frame="s1"]')
    await page.mouse.click(S1.x + S1.width / 2, S1.y + S1.height / 2)
    await expect(s1).toHaveAttribute('data-selected', '')
    for (const s of SIZING) {
      const f = await box(s1)
      await drag(
        page,
        { x: f.x + s.fx * f.width, y: f.y + s.fy * f.height },
        s.drag,
      )
      await expectBox(s1, {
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
    // 20 px right, 25 px down and then its corner 70, 20 px out keep its edges clear of the margins, columns and rows
    // (16 px, rd-prod-w3 KD6: the old 20 px left, 25 px up caught the margin it stands on, the old 40, 30 px corner
    // column 1 and row 1). Pressed
    // under its middle: the lying guide (18.9 mm, 06's top) crosses it there and takes a press on it
    await drag(
      page,
      { x: b.x + b.width / 2, y: b.y + b.height * 0.85 },
      { x: 20, y: 25 },
    )
    await expectBox(small, {
      x: b.x + 20,
      y: b.y + 25,
      width: b.width,
      height: b.height,
    })
    const c = { x: b.x + 20 + b.width, y: b.y + 25 + b.height }
    await drag(page, { x: c.x + 3, y: c.y + 3 }, { x: 70, y: 20 })
    await expectBox(small, {
      x: b.x + 20,
      y: b.y + 25,
      width: b.width + 70,
      height: b.height + 20,
    })
  })
})

test.describe('GR03 Snap to a column', () => {
  test('the `05` picture: `column 5` under the line on `s2`’s left edge', async ({
    page,
  }) => {
    await open(page, 'layout-grids-render-snap', 'Snap to a column')
    await expectColumn3(page, S2.x, 'column 5')
  })
})

test.describe('GR06 Snap off', () => {
  test('a drag across column 3 catches nothing and paints no magenta', async ({
    page,
  }) => {
    await open(page, 'layout-grids-render-snap', 'Snap off')
    // the hero's left handle (on the paper's edge) pulled in across column 3 (100 mm)
    const w = { x: HERO.x, y: HERO.y + HERO.height / 2 }
    await page.mouse.move(w.x, w.y)
    await page.mouse.down()
    await page.mouse.move(COLUMN_3 - 20, w.y, { steps: 4 })
    for (const dx of [-8, -4, 0, 4, 8, 20]) {
      await page.mouse.move(COLUMN_3 + dx, w.y)
      await expect(snapLine(page)).toHaveCount(0)
      await expect(snapLabel(page)).toHaveCount(0)
      await expectBox(selectedLine(page), { x: COLUMN_3 + dx })
    }
    await page.mouse.move(COLUMN_3 + 4, w.y)
    const t = await box(table(page))
    const points = []
    for (let x = Math.floor(COLUMN_3) - 6; x <= Math.floor(COLUMN_3) + 6; x++)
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
