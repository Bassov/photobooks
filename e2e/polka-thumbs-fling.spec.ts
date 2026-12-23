import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { bookOf } from './fixtures/polkaImport'
import {
  bandedJpeg,
  chooseFolder,
  settledWith,
  stageBook,
  STRIP,
} from './fixtures/polkaPhotoPipeline'
import { applyCpuThrottling } from './perf/perfFixture'

// filmstrip-stuck-thumbs on Polka (e2e-photos-perf-polka): 600 camera-sized JPEGs under CPU throttle; the tray strip
// flung back and forth (during the import, and after it), then stopped: within 5 s every tile in the strip's view
// paints its thumb, at both stops and at every stop of a walk over the whole strip.

test.use({ viewport: { width: 1440, height: 900 } })

const COUNT = 600
/** A stopped strip shows every thumb in its view within this time. */
const SETTLE_MS = 5_000
/** Fractions of the scroll extent: back and forth, ending mid-strip. */
const FLING_LEGS = [0.6, 0.1, 0.55, 0.2, 0.5, 0.3, 0.45, 0.4] as const
const FLING_STEP_PX = 240
/** A leg that has not reached its target after this many frames fails. */
const FLING_LEG_MAX_FRAMES = 1_500

let bodies: Buffer[] = []

/** Fling the strip between the legs' targets, one step of scrollLeft per frame, a short rest at each turn. */
async function fling(page: Page) {
  await page.locator(STRIP).evaluate(
    async (port, { targets, step, maxFrames }) => {
      const nextFrame = () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            resolve()
          })
        })
      for (const fraction of targets) {
        for (let frame = 0; ; frame += 1) {
          await nextFrame()
          const target = Math.round(
            fraction * (port.scrollWidth - port.clientWidth),
          )
          const left = port.scrollLeft
          if (Math.abs(left - target) <= 1) break
          if (frame >= maxFrames)
            throw new Error(
              `fling leg ${String(fraction)} stuck at ${String(left)} of ${String(target)}`,
            )
          port.scrollLeft =
            target > left
              ? Math.min(target, left + step)
              : Math.max(target, left - step)
        }
        await new Promise((resolve) => setTimeout(resolve, 120))
      }
    },
    {
      targets: FLING_LEGS,
      step: FLING_STEP_PX,
      maxFrames: FLING_LEG_MAX_FRAMES,
    },
  )
}

/**
 * The tiles in the strip's view still without their picture `SETTLE_MS` after the strip stops. With `walk`, stop
 * at every view's width from the start to the end; the first stop with stuck tiles ends the walk. One in-page loop.
 */
async function stuckAfterStop(page: Page, walk = false): Promise<string[]> {
  return page.locator(STRIP).evaluate(
    async (port, { settleMs, walkAll }) => {
      const sleep = (ms: number) =>
        new Promise((resolve) => setTimeout(resolve, ms))
      const unpaintedInView = () => {
        const view = port.getBoundingClientRect()
        const stuck: string[] = []
        for (const tile of port.querySelectorAll('[data-photo]')) {
          const box = tile.getBoundingClientRect()
          if (box.right <= view.left || box.left >= view.right) continue
          const img = tile.querySelector<HTMLImageElement>(
            'img.pk-pic:not(.pk-pic-under)',
          )
          if (img?.dataset.pic !== 'there' || img.naturalWidth === 0)
            stuck.push(tile.getAttribute('data-photo') ?? '?')
        }
        return stuck
      }
      const settle = async () => {
        const deadline = performance.now() + settleMs
        let stuck = unpaintedInView()
        while (stuck.length > 0 && performance.now() < deadline) {
          await sleep(100)
          stuck = unpaintedInView()
        }
        return stuck
      }
      if (!walkAll) return settle()
      port.scrollLeft = 0
      for (let stop = 0; stop < 1000; stop += 1) {
        for (let frame = 0; frame < 3; frame += 1)
          await new Promise((resolve) => requestAnimationFrame(resolve))
        const stuck = await settle()
        const remaining = port.scrollWidth - port.clientWidth - port.scrollLeft
        if (stuck.length > 0 || remaining <= 1) return stuck
        port.scrollLeft += port.clientWidth
      }
      throw new Error('tray walk did not reach the end')
    },
    { settleMs: SETTLE_MS, walkAll: walk },
  )
}

/** Two flings, each followed by a stop; the import over, a walk over the whole strip. */
async function flingAndCountStuck(page: Page) {
  await fling(page)
  const firstStop = await stuckAfterStop(page)
  await fling(page)
  const secondStop = await stuckAfterStop(page)
  await settledWith(page, COUNT, 240_000)
  const walk = await stuckAfterStop(page, true)
  return { firstStop, secondStop, walk }
}

const NONE_STUCK = { firstStop: [], secondStop: [], walk: [] }

/** Gap (PR body, e2e-photos-perf-polka): Polka's tray asks every gallery photo's thumb at once (`TrayHost`'s
 *  `ensureThumb` over the whole gallery), so the tiles a stopped strip shows wait in line behind the folder's other
 *  hundreds; the old filmstrip asked only for its mounted tiles. Marked to fail until the tray asks for its tiles in
 *  view first; then drop the mark. */
const IN_VIEW_FIRST_GAP =
  'the tray asks every thumb at once, not its view first'

/** The folder of `COUNT` JPEGs staged under CPU throttle; the book's making started. */
async function startImport(page: Page) {
  await stageBook(
    page,
    bodies,
    Array.from({ length: COUNT }, (_, i) => ({
      name: `frame-${String(i).padStart(4, '0')}.jpg`,
      body: i % 2,
    })),
  )
  await applyCpuThrottling(page)
  await chooseFolder(page)
}

test.beforeAll(() => {
  bodies = [0, 1].map((seed) => bandedJpeg(3000, 2000, seed))
})

test('fling back and forth during the import: every stopped tile gets its thumb', async ({
  page,
}) => {
  test.setTimeout(360_000)
  test.fail(true, IN_VIEW_FIRST_GAP)
  await startImport(page)
  // the strip overflows while the folder is still read
  await expect
    .poll(
      () =>
        page
          .locator(STRIP)
          .evaluate((el) => el.scrollWidth > el.clientWidth * 2)
          .catch(() => false),
      { timeout: 120_000 },
    )
    .toBe(true)
  expect((await bookOf(page)).importRunning).toBe(true)
  expect(await flingAndCountStuck(page)).toEqual(NONE_STUCK)
})

test('fling back and forth after the import: every stopped tile gets its thumb', async ({
  page,
}) => {
  test.setTimeout(360_000)
  // Green since the first import stopped piling gallery flushes into one frame (RESUME 7): once the import is
  // done, the tiles in view get their thumbs; the twin during the import still waits behind the queue.
  await startImport(page)
  await settledWith(page, COUNT, 240_000)
  expect(await flingAndCountStuck(page)).toEqual(NONE_STUCK)
})
