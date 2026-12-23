import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  designFrame,
  designPaper,
  dispatch,
  frames,
  middle,
  movesFor,
  openDesign,
  openPainter,
  PAINTER_SPREAD_ID,
  rect,
  readBook,
  spreadAt,
  PAINTER_SPREAD,
  throttle,
  withinBudget,
} from './fixtures/polkaGestureGate'

// e2e-gestures-perf-polka, frames: the old editor's frame gestures' frame-budget gates (free-frames,
// layout-grids-snap-wire, inspector, multi-select, framestyle-arrange) on Polka's Design table, the 40-spread
// painter book. Each keeps the old scenario: the frame held and moved for 4 s across a dense spread with snapping on
// (20 frames, a 12-column grid), a handle held for 120 moves with the inspector open, a marquee and a group move
// one move a frame, and a style used on all 40 spreads stepped four times.

const DRAG_MS = 4000
const SPREAD = PAINTER_SPREAD_ID
const inspector = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const snap = (page: Page) =>
  page.locator('.pk-spreadbar').getByRole('button', { name: 'Snap' })

async function rectOf(page: Page, id: string) {
  const frame = (await spreadAt(page, PAINTER_SPREAD)).frames.find(
    (f) => f.id === id,
  )
  if (frame === undefined) throw new Error(`no frame ${id}`)
  return frame.rect
}

/** Pages 2–3 cleared and drawn full: 20 frames in a 5 × 4 grid (the old dense spread), a 12-column grid. */
async function denseSpread(page: Page): Promise<string[]> {
  const spread = await spreadAt(page, PAINTER_SPREAD)
  await dispatch(page, {
    type: 'removeFrames',
    spreadId: SPREAD,
    frameIds: spread.frames.map((f) => f.id),
  })
  const ids: string[] = []
  for (let row = 0; row < 4; row += 1)
    for (let col = 0; col < 5; col += 1) {
      const id = `d${String(row)}${String(col)}`
      ids.push(id)
      await dispatch(page, {
        type: 'addFrame',
        spreadId: SPREAD,
        id,
        rect: { x: 20 + col * 110, y: 15 + row * 68, width: 80, height: 50 },
      })
    }
  await dispatch(page, { type: 'setBookGrid', patch: { columns: 12 } })
  return ids
}

/** One short move of `id` before the window: the first drag after load costs one LoAF whatever it does. */
async function warmMove(page: Page, id: string) {
  const at = middle(await rect(designFrame(page, id)))
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(at.x + 12, at.y + 8, { steps: 4 })
  await page.mouse.up()
}

// The functional half (the `functional` lane, burn-in): the same gestures, unthrottled, held to their result.
test('a frame held and moved across the dense spread lands moved, the spread keeps its 20 frames', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await openPainter(page)
  await openDesign(page)
  const ids = await denseSpread(page)
  await expect(designFrame(page, 'd33')).toBeVisible()
  const before = await rectOf(page, 'd11')
  const at = middle(await rect(designFrame(page, 'd11')))
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(at.x + 60, at.y + 40, { steps: 12 })
  await page.mouse.up()
  await expect.poll(() => rectOf(page, 'd11')).not.toEqual(before)
  const after = await rectOf(page, 'd11')
  expect(after.x).toBeGreaterThan(before.x)
  expect(after.y).toBeGreaterThan(before.y)
  expect([after.width, after.height]).toEqual([before.width, before.height])
  expect((await spreadAt(page, PAINTER_SPREAD)).frames).toHaveLength(ids.length)
})

test('a frame resized by its corner grows from that corner, its top-left stays', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await openPainter(page)
  await openDesign(page)
  const id = `${SPREAD}-f0`
  await designFrame(page, id).click()
  await expect(
    inspector(page).locator('.pk-sec-h', { hasText: 'Frame' }),
  ).toBeVisible()
  const before = await rectOf(page, id)
  // the handles' order: nw n ne w e sw s se
  const corner = middle(await rect(page.locator('.pk-handle-hit').nth(7)))
  await page.mouse.move(corner.x, corner.y)
  await page.mouse.down()
  await page.mouse.move(corner.x + 40, corner.y + 30, { steps: 12 })
  await page.mouse.up()
  await expect.poll(() => rectOf(page, id)).not.toEqual(before)
  const after = await rectOf(page, id)
  expect(after.width).toBeGreaterThan(before.width)
  expect(after.height).toBeGreaterThan(before.height)
  expect([after.x, after.y]).toEqual([before.x, before.y])
})

