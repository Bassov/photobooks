import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  closeFinishSheet,
  finishSheet,
  openFinishSheet,
  pdfCard,
  polkaTopBar,
} from './fixtures/polkaHost'
import { holdPdf, openPolkaPrintFixture, releasePdf } from './fixtures/printJob'
import { PERF_BUDGETS } from './perf/budgets'
import {
  applyCpuThrottling,
  browserAssertNoLoaf,
  browserBeginLoafScenarioWindow,
  browserStartLoafScripts,
  browserTakeLoafScripts,
  clearPerfScenario,
} from './perf/perfFixture'

// e2e-print-polka: `print-perf` on Polka (pdf-export PE10 / Spec §2.6). The 40-spread painter book prints while
// the user drags a frame in Design and zooms the table. Painting runs in the PDF worker; its paint messages pass a
// page-side gate (`holdPdf` / `releasePdf`), released a few at a time during the gestures so every progress update
// and the final write land inside the LoAF window. The Finish sheet is closed while the PDF runs: the top bar's
// Finish shows the run's ring and percent.
//
// Inside a LoAF window the gate is released from a page task (`releaseInTask`), not from `page.evaluate`: Chrome
// gives the frames of a DevTools task no blocking time or scripts, so messages handed over from `evaluate` would
// hide the app's own handler cost (tried: a 120 ms busy loop per progress message passed the gate that way).

/** Let `n` held paint messages through from a page timer task, so their handlers count in the LoAF window. */
const releaseInTask = (page: Page, n = Number.POSITIVE_INFINITY) =>
  page.evaluate((count) => {
    const gate = (
      window as unknown as { __pdfGate: { release: (n: number) => void } }
    ).__pdfGate
    setTimeout(() => {
      gate.release(count)
    }, 0)
  }, n)

/** The painter book's pages 2–3 and their second photo frame. */
const SPREAD = 'painter-spread-1'

interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
}

interface BookRead {
  spreads: {
    id: string
    frames: { id: string; rect: { x: number; y: number } }[]
  }[]
}

const finish = (page: Page): Locator =>
  polkaTopBar(page).locator('.pk-topbar-finish')
const pct = (page: Page): Locator =>
  finish(page).locator('.pk-topbar-finish-pct')
const table = (page: Page): Locator => page.locator('.pk-design-table')
const paper = (page: Page): Locator => page.locator('.pk-design-paper')

/** The second frame of pages 2–3: its id and its rect in the book. */
async function frameRead(page: Page) {
  return page.evaluate((id) => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => { book: BookRead }
    }
    const frame = api
      .getBookStoreSnapshot()
      .book.spreads.find((s) => s.id === id)?.frames[1]
    if (frame === undefined) throw new Error('no frame')
    return { id: frame.id, x: frame.rect.x, y: frame.rect.y }
  }, SPREAD)
}

async function centerOf(page: Page, id: string) {
  const box = await page
    .locator(`.pk-design-frame[data-frame="${id}"]`)
    .boundingBox()
  if (box === null) throw new Error('frame not visible')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** Two animation frames: late LoAF entries of the last task arrive first. */
const twoFrames = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve()
          })
        })
      }),
  )

/** The painter book (`query`) adopted into `folder`, pages 2–3 open in Design. Returns the frame to drag. */
async function openDesign(page: Page, folder: string, query = '') {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openPolkaPrintFixture(page, folder, query)
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as TestWindow).__polkaFrame !== undefined,
      ),
    )
    .toBe(true)
  await page.evaluate(() => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(1)
  })
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
  await page
    .locator('.pk-mode')
    .getByRole('radio', { name: 'Design', exact: true })
    .click()
  await expect(table(page)).toBeVisible()
  const frame = await frameRead(page)
  await expect(
    page.locator(`.pk-design-frame[data-frame="${frame.id}"]`),
  ).toBeVisible()
  await page.mouse.move(2, 450)
  return frame
}

/** Finish › PDF with `booklet` (`None`, `2 pages a side`), paint messages held, `Save PDF`, the sheet closed: the
 *  top bar's Finish runs. */
async function saveHidden(page: Page, booklet = 'None'): Promise<void> {
  await openFinishSheet(page)
  const opts = pdfCard(page).locator('.pk-finish-opts')
  const head = opts.getByRole('button', { name: /^Options/ })
  await expect(head).toHaveAttribute('aria-expanded', 'false')
  await head.click()
  await expect(head).toHaveAttribute('aria-expanded', 'true')
  const radio = opts
    .getByRole('radiogroup', { name: 'Booklet' })
    .getByRole('radio', { name: booklet })
  await radio.click()
  await expect(radio).toHaveAttribute('aria-checked', 'true')
  await expect(pdfCard(page).locator('[data-kind="checking"]')).toHaveCount(0)
  await holdPdf(page)
  await pdfCard(page).getByRole('button', { name: 'Save PDF' }).click()
  await closeFinishSheet(page)
  await expect(finish(page)).toHaveAttribute('data-state', 'run')
}

