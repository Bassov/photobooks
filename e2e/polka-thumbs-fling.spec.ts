import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { bookOf } from './fixtures/polkaImport'
import {
  chooseFolder,
  settledWith,
  smoothJpeg,
  stageBook,
  STRIP,
} from './fixtures/polkaPhotoPipeline'
import { applyCpuThrottling } from './perf/perfFixture'

declare global {
  interface Window {
    /** `src/editor/readHold.ts`: the folder read waits before `batch` for what this returns. */
    __pbHoldRead?: (batch: number) => Promise<void> | undefined
    /** The batch the read is held at (set by this spec's hold). */
    __pbFlingHeldAt?: number
    /** Lets the held read go on; the fling calls it once it has begun. */
    __pbFlingRelease?: () => void
  }
}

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
/** The read is held before this batch (16 files a batch, `IMPORT_BODY_READ_CAP`): the middle of the folder. */
const HOLD_AT_BATCH = Math.floor(COUNT / 16 / 2)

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
          // a read held for the fling goes on once the fling has begun (its first step), under the fling and the stops
          const release = window.__pbFlingRelease
          delete window.__pbFlingRelease
          release?.()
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

/** The strip's state at `point` (the fling's start, each stop): tiles in it, whether the import runs, ms since the
 *  folder was chosen. In the CI log, so a run shows the fling really ran during the import. */
async function logPoint(page: Page, point: string, chosenAt: number) {
  const tiles = await page.locator(`${STRIP} [data-photo]`).count()
  const { importRunning } = await bookOf(page)
  const description = `${point}: ${String(tiles)} tiles, importRunning ${String(importRunning)}, ${String(Date.now() - chosenAt)} ms after the folder was chosen`
  test.info().annotations.push({ type: 'fling', description })
  console.log(`fling ${description}`)
  return importRunning
}

/** Two flings, each followed by a stop; the import over, a walk over the whole strip. */
async function flingAndCountStuck(page: Page, chosenAt: number) {
  await logPoint(page, 'start', chosenAt)
  await fling(page)
  const firstStop = await stuckAfterStop(page)
  await logPoint(page, 'first stop', chosenAt)
  await fling(page)
  const secondStop = await stuckAfterStop(page)
  await logPoint(page, 'second stop', chosenAt)
  await settledWith(page, COUNT, 240_000)
  const walk = await stuckAfterStop(page, true)
  await logPoint(page, 'walk', chosenAt)
  return { firstStop, secondStop, walk }
}

const NONE_STUCK = { firstStop: [], secondStop: [], walk: [] }

/** The two bodies' JPEG quality: 3000 × 2000 (every pixel decoded), smooth gradients, coarsely quantised. Banded
 *  bodies outgrew a CI page's storage: at 80 a QuotaExceededError in `writeFolder` (run 51565706367; Chromium caps an
 *  off-the-record context near 300 MB, shared with the thumb cache), at 5 still 211.5 MB staged (run 51581687121):
 *  the bands' wrap every ~37 px carries the bytes, so the bodies are smooth now. */
const QUALITY = 5
/** The staged folder stays under this, so a setup that cannot fit fails here, by name, not inside `writeFolder`. */
const STAGED_MAX_BYTES = 160 * 1024 * 1024

/** Holds the folder read before batch `at`, once, until `window.__pbFlingRelease` is called. */
async function holdReadAt(page: Page, at: number) {
  await page.evaluate((batch) => {
    window.__pbHoldRead = (b) => {
      if (b !== batch) return undefined
      delete window.__pbHoldRead
      window.__pbFlingHeldAt = b
      return new Promise<void>((resolve) => {
        window.__pbFlingRelease = resolve
      })
    }
  }, at)
}

/** While the read is held: the photos in the store, the making's count (read of total, the show's cells) and the
 *  strip's tiles, so a failure says which of them is short (a6a3b685: a strip that never overflowed). */
