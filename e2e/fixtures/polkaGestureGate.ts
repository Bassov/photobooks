import type { Locator, Page, TestInfo } from '@playwright/test'
import { PERF_BUDGETS } from '../perf/budgets'
import {
  applyCpuThrottling,
  browserAssertNoLoaf,
  browserBeginLoafScenarioWindow,
  browserStartLoafScripts,
  browserTakeLoafScripts,
  clearPerfScenario,
  collectFrameStatsArtifact,
} from '../perf/perfFixture'
import { expect } from './coverage'
import { polkaBookReady, polkaUrl } from './polkaHost'

/* e2e-gestures-perf-polka: the frame-budget gates of the old editor's table gestures, on Polka's 40-spread painter
   book. The old editor timed its hot handlers itself (`measureHandlerSync`, labels such as `dragover`,
   `frame-gesture`, `crop-pan`); Polka's handlers carry no such label, so the page's own listeners of the gesture's
   event type are timed here instead: an init script wraps `addEventListener` (React's root listeners and the
   hooks' `window` listeners alike) and sums the time every listener of one event takes. The gate's p95 of those sums
   is held to the same `PERF_BUDGETS.handlerP95Ms × cpuThrottleRate` the old gates used. */

/** Event types whose listeners are timed. */
export type TimedEvent = 'pointermove' | 'wheel' | 'input' | 'keydown'

interface ListenerTiming {
  arm: () => void
  samples: (type: TimedEvent) => number[]
}

interface GateWindow {
  __listenerTiming?: ListenerTiming
  __polkaFrame?: { open: (index?: number) => void }
}

/** Wraps every listener of the timed types before the app adds any (call before `page.goto`). */
export async function timeListeners(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const types = new Set(['pointermove', 'wheel', 'input', 'keydown'])
    const sums = new Map<string, number[]>()
    let armed = false
    let current: Event | null = null
    let spent = 0
    const flush = () => {
      if (current !== null) {
        const list = sums.get(current.type) ?? []
        list.push(spent)
        sums.set(current.type, list)
      }
      current = null
      spent = 0
    }
    const wrapped = new WeakMap<object, EventListener>()
    const proto = EventTarget.prototype
    // the originals, always applied with the target's own `this` (`.call` below)
    const original = (key: 'addEventListener' | 'removeEventListener') =>
      Object.getOwnPropertyDescriptor(proto, key)?.value as (
        this: EventTarget,
        type: string,
        listener: EventListenerOrEventListenerObject | null,
        options?: boolean | EventListenerOptions,
      ) => void
    const add = original('addEventListener')
    const remove = original('removeEventListener')
    const wrap = (listener: EventListenerOrEventListenerObject) => {
      const known = wrapped.get(listener)
      if (known !== undefined) return known
      const run = function (this: EventTarget, event: Event) {
        const t0 = performance.now()
        try {
          if (typeof listener === 'function') listener.call(this, event)
          else listener.handleEvent(event)
        } finally {
          if (armed) {
            if (event !== current) {
              flush()
              current = event
            }
            spent += performance.now() - t0
          }
        }
      }
      wrapped.set(listener, run)
      return run
    }
    proto.addEventListener = function (
      this: EventTarget,
      type: string,
      listener: EventListenerOrEventListenerObject | null,
      options?: boolean | AddEventListenerOptions,
    ) {
      if (listener === null || !types.has(type)) {
        add.call(this, type, listener, options)
        return
      }
      add.call(this, type, wrap(listener), options)
    }
    proto.removeEventListener = function (
      this: EventTarget,
      type: string,
      listener: EventListenerOrEventListenerObject | null,
      options?: boolean | EventListenerOptions,
    ) {
      const own =
        listener !== null && types.has(type) ? wrapped.get(listener) : undefined
      remove.call(this, type, own ?? listener, options)
    }
    ;(
      window as unknown as { __listenerTiming: ListenerTiming }
    ).__listenerTiming = {
      arm: () => {
        sums.clear()
        current = null
        spent = 0
        armed = true
      },
      samples: (type) => {
        flush()
        return [...(sums.get(type) ?? [])]
      },
    }
  })
}

