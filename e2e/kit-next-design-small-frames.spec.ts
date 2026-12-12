import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// A small frame selected in Design in the new kit (redesign stage rd-design, item D24): Designer spec `rd-masters-1`
// 3.1–3.3 (the three handle sets and their places), 4.1 (the set by the box on the screen, held while sizing),
// 4.2 (hits whole, the body free), 5 (FH16, FH17) and 6 (D24 and D4's lines). Numbers are the Studio's `53` row 2
// at 1440 × 900, ≤ 0.5 px; colours exact.

const NEXT = '/uikit/next/'
const SLUG = 'frame-selection-handles'
/** FH16 and FH17 stand at X 18, Y 18 mm of the spread at Fit: 75.94, 256.94 of the window. */
const TINY = { x: 75.94, y: 256.94, width: 9.43, height: 9.43 }
const SHORT = { x: 75.94, y: 256.94, width: 75.43, height: 30.17 }
/** The hero on page 7 (FH01): 05, the whole page (0, 0, 280 × 210 mm; the paper at 42.03, 222.96). */
const HERO = {
  x: 42.03,
  y: 222.96,
  width: (280 * 1056) / 560,
  height: (210 * 1056) / 560,
}
const INK: readonly number[] = [18, 19, 17]
const SURFACE: readonly number[] = [250, 251, 248]

test.use({ viewport: { width: 1440, height: 900 } })