async function logHeld(page: Page, point: string, chosenAt: number) {
  const tiles = await page.locator(`${STRIP} [data-photo]`).count()
  const { gallery } = await bookOf(page)
  const making = await page.evaluate(() => {
    // `src/polka/editor/making/testing/makingTestApi.ts` (the type is declared by `polka-book-making.spec.ts`)
    const seam = window.__polkaMaking as
      | {
          counts?: () => {
            read: number | null
            total: number | null
            showTotal: number | null
          }
        }
      | undefined
    return seam?.counts?.() ?? null
  })
  const description = `${point}: store ${String(gallery.length)} photos, making ${String(making?.read)} read of ${String(making?.total)} (show ${String(making?.showTotal)}), strip ${String(tiles)} tiles, ${String(Date.now() - chosenAt)} ms after the folder was chosen`
  test.info().annotations.push({ type: 'held', description })
  console.log(`read ${description}`)
}

/** The folder of `COUNT` JPEGs staged under CPU throttle; the book's making started (with `holdAt`, its read held
 *  before that batch). Resolves with the time (`Date.now()`) the folder was chosen. */
async function startImport(page: Page, holdAt?: number) {
  const list = Array.from({ length: COUNT }, (_, i) => ({
    name: `frame-${String(i).padStart(4, '0')}.jpg`,
    body: i % 2,
  }))
  const staged = list.reduce((sum, e) => sum + (bodies[e.body]?.length ?? 0), 0)
  expect(staged, 'staged folder bytes').toBeLessThan(STAGED_MAX_BYTES)
  await stageBook(page, bodies, list)
  const { usage, quota } = await page.evaluate(() =>
    navigator.storage.estimate(),
  )
  const description = `${String(staged)} B in ${String(COUNT)} files; storage ${String(usage)} of ${String(quota)} B`
  test.info().annotations.push({ type: 'staged', description })
  // the CI log carries the numbers too (the PR body's before/after)
  console.log(`staged: ${description}`)
  if (holdAt !== undefined) await holdReadAt(page, holdAt)
  await applyCpuThrottling(page)
  const chosenAt = Date.now()
  await chooseFolder(page)
  return chosenAt
}

test.beforeAll(() => {
  bodies = [0, 1].map((seed) => smoothJpeg(3000, 2000, seed, QUALITY))
})

test('fling back and forth during the import: every stopped tile gets its thumb', async ({
  page,
}) => {
  test.setTimeout(360_000)
  // The read raced the fling: in CI the whole folder was read before the strip's first tile showed (ea3bd941). The
  // read is held in the middle of the folder (no timing) until the strip shows and the fling has begun.
  const chosenAt = await startImport(page, HOLD_AT_BATCH)
  await expect
    .poll(() => page.evaluate(() => window.__pbFlingHeldAt), {
      timeout: 60_000,
    })
    .toBe(HOLD_AT_BATCH)
  // as the old spec: the fling starts once the import shows and the first tile is in the strip
  await expect(page.locator('.pk-making')).toBeVisible({ timeout: 60_000 })
  await expect(page.locator(`${STRIP} [data-photo]`).first()).toBeVisible({
    timeout: 60_000,
  })
  // a fling needs a strip that scrolls at all; the folder's whole list is in the tray from the read's start. A
  // strip that never scrolls (a6a3b685: a making whose show began at a provisional count of 1) says what is short
  await expect
    .poll(
      () =>
        page
          .locator(STRIP)
          .evaluate((el) => el.scrollWidth > el.clientWidth)
          .catch(() => false),
      { timeout: 60_000 },
    )
    .toBe(true)
    .catch(async (error: unknown) => {
      await logHeld(page, 'held, no overflow', chosenAt)
      throw error
    })
  await logHeld(page, 'held', chosenAt)
  expect((await bookOf(page)).importRunning).toBe(true)
  expect(await flingAndCountStuck(page, chosenAt)).toEqual(NONE_STUCK)
})

test('fling back and forth after the import: every stopped tile gets its thumb', async ({
  page,
}) => {
  test.setTimeout(360_000)
  // Green since the first import stopped piling gallery flushes into one frame (RESUME 7): once the import is
  // done, the tiles in view get their thumbs.
  const chosenAt = await startImport(page)
  await settledWith(page, COUNT, 240_000)
  expect(await flingAndCountStuck(page, chosenAt)).toEqual(NONE_STUCK)
})
