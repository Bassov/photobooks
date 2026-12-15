import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Drawing a frame and carrying a copy with Alt in Design in the new kit (redesign stage rd-design, item D7):
// Designer spec `rd-design` 3 (`NewFrame`, `CarriedCopy`), 4.1 (Alt-drag), 4.2 (a frame drawn), 5 (FH07, FH08),
// 6 D7; addendum `rd-design-1` 4.2 (a gesture's status line) and its D7 line (with the Frame or the Text tool,
// 11 px out of a selected frame's corner the cursor is `crosshair`). Numbers at 1440 × 900, ≤ 0.5 px; colours
// exact.

const NEXT = '/uikit/'
const SLUG = 'frame-selection-handles'
/** Millimetres to px at Fit: the 560 mm spread is 1056 px wide (and 210 mm 396 px tall). */
const PX = 1056 / 560
/** The camera's zoom at Fit: 1056 of the spread's 1224 px. */
const ZOOM = 1056 / 1224
/** The spread at Fit: 1056 × 396 at 42, 223 of the window. */
const SPREAD = { x: 42, y: 223 }
/** Page 7's margin box's top left (18 mm in) and the right edge of its column 2 (18 + 77 mm). */
const MARGIN = { x: SPREAD.x + 18 * PX, y: SPREAD.y + 18 * PX }
const COLUMN_2_RIGHT = SPREAD.x + 95 * PX
/** The hero (FH01): the sample book's 05, the whole page 7 (528 × 396 at 42, 223), its upper right corner and
 *  middle. */
const HERO = { x: SPREAD.x, y: SPREAD.y, width: 280 * PX, height: 210 * PX }
const HERO_NE = { x: HERO.x + HERO.width, y: HERO.y }
const HERO_MIDDLE = { x: HERO.x + HERO.width / 2, y: HERO.y + HERO.height / 2 }
/** `s1`: the sample book's 06 on page 8, 114.8 × 172.2 mm at 362.6, 18.9 mm of the spread. */
const S1 = {
  x: SPREAD.x + 362.6 * PX,
  y: SPREAD.y + 18.9 * PX,
  width: 114.8 * PX,
  height: 172.2 * PX,
}
const INK = 'rgb(18, 19, 17)'
/** The empty frame's ground `#eef0ec`. */
const GROUND = [238, 240, 236]

test.use({ viewport: { width: 1440, height: 900 } })

type Box = Record<'x' | 'y' | 'width' | 'height', number>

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

const table = (page: Page) => page.locator('.pk-design-table')
const frames = (page: Page) => page.locator('[data-frame]')
const frame = (page: Page, id: string) => page.locator(`[data-frame="${id}"]`)
const selectedFrames = (page: Page) =>
  page.locator('[data-frame][data-selected]')
const selectedLine = (page: Page) =>
  page.locator('.pk-frame-outline[data-state="selected"]')
const handles = (page: Page) => page.locator('.pk-handle')
const newFrame = (page: Page) => page.locator('.pk-newframe')
const copies = (page: Page) => page.locator('.pk-carried-copy')
const status = (page: Page) => page.locator('.pk-table-status')
const tool = (page: Page, name: string) =>
  page.locator(`.pk-spreadbar .pk-tool[aria-label="${name}"]`)

/** A one-ring box shadow: its colour, its spread in screen px (the layer stands under the camera's zoom, so the
 *  computed px are the spread's) and whether it is inside. */
async function shadow(loc: Locator) {
  const s = await loc.evaluate((el) => getComputedStyle(el).boxShadow)
  const m = /^(rgba?\([^)]*\)) 0px 0px 0px ([\d.]+)px( inset)?$/.exec(s)
  if (!m) throw new Error(`box-shadow ${s}`)
  return {
    colour: m[1],
    px: Math.round(Number(m[2]) * ZOOM * 100) / 100,
    inset: m[3] !== undefined,
  }
}

/** The cursor of the element under a point and the table's turn place. */
async function at(page: Page, x: number, y: number) {
  await page.mouse.move(x, y)
  return page.evaluate(
    ({ px, py }) => {
      const el = document.elementFromPoint(px, py)
      const t = document.querySelector<HTMLElement>('.pk-design-table')
      return {
        cursor: el ? getComputedStyle(el).cursor : '',
        turn: t?.dataset.turn ?? null,
      }
    },
    { px: x, py: y },
  )
}

