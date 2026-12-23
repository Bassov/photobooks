import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  designFrame,
  designPaper,
  dispatch,
  landOn,
  middle,
  movesFor,
  openDesign,
  openPainter,
  openSpread,
  orbit,
  PAINTER_SPREAD,
  type Point,
  press,
  readBook,
  rect,
  spreadAt,
  throttle,
  tile,
  tray,
  withinBudget,
} from './fixtures/polkaGestureGate'

// e2e-gestures-perf-polka, photos: the old editor's photo gestures' frame-budget gates (drag-place, drag-swap,
// multi-drop-fill, crop-in-frame, photo-rotate) on Polka's 40-spread painter book. Each keeps the old scenario's
// gesture and window: the button held over frames and gaps for seconds, one rendered frame per move, zero LoAF and
// the gesture's `pointermove` listeners within the handler budget (`polkaGestureGate`).
//
// Photo swaps live on the Arrange table (Design moves a frame where Arrange carries its photo): the swap gate runs
// there, on the same spread.

const DRAG_MS = 4000
const PAN_MS = 5000
/** Pages 2–3: the 4-grid, every frame filled. Pages 0–1 (spread 0): its first frame empty. */
const FULL = `painter-spread-${String(PAINTER_SPREAD)}`
const frameId = (spread: string, n: number) => `${spread}-f${String(n)}`

const assetIn = async (page: Page, index: number, id: string) =>
  (await spreadAt(page, index)).frames.find((f) => f.id === id)?.assetId

/** The tray open over Design's table. */
async function showTray(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Show photos' }).click()
  await expect(tray(page).locator('.pk-tray-strip [data-photo]')).toHaveCount(4)
}

/** The first drag after load costs one LoAF whatever it does: a short carry before the window, out over `over`
 *  and dropped where it changes nothing (`to`: the frame that holds the photo already). Not Esc (it leaves
 *  Arrange's spread), not back on the tray (the hand's flight home holds the next carry). */
async function warm(page: Page, from: Point, over: Point, to: Point) {
  await press(page, from)
  await page.mouse.move(over.x, over.y, { steps: 6 })
  await landOn(page, to)
}

// The functional half (the `functional` lane, burn-in): the same gestures, unthrottled, held to their result.
test('a photo carried from the tray over the spread is placed in the frame it is dropped on', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await openPainter(page)
  await openDesign(page)
  const to = frameId(FULL, 0)
  await showTray(page)
  expect(await assetIn(page, PAINTER_SPREAD, to)).not.toBe('painter-d')
  const paper = await rect(designPaper(page))
  await press(page, middle(await rect(tile(page, 'painter-d'))))
  await movesFor(page, 500, orbit(paper))
  await landOn(page, middle(await rect(designFrame(page, to))))
  await expect.poll(() => assetIn(page, PAINTER_SPREAD, to)).toBe('painter-d')
})

test("a frame's photo carried over the table onto another frame swaps the two", async ({
  page,
}) => {
  test.setTimeout(60_000)
  await openPainter(page)
  await openSpread(page, PAINTER_SPREAD)
  const cell = (id: string) =>
    page.locator(`.pk-ontable [data-frame-id="${id}"]`)
  const [a, d] = [frameId(FULL, 0), frameId(FULL, 3)]
  expect(await assetIn(page, PAINTER_SPREAD, a)).toBe('painter-a')
  expect(await assetIn(page, PAINTER_SPREAD, d)).toBe('painter-d')
  const spread = await rect(page.locator('.pk-ontable .pk-spread'))
  await press(page, middle(await rect(cell(a))))
  await movesFor(page, 500, orbit(spread))
  await landOn(page, middle(await rect(cell(d))))
  await expect.poll(() => assetIn(page, PAINTER_SPREAD, a)).toBe('painter-d')
  expect(await assetIn(page, PAINTER_SPREAD, d)).toBe('painter-a')
})

