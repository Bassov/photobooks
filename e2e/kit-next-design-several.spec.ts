import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Several frames in Design in the new kit (redesign stage rd-design, item D8): Designer spec `rd-design` 3 (rows
// Marquee, GroupBox), 4.3, 5 (FH09–FH11) and 6 D8; `rd-design-1` 6 (no turn place out of the group box's corner);
// `rd-masters-1` 4.1 (the set held while sized), 4.4 (the group's box), 5 FH20 and 6 D8. Hand-off rd-design 4.3
// (`08`, `08b`, `08c`). Numbers at 1440 × 900 with the spread at Fit (1056 × 396 at 42, 223), ≤ 0.5 px.

const NEXT = '/uikit/'
const SLUG = 'frame-selection-handles'
const INK = 'rgb(18, 19, 17)'
/** mm of the 560 × 210 spread to window px at Fit. */
const PX = 1056 / 560
const X = (mm: number) => 42 + mm * PX
const Y = (mm: number) => 223 + mm * PX
/** `08` on pages 7–8 as Arrange shows them (hand-off switch-accept C2): s1 (88: 100, 107.5, 77 × 84.5 mm), s2 (89:
 *  182, 107.5) and the empty frame of page 8 (`hand-1`: 301, 107.5), one row: the group's box from s1's left to
 *  hand-1's right. */
const GROUP3 = {
  x: X(100),
  y: Y(107.5),
  width: (301 + 77 - 100) * PX,
  height: 84.5 * PX,
}
/** s1 and s2 alone: from s1's left to s2's right. */
const GROUP2 = { ...GROUP3, width: (182 + 77 - 100) * PX }
/** The empty frame and `tall` (06: 424, 18, 118 × 174 mm), the two a marquee from the table right of page 8 picks. */
const GROUP_TALL = {
  x: X(301),
  y: Y(18),
  width: (424 + 118 - 301) * PX,
  height: 174 * PX,
}
/** FH20: two 12 mm squares at X 18 and 35, Y 18 mm. */
const SMALL = { x: 75.94, y: 256.94, width: 54.69, height: 22.63 }
/** `08b`: from the table under page 7 to 62 % across s2, a third down s1. */
const MARQUEE = {
  x: 42 - 0.03 * 1056,
  y: Y(107.5 + 84.5 * 0.34),
  width: (182 + 77 * 0.62) * PX + 0.03 * 1056,
  height: 223 + 1.075 * 396 - Y(107.5 + 84.5 * 0.34),
}
const LOCKED = 'The locked frame stays where it is'
/** `tall` and the empty frame as `picked` reads them (the stack's order: `tall` is at the back). */
const TALL_HAND = ['tall', 'hand-1']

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

const centreOf = (b: Box): Pt => ({
  x: b.x + b.width / 2,
  y: b.y + b.height / 2,
})
const frame = (page: Page, id: string) => page.locator(`[data-frame="${id}"]`)
const selectedLines = (page: Page) =>
  page.locator('.pk-frame-outline[data-state="selected"]')
const group = (page: Page) => page.locator('.pk-groupbox')
const marquee = (page: Page) => page.locator('.pk-marquee')
const set = (page: Page) => page.locator('.pk-handles')
const handles = (page: Page) => page.locator('.pk-handle')
const hit = (page: Page, id: string) => page.locator(`[data-hit="${id}"]`)
const status = (page: Page) => page.locator('.pk-table-status')
const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const title = (page: Page) => panel(page).locator('.pk-insp-title')
const sub = (page: Page) => panel(page).locator('.pk-insp-sub')

/** The selected frames' ids, in the spread's order. */
const picked = (page: Page) =>
  page
    .locator('[data-frame][data-selected]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-frame')))

/** The table's turn place with the pointer at `x`, `y` (rd-design-1 6). */
async function turnAt(page: Page, x: number, y: number) {
  await page.mouse.move(x, y)
  return page.evaluate(
    () =>
      document.querySelector<HTMLElement>('.pk-design-table')?.dataset.turn ??
      null,
  )
}

/** A press at `a` moved to `b` in steps; `hold` leaves the button down. */
async function drag(page: Page, a: Pt, b: Pt, hold = false) {
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  await page.mouse.move(b.x, b.y, { steps: 8 })
  if (!hold) await page.mouse.up()
}