/** A press at `from` and a drag in steps to `to`; the button stays down. */
async function dragTo(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 8 })
}

/** The Frame tool from the bar; the bar shows it as the one in use. */
async function frameTool(page: Page) {
  await tool(page, 'Frame').click()
  await expect(tool(page, 'Frame')).toHaveAttribute('data-selected', 'true')
  await expect(table(page)).toHaveAttribute('data-tool', 'frame')
}

test.describe('kit next: Design, a frame drawn and a copy carried (rd-design D7)', () => {
  test('FH08 Drawing a frame: the ground, the open edge on column 2, the size on the status line', async ({
    page,
  }) => {
    await open(page, 'Drawing a frame')
    const nf = newFrame(page)
    await expectBox(nf, {
      x: MARGIN.x,
      y: MARGIN.y,
      width: 77 * PX,
      height: 68.6 * PX,
    })
    await expect(nf).toHaveCSS('background-color', 'rgb(238, 240, 236)')
    expect(await shadow(nf)).toEqual({
      colour: 'rgba(18, 19, 17, 0.18)',
      px: 1,
      inset: true,
    })
    // the 2 px line outside, open where column 2's line stands; no handles, no words
    await expect(selectedLine(page)).toHaveCount(1)
    await expect(selectedLine(page)).toHaveAttribute('data-open', 'r')
    expect(await shadow(selectedLine(page))).toEqual({
      colour: INK,
      px: 2,
      inset: false,
    })
    await expect(handles(page)).toHaveCount(0)
    await expect(nf).toHaveText('')
    await expect(page.locator('.pk-snap-label')).toHaveText('column 2')
    await expectBox(page.locator('.pk-snap-line'), {
      x: COLUMN_2_RIGHT - 1,
      width: 1,
    })
    await expect(status(page)).toHaveText('New frame 77 × 68.6 mm')
    await expect(status(page).locator('b')).toHaveText('77 × 68.6 mm')
    await expect(status(page).locator('b')).toHaveCSS('font-weight', '600')
    await expect(status(page).locator('b')).toHaveCSS('color', INK)
    await expect(tool(page, 'Frame')).toHaveAttribute('data-selected', 'true')
    // paint: the ground covers the grid's columns under it
    const b = await box(nf)
    const [px] = await pixelsAt(nf, [{ x: b.width / 2, y: b.height / 2 }])
    expect(px?.slice(0, 3)).toEqual(GROUND)
    // the still goes at the first key
    await page.keyboard.press('Shift')
    await expect(nf).toHaveCount(0)
    await expect(status(page)).toHaveCount(0, { timeout: 500 })
  })

  test('D7 a drag of the Frame tool draws: the ground, the size told, an empty frame selected, Select again', async ({
    page,
  }) => {
    await open(page, 'Frame selected')
    const before = await frames(page).count()
    const empty = await page
      .locator('.pk-design-paper .pk-slot[data-kind="empty"]')
      .count()
    await frameTool(page)
    await dragTo(page, MARGIN, {
      x: COLUMN_2_RIGHT + 2,
      y: MARGIN.y + 68.6 * PX,
    })
    await expect(newFrame(page)).toHaveCount(1)
    await expect(newFrame(page)).toHaveCSS(
      'background-color',
      'rgb(238, 240, 236)',
    )
    await expectBox(newFrame(page), {
      x: MARGIN.x,
      y: MARGIN.y,
      width: 77 * PX,
      height: 68.6 * PX,
    })
    await expect(status(page)).toHaveText('New frame 77 × 68.6 mm')
    await expect(page.locator('.pk-snap-label')).toHaveText('column 2')
    await page.mouse.up()
    // let go: an empty frame, selected with its handles; the tool goes back to Select
    await expect(newFrame(page)).toHaveCount(0)
    await expect(frames(page)).toHaveCount(before + 1)
    const made = selectedFrames(page)
    await expect(made).toHaveCount(1)
    await expectBox(made, {
      x: MARGIN.x,
      y: MARGIN.y,
      width: 77 * PX,
      height: 68.6 * PX,
    })
    await expect(
      page.locator('.pk-design-paper .pk-slot[data-kind="empty"]'),
    ).toHaveCount(empty + 1)
    await expect(handles(page)).toHaveCount(8)
    await expect(tool(page, 'Select')).toHaveAttribute('data-selected', 'true')
    await expect(table(page)).not.toHaveAttribute('data-tool', /.*/)
    await expect(status(page)).toHaveCount(0, { timeout: 500 })
  })

  test('D7 Shift draws a square, Alt draws from the middle', async ({
    page,
  }) => {
    await open(page, 'Frame selected')
    await page.locator('body').press('f')
    await expect(tool(page, 'Frame')).toHaveAttribute('data-selected', 'true')
    // Shift: as many millimetres down as across, the larger
    const a = { x: 600, y: 300 }
    await page.keyboard.down('Shift')
    await dragTo(page, a, { x: a.x + 90, y: a.y + 40 })
    const sq = await box(newFrame(page))
    expect(Math.abs(sq.width - sq.height)).toBeLessThanOrEqual(0.5)
    expect(sq.width).toBeGreaterThan(80)
    await expectBox(newFrame(page), { x: a.x, y: a.y })
    // Shift let go during the drag: the box follows the pointer again
    await page.keyboard.up('Shift')
    await expect
      .poll(async () => (await box(newFrame(page))).height)
      .toBeLessThan(50)
    await page.mouse.up()
    await expect(tool(page, 'Select')).toHaveAttribute('data-selected', 'true')

    // Alt: the press is the middle
    await page.locator('body').press('f')
    const m = { x: 640, y: 560 }
    await page.keyboard.down('Alt')
    await dragTo(page, m, { x: m.x + 40, y: m.y + 25 })
    const mid = await box(newFrame(page))
    expect(Math.abs(mid.x + mid.width / 2 - m.x)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(mid.y + mid.height / 2 - m.y)).toBeLessThanOrEqual(0.5)
    expect(mid.width).toBeGreaterThan(70)
    await page.mouse.up()
    await page.keyboard.up('Alt')
    await expectBox(selectedFrames(page), mid)
  })

  test('D7 a click, a box under 5 mm and Esc make nothing', async ({
    page,
  }) => {
    await open(page, 'Frame selected')
    const before = await frames(page).count()
    await frameTool(page)
    // a click: nothing made, the tool stays, the selection stays
    await page.mouse.click(640, 560)
    await expect(frames(page)).toHaveCount(before)
    await expect(tool(page, 'Frame')).toHaveAttribute('data-selected', 'true')
    await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')
    await expect(status(page)).toHaveCount(0)
    // under 5 × 5 mm (9.43 px): nothing
    await dragTo(page, { x: 640, y: 560 }, { x: 648, y: 568 })
    await expect(newFrame(page)).toHaveCount(1)
    await page.mouse.up()
    await expect(frames(page)).toHaveCount(before)
    // Esc while drawing: the box and the line go at once, nothing is made
    await dragTo(page, { x: 640, y: 560 }, { x: 720, y: 610 })
    // its right edge caught by 06's left edge (and the guide on it) at 362.6 mm, 5.7 px on
    await expect(status(page)).toHaveText('New frame 45.5 × 26.5 mm')
    await page.keyboard.press('Escape')
    await expect(newFrame(page)).toHaveCount(0)
    await expect(status(page)).toHaveCount(0)
    await page.mouse.up()
    await expect(frames(page)).toHaveCount(before)
    // from the table outside the spread: nothing
    await dragTo(page, { x: 20, y: 150 }, { x: 120, y: 300 })
    await expect(newFrame(page)).toHaveCount(0)
    await page.mouse.up()
    await expect(frames(page)).toHaveCount(before)
  })

  test('D7 with the Frame or the Text tool, 11 px out of a selected corner the cursor is crosshair', async ({
    page,
  }) => {
    await open(page, 'Frame selected')
    const out = { x: HERO_NE.x + 11, y: HERO_NE.y - 11 }
    // the Select tool: the turn's place
    expect((await at(page, out.x, out.y)).turn).toBe('ne')
    for (const key of ['f', 't']) {
      await page.locator('body').press(key)
      const there = await at(page, out.x, out.y)
      expect(there).toEqual({ cursor: 'crosshair', turn: null })
      // over the handle and the frame too; the hover line stays away
      expect((await at(page, HERO_NE.x, HERO_NE.y)).cursor).toBe('crosshair')
      expect((await at(page, HERO_MIDDLE.x, HERO_MIDDLE.y)).cursor).toBe(
        'crosshair',
      )
      await expect(
        page.locator('.pk-frame-outline[data-state="hover"]'),
      ).toHaveCount(0)
    }
    await expect(tool(page, 'Text')).toHaveAttribute('data-selected', 'true')
    // the bar keeps its own cursor
    const bar = await box(tool(page, 'Select'))
    expect(
      (await at(page, bar.x + bar.width / 2, bar.y + bar.height / 2)).cursor,
    ).not.toBe('crosshair')
    await page.locator('body').press('v')
    expect((await at(page, out.x, out.y)).turn).toBe('ne')
  })

  test('FH07 A copy carried with Alt: the frame stays, the copy in the 2 px line, no handles', async ({
    page,
  }) => {
    await open(page, 'A copy carried with Alt')
    const copy = copies(page)
    await expectBox(copy, {
      x: S1.x - 62,
      y: S1.y + 16,
      width: S1.width,
      height: S1.height,
    })
    await expect(copy.locator('img')).toHaveCount(1)
    expect(await shadow(copy.locator('.pk-frame-outline'))).toEqual({
      colour: INK,
      px: 2,
      inset: false,
    })
    await expect(handles(page)).toHaveCount(0)
    await expectBox(frame(page, 's1'), S1)
    // the still goes at the first press
    await page.mouse.click(1300, 150)
    await expect(copy).toHaveCount(0)
  })

  test('D7 Alt-drag leaves the frame and selects the copy; Esc drops it', async ({
    page,
  }) => {
    await open(page, 'Frame selected')
    const before = await frames(page).count()
    await page.keyboard.down('Alt')
    await dragTo(page, HERO_MIDDLE, {
      x: HERO_MIDDLE.x + 40,
      y: HERO_MIDDLE.y + 60,
    })
    // carrying: the hero stays where it was, its line and handles travel with the copy
    await expectBox(frame(page, 'hero'), HERO)
    await expectBox(copies(page), {
      // across, its right edge caught by page 8's inside margin (21 mm; the grid's 16 px pull, rd-prod-w3 KD6)
      x: HERO.x + 21 * PX,
      // a frame reaches the bleed and past it, 5 mm kept on the spread (rd-prod-w3 KD6): the copy goes down too
      y: HERO.y + 60,
      width: HERO.width,
      height: HERO.height,
    })
    await expect(copies(page).locator('img')).toHaveCount(1)
    await expect(handles(page)).toHaveCount(0)
    await expect(selectedLine(page)).toHaveCount(1)
    await page.mouse.up()
    await page.keyboard.up('Alt')
    // let go: the copy joins the spread, selected; the hero stays, let go of
    await expect(copies(page)).toHaveCount(0)
    await expect(frames(page)).toHaveCount(before + 1)
    await expectBox(frame(page, 'hero'), HERO)
    await expect(frame(page, 'hero')).not.toHaveAttribute('data-selected', '')
    const copy = selectedFrames(page)
    await expect(copy).toHaveCount(1)
    await expect(copy).toHaveAttribute('data-frame', /^hero-copy-/)
    await expectBox(copy, {
      x: HERO.x + 21 * PX,
      // let go in the bleed, it stays there
      y: HERO.y + 60,
      width: HERO.width,
      height: HERO.height,
    })
    await expect(handles(page)).toHaveCount(8)

    // Esc while carrying: the copy is dropped, the frame stays selected (the press on the hero's strip left of
    // the copy, which lies over the rest of it)
    const strip = { x: HERO.x + 20, y: HERO_MIDDLE.y }
    await page.keyboard.down('Alt')
    await dragTo(page, strip, { x: strip.x + 30, y: strip.y + 100 })
    await expect(copies(page)).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(copies(page)).toHaveCount(0)
    await page.mouse.up()
    await page.keyboard.up('Alt')
    await expect(frames(page)).toHaveCount(before + 1)
    await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')
    await expectBox(frame(page, 'hero'), HERO)
  })
})