test.describe('polka frames frame-budget gates', () => {
  test('moving a frame across a dense spread with snapping (20 frames, 12 columns) for 4 s', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    await openPainter(page)
    await openDesign(page)
    const ids = await denseSpread(page)
    await expect(designFrame(page, 'd33')).toBeVisible()
    await expect(snap(page)).toHaveAttribute('aria-pressed', 'true')
    await warmMove(page, 'd00')
    const moved = 'd11'
    const before = await rectOf(page, moved)
    const at = middle(await rect(designFrame(page, moved)))
    const paper = await rect(designPaper(page))
    await throttle(page)
    await withinBudget(
      page,
      testInfo,
      'polka frame move',
      async () => {
        await page.mouse.move(at.x, at.y)
        await page.mouse.down()
        await movesFor(page, DRAG_MS, (i) => ({
          x: at.x + paper.width * 0.3 * Math.sin(i / 12),
          y: at.y + paper.height * 0.2 * Math.sin(i / 7),
        }))
        await page.mouse.move(at.x + 40, at.y + 30, { steps: 2 })
        await page.mouse.up()
      },
      { handler: 'pointermove' },
    )
    expect(await rectOf(page, moved)).not.toEqual(before)
    expect((await spreadAt(page, PAINTER_SPREAD)).frames).toHaveLength(
      ids.length,
    )
  })

  test('resizing a frame by its corner with the inspector open: 120 moves', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    await openPainter(page)
    await openDesign(page)
    const id = `${SPREAD}-f0`
    await warmMove(page, `${SPREAD}-f3`)
    await designFrame(page, id).click()
    await expect(
      inspector(page).locator('.pk-sec-h', { hasText: 'Frame' }),
    ).toBeVisible()
    const before = await rectOf(page, id)
    // the handles' order: nw n ne w e sw s se
    const corner = middle(await rect(page.locator('.pk-handle-hit').nth(7)))
    await throttle(page)
    await withinBudget(
      page,
      testInfo,
      'polka frame resize',
      async () => {
        await page.mouse.move(corner.x, corner.y)
        await page.mouse.down()
        for (let tick = 1; tick <= 120; tick += 1) {
          await page.mouse.move(
            corner.x + 60 * Math.sin(tick / 15),
            corner.y + 40 * Math.sin(tick / 20),
          )
          await frames(page)
        }
        await page.mouse.up()
      },
      { handler: 'pointermove' },
    )
    expect(await rectOf(page, id)).not.toEqual(before)
  })

  test('moving several frames: a marquee over a full spread, then the group of three held and moved', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    await openPainter(page)
    await openDesign(page)
    const ids = await denseSpread(page)
    await expect(designFrame(page, 'd33')).toBeVisible()
    await warmMove(page, 'd34')
    const paper = await rect(designPaper(page))
    const first = await rect(designFrame(page, 'd00'))
    const last = await rect(designFrame(page, 'd34'))
    const start = { x: first.x - 10, y: first.y - 10 }
    const end = { x: last.x + last.width + 5, y: last.y + last.height + 5 }
    await throttle(page)
    await withinBudget(
      page,
      testInfo,
      'polka marquee',
      async () => {
        await page.mouse.move(start.x, start.y)
        await page.mouse.down()
        for (let tick = 1; tick <= 60; tick += 1) {
          const t = tick / 60
          await page.mouse.move(
            start.x + (end.x - start.x) * t,
            start.y + (end.y - start.y) * t,
          )
          await frames(page)
        }
        await page.mouse.up()
      },
      { handler: 'pointermove' },
    )
    await expect(page.locator('.pk-design-frame[data-selected]')).toHaveCount(
      ids.length,
    )

    // three picked: d00, then d01 and d02 with Shift
    await page.mouse.click(
      paper.x + paper.width - 4,
      paper.y + paper.height - 4,
    )
    await designFrame(page, 'd00').click()
    await designFrame(page, 'd01').click({ modifiers: ['Shift'] })
    await designFrame(page, 'd02').click({ modifiers: ['Shift'] })
    await expect(page.locator('.pk-design-frame[data-selected]')).toHaveCount(3)
    const before = await rectOf(page, 'd02')
    const at = middle(await rect(designFrame(page, 'd01')))
    await withinBudget(
      page,
      testInfo,
      'polka group move',
      async () => {
        await page.mouse.move(at.x, at.y)
        await page.mouse.down()
        await movesFor(page, DRAG_MS, (i) => ({
          x: at.x + paper.width * 0.2 * Math.sin(i / 12),
          y: at.y + paper.height * 0.25 * (1 - Math.cos(i / 9)),
        }))
        await page.mouse.move(at.x + 30, at.y + 60, { steps: 2 })
        await page.mouse.up()
      },
      { handler: 'pointermove' },
    )
    expect(await rectOf(page, 'd02')).not.toEqual(before)
  })

  test('a frame style used on 40 spreads: its Mat stepped up four times', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    await openPainter(page)
    const { spreads } = await readBook(page)
    for (const spread of spreads)
      await dispatch(page, {
        type: 'applyFrameStyle',
        spreadId: spread.id,
        frameId: spread.frames[0]?.id,
        styleId: 'white-mat',
      })
    await openDesign(page)
    await designFrame(page, `${SPREAD}-f0`).click()
    const mat = inspector(page).getByRole('textbox', {
      name: 'Mat',
      exact: true,
    })
    await expect(mat).toHaveValue('3')
    await mat.focus()
    await throttle(page)
    await withinBudget(
      page,
      testInfo,
      'polka frame style mat',
      async () => {
        for (let step = 0; step < 4; step += 1) {
          await mat.press('ArrowUp')
          await frames(page, 8)
        }
        await frames(page, 20)
      },
      { inp: true },
    )
    await expect
      .poll(
        async () =>
          (
            (await page.evaluate(() => {
              const api = window.__photobooksProject as unknown as {
                getBookStoreSnapshot: () => {
                  book: { frameStyles: Record<string, { matMm?: number }> }
                }
              }
              return api.getBookStoreSnapshot().book.frameStyles
            })) as Record<string, { matMm?: number }>
          )['white-mat']?.matMm,
      )
      .toBeGreaterThan(3)
  })
})
