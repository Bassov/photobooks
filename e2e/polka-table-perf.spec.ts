import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  designPaper,
  designTable,
  frames,
  openDesign,
  openPainter,
  PAINTER_SPREAD,
  rect,
  spreadAt,
  throttle,
  withinBudget,
} from './fixtures/polkaGestureGate'

// e2e-gestures-perf-polka, table: the old editor's table gestures' frame-budget gates (spread-view continuous zoom
// and pasteboard scroll, rulers pan and zoom, guides drag) on Polka's Design table, the 40-spread painter book. The
// old continuous pasteboard scrolled through all 40 spreads; Polka's table shows one spread, so the turn walks
// all 40 by Next spread. The rulers stay on for zoom, pan and the guide, as the old rulers / guides gates had them.

const bar = (page: Page) => page.locator('.pk-spreadbar')
const view = (page: Page, name: string) =>
  bar(page).getByRole('button', { name, exact: true })
const zoomWord = (page: Page) =>
  bar(page).getByRole('button', { name: /^Zoom, / })
const ruler = (page: Page, axis: 'h' | 'v') =>
  page.locator(`.pk-ruler[data-ruler="${axis}"]`)

async function rulersOn(page: Page) {
  await view(page, 'Rulers').click()
  await expect(ruler(page, 'h')).toBeVisible()
}

// The functional half (the `functional` lane, burn-in): the same gestures, unthrottled, held to their result.
test('Ctrl + wheel zooms the table in and its paper grows; Next spread turns through all 40', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await openPainter(page)
  await openDesign(page, 0)
  const fit = await zoomWord(page).getAttribute('aria-label')
  const paper = await rect(designPaper(page))
  const table = await rect(designTable(page))
  await page.mouse.move(table.x + table.width / 2, table.y + table.height / 2)
  await page.keyboard.down('Control')
  for (let notch = 0; notch < 6; notch += 1) {
    await page.mouse.wheel(0, -60)
    await frames(page)
  }
  await page.keyboard.up('Control')
  await expect(zoomWord(page)).not.toHaveAttribute('aria-label', fit ?? '')
  await expect
    .poll(async () => (await rect(designPaper(page))).width)
    .toBeGreaterThan(paper.width)
  await page.mouse.move(2, 450)
  const next = bar(page).getByRole('button', { name: 'Next spread' })
  const labels = [await designPaper(page).getAttribute('aria-label')]
  for (let turn = 0; turn < 39; turn += 1) {
    const last = labels[labels.length - 1] ?? ''
    await next.click()
    await expect(designPaper(page)).not.toHaveAttribute('aria-label', last)
    labels.push(await designPaper(page).getAttribute('aria-label'))
  }
  expect(new Set(labels).size, String(labels)).toBe(40)
})

test.describe('polka table frame-budget gates', () => {
  test('zooming the table in and out by Ctrl + wheel and panning it with the hand, rulers on', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    await openPainter(page)
    await openDesign(page)
    await rulersOn(page)
    const fit = await zoomWord(page).getAttribute('aria-label')
    const table = await rect(designTable(page))
    const over = {
      x: table.x + table.width * 0.5,
      y: table.y + table.height * 0.45,
    }
    await page.mouse.move(over.x, over.y)
    // the hand's Space is the table's only with the focus on no control (the kit's `useCamera` leaves it to a
    // focused button or `[role]`, and the Rulers button has it now)
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement)
        document.activeElement.blur()
    })
    // the first hand drag after load costs one LoAF whatever it does: a short one before the windows
    await page.keyboard.down('Space')
    await page.mouse.down()
    await page.mouse.move(over.x + 10, over.y + 6, { steps: 4 })
    await page.mouse.up()
    await page.keyboard.up('Space')
    await page.mouse.move(over.x, over.y)
    await throttle(page)
    let zoomed: string | null = null
    let paperAt = await rect(designPaper(page))
    await withinBudget(
      page,
      testInfo,
      'polka table zoom',
      async () => {
        // a continuous burst in, then out past the fit
        await page.keyboard.down('Control')
        for (let notch = 0; notch < 24; notch += 1) {
          await page.mouse.wheel(0, -60)
          await frames(page)
        }
        zoomed = await zoomWord(page).getAttribute('aria-label')
        for (let notch = 0; notch < 12; notch += 1) {
          await page.mouse.wheel(0, 60)
          await frames(page)
        }
        await page.keyboard.up('Control')
        paperAt = await rect(designPaper(page))
      },
      { handler: 'wheel' },
    )
    expect(zoomed).not.toBe(fit)
    await withinBudget(
      page,
      testInfo,
      'polka table pan',
      async () => {
        // Space held gives the hand: a drag pans (TableArea)
        await page.keyboard.down('Space')
        await page.mouse.down()
        for (let step = 1; step <= 30; step += 1) {
          await page.mouse.move(
            over.x + 120 * Math.sin(step / 5),
            over.y + 80 * Math.sin(step / 7),
          )
          await frames(page, 2)
        }
        await page.mouse.up()
        await page.keyboard.up('Space')
      },
      { handler: 'pointermove' },
    )
    expect(await rect(designPaper(page))).not.toEqual(paperAt)
  })

  test('pulling a guide out of the ruler and dragging it: 80 moves', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    await openPainter(page)
    await openDesign(page)
    await rulersOn(page)
    const guides = async () =>
      (
        (await spreadAt(page, PAINTER_SPREAD)) as unknown as {
          guides?: unknown[]
        }
      ).guides?.length ?? 0
    const before = await guides()
    const top = await rect(ruler(page, 'h'))
    const paper = await rect(designPaper(page))
    const x = paper.x + paper.width * 0.1
    const from = { x, y: top.y + 11 }
    await throttle(page)
    await withinBudget(
      page,
      testInfo,
      'polka guide drag',
      async () => {
        await page.mouse.move(from.x, from.y)
        await page.mouse.down()
        for (let step = 1; step <= 40; step += 1) {
          await page.mouse.move(
            x,
            from.y + (paper.y + paper.height * 0.6 - from.y) * (step / 40),
          )
          await frames(page)
        }
        for (let step = 1; step <= 40; step += 1) {
          await page.mouse.move(
            x,
            paper.y +
              paper.height * (0.6 - 0.3 * Math.sin((step / 40) * Math.PI)),
          )
          await frames(page)
        }
        await page.mouse.up()
      },
      { handler: 'pointermove' },
    )
    await expect.poll(guides).toBe(before + 1)
  })

  test('turning the spreads: Next spread through all 40', async ({
    page,
  }, testInfo) => {
    test.setTimeout(180_000)
    await openPainter(page)
    await openDesign(page, 0)
    const next = bar(page).getByRole('button', { name: 'Next spread' })
    const first = await designPaper(page).getAttribute('aria-label')
    // one turn before the window: the first mount of a spread's photos
    await next.click()
    await bar(page).getByRole('button', { name: 'Previous spread' }).click()
    await expect(designPaper(page)).toHaveAttribute('aria-label', first ?? '')
    await page.mouse.move(2, 450)
    await throttle(page)
    const labels: (string | null)[] = []
    await withinBudget(
      page,
      testInfo,
      'polka spread turn',
      async () => {
        for (let turn = 0; turn < 39; turn += 1) {
          // the bar's spread words change width: the button is found again each turn
          await next.click()
          await frames(page, 4)
          labels.push(await designPaper(page).getAttribute('aria-label'))
        }
      },
      { inp: true },
    )
    expect(new Set([first, ...labels]).size, String(labels)).toBe(40)
  })
})
