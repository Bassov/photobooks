import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Round 76 of rd-design (Designer parity p3, M242): a guide pulled out of a ruler, moved, and taken away is one
// step of Undo each (`Add guide`, `Move guide`, `Delete guide`; Designer spec rd-design 4.10). In
// `layout-grids-render-snap` / "A guide moved and taken away" at 1440 × 900.

const NEXT = '/uikit/next/'
const SLUG = 'layout-grids-render-snap'
const SCENARIO = 'A guide moved and taken away'
/** The spread at Fit with the rulers on: 1056 × 396 at 54, 233; the top ruler's middle is at y 67. */
const FIT = { x: 54, y: 233 }
const TOP_RULER_Y = 67
/** Where the guide is pulled out to (paper y + 150), and moved to (40 further down): its 7 px strip's top. */
const OUT_Y = FIT.y + 150
const AT_380 = OUT_Y - 3
const AT_420 = AT_380 + 40

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(SCENARIO)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const surface = (page: Page) =>
  page.getByRole('application', { name: /^Spread, pages / })
const guides = (page: Page) => surface(page).locator('.pk-guide')
const fresh = (page: Page) =>
  surface(page).locator('.pk-guide[data-guide="new-1"]')

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** The new guide's strip stands at `y` (top, ≤ 0.5 px); null: it is not there. */
async function expectGuide(page: Page, y: number | null) {
  if (y === null) {
    await expect(fresh(page)).toHaveCount(0)
    await expect(guides(page)).toHaveCount(2)
    return
  }
  await expect(fresh(page)).toHaveCount(1)
  await expect(guides(page)).toHaveCount(3)
  const b = await box(fresh(page))
  expect(
    Math.abs(b.y - y),
    `guide y ${String(b.y)} ≠ ${String(y)}`,
  ).toBeLessThanOrEqual(0.5)
}

async function drag(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 8 })
  await page.mouse.up()
}

/** The top bar's Undo or Redo names `text` in its tooltip. */
async function expectTip(page: Page, kind: 'Undo' | 'Redo', text: string) {
  await page.mouse.move(1153, 28)
  await page.getByRole('button', { name: kind, exact: true }).hover()
  await expect(page.getByRole('tooltip')).toContainText(text)
  // the empty table above the paper (the spread bar's switches at the bottom have tooltips of their own)
  await page.mouse.move(600, 160)
  await expect(page.getByRole('tooltip')).toHaveCount(0)
}

/** Pull `new-1` out of the top ruler to paper y + 150, move it 40 down, then (after `between`) drag it back on to
 *  the top ruler. */
async function pullMoveTakeAway(page: Page, between?: () => Promise<void>) {
  const x = FIT.x + 300
  await drag(page, { x, y: TOP_RULER_Y }, { x, y: OUT_Y })
  await expectGuide(page, AT_380)
  await expectTip(page, 'Undo', 'Undo Add guide')
  await drag(
    page,
    { x: FIT.x + 500, y: OUT_Y },
    { x: FIT.x + 500, y: OUT_Y + 40 },
  )
  await expectGuide(page, AT_420)
  await expectTip(page, 'Undo', 'Undo Move guide')
  if (between) await between()
  await drag(
    page,
    { x: FIT.x + 500, y: OUT_Y + 40 },
    { x: FIT.x + 500, y: TOP_RULER_Y },
  )
  await expectGuide(page, null)
  await expectTip(page, 'Undo', 'Undo Delete guide')
}

test.describe('kit next design: round 76, guides as steps of Undo', () => {
  test('M242: pulled out, moved, taken away: three Ctrl Z give 420, 380, none; Ctrl Shift Z replays them', async ({
    page,
  }) => {
    await open(page)
    await expect(guides(page)).toHaveCount(2)
    await pullMoveTakeAway(page)

    await page.keyboard.press('Control+z')
    await expectGuide(page, AT_420)
    await expectTip(page, 'Undo', 'Undo Move guide')
    await expectTip(page, 'Redo', 'Redo Delete guide')
    await page.keyboard.press('Control+z')
    await expectGuide(page, AT_380)
    await expectTip(page, 'Undo', 'Undo Add guide')
    await expectTip(page, 'Redo', 'Redo Move guide')
    await page.keyboard.press('Control+z')
    await expectGuide(page, null)
    await expectTip(page, 'Redo', 'Redo Add guide')

    await page.keyboard.press('Control+Shift+z')
    await expectGuide(page, AT_380)
    await page.keyboard.press('Control+Shift+z')
    await expectGuide(page, AT_420)
    await page.keyboard.press('Control+Shift+z')
    await expectGuide(page, null)
    await expectTip(page, 'Undo', 'Undo Delete guide')
    await expect(
      page.getByRole('button', { name: 'Redo', exact: true }),
    ).toHaveAttribute('aria-disabled', 'true')
  })

  test('M242: a frame dragged between guide steps undoes in order with them', async ({
    page,
  }) => {
    await open(page)
    const frame = surface(page).locator('[data-frame="s1"]')
    const start = await box(frame)
    const mid = { x: start.x + start.width / 2, y: start.y + start.height / 2 }
    /** The frame's top left, within 0.5 px of `at`. */
    const expectFrameAt = async (at: { x: number; y: number }) => {
      await expect
        .poll(async () => {
          const b = await box(frame)
          return Math.max(Math.abs(b.x - at.x), Math.abs(b.y - at.y))
        })
        .toBeLessThanOrEqual(0.5)
    }
    let moved = start
    await pullMoveTakeAway(page, async () => {
      await page.mouse.click(mid.x, mid.y)
      await drag(page, mid, { x: mid.x + 30, y: mid.y + 20 })
      moved = await box(frame)
      expect(Math.hypot(moved.x - start.x, moved.y - start.y)).toBeGreaterThan(
        20,
      )
      await expectGuide(page, AT_420)
      await expectTip(page, 'Undo', 'Undo Move frame')
    })

    // Delete guide, Move frame, Move guide, Add guide: taken back one at a time
    await page.keyboard.press('Control+z')
    await expectGuide(page, AT_420)
    await expectFrameAt(moved)
    await page.keyboard.press('Control+z')
    await expectFrameAt(start)
    await expectGuide(page, AT_420)
    await page.keyboard.press('Control+z')
    await expectGuide(page, AT_380)
    await expectFrameAt(start)
    await page.keyboard.press('Control+z')
    await expectGuide(page, null)
    await expectFrameAt(start)
  })
})