/** The layer stands under the camera: at Fit its px are 1056 / 1224 of the screen's. */
const ZOOM = 1056 / 1224
const RING = /^(rgb\([^)]*\)) 0px 0px 0px ([\d.]+)px( inset)?$/

/** A box's line (one box-shadow): its colour, its width in screen px to 0.01, inside or out. */
async function ring(loc: Locator) {
  const s = await loc.evaluate((e) => getComputedStyle(e).boxShadow)
  const m = RING.exec(s)
  return {
    colour: m?.[1],
    px: Math.round(Number(m?.[2]) * ZOOM * 100) / 100,
    inset: m?.[3] !== undefined,
  }
}

const THREE = ['s1', 's2', 'hand-1'] as const
/** The boxes of `08`'s three frames, in that order. */
const boxesOf = (page: Page) =>
  Promise.all(THREE.map((id) => box(frame(page, id))))

/** How far a pixel is from `under` washed with ink 6 % (Studio `.k-marquee`), the largest channel's difference. */
const washError = (under: readonly number[], over: readonly number[]) =>
  Math.max(
    ...[18, 19, 17].map((ink, i) =>
      Math.abs((over[i] ?? 0) - ((under[i] ?? 0) * 0.94 + ink * 0.06)),
    ),
  )

/** The four handles' centres of `sides`, 6.5 px out of the middles of the box's sides (rd-masters-1 3.3). */
async function expectSides(page: Page, b: Box) {
  const want: Record<string, Pt> = {
    n: { x: b.x + b.width / 2, y: b.y - 6.5 },
    e: { x: b.x + b.width + 6.5, y: b.y + b.height / 2 },
    s: { x: b.x + b.width / 2, y: b.y + b.height + 6.5 },
    w: { x: b.x - 6.5, y: b.y + b.height / 2 },
  }
  for (const [id, c] of Object.entries(want)) {
    const h = page.locator(`.pk-handle[data-handle="${id}"]`)
    await expectBox(h, { x: c.x - 4.5, y: c.y - 4.5, width: 9, height: 9 })
  }
}