/** The painter book's spread-2 index (pages 2–3), the one the old gates' frames sit on. */
export const PAINTER_SPREAD = 1
export const PAINTER_SPREAD_ID = 'painter-spread-1'
const SIZE = { width: 1440, height: 900 }

export const designTable = (page: Page): Locator =>
  page.locator('.pk-design-table')
export const designPaper = (page: Page): Locator =>
  page.locator('.pk-design-paper')
export const designFrame = (page: Page, id: string): Locator =>
  page.locator(`.pk-design-frame[data-frame="${id}"]`)
export const modeSide = (page: Page, name: string): Locator =>
  page.locator('.pk-mode').getByRole('radio', { name, exact: true })
export const tray = (page: Page): Locator =>
  page.locator('.pk-frame-tray > .pk-tray')
export const tile = (page: Page, id: string): Locator =>
  tray(page).locator(`.pk-tray-strip [data-photo="${id}"]`)

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export async function rect(locator: Locator): Promise<Box> {
  const b = await locator.boundingBox()
  if (b === null) throw new Error('not drawn')
  return b
}

export const middle = (b: Box) => ({
  x: b.x + b.width / 2,
  y: b.y + b.height / 2,
})

export interface GateFrame {
  id: string
  kind?: string
  assetId?: string
  rect: Box
}

export interface GateSpread {
  id: string
  frames: GateFrame[]
}

export interface GateBook {
  spreads: GateSpread[]
  gallery: string[]
}

export async function readBook(page: Page): Promise<GateBook> {
  return page.evaluate(() => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => { book: GateBook }
    }
    return api.getBookStoreSnapshot().book
  })
}

export async function spreadAt(page: Page, index: number): Promise<GateSpread> {
  const spread = (await readBook(page)).spreads[index]
  if (spread === undefined) throw new Error(`no spread ${String(index)}`)
  return spread
}

export async function dispatch(
  page: Page,
  op: Record<string, unknown>,
): Promise<void> {
  await page.evaluate((bookOp) => {
    const api = window.__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** The 40-spread painter book (`?ui=polka&fixture=painter&perf=1` + `query`) at 1440 × 900, listeners timed. */
export async function openPainter(page: Page, query = ''): Promise<void> {
  await page.setViewportSize(SIZE)
  await timeListeners(page)
  await page.goto(polkaUrl(`&fixture=painter&perf=1${query}`))
  await page.waitForFunction(() => window.__photobooksPerf !== undefined)
  await polkaBookReady(page)
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as GateWindow).__polkaFrame !== undefined,
      ),
    )
    .toBe(true)
  expect((await readBook(page)).spreads).toHaveLength(40)
}

/** Spread `index` on the table (Arrange). */
export async function openSpread(page: Page, index: number): Promise<void> {
  await page.evaluate((i) => {
    ;(window as unknown as GateWindow).__polkaFrame?.open(i)
  }, index)
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
}

/** Spread `index` open in Design, the pointer parked off the table. */
export async function openDesign(page: Page, index = PAINTER_SPREAD) {
  await openSpread(page, index)
  await modeSide(page, 'Design').click()
  await expect(designTable(page)).toBeVisible()
  await expect(
    designFrame(page, (await spreadAt(page, index)).frames[0]?.id ?? ''),
  ).toBeVisible()
  await page.mouse.move(2, 450)
}

/** Waits `count` rendered frames. */
export const frames = (page: Page, count = 1) =>
  page.evaluate(async (n) => {
    for (let i = 0; i < n; i += 1)
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          resolve()
        })
      })
  }, count)

export interface Point {
  x: number
  y: number
}

/** The button held: `at(i)` the i-th move, one rendered frame after each, for `ms` of wall time (the old gates'
 *  4–5 s paths). Returns the number of moves. */
export async function movesFor(
  page: Page,
  ms: number,
  at: (i: number) => Point,
): Promise<number> {
  const started = Date.now()
  let i = 1
  for (; Date.now() - started < ms; i += 1) {
    const p = at(i)
    await page.mouse.move(p.x, p.y)
    await frames(page)
  }
  return i - 1
}