test.describe('polka photos frame-budget gates', () => {
  test('placing a photo from the tray: carried over the frames and gaps of a spread for 4 s, dropped on a frame', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    await openPainter(page)
    await openDesign(page)
    const to = frameId(FULL, 0)
    await showTray(page)
    const paper = await rect(designPaper(page))
    const target = middle(await rect(designFrame(page, to)))
    const from = middle(await rect(tile(page, 'painter-d')))
    await warm(
      page,
      middle(await rect(tile(page, 'painter-b'))),
      target,
      middle(await rect(designFrame(page, frameId(FULL, 1)))),
    )
    await throttle(page)
    await withinBudget(
      page,
      testInfo,
      'polka place from tray',
      async () => {
        await press(page, from)
        await movesFor(page, DRAG_MS, orbit(paper))
        await landOn(page, target)
      },
      { handler: 'pointermove' },
    )
    await expect.poll(() => assetIn(page, PAINTER_SPREAD, to)).toBe('painter-d')
  })

  test('filling several frames with one drop: four tiles carried over frames and gaps for 4 s', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    await openPainter(page)
    await openDesign(page)
    await showTray(page)
    const paper = await rect(designPaper(page))
    const target = middle(await rect(designFrame(page, frameId(FULL, 0))))
    await warm(
      page,
      middle(await rect(tile(page, 'painter-b'))),
      target,
      middle(await rect(designFrame(page, frameId(FULL, 1)))),
    )
    // the four frames emptied: one drop fills them all
    const four = [0, 1, 2, 3].map((n) => frameId(FULL, n))
    for (const id of four)
      await dispatch(page, {
        type: 'unplace',
        spreadId: FULL,
        frameId: id,
      })
    // the warm-up's tile stays picked; the others join by Ctrl+click (a plain click on a tile placed elsewhere in
    // the book opens its spread)
    for (const id of ['painter-a', 'painter-c', 'painter-d'])
      await tile(page, id).click({ modifiers: ['Control'] })
    await expect(tray(page).locator('.pk-tray-picked')).toHaveText('4 selected')
    const from = middle(await rect(tile(page, 'painter-a')))
    await throttle(page)
    await withinBudget(
      page,
      testInfo,
      'polka multi-drop',
      async () => {
        await press(page, from)
        await movesFor(page, DRAG_MS, orbit(paper))
        await landOn(page, target)
      },
      { handler: 'pointermove' },
    )
    await expect
      .poll(async () =>
        Promise.all(four.map((id) => assetIn(page, PAINTER_SPREAD, id))),
      )
      .not.toContain(undefined)
  })

  test("swapping two photos on the table: a frame's photo carried over the spread for 4 s onto another frame", async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    await openPainter(page)
    await openSpread(page, PAINTER_SPREAD)
    const cell = (id: string) =>
      page.locator(`.pk-ontable [data-frame-id="${id}"]`)
    const [a, d] = [frameId(FULL, 0), frameId(FULL, 3)]
    const from = middle(await rect(cell(a)))
    const to = middle(await rect(cell(d)))
    // warmed by a swap of frames 2 and 3 (a carry dropped back on its own frame would pick it, and a picked
    // frame's drag pans its crop)
    const [two, three] = [frameId(FULL, 1), frameId(FULL, 2)]
    await warm(
      page,
      middle(await rect(cell(two))),
      to,
      middle(await rect(cell(three))),
    )
    await expect
      .poll(() => assetIn(page, PAINTER_SPREAD, two))
      .toBe('painter-c')
    await throttle(page)
    const spread = await rect(page.locator('.pk-ontable .pk-spread'))
    await withinBudget(
      page,
      testInfo,
      'polka swap',
      async () => {
        await press(page, from)
        await movesFor(page, DRAG_MS, orbit(spread))
        await landOn(page, to)
      },
      { handler: 'pointermove' },
    )
    await expect.poll(() => assetIn(page, PAINTER_SPREAD, a)).toBe('painter-d')
    expect(await assetIn(page, PAINTER_SPREAD, d)).toBe('painter-a')
  })

  test('panning a photo in its frame: crop open, zoomed by the wheel, 5 s of moves', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    await openPainter(page)
    await openDesign(page)
    const id = frameId(FULL, 0)
    const mid = middle(await rect(designFrame(page, id)))
    await page.mouse.click(mid.x, mid.y)
    await page.mouse.dblclick(mid.x, mid.y)
    await expect(page.locator('.po-crop-ring')).toBeVisible()
    for (let i = 0; i < 9; i += 1) await page.mouse.wheel(0, -100)
    const zoomed = await readBook(page)
    const cropOf = (b: typeof zoomed) =>
      JSON.stringify(
        b.spreads[PAINTER_SPREAD]?.frames.find((f) => f.id === id) ?? null,
      )
    await throttle(page)
    await withinBudget(
      page,
      testInfo,
      'polka crop pan',
      async () => {
        await page.mouse.move(mid.x, mid.y)
        await page.mouse.down()
        await movesFor(page, PAN_MS, (i) => ({
          x: mid.x + 30 * Math.sin(i / 8),
          y: mid.y + 10 * Math.cos(i / 8),
        }))
        await page.mouse.move(mid.x + 20, mid.y)
        await page.mouse.up()
      },
      { handler: 'pointermove' },
    )
    await expect
      .poll(async () => cropOf(await readBook(page)))
      .not.toBe(cropOf(zoomed))
  })

  test('a photo slider: Straighten held and moved for 5 s', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    await openPainter(page)
    await openDesign(page)
    const id = frameId(FULL, 0)
    await designFrame(page, id).click()
    const slider = page
      .getByRole('complementary', { name: 'Inspector' })
      .getByRole('slider', { name: 'Straighten' })
    await expect(slider).toBeVisible()
    // pressed at the track's middle (0°), the thumb follows the pointer from there
    const at = middle(await rect(slider))
    const before = await slider.inputValue()
    await throttle(page)
    await withinBudget(
      page,
      testInfo,
      'polka straighten',
      async () => {
        await page.mouse.move(at.x, at.y)
        await page.mouse.down()
        await movesFor(page, PAN_MS, (i) => ({
          x: at.x + 40 * Math.sin(i / 10),
          y: at.y,
        }))
        await page.mouse.move(at.x + 30, at.y)
        await page.mouse.up()
      },
      { handler: 'pointermove' },
    )
    await expect(slider).not.toHaveValue(before)
  })
})