test.describe('kit next Design: several frames (rd-design D8)', () => {
  test('FH10 Three frames: the group box, 1 px, eight handles on its line, the inspector counts', async ({
    page,
  }) => {
    await open(page, 'Three frames')
    await expect(selectedLines(page)).toHaveCount(3)
    await expect(group(page)).toHaveCount(1)
    await expectBox(group(page), GROUP3)
    expect(await ring(group(page))).toEqual({
      colour: INK,
      px: 1,
      inset: false,
    })
    await expect(set(page)).toHaveAttribute('data-handles', 'line')
    // the group's handles only: each picked frame keeps its 2 px line without handles
    await expect(handles(page)).toHaveCount(8)
    const se = page.locator('.pk-handle[data-handle="se"]')
    await expectBox(se, {
      x: GROUP3.x + GROUP3.width - 4.5,
      y: GROUP3.y + GROUP3.height - 4.5,
    })
    await expect(title(page)).toHaveText('3 frames')
    await expect(sub(page)).toHaveText('2 photos, 1 empty')
  })

  test('rd-design-1 D8: no turn place 11 px out of the group box’s corners', async ({
    page,
  }) => {
    await open(page, 'Three frames')
    const g = GROUP3
    for (const [x, y] of [
      [g.x + g.width + 11, g.y - 11],
      [g.x + g.width + 11, g.y + g.height + 11],
      [g.x - 11, g.y + g.height + 11],
      [g.x - 11, g.y - 11],
    ] as const)
      expect(await turnAt(page, x, y)).toBeNull()
  })

  test('FH09 Marquee: the wash and the line, two frames picked, no group box yet; it goes at the first key', async ({
    page,
  }) => {
    await open(page, 'Marquee')
    await expect(marquee(page)).toHaveCount(1)
    await expectBox(marquee(page), MARQUEE)
    await expect(marquee(page)).toHaveCSS(
      'background-color',
      'rgba(18, 19, 17, 0.06)',
    )
    expect(await ring(marquee(page))).toEqual({
      colour: INK,
      px: 1,
      inset: true,
    })
    expect(await picked(page)).toEqual(['s1', 's2'])
    await expect(selectedLines(page)).toHaveCount(2)
    await expect(group(page)).toHaveCount(0)
    await expect(handles(page)).toHaveCount(0)
    await expect(title(page)).toHaveText('2 frames')
    await expect(sub(page)).toHaveText('2 photos')

    // the wash by paint: on the table left of page 7, ink 6 % over the table's own colour at the same height (under
    // the paper's bottom, clear of its shadow: 639 of the window)
    const yIn = 159
    const table = page.locator('.pk-design-table')
    const tb = await box(table)
    const m = await box(marquee(page))
    const [under = []] = await pixelsAt(table, [
      { x: m.x - tb.x - 6, y: m.y - tb.y + yIn },
    ])
    const [washed = []] = await pixelsAt(marquee(page), [{ x: 20, y: yIn }])
    expect(washError(under, washed)).toBeLessThanOrEqual(1.5)

    await page.locator('.pk-design-table').focus()
    await page.keyboard.press('Shift')
    await expect(marquee(page)).toHaveCount(0)
    await expectBox(group(page), GROUP2)
  })

  test('D8: a marquee from the table picks what it touches, the inspector counts while dragging, the group box after release', async ({
    page,
  }) => {
    await open(page, 'Three frames')
    expect(await picked(page)).toEqual(['s1', 's2', 'hand-1'])
    // from the table under page 8's right, into `tall`
    await drag(page, { x: 1110, y: 660 }, { x: 1000, y: 480 }, true)
    await expect(marquee(page)).toHaveCount(1)
    await expectBox(marquee(page), { x: 1000, y: 480, width: 110, height: 180 })
    expect(await picked(page)).toEqual(['tall'])
    await expect(title(page)).toHaveText('Photo')
    await page.mouse.move(700, 480, { steps: 4 })
    expect(await picked(page)).toEqual(TALL_HAND)
    await expect(selectedLines(page)).toHaveCount(2)
    await expect(title(page)).toHaveText('2 frames')
    await expect(sub(page)).toHaveText('1 photo, 1 empty')
    await expect(group(page)).toHaveCount(0)
    await expect(handles(page)).toHaveCount(0)

    await page.mouse.up()
    await expect(marquee(page)).toHaveCount(0)
    await expectBox(group(page), GROUP_TALL)
    await expect(handles(page)).toHaveCount(8)
    expect(await picked(page)).toEqual(TALL_HAND)

    // Esc after it lets go
    await page.keyboard.press('Escape')
    expect(await picked(page)).toEqual([])
    await expect(group(page)).toHaveCount(0)
  })

  test('D8: Esc during a marquee gives back the selection there was', async ({
    page,
  }) => {
    await open(page, 'Three frames')
    await drag(page, { x: 1110, y: 660 }, { x: 1000, y: 480 }, true)
    expect(await picked(page)).toEqual(['tall'])
    await page.keyboard.press('Escape')
    await expect(marquee(page)).toHaveCount(0)
    expect(await picked(page)).toEqual(['s1', 's2', 'hand-1'])
    await page.mouse.up()
    expect(await picked(page)).toEqual(['s1', 's2', 'hand-1'])
    await expectBox(group(page), GROUP3)
  })

  test('D8: with Shift the marquee adds and never takes out; Shift click adds and takes out', async ({
    page,
  }) => {
    await open(page, 'Marquee')
    await page.locator('.pk-design-table').focus()
    await page.keyboard.press('Shift')
    expect(await picked(page)).toEqual(['s1', 's2'])
    // from page 8's paper between the Title and the empty frame, left of `tall`, into it
    await page.keyboard.down('Shift')
    await drag(page, { x: 790, y: 380 }, { x: 880, y: 410 })
    await page.keyboard.up('Shift')
    expect(await picked(page)).toEqual(['tall', 's1', 's2'])
    await expect(title(page)).toHaveText('3 frames')

    const hand = centreOf(await box(frame(page, 'hand-1')))
    await page.keyboard.down('Shift')
    await page.mouse.click(hand.x, hand.y)
    expect(await picked(page)).toEqual(['tall', 's1', 's2', 'hand-1'])
    const s1 = centreOf(await box(frame(page, 's1')))
    await page.mouse.click(s1.x, s1.y)
    await page.keyboard.up('Shift')
    expect(await picked(page)).toEqual(['tall', 's2', 'hand-1'])
    await expect(title(page)).toHaveText('3 frames')
    // a click on a frame of the group, no Shift and no drag, picks it alone
    await page.mouse.click(hand.x, hand.y)
    expect(await picked(page)).toEqual(['hand-1'])
  })

  test('D8: a press on a frame of the group drags the whole group', async ({
    page,
  }) => {
    await open(page, 'Three frames')
    const before = await boxesOf(page)
    const c = centreOf(before[0] ?? GROUP3)
    // to the left: s1's top and s2's bottom are under 20 mm from the spread's edges
    await drag(page, c, { x: c.x - 60, y: c.y + 3 })
    const moved = await boxesOf(page)
    const dx = (moved[0]?.x ?? 0) - (before[0]?.x ?? 0)
    expect(dx).toBeLessThan(-40)
    for (const [i, id] of THREE.entries())
      await expectBox(frame(page, id), {
        x: (before[i]?.x ?? 0) + dx,
        width: before[i]?.width ?? 0,
      })
  })

  test('D8: sizing the group by its handle scales place and size of each frame in the box', async ({
    page,
  }) => {
    await open(page, 'Three frames')
    const before = await boxesOf(page)
    const g = await box(group(page))
    const se = centreOf(await box(hit(page, 'se')))
    await drag(page, se, { x: se.x - 200, y: se.y - 50 })
    const g2 = await box(group(page))
    expect(g2.width).toBeLessThan(g.width - 150)
    const sx = g2.width / g.width
    const sy = g2.height / g.height
    for (const [i, id] of THREE.entries()) {
      const was = before[i] ?? GROUP3
      await expectBox(frame(page, id), {
        x: g2.x + (was.x - g.x) * sx,
        y: g2.y + (was.y - g.y) * sy,
        width: was.width * sx,
        height: was.height * sy,
      })
    }
  })

  test('FH11 Three frames, one locked: the box around the two that move, the sentence; a group drag leaves the locked frame', async ({
    page,
  }) => {
    await open(page, 'Three frames, one locked')
    await expect(selectedLines(page)).toHaveCount(3)
    await expect(page.locator('.pk-lockmark')).toHaveCount(1)
    await expectBox(group(page), GROUP2)
    await expect(handles(page)).toHaveCount(8)
    await expect(status(page)).toHaveText(LOCKED)

    const locked = await box(frame(page, 'hand-1'))
    const s1 = await box(frame(page, 's1'))
    const c = centreOf(s1)
    await drag(page, c, { x: c.x - 70, y: c.y + 2 })
    await expect(status(page)).toHaveText(LOCKED)
    await expectBox(frame(page, 'hand-1'), locked)
    expect((await box(frame(page, 's1'))).x).toBeLessThan(s1.x - 40)
  })

  test('FH20 Small group: the 1 px box 54.69 × 22.63, four handles at its sides; the set held while sized', async ({
    page,
  }) => {
    await open(page, 'Small group')
    await expect(selectedLines(page)).toHaveCount(2)
    await expectBox(group(page), SMALL)
    expect(await ring(group(page))).toEqual({
      colour: INK,
      px: 1,
      inset: false,
    })
    await expect(set(page)).toHaveAttribute('data-handles', 'sides')
    await expect(handles(page)).toHaveCount(4)
    await expectSides(page, SMALL)
    // 11 px out of its corners there is no turn place
    for (const [x, y] of [
      [SMALL.x + SMALL.width + 11, SMALL.y - 11],
      [SMALL.x - 11, SMALL.y + SMALL.height + 11],
    ] as const)
      expect(await turnAt(page, x, y)).toBeNull()

    // sized past 48 px tall: the set it began with while held, the box's own after release (rd-masters-1 4.1)
    const s = centreOf(await box(hit(page, 's')))
    await drag(page, s, { x: s.x, y: s.y + 50 }, true)
    expect((await box(group(page))).height).toBeGreaterThan(48)
    await expect(set(page)).toHaveAttribute('data-handles', 'sides')
    await expect(handles(page)).toHaveCount(4)
    await page.mouse.up()
    await expect(set(page)).toHaveAttribute('data-handles', 'line')
    await expect(handles(page)).toHaveCount(8)
  })
})
