import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  adoptIntoOpfsLibrary,
  closeFinishSheet,
  expectPolkaSurface,
  openFinishSheet,
  polkaBookReady,
  polkaUrl,
  polkaTopBar,
  publishCard,
  siteCard,
} from './fixtures/polkaHost'
import {
  connectPolkaHosting,
  readDist,
  routeFakeR2,
  siteBookIds,
} from './fixtures/polkaPublish'
import { useOpfsFolder as pickerGivesOpfs } from './fixtures/siteExport'
import { PERF_BUDGETS } from './perf/budgets'
import {
  applyCpuThrottling,
  browserAssertNoLoaf,
  browserBeginLoafScenarioWindow,
  browserStartLoafScripts,
  browserTakeLoafScripts,
  clearPerfScenario,
} from './perf/perfFixture'

// e2e-site-perf-polka: the frame-budget gates of the old `static-export` / `in-app-publish` specs on Polka. The
// painter book saves its website (Finish › Save website to a folder) or publishes to the fake bucket while a frame
// is dragged in Design; the Finish sheet is closed, the top bar's Finish shows the run.
//
// The jobs run in workers (`site-export.worker`, `publish.worker`); their messages to the page pass a page-side
// gate, released one at a time from a page timer task during the drag (`releaseInTask`, as in
// `polka-print-perf.spec.ts`: Chrome gives the frames of a DevTools task no blocking time, so messages handed over
// from `page.evaluate` would hide the app's handler cost). The final `done` / `failed` waits until the drag ends:
// the job runs during the whole drag.

interface Gate {
  open: number
  /** Workers of the gated jobs created so far. */
  workers: number
  /** Messages delivered so far (progress and final). */
  delivered: number
  queue: { final: boolean; deliver: () => void }[]
  release: (n: number, final: boolean) => void
}

type GateWindow = Window & { __siteGate: Gate }

/** Before the app loads: messages of site-export and publish workers wait on `__siteGate` (closed). */
async function gateSiteWorkers(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const gate: Gate = {
      open: 0,
      workers: 0,
      delivered: 0,
      queue: [],
      release(n, final) {
        gate.open += n
        while (gate.open > 0 && gate.queue.length > 0) {
          if (gate.queue[0]?.final === true && !final) break
          gate.open -= 1
          gate.delivered += 1
          gate.queue.shift()?.deliver()
        }
        if (gate.queue.length === 0 && final)
          gate.open = Number.POSITIVE_INFINITY
      },
    }
    ;(window as unknown as GateWindow).__siteGate = gate
    const Native = window.Worker
    class GatedWorker extends Native {
      private readonly gated: boolean
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options)
        const name = String(url)
        this.gated =
          name.includes('site-export.worker') || name.includes('publish.worker')
        if (this.gated) gate.workers += 1
      }
      override set onmessage(handler: Worker['onmessage']) {
        if (!this.gated || handler === null) {
          super.onmessage = handler
          return
        }
        super.onmessage = (event: MessageEvent) => {
          const deliver = () => {
            handler.call(this, event)
          }
          const final = !('phase' in (event.data as object))
          if (gate.queue.length === 0 && gate.open > 0 && !final) {
            gate.open -= 1
            gate.delivered += 1
            deliver()
          } else {
            gate.queue.push({ final, deliver })
          }
        }
      }
      override get onmessage(): Worker['onmessage'] {
        return super.onmessage
      }
    }
    window.Worker = GatedWorker
  })
}

/** Let `n` held progress messages (and the final one when `final`) through from a page timer task. */
const releaseInTask = (page: Page, n: number, final = false) =>
  page.evaluate(
    ({ count, last }) => {
      const gate = (window as unknown as GateWindow).__siteGate
      setTimeout(() => {
        gate.release(count, last)
      }, 0)
    },
    { count: n, last: final },
  )

