import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Round 66 of the redesign stage rd-design in the new kit (Designer parity 2026-12-08, M217, M218). M217: where a
// guide's strip lies over a frame's turn place (addendum rd-design-1 4.1: the place comes before what lies under)
// the pointer shows the turn's image and a drag there turns; off the place the guide keeps its resize cursor.
// M218 (Designer spec rd-design 4.1): a move, a size, a turn and an arrow key's nudge are each one step of Undo,
// Ctrl Z takes it back and Ctrl Shift Z does it again. 1440 × 900.

const NEXT = '/uikit/next/'
const SLUG = 'frame-selection-handles'
/** A point on s1 (06 on the Thailand book's pages 7–8), and the lying guide on its upper edge (18.9 mm, the
 *  guides' places of the Designer decision, Spec rd-demo-book 4). */
const S1 = { x: 870, y: 450 }
const GUIDE_Y = 259.1

test.use({ viewport: { width: 1440, height: 900 } })

type Box = Record<'x' | 'y' | 'width' | 'height', number>

async function open(page: Page) {
  await page.goto(`${NEXT}#/full/${SLUG}?scenario=Frame%20selected`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator): Promise<Box> {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

async function expectBox(loc: Locator, want: Box) {
  const b = await box(loc)
  for (const k of ['x', 'y', 'width', 'height'] as const)
    expect(
      Math.abs(b[k] - want[k]),
      `${k} ${String(b[k])} ≠ ${String(want[k])}`,
    ).toBeLessThanOrEqual(0.5)
}

const frame = (page: Page, id: string) => page.locator(`[data-frame="${id}"]`)
const status = (page: Page) => page.locator('.pk-table-status')
const angle = (page: Page) =>
  page
    .getByRole('complementary', { name: 'Inspector' })
    .getByRole('textbox', { name: 'Angle', exact: true })

/** The element under a point, its computed cursor and the table's turn cursor. */
async function at(page: Page, x: number, y: number) {
  await page.mouse.move(x, y)
  return page.evaluate(
    ({ px, py }) => {
      const el = document.elementFromPoint(px, py)
      const t = document.querySelector<HTMLElement>('.pk-design-table')
      return {
        guide: el?.closest('[data-guide]') !== null,
        cursor: el ? getComputedStyle(el).cursor : '',
        turn: t ? getComputedStyle(t).cursor : '',
        place: t?.dataset.turn ?? null,
      }
    },
    { px: x, py: y },
  )
}

async function drag(
  page: Page,
  from: { x: number; y: number },
  by: { x: number; y: number },
) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + by.x, from.y + by.y, { steps: 8 })
  await page.mouse.up()
}

async function pickS1(page: Page) {
  await page.mouse.click(S1.x, S1.y)
  await expect(frame(page, 's1')).toHaveAttribute('data-selected', '')
}