/** A path around `box`'s middle, `rx` × `ry` px wide: over frames and the gaps between them. */
export const orbit =
  (box: Box, rx = box.width * 0.35, ry = box.height * 0.35) =>
  (i: number): Point => ({
    x: box.x + box.width / 2 + rx * Math.sin(i / 9),
    y: box.y + box.height / 2 + ry * Math.cos(i / 13),
  })

/** Pressed at `from`, moved past the kit's 4 px drag threshold; the button stays down. */
export async function press(page: Page, from: Point): Promise<void> {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 6, from.y - 6, { steps: 2 })
}

/** Moved onto `to` and released there after a few frames: with motion on (the perf lane) the carried photo trails
 *  the pointer, and its drop place is where the hand is. */
export async function landOn(page: Page, to: Point): Promise<void> {
  await page.mouse.move(to.x, to.y, { steps: 4 })
  await frames(page, 12)
  await page.mouse.up()
}

/** Nearest-rank p95. */
export function p95(values: readonly number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  return (
    sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)] ??
    0
  )
}

export interface GateOptions {
  /** The gesture's hot event: the p95 of its listeners' time is held to the handler budget. */
  handler?: TimedEvent
  /** Hold the window's INP to `PERF_BUDGETS.inpMs × cpuThrottleRate` too. */
  inp?: boolean
}

/** CPU throttled as the old gates ran (CDP, `PERF_BUDGETS.cpuThrottleRate`). */
export const throttle = applyCpuThrottling

/**
 * `run` inside one LoAF window: zero LoAF (`PERF_BUDGETS.loafEntriesMax`), and per `options` the handler p95 and
 * INP budgets. The window's LoAF rows (with script attribution) go to the log and the frame stats to the report.
 */
export async function withinBudget(
  page: Page,
  testInfo: TestInfo,
  label: string,
  run: () => Promise<void>,
  options: GateOptions = {},
): Promise<void> {
  await clearPerfScenario(page)
  await page.evaluate(browserStartLoafScripts)
  await page.evaluate(browserBeginLoafScenarioWindow)
  await page.evaluate(() => {
    ;(window as unknown as GateWindow).__listenerTiming?.arm()
  })
  await run()
  await frames(page, 2)
  const rows = await page.evaluate(browserTakeLoafScripts)
  const handler = options.handler
  const samples =
    handler === undefined
      ? []
      : await page.evaluate(
          (type) =>
            (window as unknown as GateWindow).__listenerTiming?.samples(type) ??
            [],
          handler,
        )
  const inpMs = await page.evaluate(() => {
    const perf = window.__photobooksPerf
    perf?.flushEventTimingEntries()
    return perf?.getInpMs() ?? null
  })
  const longest = Math.max(0, ...rows.map((row) => row.blocking))
  // the rows that block, with their scripts: the long frame's attribution
  const blocking = rows
    .filter((row) => row.blocking > 0)
    .map((row) => ({
      start: row.start,
      blocking: row.blocking,
      scripts: row.scripts.map(
        (s) =>
          `${s.invoker} ${s.fn}@${s.url.split('/').pop() ?? ''}:${String(s.pos)} ${String(s.duration)}ms`,
      ),
    }))
  console.log(
    `${label}: ${String(rows.length)} LoAF, longest blocking ${String(longest)} ms, ${handler ?? 'no handler'} p95 ${p95(samples).toFixed(2)} ms of ${String(samples.length)}, INP ${String(inpMs)} ms ${JSON.stringify(blocking)}`,
  )
  await collectFrameStatsArtifact(page, testInfo)
  await page.evaluate(browserAssertNoLoaf, PERF_BUDGETS.loafEntriesMax)
  if (handler !== undefined) {
    expect(samples.length, `${handler} events in the window`).toBeGreaterThan(0)
    expect(
      p95(samples),
      `${label}: ${handler} listeners p95 (ms)`,
    ).toBeLessThanOrEqual(
      PERF_BUDGETS.handlerP95Ms * PERF_BUDGETS.cpuThrottleRate,
    )
  }
  if (options.inp === true)
    await page.evaluate((budgetMs) => {
      window.__photobooksPerf?.assertInpWithinBudget(budgetMs)
    }, PERF_BUDGETS.inpMs * PERF_BUDGETS.cpuThrottleRate)
}