const gateRead = (page: Page) =>
  page.evaluate(() => {
    const gate = (window as unknown as GateWindow).__siteGate
    return {
      workers: gate.workers,
      delivered: gate.delivered,
      queued: gate.queue.length,
      finalQueued: gate.queue.some((item) => item.final),
    }
  })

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

/** The painter book adopted into `library`, pages 2–3 open in Design. Returns the frame to drag. */
async function openDesign(page: Page, library: string, query = '') {
  await page.setViewportSize({ width: 1440, height: 900 })
  await gateSiteWorkers(page)
  await page.goto(polkaUrl(`&fixture=painter${query}`))
  await expectPolkaSurface(page, 'editor')
  await polkaBookReady(page)
  await adoptIntoOpfsLibrary(page, library)
  await polkaBookReady(page, { saved: true })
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
  await expect(page.locator('.pk-design-table')).toBeVisible()
  const frame = await frameRead(page)
  await expect(
    page.locator(`.pk-design-frame[data-frame="${frame.id}"]`),
  ).toBeVisible()
  await page.mouse.move(2, 450)
  return frame
}

/** Finish › Save website into the OPFS folder `folder`, the sheet closed: the top bar's Finish runs, the export
 *  worker has posted. */
async function saveWebsiteHidden(page: Page, folder: string): Promise<void> {
  await pickerGivesOpfs(page, folder)
  await openFinishSheet(page)
  const card = siteCard(page)
  await card.getByRole('button', { name: 'Choose folder…' }).click()
  await card.getByRole('button', { name: 'Save website' }).click()
  await closeFinishSheet(page)
  await expect(finish(page)).toHaveAttribute('data-state', 'run')
  await expect
    .poll(async () => (await gateRead(page)).queued)
    .toBeGreaterThan(0)
}

/** Finish › Publish to the connected fake bucket, the sheet closed: the top bar's Finish runs, the publish worker
 *  has posted (the page's `prepare` is over). */
async function publishHidden(page: Page): Promise<void> {
  await openFinishSheet(page)
  await publishCard(page)
    .getByRole('button', { name: 'Publish', exact: true })
    .click()
  await closeFinishSheet(page)
  await expect(finish(page)).toHaveAttribute('data-state', 'run')
  await expect
    .poll(async () => (await gateRead(page)).queued, { timeout: 60_000 })
    .toBeGreaterThan(0)
}

/** Drag the frame in 40 small steps, one held progress message through each; the job still runs after it. */
async function dragWhileRunning(page: Page, id: string): Promise<void> {
  const { x, y } = await centerOf(page, id)
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let step = 1; step <= 40; step += 1) {
    await releaseInTask(page, 1)
    await page.mouse.move(x + step * 2, y + step)
    await twoFrames(page)
  }
  await page.mouse.up()
  await twoFrames(page)
  await expect(finish(page), 'the job ran all drag long').toHaveAttribute(
    'data-state',
    'run',
  )
}

/** The first drag after load costs one LoAF whatever runs beside it. */
async function warmDrag(page: Page, id: string): Promise<void> {
  const warm = await centerOf(page, id)
  await page.mouse.move(warm.x, warm.y)
  await page.mouse.down()
  await page.mouse.move(warm.x + 6, warm.y + 4, { steps: 4 })
  await page.mouse.up()
}

/** Let the rest through; the run ends without a failure. */
async function finishRun(page: Page, toast: RegExp | string): Promise<void> {
  await releaseInTask(page, Number.POSITIVE_INFINITY, true)
  await expect(page.getByRole('status').filter({ hasText: toast })).toBeVisible(
    { timeout: 120_000 },
  )
  await expect(finish(page)).toHaveAttribute('data-state', 'rest')
}

const SITE_DONE = /^The website is in /
const PUBLISH_DONE = 'The book is online'