test.describe('kit next design: round 66, the turn place over a guide and drags as steps of Undo', () => {
  test('M217: over a guide at the turn place the turn image shows and a drag turns; Ctrl Z takes the turn back', async ({
    page,
  }) => {
    await open(page)
    await pickS1(page)
    const s1 = await box(frame(page, 's1'))
    const guides = await page
      .locator('.pk-guide')
      .evaluateAll((gs) =>
        gs
          .map((g) => g.getBoundingClientRect())
          .map((r) => ({ y: r.y, h: r.height })),
      )
    // the guide's 7 px strip lies over the place 11 px out of the upper left corner (the guide runs on the top edge)
    const place = { x: s1.x - 11, y: s1.y }
    expect(Math.abs(place.y - GUIDE_Y)).toBeLessThanOrEqual(3)
    expect(guides.some(({ y, h }) => place.y >= y && place.y <= y + h)).toBe(
      true,
    )

    const there = await at(page, place.x, place.y)
    expect(there.guide).toBe(true)
    expect(there.place).toBe('nw')
    expect(there.cursor).not.toBe('row-resize')
    expect(there.cursor.startsWith('url(')).toBe(true)
    expect(there.cursor).toBe(there.turn)

    // off the place, on the same guide: the guide's own cursor
    const off = await at(page, place.x - 120, place.y)
    expect(off.guide).toBe(true)
    expect(off.place).toBeNull()
    expect(off.cursor).toBe('row-resize')

    // a drag from the place turns s1; the guides stay
    await page.mouse.move(place.x, place.y)
    await page.mouse.down()
    await page.mouse.move(place.x + 6, place.y + 26, { steps: 6 })
    await expect(status(page)).toContainText('Angle')
    await page.mouse.up()
    await expect(angle(page)).not.toHaveValue('0°')
    const turnedTo = await angle(page).inputValue()
    const after = await page
      .locator('.pk-guide')
      .evaluateAll((gs) =>
        gs
          .map((g) => g.getBoundingClientRect())
          .map((r) => ({ y: r.y, h: r.height })),
      )
    expect(after).toEqual(guides)

    await page.keyboard.press('Control+z')
    await expect(angle(page)).toHaveValue('0°')
    await page.keyboard.press('Control+Shift+z')
    await expect(angle(page)).toHaveValue(turnedTo)
  })

  test('M218: a move by (10, 34) is one step: Ctrl Z puts the frame back, Ctrl Shift Z moves it again', async ({
    page,
  }) => {
    await open(page)
    await pickS1(page)
    const start = await box(frame(page, 's1'))
    await drag(page, S1, { x: 10, y: 34 })
    const moved = await box(frame(page, 's1'))
    expect(Math.hypot(moved.x - start.x, moved.y - start.y)).toBeGreaterThan(20)
    await page.mouse.move(1153, 28)
    await page.getByRole('button', { name: 'Undo', exact: true }).hover()
    await expect(page.getByRole('tooltip')).toContainText('Undo Move frame')
    await page.mouse.move(S1.x, S1.y + 120)

    await page.keyboard.press('Control+z')
    await expectBox(frame(page, 's1'), start)
    await page.keyboard.press('Control+Shift+z')
    await expectBox(frame(page, 's1'), moved)
    await page.keyboard.press('Control+z')
    await expectBox(frame(page, 's1'), start)
  })

  test('M218: a size by a handle is one step: Ctrl Z gives the size back, Ctrl Shift Z sizes again', async ({
    page,
  }) => {
    await open(page)
    await pickS1(page)
    const start = await box(frame(page, 's1'))
    const hit = await box(page.locator('[data-hit="se"]'))
    await drag(
      page,
      { x: hit.x + hit.width / 2, y: hit.y + hit.height / 2 },
      { x: 24, y: 18 },
    )
    const sized = await box(frame(page, 's1'))
    expect(sized.width - start.width).toBeGreaterThan(10)

    await page.keyboard.press('Control+z')
    await expectBox(frame(page, 's1'), start)
    await page.keyboard.press('Control+Shift+z')
    await expectBox(frame(page, 's1'), sized)
  })

  test('M218: a run of arrow keys is one step; Ctrl Z takes the whole run back', async ({
    page,
  }) => {
    await open(page)
    await pickS1(page)
    const start = await box(frame(page, 's1'))
    await page.keyboard.press('Shift+ArrowRight')
    await page.keyboard.press('ArrowDown')
    const nudged = await box(frame(page, 's1'))
    expect(nudged.x - start.x).toBeGreaterThan(5)
    expect(nudged.y - start.y).toBeGreaterThan(0.5)

    await page.keyboard.press('Control+z')
    await expectBox(frame(page, 's1'), start)
    await page.keyboard.press('Control+Shift+z')
    await expectBox(frame(page, 's1'), nudged)
  })

  test('M218: arrows with 600 ms of rest between them are two steps', async ({
    page,
  }) => {
    await open(page)
    await pickS1(page)
    const start = await box(frame(page, 's1'))
    await page.keyboard.press('Shift+ArrowRight')
    const first = await box(frame(page, 's1'))
    expect(first.x - start.x).toBeGreaterThan(5)
    // the rest that ends the run, read on the page's own clock
    const pressedAt = await page.evaluate(() => performance.now())
    await expect
      .poll(() => page.evaluate(() => performance.now()))
      .toBeGreaterThan(pressedAt + 700)
    await page.keyboard.press('ArrowDown')
    const second = await box(frame(page, 's1'))
    expect(second.y - first.y).toBeGreaterThan(0.5)

    await page.keyboard.press('Control+z')
    await expectBox(frame(page, 's1'), first)
    await page.keyboard.press('Control+z')
    await expectBox(frame(page, 's1'), start)
    await page.keyboard.press('Control+Shift+z')
    await page.keyboard.press('Control+Shift+z')
    await expectBox(frame(page, 's1'), second)
  })
})