/** Drag the frame in small steps, letting `perStep` paint messages through each. */
async function dragWhilePainting(
  page: Page,
  id: string,
  perStep: number,
): Promise<void> {
  const { x, y } = await centerOf(page, id)
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let step = 1; step <= 40; step += 1) {
    await releaseInTask(page, perStep)
    await page.mouse.move(x + step * 2, y + step)
    await twoFrames(page)
  }
  await page.mouse.up()
}

/** Ctrl + wheel over the table, `notches` times. */
async function zoomTable(page: Page, notches = 4): Promise<void> {
  const box = await table(page).boundingBox()
  if (box === null) throw new Error('no table')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.9)
  await page.keyboard.down('Control')
  for (let i = 0; i < notches; i += 1) {
    await page.mouse.wheel(0, -100)
    await twoFrames(page)
  }
  await page.keyboard.up('Control')
}

/** The run ended: the button rests, the PDF's toast says so. */
async function expectSaved(page: Page, timeout: number): Promise<void> {
  await expect(
    page.getByRole('status').filter({ hasText: 'The PDF is ready' }),
  ).toBeVisible({ timeout })
  await expect(finish(page)).toHaveAttribute('data-state', 'rest')
  await expect(finishSheet(page)).toBeHidden()
}

/** The first drag after load costs one LoAF whatever runs beside it. */
async function warmDrag(page: Page, id: string): Promise<void> {
  const warm = await centerOf(page, id)
  await page.mouse.move(warm.x, warm.y)
  await page.mouse.down()
  await page.mouse.move(warm.x + 6, warm.y + 4, { steps: 4 })
  await page.mouse.up()
}

test('P1 the PDF finishes while a frame is dragged in Design and the table zooms', async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000)
  const frame = await openDesign(
    page,
    `polka-print-perf-${String(testInfo.workerIndex)}`,
  )
  const fit = (await paper(page).boundingBox())?.width ?? 0
  await saveHidden(page)

  await dragWhilePainting(page, frame.id, 2)
  // the run still holds: the drag let 80 of the 40-spread book's messages through at most
  await expect(finish(page)).toHaveAttribute('data-state', 'run')
  await zoomTable(page)
  await releaseInTask(page)

  await expectSaved(page, 60_000)
  const moved = await frameRead(page)
  expect(moved.x, 'the drag moved the frame').toBeGreaterThan(frame.x)
  expect(
    (await paper(page).boundingBox())?.width ?? 0,
    'the wheel zoomed the table',
  ).toBeGreaterThan(fit * 1.05)
})

test.describe('frame-budget gates', () => {
  test('polka: dragging a frame and zooming while a 40-spread PDF builds stays within budget', async ({
    page,
  }, testInfo) => {
    test.setTimeout(150_000)
    const frame = await openDesign(
      page,
      `polka-print-perf-gate-${String(testInfo.workerIndex)}`,
      '&perf=1',
    )
    await page.waitForFunction(() => window.__photobooksPerf !== undefined)
    await warmDrag(page, frame.id)
    await saveHidden(page)
    await applyCpuThrottling(page)
    await clearPerfScenario(page)

    await page.evaluate(browserStartLoafScripts)
    await page.evaluate(browserBeginLoafScenarioWindow)
    await dragWhilePainting(page, frame.id, 2)
    await zoomTable(page)
    await releaseInTask(page)
    await expectSaved(page, 120_000)
    await twoFrames(page)

    const rows = await page.evaluate(browserTakeLoafScripts)
    console.log(
      `polka-print-perf: ${String(rows.length)} LoAF ${JSON.stringify(rows)}`,
    )
    await page.evaluate(browserAssertNoLoaf, PERF_BUDGETS.loafEntriesMax)
  })

  // booklet-imposition: the pages are painted first; the drag and zoom then run while the PDF worker imposes the
  // 2-up sheets.
  test('polka: dragging a frame and zooming while a 2-up booklet imposes stays within budget', async ({
    page,
  }, testInfo) => {
    test.setTimeout(150_000)
    const frame = await openDesign(
      page,
      `polka-print-perf-impose-${String(testInfo.workerIndex)}`,
      '&perf=1',
    )
    await page.waitForFunction(() => window.__photobooksPerf !== undefined)
    await warmDrag(page, frame.id)
    await saveHidden(page, '2 pages a side')
    // 78 painted pages and the paint `done`: imposing starts at 80 %.
    await releasePdf(page, 79)
    await expect(pct(page)).toHaveText(/^(8\d|9[0-5]) %$/, { timeout: 60_000 })
    await applyCpuThrottling(page)
    await clearPerfScenario(page)

    await page.evaluate(browserStartLoafScripts)
    await page.evaluate(browserBeginLoafScenarioWindow)
    await dragWhilePainting(page, frame.id, 1)
    await zoomTable(page)
    await releaseInTask(page)
    await expectSaved(page, 120_000)
    await twoFrames(page)

    const rows = await page.evaluate(browserTakeLoafScripts)
    console.log(
      `polka-print-perf impose: ${String(rows.length)} LoAF ${JSON.stringify(rows)}`,
    )
    await page.evaluate(browserAssertNoLoaf, PERF_BUDGETS.loafEntriesMax)
  })
})
