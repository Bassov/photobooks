import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Selecting a frame in Design in the new kit (redesign stage rd-design, item D3): Designer spec `rd-design` 3 (rows
// FrameOutline, Handles), 4.1, 5 (FH01, FH02) and 6 D3. A small frame's handles: `kit-next-design-small-frames.spec.ts`
// (addendum `rd-masters-1`). Numbers are the Studio's `05c` and `37` at 1440 × 900, ≤ 0.5 px; colours exact.

const NEXT = '/uikit/next/'
const SLUG = 'frame-selection-handles'
/** 1 mm of the 560 × 210 mm spread at Fit (1056 px wide). */
const MM = 1056 / 560
/** The paper's top left corner at Fit. */
const PAPER = { x: 42.03, y: 222.96 }
/** The hero (05, the whole of page 7: 0, 0, 280 × 210 mm) and `s1` (06 on page 8: 362.6, 18.9, 114.8 × 172.2 mm),
 *  the Thailand book's pages 7–8 (Designer Spec rd-demo-book 4). */
const HERO = { x: PAPER.x, y: PAPER.y, width: 280 * MM, height: 210 * MM }
const S1 = {
  x: PAPER.x + 362.6 * MM,
  y: PAPER.y + 18.9 * MM,
  width: 114.8 * MM,
  height: 172.2 * MM,
}
const INK: readonly number[] = [18, 19, 17]
const SURFACE: readonly number[] = [250, 251, 248]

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

/** The line's width on the screen: the box-shadow's spread (CSS px under the camera) times the camera's zoom. */
async function lineWidth(loc: Locator) {
  return loc.evaluate((el) => {
    const s = getComputedStyle(el)
    const spread = /0px 0px 0px ([\d.]+)px/.exec(s.boxShadow)?.[1]
    return Number(spread) * Number(s.getPropertyValue('--pk-zoom'))
  })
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

const frame = (page: Page, id: string) => page.locator(`[data-frame="${id}"]`)
const selected = (page: Page) => page.locator('[data-frame][data-selected]')
const outline = (page: Page, state: 'hover' | 'selected') =>
  page.locator(`.pk-frame-outline[data-state="${state}"]`)
const handles = (page: Page) => page.locator('.pk-handle')

/** The eight handle centres of a box: corners and side middles, in the order the kit draws them. */
const centres = (b: Box) =>
  [
    [0, 0],
    [0.5, 0],
    [1, 0],
    [0, 0.5],
    [1, 0.5],
    [0, 1],
    [0.5, 1],
    [1, 1],
  ].map(([fx = 0, fy = 0]) => ({
    x: b.x + fx * b.width,
    y: b.y + fy * b.height,
  }))

async function expectHandlesOn(page: Page, b: Box) {
  await expect(handles(page)).toHaveCount(8)
  const want = centres(b)
  for (const [i, c] of want.entries())
    await expectBox(handles(page).nth(i), {
      x: c.x - 4.5,
      y: c.y - 4.5,
      width: 9,
      height: 9,
    })
}

test.describe('FH01 Frame selected', () => {
  test('the hero has the 2 px ink line and eight 9 × 9 handles on its corners and middles', async ({
    page,
  }) => {
    await open(page, 'Frame selected')
    await expect(selected(page)).toHaveCount(1)
    await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')
    await expectBox(outline(page, 'selected'), HERO)
    expect(await lineWidth(outline(page, 'selected'))).toBeCloseTo(2, 2)
    await expect(outline(page, 'selected')).toHaveCSS(
      'box-shadow',
      /^rgb\(18, 19, 17\)/,
    )
    await expectHandlesOn(page, HERO)
    const h = handles(page).first()
    await expect(h).toHaveCSS('background-color', 'rgb(250, 251, 248)')
    await expect(h).toHaveCSS(
      'box-shadow',
      /^rgb\(18, 19, 17\) 0px 0px 0px [\d.]+px$/,
    )
    const ring = await h.evaluate((el) => {
      const s = getComputedStyle(el)
      return (
        Number(/([\d.]+)px$/.exec(s.boxShadow)?.[1]) *
        Number(s.getPropertyValue('--pk-zoom'))
      )
    })
    expect(ring).toBeCloseTo(1.5, 2)
    // hit squares 15 × 15 on the handles' centres
    const hits = page.locator('[data-hit]')
    await expect(hits).toHaveCount(8)
    await expectBox(page.locator('[data-hit="nw"]'), {
      x: HERO.x - 7.5,
      y: HERO.y - 7.5,
      width: 15,
      height: 15,
    })
    await expectBox(page.locator('[data-hit="s"]'), {
      x: HERO.x + HERO.width / 2 - 7.5,
      y: HERO.y + HERO.height - 7.5,
      width: 15,
      height: 15,
    })
    await expect(page.locator('[data-hit="se"]')).toHaveCSS(
      'cursor',
      'nwse-resize',
    )
    await expect(page.locator('[data-hit="n"]')).toHaveCSS(
      'cursor',
      'ns-resize',
    )
  })

  test('paint: the line is ink outside the edge, a handle is --surface in an ink ring', async ({
    page,
  }) => {
    await open(page, 'Frame selected')
    const table = page.locator('.pk-design-table')
    const t = await box(table)
    // the hero fills page 7: its right edge (the spine) is the edge with paper beside it
    const right = HERO.x + HERO.width
    const [line, inside, fill, ring] = await pixelsAt(table, [
      // the right edge's line, 1 px right of the edge, between two handles
      { x: right + 1 - t.x, y: HERO.y + 80 - t.y },
      // 3 px right of the edge: no line (page 8's paper)
      { x: right + 3.5 - t.x, y: HERO.y + 80 - t.y },
      // the right middle handle's middle
      { x: right - t.x, y: HERO.y + HERO.height / 2 - t.y },
      // its ring outside its left side (the probe's pixel lies whole inside the 1.5 px ring at this x)
      { x: right - 5.75 - t.x, y: HERO.y + HERO.height / 2 + 2 - t.y },
    ])
    expectNear(line, INK)
    // page 8's paper is light, far from ink
    expect(inside?.[0] ?? 0).toBeGreaterThan(200)
    expectNear(fill, SURFACE)
    expectNear(ring, INK)
  })

  test('a click picks a frame, Shift click adds and takes out, the paper, the table and Esc let go', async ({
    page,
  }) => {
    await open(page, 'Frame selected')
    await frame(page, 's1').click()
    await expect(selected(page)).toHaveCount(1)
    await expect(frame(page, 's1')).toHaveAttribute('data-selected', '')
    await expectHandlesOn(page, S1)

    await frame(page, 'hero').click({ modifiers: ['Shift'] })
    await expect(selected(page)).toHaveCount(2)
    await expect(outline(page, 'selected')).toHaveCount(2)
    // the group's box and its eight handles (D8), none on either frame
    await expect(page.locator('.pk-groupbox')).toHaveCount(1)
    await expect(handles(page)).toHaveCount(8)
    await frame(page, 's1').click({ modifiers: ['Shift'] })
    await expect(selected(page)).toHaveCount(1)
    await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')

    // the paper: page 8 at 290, 100 mm, where no frame lies (05 fills page 7)
    await page.mouse.click(PAPER.x + 290 * MM, PAPER.y + 100 * MM)
    await expect(selected(page)).toHaveCount(0)
    await expect(handles(page)).toHaveCount(0)

    await frame(page, 'hero').click()
    await expect(selected(page)).toHaveCount(1)
    // the table beside the paper
    await page.mouse.click(20, 400)
    await expect(selected(page)).toHaveCount(0)

    await frame(page, 'hero').click()
    await page.keyboard.press('Escape')
    await expect(selected(page)).toHaveCount(0)
    await expect(outline(page, 'selected')).toHaveCount(0)
  })

  test('arrows move the selection 1 mm, with Shift 10 mm', async ({ page }) => {
    await open(page, 'Frame selected')
    // the hero fills page 7's height, so the spread's edge stops it going down: s1 moves (a click selects it and
    // gives the table the focus)
    await frame(page, 's1').click()
    await expect(page.locator('.pk-design-table')).toBeFocused()
    const sel = outline(page, 'selected')
    await page.keyboard.press('ArrowRight')
    await expectBox(sel, { x: S1.x + MM, y: S1.y })
    await page.keyboard.press('Shift+ArrowRight')
    await expectBox(sel, { x: S1.x + 11 * MM, y: S1.y })
    await page.keyboard.press('ArrowDown')
    await expectBox(sel, {
      x: S1.x + 11 * MM,
      y: S1.y + MM,
      width: S1.width,
      height: S1.height,
    })
    // the photo moves with its frame, and the handles with the line (s1 paints third: layer 3 of 6, D14)
    await expectBox(page.locator('.pk-slot').nth(2), {
      x: S1.x + 11 * MM,
      y: S1.y + MM,
    })
    await expectHandlesOn(page, {
      ...S1,
      x: S1.x + 11 * MM,
      y: S1.y + MM,
    })
    // after another click the arrows still move the frame
    await frame(page, 's1').click()
    await expect(page.locator('.pk-design-table')).toBeFocused()
    await page.keyboard.press('Shift+ArrowLeft')
    await expectBox(sel, { x: S1.x + MM, y: S1.y + MM })
  })

  test('lines and handles stay screen pixels when the camera zooms', async ({
    page,
  }) => {
    await open(page, 'Frame selected')
    await page.keyboard.press('Control+=')
    const zoom = await page
      .locator('.pk-design-stage')
      .evaluate((el) =>
        Number(getComputedStyle(el).getPropertyValue('--pk-zoom')),
      )
    expect(zoom).toBeGreaterThan(0.9)
    const h = await box(handles(page).first())
    expect(Math.abs(h.width - 9)).toBeLessThanOrEqual(0.5)
    expect(await lineWidth(outline(page, 'selected'))).toBeCloseTo(2, 2)
  })
})

test.describe('FH02 Under the pointer', () => {
  test('s1 has the 1 px ink line, nothing is selected, the line follows the pointer', async ({
    page,
  }) => {
    await open(page, 'Under the pointer')
    await expect(selected(page)).toHaveCount(0)
    await expect(handles(page)).toHaveCount(0)
    const hov = outline(page, 'hover')
    await expect(hov).toHaveCount(1)
    await expectBox(hov, S1)
    expect(await lineWidth(hov)).toBeCloseTo(1, 2)
    await expect(hov).toHaveCSS('box-shadow', /^rgb\(18, 19, 17\)/)

    const hero = await box(frame(page, 'hero'))
    await page.mouse.move(hero.x + hero.width / 2, hero.y + hero.height / 2)
    await expectBox(hov, HERO)
    // a master's item shows nothing under the pointer; the table neither
    await page.mouse.move(20, 400)
    await expect(hov).toHaveCount(0)
    // a selected frame keeps its 2 px line under the pointer
    await frame(page, 'hero').click()
    await expect(hov).toHaveCount(0)
    await expect(outline(page, 'selected')).toHaveCount(1)
  })
})