test('S1 the website saves while a frame is dragged in Design', async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000)
  const n = String(testInfo.workerIndex)
  const frame = await openDesign(page, `polka-site-perf-lib-${n}`)
  await saveWebsiteHidden(page, `polka-site-perf-${n}`)
  await dragWhileRunning(page, frame.id)
  const gate = await gateRead(page)
  expect(gate.workers, 'one export worker').toBe(1)
  expect(
    gate.delivered,
    'progress reached the page during the drag',
  ).toBeGreaterThan(0)

  await finishRun(page, SITE_DONE)
  const moved = await frameRead(page)
  expect(moved.x, 'the drag moved the frame').toBeGreaterThan(frame.x)
  const files = await readDist(page, `polka-site-perf-${n}`)
  expect(files.has('index.html')).toBe(true)
  expect(siteBookIds(files).length).toBeGreaterThan(0)
})

test('S2 the site publishes while a frame is dragged in Design', async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000)
  const r2 = await routeFakeR2(page)
  const frame = await openDesign(
    page,
    `polka-site-perf-pub-${String(testInfo.workerIndex)}`,
  )
  await connectPolkaHosting(page, r2)
  await publishHidden(page)
  await dragWhileRunning(page, frame.id)
  expect((await gateRead(page)).delivered).toBeGreaterThan(0)

  await finishRun(page, PUBLISH_DONE)
  const moved = await frameRead(page)
  expect(moved.x, 'the drag moved the frame').toBeGreaterThan(frame.x)
  expect(r2.puts).toContain('index.html')
})

test.describe('frame-budget gates', () => {
  test('polka: dragging a frame while the website saves stays within budget', async ({
    page,
  }, testInfo) => {
    test.setTimeout(150_000)
    const n = String(testInfo.workerIndex)
    const frame = await openDesign(
      page,
      `polka-site-perf-gate-lib-${n}`,
      '&perf=1',
    )
    await page.waitForFunction(() => window.__photobooksPerf !== undefined)
    await warmDrag(page, frame.id)
    await saveWebsiteHidden(page, `polka-site-perf-gate-${n}`)
    await applyCpuThrottling(page)
    await clearPerfScenario(page)

    await page.evaluate(browserStartLoafScripts)
    await page.evaluate(browserBeginLoafScenarioWindow)
    await dragWhileRunning(page, frame.id)
    await finishRun(page, SITE_DONE)
    await twoFrames(page)

    const rows = await page.evaluate(browserTakeLoafScripts)
    const gate = await gateRead(page)
    console.log(
      `polka-site-perf save: ${String(rows.length)} LoAF, ${String(gate.delivered)} messages ${JSON.stringify(rows)}`,
    )
    await page.evaluate(browserAssertNoLoaf, PERF_BUDGETS.loafEntriesMax)
    expect((await frameRead(page)).x).toBeGreaterThan(frame.x)
  })

  test('polka: dragging a frame while the site uploads stays within budget', async ({
    page,
  }, testInfo) => {
    test.setTimeout(150_000)
    const r2 = await routeFakeR2(page)
    const frame = await openDesign(
      page,
      `polka-site-perf-gate-pub-${String(testInfo.workerIndex)}`,
      '&perf=1',
    )
    await page.waitForFunction(() => window.__photobooksPerf !== undefined)
    await connectPolkaHosting(page, r2)
    await warmDrag(page, frame.id)
    await publishHidden(page)
    await applyCpuThrottling(page)
    await clearPerfScenario(page)

    await page.evaluate(browserStartLoafScripts)
    await page.evaluate(browserBeginLoafScenarioWindow)
    await dragWhileRunning(page, frame.id)
    await finishRun(page, PUBLISH_DONE)
    await twoFrames(page)

    const rows = await page.evaluate(browserTakeLoafScripts)
    const gate = await gateRead(page)
    console.log(
      `polka-site-perf publish: ${String(rows.length)} LoAF, ${String(gate.delivered)} messages ${JSON.stringify(rows)}`,
    )
    await page.evaluate(browserAssertNoLoaf, PERF_BUDGETS.loafEntriesMax)
    expect((await frameRead(page)).x).toBeGreaterThan(frame.x)
    expect(r2.puts).toContain('index.html')
  })
})