type Box = Record<'x' | 'y' | 'width' | 'height', number>
interface Pt {
  x: number
  y: number
}

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator): Promise<Box> {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** Box against expected values (absent keys are not checked), each ≤ 0.5 px. */
async function expectBox(loc: Locator, want: Partial<Box>) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(b[k as keyof Box] - v),
      `${loc.toString()} ${k} ${String(b[k as keyof Box])} ≠ ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

const near = (a: number, b: number) => Math.abs(a - b) <= 0.5
const centreOf = (b: Box): Pt => ({
  x: b.x + b.width / 2,
  y: b.y + b.height / 2,
})
const frame = (page: Page, id: string) => page.locator(`[data-frame="${id}"]`)
const set = (page: Page) => page.locator('.pk-handles')
const handles = (page: Page) => page.locator('.pk-handle')
const hits = (page: Page) => page.locator('[data-hit]')

/** The handles' ids in the order they are drawn. */
const ids = (page: Page) =>
  handles(page).evaluateAll((els) =>
    els.map((e) => e.getAttribute('data-handle')),
  )

/** Each set's handles: id, place on the box (fractions) and offset (px), spec 3.1. */
const SETS = {
  line: [
    ['nw', 0, 0, 0, 0],
    ['n', 0.5, 0, 0, 0],
    ['ne', 1, 0, 0, 0],
    ['w', 0, 0.5, 0, 0],
    ['e', 1, 0.5, 0, 0],
    ['sw', 0, 1, 0, 0],
    ['s', 0.5, 1, 0, 0],
    ['se', 1, 1, 0, 0],
  ],
  sides: [
    ['n', 0.5, 0, 0, -6.5],
    ['e', 1, 0.5, 6.5, 0],
    ['s', 0.5, 1, 0, 6.5],
    ['w', 0, 0.5, -6.5, 0],
  ],
  corners: [
    ['nw', 0, 0, -6.5, -6.5],
    ['ne', 1, 0, 6.5, -6.5],
    ['se', 1, 1, 6.5, 6.5],
    ['sw', 0, 1, -6.5, 6.5],
  ],
} as const

/** The set shown on box `b`: `data-handles`, the ids in order, each handle 9 × 9 on its centre and each hit
 *  15 × 15 on the same centre. */
async function expectSet(page: Page, mode: keyof typeof SETS, b: Box) {
  const want = SETS[mode]
  await expect(set(page)).toHaveAttribute('data-handles', mode)
  await expect(handles(page)).toHaveCount(want.length)
  await expect(hits(page)).toHaveCount(want.length)
  expect(await ids(page)).toEqual(want.map(([id]) => id))
  for (const [id, fx, fy, dx, dy] of want) {
    const c = { x: b.x + fx * b.width + dx, y: b.y + fy * b.height + dy }
    await expectBox(page.locator(`.pk-handle[data-handle="${id}"]`), {
      x: c.x - 4.5,
      y: c.y - 4.5,
      width: 9,
      height: 9,
    })
    await expectBox(page.locator(`[data-hit="${id}"]`), {
      x: c.x - 7.5,
      y: c.y - 7.5,
      width: 15,
      height: 15,
    })
  }
}

/** A handle's 12 × 12 (its 9 px and the 1.5 px ring) meets nothing of the frame's box. */
async function expectRingsOff(page: Page, b: Box) {
  for (const h of await handles(page).all()) {
    const c = centreOf(await box(h))
    const w = Math.min(c.x + 6, b.x + b.width) - Math.max(c.x - 6, b.x)
    const v = Math.min(c.y + 6, b.y + b.height) - Math.max(c.y - 6, b.y)
    expect(Math.min(w, v), 'a ring on the frame’s box').toBeLessThanOrEqual(0)
  }
}

/** What `elementFromPoint` finds at each point: the frame's id, the hit's id, or null. */
const topAt = (page: Page, pts: Pt[]) =>
  page.evaluate(
    (ps) =>
      ps.map(({ x, y }) => {
        const e = document.elementFromPoint(x, y)
        return (
          e?.getAttribute('data-hit') ?? e?.getAttribute('data-frame') ?? null
        )
      }),
    pts,
  )

/** The body: the middle and 2.5 px inside each corner are the frame's; 0.5 px inside a corner is that corner's
 *  hit when the set has corners, the frame's otherwise (spec 4.2). */
async function expectBodyFree(
  page: Page,
  id: string,
  b: Box,
  corners: boolean,
) {
  const at = (fx: number, fy: number, inset: number): Pt => ({
    x: b.x + fx * b.width + (fx === 0 ? inset : -inset),
    y: b.y + fy * b.height + (fy === 0 ? inset : -inset),
  })
  // the lying guide (06's top, 18.9 mm) crosses the frames at Y 18 mm and takes the pointer over them: Guides off
  await page
    .getByRole('toolbar', { name: 'Spread' })
    .getByRole('button', { name: 'Guides', exact: true })
    .click()
  await expect(page.locator('.pk-guide')).toHaveCount(0)
  const four = [
    ['nw', 0, 0],
    ['ne', 1, 0],
    ['se', 1, 1],
    ['sw', 0, 1],
  ] as const
  expect(
    await topAt(page, [
      centreOf(b),
      ...four.map(([, fx, fy]) => at(fx, fy, 2.5)),
    ]),
  ).toEqual([id, id, id, id, id])
  if (corners)
    expect(
      await topAt(
        page,
        four.map(([, fx, fy]) => at(fx, fy, 0.5)),
      ),
    ).toEqual(four.map(([c]) => c))
}

test.describe('FH16 Small frame, four corners', () => {
  test('a 9.43 px frame: four handles outside its corners, whole hits that do not meet, its body moves it', async ({
    page,
  }) => {
    await open(page, 'Small frame, four corners')
    const small = frame(page, 'small')
    await expectBox(small, TINY)
    await expect(small).toHaveAttribute('data-selected', '')
    await expectSet(page, 'corners', TINY)
    await expectRingsOff(page, TINY)

    // 13 + 9.43 − 15 = 7.4 px between two hits of a side
    const hs = await Promise.all((await hits(page).all()).map((h) => box(h)))
    for (const [i, a] of hs.entries())
      for (const b of hs.slice(i + 1)) {
        const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
        const v = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
        // apart on one axis at least: 7.4 px between them (side by side, or diagonally on both)
        expect(Math.min(w, v), 'two hits meet').toBeLessThan(0)
        expect(Math.abs(Math.min(w, v) + 7.4)).toBeLessThanOrEqual(0.5)
      }
    for (const id of ['nw', 'se'])
      await expect(page.locator(`[data-hit="${id}"]`)).toHaveCSS(
        'cursor',
        'nwse-resize',
      )
    for (const id of ['ne', 'sw'])
      await expect(page.locator(`[data-hit="${id}"]`)).toHaveCSS(
        'cursor',
        'nesw-resize',
      )
    await expectBodyFree(page, 'small', TINY, true)
  })

  test('paint: a corner handle shows --surface in an ink ring, outside the box', async ({
    page,
  }) => {
    await open(page, 'Small frame, four corners')
    const table = page.locator('.pk-design-table')
    const t = await box(table)
    const c = { x: TINY.x - 6.5, y: TINY.y - 6.5 }
    const [fill, ring] = await pixelsAt(table, [
      { x: c.x - t.x, y: c.y - t.y },
      // its ring, 0.75 px outside its left side
      { x: c.x - 5.25 - t.x, y: c.y + 1 - t.y },
    ])
    expect(fill?.slice(0, 3)).toEqual(SURFACE)
    for (const [i, v] of INK.entries())
      expect(Math.abs((ring?.[i] ?? -1) - v)).toBeLessThanOrEqual(2)
  })
})

test.describe('FH17 One short side', () => {
  test('a photo 75.43 × 30.17: four handles outside the middles of its sides, sizing cursors', async ({
    page,
  }) => {
    await open(page, 'One short side')
    await expectBox(frame(page, 'short'), SHORT)
    await expectSet(page, 'sides', SHORT)
    await expectRingsOff(page, SHORT)
    for (const id of ['n', 's'])
      await expect(page.locator(`[data-hit="${id}"]`)).toHaveCSS(
        'cursor',
        'ns-resize',
      )
    for (const id of ['e', 'w'])
      await expect(page.locator(`[data-hit="${id}"]`)).toHaveCSS(
        'cursor',
        'ew-resize',
      )
    await expectBodyFree(page, 'short', SHORT, false)
  })

  test('zoomed in until 48 px tall it shows eight on the line; Ctrl 0 gives back four', async ({
    page,
  }) => {
    await open(page, 'One short side')
    const short = frame(page, 'short')
    // each step is × 1.25: 30.17 → 37.7 → 47.1 (still short) → 58.9 (long)
    for (const mode of ['sides', 'sides', 'line'] as const) {
      const before = (await box(short)).height
      await page.keyboard.press('Control+=')
      await expect
        .poll(async () => (await box(short)).height)
        .toBeGreaterThan(before + 1)
      await expectSet(page, mode, await box(short))
    }
    expect((await box(short)).height).toBeGreaterThanOrEqual(48)
    await page.keyboard.press('Control+0')
    await expect
      .poll(async () => near((await box(short)).height, SHORT.height))
      .toBe(true)
    await expectSet(page, 'sides', SHORT)
  })
})

/** Press at `a`, move to `b` in steps and keep the button down. */
async function hold(page: Page, a: Pt, b: Pt) {
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  await page.mouse.move(b.x, b.y, { steps: 8 })
}

async function expectUnderPointer(page: Page, id: string, p: Pt) {
  const c = centreOf(await box(page.locator(`.pk-handle[data-handle="${id}"]`)))
  expect(
    near(c.x, p.x) && near(c.y, p.y),
    `${id} at ${String(c.x)}, ${String(c.y)}`,
  ).toBe(true)
}

test.describe('D4 A sizing drag holds the set it began with', () => {
  test('FH01: `se` dragged until the hero is under 48 px: eight on the line while held, four corners after', async ({
    page,
  }) => {
    await open(page, 'Frame selected')
    await page.keyboard.press('Shift+S') // snap off: the corner stays on the pointer
    const hero = frame(page, 'hero')
    const se = { x: HERO.x + HERO.width, y: HERO.y + HERO.height }
    const to = { x: HERO.x + 40, y: HERO.y + 36 }
    await hold(page, se, to)
    const held = await box(hero)
    expect(held.width).toBeLessThan(48)
    expect(held.height).toBeLessThan(48)
    await expectSet(page, 'line', held)
    await expectUnderPointer(page, 'se', to)
    await page.mouse.up()
    await expectSet(page, 'corners', await box(hero))
  })

  test('FH16: `se` dragged out past 48 × 48: four corners while held, eight after', async ({
    page,
  }) => {
    await open(page, 'Small frame, four corners')
    await page.keyboard.press('Shift+S')
    const small = frame(page, 'small')
    const se = { x: TINY.x + TINY.width + 6.5, y: TINY.y + TINY.height + 6.5 }
    const to = { x: se.x + 50, y: se.y + 50 }
    await hold(page, se, to)
    const held = await box(small)
    expect(held.width).toBeGreaterThanOrEqual(48)
    expect(held.height).toBeGreaterThanOrEqual(48)
    await expectSet(page, 'corners', held)
    await expectUnderPointer(page, 'se', to)
    await page.mouse.up()
    await expectSet(page, 'line', await box(small))
  })
})
