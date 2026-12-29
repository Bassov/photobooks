import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  ensurePhotoFixtures,
  photoFixturePaths,
} from './fixtures/ensurePhotoFixtures'
import { bookOf, leftOutLink, offSampleHost } from './fixtures/polkaImport'
import {
  bandedJpeg,
  browserTrayFling,
  chooseFolder,
  derivedThumbCount,
  entries,
  folderWritten,
  saveAll,
  saveAndOpen,
  settledWith,
  stageBook,
  STRIP,
  stripIsTheScrollport,
  thumbStats,
  trayTiles,
  type Entry,
} from './fixtures/polkaPhotoPipeline'
import { drawnTile } from './fixtures/trayStrip'
import { PERF_BUDGETS } from './perf/budgets'
import { assertFlingLoafBudget } from './perf/flingLoafGate'
import {
  applyCpuThrottling,
  browserAssertNoLoaf,
  browserBeginLoafScenarioWindow,
  browserStartLoafScripts,
  browserTakeLoafScripts,
  waitFrames,
} from './perf/perfFixture'

// The thumb pipeline on Polka's tray (e2e-photos-perf-polka), twins of the old filmstrip's `thumb-background-warm`
// (every photo's thumb stored with no scrolling; the strip scrolls with no LoAF while thumbs are made),
// `thumb-bulk-hydrate` (a reload reads every stored thumb back in bulk; a fling during that read has no LoAF),
// `thumb-hot-cache` (a fling over shown thumbs never paints a tile without its picture; no LoAF), `thumb-warm-slice`
// (1000 photos reopened under CPU throttle, a fling while their thumbs come back) and `thumb-reload-cache-miss` (after
// a reload the tail tiles, never shown before, paint upright). Polka has no idle warm lane: its tray asks every
// gallery thumb at once (`TrayHost`), so the twins read the outcome (stored, cached, painted), not the lane's slices.

test.use({ viewport: { width: 1440, height: 900 } })

const FLING_STEP_PX = 240

const png = () => readFileSync(photoFixturePaths.samplePng)

/** 20-byte `ftyp heic` box: sniffs as HEIC, no decoder can open it. */
function minimalHeic(): Buffer {
  const bytes = Buffer.alloc(20)
  bytes.writeUInt32BE(20, 0)
  bytes.write('ftyp', 4)
  bytes.write('heic', 8)
  return bytes
}

/** Rewrite the IFD0 Orientation value of the orient-6 fixture (no IFD1 thumb). */
function withOrientation(source: Buffer, orientation: 1 | 6): Buffer {
  const copy = Buffer.from(source)
  const tiff = copy.indexOf(Buffer.from('Exif\0\0', 'ascii')) + 6
  const count = copy.readUInt16LE(tiff + 8)
  for (let i = 0; i < count; i += 1) {
    const entry = tiff + 10 + i * 12
    if (copy.readUInt16LE(entry) === 0x0112) {
      copy.writeUInt16LE(orientation, entry + 8)
      return copy
    }
  }
  throw new Error('Orientation tag not found in fixture')
}

/** A book made from `list`, settled, its folder written (a reload finds the photos). */
async function book(
  page: Page,
  bodies: readonly Buffer[],
  list: readonly Entry[],
  query = '',
) {
  await stageBook(page, bodies, list, query)
  await chooseFolder(page)
  await settledWith(page, list.length, 240_000)
  await folderWritten(page, list.length)
}

/** Every gallery thumb in the cache, none on its way. */
async function allCached(page: Page, count: number) {
  await expect
    .poll(
      async () => {
        const s = await thumbStats(page)
        return { entries: s.entries, pending: s.pending }
      },
      { timeout: 120_000 },
    )
    .toEqual({ entries: count, pending: 0 })
}

/** The tiles (file names) in the strip's view now. */
const inView = (page: Page) =>
  page.locator(STRIP).evaluate((port) => {
    const view = port.getBoundingClientRect()
    return [...port.querySelectorAll('[data-photo]')]
      .filter((el) => {
        const b = el.getBoundingClientRect()
        return b.right > view.left && b.left < view.right
      })
      .map((el) => el.getAttribute('data-photo') ?? '')
  })

/** The strip flung end to end and back; no frame painted a tile in view without its picture. */
async function flingShowsNoPlaceholder(page: Page) {
  const probe = await page.evaluate(browserTrayFling, {
    strip: STRIP,
    step: FLING_STEP_PX,
  })
  expect(probe.frames).toBeGreaterThan(100)
  expect(probe).toMatchObject({ placeholderFrames: 0, maxPlaceholders: 0 })
}

/**
 * Ctrl S, the import's tab closed, then `url` opened in a new tab of the same context (same storage, the closed tab's
 * session state), throttled from its first byte as the same-tab reopen was, `count` photos back. Returns the new tab.
 *
 * A measurement fix, not a loosening (perf-thumb-warm-slice, Owner Q-71): a reopen in the same tab keeps the same
 * renderer and its V8 heap, which still holds about 90 MB of the 1000-photo import session's garbage (1.6–2 MB of
 * it live) at `page.goto`. V8's major GC of that garbage, not the reopened book's work, was the one long frame left
 * in the fling. A user who opens a saved book starts in a fresh tab or a fresh browser; the new tab measures that.
 * The budget, the judgement, the fling, its frames and the throttle are the same.
 */
async function saveAndOpenInNewTab(
  page: Page,
  count: number,
  url: string,
): Promise<Page> {
  await saveAll(page)
  // the open book is the tab's own (`sessionStorage`): the new tab starts with the closed tab's, as a reload would
  const tabState = await page.evaluate(() =>
    Array.from({ length: sessionStorage.length }, (_, i) => {
      const key = sessionStorage.key(i) ?? ''
      return [key, sessionStorage.getItem(key) ?? ''] as const
    }),
  )
  const context = page.context()
  await page.close()
  const reopened = await context.newPage()
  await reopened.addInitScript((entries) => {
    for (const [key, value] of entries) sessionStorage.setItem(key, value)
  }, tabState)
  await offSampleHost(reopened)
  await applyCpuThrottling(reopened)
  await reopened.goto(url)
  await settledWith(reopened, count)
  return reopened
}

/** A trace event as CDP's `Tracing.dataCollected` reports it (the fields read here). */
interface TraceEvent {
  name: string
  ph: string
  ts: number
  dur?: number
  args?: { type?: string }
}

/** The mark that ties the trace's clock to the window's start. */
const WINDOW_MARK = 'pk-loaf-window'

/** The V8 collections the window's GC line prints: a major (mark-compact) or a minor (scavenge) one. */
const GC_EVENTS = new Set(['MajorGC', 'MinorGC'])

/** Collections shorter than this are left out of the line (a scavenge takes a few ms on CI). */
const GC_LOG_MIN_MS = 5

/** The window's garbage collections, read from a V8 GC trace opened with it (`beginAttributedWindow`). */
interface GcTrace {
  end: () => Promise<TraceEvent[]>
}

/**
 * A trace of V8's collections on `page` (perf-thumb-warm-slice-steady: the gate's one long frame is a major GC's
 * pause inside the strip's scroll render, learnt from a local trace; CI prints the same next to the LoAF line).
 * Only the GC and user-timing categories: no sampling, no timeline events.
 */
async function startGcTrace(page: Page): Promise<GcTrace> {
  const client = await page.context().newCDPSession(page)
  const events: TraceEvent[] = []
  client.on('Tracing.dataCollected', ({ value }) => {
    for (const e of value as unknown as TraceEvent[]) events.push(e)
  })
  await client.send('Tracing.start', {
    transferMode: 'ReportEvents',
    traceConfig: {
      includedCategories: ['disabled-by-default-v8.gc', 'blink.user_timing'],
      excludedCategories: ['*'],
    },
  })
  return {
    end: async () => {
      const complete = new Promise<void>((resolve) => {
        client.once('Tracing.tracingComplete', () => {
          resolve()
        })
      })
      await client.send('Tracing.end')
      await complete
      await client.detach()
      return events
    },
  }
}

/**
 * Opens the gate's LoAF window with script attribution beside it (perf-thumb-warm-slice: the gate's long frame is
 * learnt from CI's own output), and a trace of V8's collections from the window's start. Returns the window's
 * start on the page clock, the JS heap in use then and the trace.
 */
async function beginAttributedWindow(
  page: Page,
): Promise<{ start: number; heapMb: number; gc: GcTrace }> {
  const gc = await startGcTrace(page)
  await page.evaluate(browserStartLoafScripts)
  await page.evaluate(browserBeginLoafScenarioWindow)
  const start = await page.evaluate(
    (mark) => performance.mark(mark).startTime,
    WINDOW_MARK,
  )
  return { start, heapMb: await heapMb(page), gc }
}

/** The window's collections over `GC_LOG_MIN_MS`: start (ms from the window's start), ms, kind and V8's reason. */
function windowGcs(events: readonly TraceEvent[]): string[] {
  const mark = events.find((e) => e.name === WINDOW_MARK)
  if (!mark) return ['no window mark in the trace']
  return events
    .filter(
      (e) =>
        GC_EVENTS.has(e.name) &&
        e.ph === 'X' &&
        (e.dur ?? 0) / 1000 > GC_LOG_MIN_MS,
    )
    .map(
      (e) =>
        `${String(Math.round((e.ts - mark.ts) / 1000))}: ${e.name} ${String(Math.round((e.dur ?? 0) / 1000))} ms (${e.args?.type ?? '?'})`,
    )
}

/** The page's JS heap in use, MB (a drop across the window = a full GC in it). */
async function heapMb(page: Page): Promise<number> {
  const client = await page.context().newCDPSession(page)
  const { usedSize } = await client.send('Runtime.getHeapUsage')
  await client.detach()
  return Math.round(usedSize / 1e5) / 10
}

/**
 * The cause itself, bounded (perf-thumb-warm-slice): after the new-tab reopen the LoAF budget alone no longer tells
 * a tray that mounts every photo from one that mounts its view (CI perf of the old tray: green). So the gate also
 * holds (a) the photo rows mounted in the strip to its view (about 21 at 1440 px; the old tray mounts all 1000) and
 * (b) the live JS heap after a collection (about 25 MB with the drawn window; 76 MB with the old tray at the reopen).
 * Before the fling only the rows are counted (`expectRowsBounded`): a forced collection there would clear the
 * garbage the fling must carry and hide its GC pressure (Q-71: no forced GC). The collection runs only after the
 * fling and its LoAF judgement (`expectTrayBounded`), where it cannot change what the window saw.
 */
const MAX_MOUNTED_ROWS = 60
const MAX_LIVE_HEAP_MB = 100

async function expectRowsBounded(page: Page, label: string): Promise<number> {
  const rows = await page.locator(`${STRIP} [data-photo]`).count()
  console.log(`${label}: ${String(rows)} photo rows mounted`)
  expect(rows, `${label}: photo rows mounted in the strip`).toBeLessThanOrEqual(
    MAX_MOUNTED_ROWS,
  )
  return rows
}

async function expectTrayBounded(page: Page, label: string): Promise<void> {
  const rows = await expectRowsBounded(page, label)
  const client = await page.context().newCDPSession(page)
  await client.send('HeapProfiler.collectGarbage')
  const { usedSize } = await client.send('Runtime.getHeapUsage')
  await client.detach()
  const liveMb = Math.round(usedSize / 1e5) / 10
  console.log(
    `${label}: ${String(rows)} photo rows mounted, live heap ${String(liveMb)} MB`,
  )
  expect(liveMb, `${label}: live JS heap, MB`).toBeLessThanOrEqual(
    MAX_LIVE_HEAP_MB,
  )
}

/**
 * Prints each LoAF over 5 ms blocking since `beginAttributedWindow`, red or green, before the gate judges: its start
 * (ms from the window's start; below 0 = before it), blocking, the render phase (rAF, observers) and style/layout
 * times, its scripts' time (forced layout within) and its scripts; and the JS heap at the window's start and end.
 * A line before it prints the window's V8 collections over `GC_LOG_MIN_MS` on the same clock: a long frame whose
 * start a major GC falls into is that collection's pause, whatever script it lands in.
 */
async function logLongFrames(
  page: Page,
  label: string,
  opened: { start: number; heapMb: number; gc: GcTrace },
) {
  const windowStart = opened.start
  const gcs = windowGcs(await opened.gc.end())
  console.log(
    `${label} gc over ${String(GC_LOG_MIN_MS)} ms: ${gcs.length === 0 ? 'none' : gcs.join('; ')}`,
  )
  const heapEnd = await heapMb(page)
  const rows = await page.evaluate(browserTakeLoafScripts)
  const long = rows
    .filter((row) => row.blocking > 5)
    .map(({ timing: t, blocking, scripts }) => {
      const end = t.start + t.duration
      return {
        start: Math.round(t.start - windowStart),
        blocking,
        duration: Math.round(t.duration),
        render:
          t.renderStart > 0
            ? Math.round(t.styleAndLayoutStart - t.renderStart)
            : 0,
        styleLayout:
          t.renderStart > 0 ? Math.round(end - t.styleAndLayoutStart) : 0,
        scriptMs: Math.round(t.scripts),
        forcedMs: Math.round(t.forced),
        scripts,
      }
    })
  console.log(
    `${label} loaf: ${String(rows.length)} entries, ${String(long.length)} over 5 ms, heap ${String(opened.heapMb)} → ${String(heapEnd)} MB ${JSON.stringify(long)}`,
  )
}

test.beforeAll(() => {
  ensurePhotoFixtures({ includeLargeJpeg: false })
})

test('a folder at rest: every JPEG gets a stored thumb without the strip scrolling; the HEIC keeps its unpainted tile and is named not added (thumb-background-warm)', async ({
  page,
}) => {
  test.setTimeout(300_000)
  const COUNT = 200
  const list = entries(COUNT, 'photo', 'jpg')
  const heic: Entry = { name: 'zz-phone.heic', body: 1 }
  await book(
    page,
    [readFileSync(photoFixturePaths.sampleOrient1Landscape), minimalHeic()],
    [...list, heic],
  )
  // most tiles stand out of the strip's view, and it never scrolls
  expect((await inView(page)).length).toBeLessThan(COUNT / 2)
  await expect
    .poll(() => derivedThumbCount(page), { timeout: 120_000 })
    .toBe(COUNT)
  expect(await page.locator(STRIP).evaluate((el) => el.scrollLeft)).toBe(0)
  // the strip draws the tiles near its view (perf-thumb-warm-slice): read by the HEIC's tile
  const { names } = await bookOf(page)
  const heicId = Object.keys(names).find((id) => names[id] === heic.name)
  await drawnTile(page.locator(STRIP), heicId ?? '')
  // every JPEG tile paints; the HEIC (no decoder) is a tile without a picture, and, as every unreadable file
  // since #1456, it is named once under "not added" with its HEIC reason (polka-tray T2)
  await expect
    .poll(async () =>
      (await trayTiles(page)).filter((t) => !t.painted).map((t) => t.name),
    )
    .toEqual([heic.name])
  const link = leftOutLink(page)
  await expect(link).toHaveCount(1)
  await expect(link).toHaveAccessibleName('1 not added')
  await link.click()
  const named = page.getByRole('dialog')
  await expect(named).toContainText(heic.name)
  await expect(named).toContainText('HEIC, which Chrome cannot open')
  await page.keyboard.press('Escape')
  expect(await derivedThumbCount(page)).toBe(COUNT)
})

test('a reload reads every stored thumb back in bulk; a fling shows no tile without its picture (thumb-bulk-hydrate)', async ({
  page,
}) => {
  test.setTimeout(300_000)
  const COUNT = 400
  await book(page, [png()], entries(COUNT, 'bulk', 'png'))
  await allCached(page, COUNT)
  await saveAndOpen(page, COUNT)
  // no tile was scrolled into view, yet every thumb is back
  await expect
    .poll(() => thumbStats(page), { timeout: 60_000 })
    .toEqual({ entries: COUNT, pending: 0, state: 'done', missed: 0 })
  await flingShowsNoPlaceholder(page)
  await stripIsTheScrollport(page)
})

test('a fling over shown thumbs never paints a tile without its picture (thumb-hot-cache)', async ({
  page,
}) => {
  test.setTimeout(300_000)
  const COUNT = 400
  await book(page, [png()], entries(COUNT, 'hot', 'png'))
  await allCached(page, COUNT)
  await flingShowsNoPlaceholder(page)
  await stripIsTheScrollport(page)
})

test('after a reload the tail tiles, never in view before, paint upright thumbs on scroll (thumb-reload-cache-miss)', async ({
  page,
}) => {
  test.setTimeout(180_000)
  const COUNT = 60
  const base = readFileSync(photoFixturePaths.sampleOrient6)
  // even: orientation 1 (40 × 20 landscape); odd: 6 (20 × 40 portrait)
  const list = Array.from({ length: COUNT }, (_, i) => ({
    name: `photo-${String(i).padStart(3, '0')}.jpg`,
    body: i % 2,
  }))
  await book(page, [withOrientation(base, 1), withOrientation(base, 6)], list)
  const first = new Set(await inView(page))
  expect(first.size).toBeGreaterThan(0)
  expect(first.size).toBeLessThan(COUNT / 2)
  await saveAndOpen(page, COUNT)
  await page.locator(STRIP).evaluate((el) => {
    el.scrollLeft = el.scrollWidth
  })
  await expect
    .poll(
      async () => {
        const seen = new Set(await inView(page))
        const tail = (await trayTiles(page)).filter((t) => seen.has(t.id))
        return {
          inView: tail.length > 0,
          shownBefore: tail.filter((t) => first.has(t.id)).length,
          gray: tail.filter((t) => !t.painted).length,
          notUpright: tail
            .filter((t) => {
              const odd = Number(/photo-(\d+)/.exec(t.name)?.[1] ?? 0) % 2 === 1
              return odd ? !(t.height > t.width) : !(t.width > t.height)
            })
            .map((t) => t.name),
        }
      },
      { timeout: 60_000 },
    )
    .toEqual({ inView: true, shownBefore: 0, gray: 0, notUpright: [] })
})

test.describe('frame-budget gates', () => {
  test('polka: the tray strip scrolls with no LoAF while thumbs of 3000 × 2000 JPEGs are made (thumb-background-warm)', async ({
    page,
  }) => {
    test.setTimeout(300_000)
    // 400, not 200: the drawn-window tray makes 120 of 200 thumbs before the window opens (CI, perf-thumb-warm-slice);
    // with 400 thumbs are still being made in it
    const COUNT = 400
    await stageBook(
      page,
      [bandedJpeg(3000, 2000)],
      entries(COUNT, 'shot', 'jpg'),
      '&perf=1',
    )
    await page.waitForFunction(() => window.__photobooksPerf !== undefined)
    await chooseFolder(page)
    await settledWith(page, COUNT, 240_000)
    await applyCpuThrottling(page)
    // thumbs are being made when the window opens
    await expect
      .poll(async () => (await thumbStats(page)).entries, { timeout: 60_000 })
      .toBeGreaterThan(0)
    const before = (await thumbStats(page)).entries
    console.log(
      `polka thumb-background-warm: ${String(before)} of ${String(COUNT)} thumbs made when the window opens`,
    )
    expect(before).toBeLessThan(COUNT / 2)
    await page.evaluate(browserBeginLoafScenarioWindow)
    const strip = page.locator(STRIP)
    for (let i = 0; i < 20; i += 1) {
      await strip.evaluate((el) => {
        el.scrollLeft += 160
      })
      await waitFrames(page, 2)
    }
    const moved = await strip.evaluate((el) => el.scrollLeft)
    for (let i = 0; i < 20; i += 1) {
      await strip.evaluate((el) => {
        el.scrollLeft -= 160
      })
      await waitFrames(page, 2)
    }
    await page.evaluate(browserAssertNoLoaf, PERF_BUDGETS.loafEntriesMax)
    expect(moved).toBeGreaterThan(0)
    // thumbs kept coming during the window
    expect((await thumbStats(page)).entries).toBeGreaterThan(before)
  })

  test('polka: a fling over shown thumbs stays in the fling LoAF budget (thumb-hot-cache)', async ({
    page,
  }) => {
    test.setTimeout(300_000)
    const COUNT = 400
    await book(page, [png()], entries(COUNT, 'hot', 'png'), '&perf=1')
    await allCached(page, COUNT)
    await page.evaluate(browserBeginLoafScenarioWindow)
    await flingShowsNoPlaceholder(page)
    await assertFlingLoafBudget(page)
  })

  test('polka: a fling right after a reload, while the stored thumbs are read back, stays in the fling LoAF budget (thumb-bulk-hydrate)', async ({
    page,
  }) => {
    test.setTimeout(300_000)
    const COUNT = 400
    await book(page, [png()], entries(COUNT, 'bulk', 'png'), '&perf=1')
    await allCached(page, COUNT)
    await applyCpuThrottling(page)
    // the read-back held at boot until the strip stands; the book reopened in a new tab (`saveAndOpenInNewTab`)
    const reopened = await saveAndOpenInNewTab(
      page,
      COUNT,
      '/?perf=1&holdBulkHydrate=1',
    )
    await applyCpuThrottling(reopened)
    expect((await thumbStats(reopened)).state).toBe('idle')
    await reopened.evaluate(() => {
      window.__photobooksThumbs?.releaseThumbBulkHydrateForTests()
    })
    await expect
      .poll(async () => (await thumbStats(reopened)).state, {
        intervals: [16],
        timeout: 30_000,
      })
      .toBe('running')
    const windowStart = await beginAttributedWindow(reopened)
    // held to a fling's worth of frames: under throttle each re-render of the tray is a long frame
    const probe = await reopened.evaluate(browserTrayFling, {
      strip: STRIP,
      step: FLING_STEP_PX,
      maxFrames: 240,
    })
    await logLongFrames(reopened, 'polka thumb-bulk-hydrate', windowStart)
    expect(probe.frames).toBeGreaterThan(10)
    await assertFlingLoafBudget(reopened)
    await expect
      .poll(() => thumbStats(reopened), { timeout: 60_000 })
      .toMatchObject({ entries: COUNT, state: 'done' })
  })

  test('polka: 1000 photos reopened under CPU throttle, a fling while their thumbs come back stays in the fling LoAF budget (thumb-warm-slice)', async ({
    page,
  }) => {
    test.setTimeout(420_000)
    const COUNT = 1000
    await book(page, [png()], entries(COUNT, 'slice', 'png'), '&perf=1')
    await allCached(page, COUNT)
    await applyCpuThrottling(page)
    // the book reopened in a new tab (`saveAndOpenInNewTab`)
    const reopened = await saveAndOpenInNewTab(
      page,
      COUNT,
      '/?perf=1&holdBulkHydrate=1',
    )
    await applyCpuThrottling(reopened)
    await expectRowsBounded(reopened, 'polka thumb-warm-slice after the reopen')
    await reopened.evaluate(() => {
      window.__photobooksThumbs?.releaseThumbBulkHydrateForTests()
    })
    const windowStart = await beginAttributedWindow(reopened)
    // the old in-file fling's 480 px per frame, held to its frames' worth of the strip
    const probe = await reopened.evaluate(browserTrayFling, {
      strip: STRIP,
      step: 480,
      maxFrames: 240,
    })
    await logLongFrames(reopened, 'polka thumb-warm-slice', windowStart)
    expect(probe.frames).toBeGreaterThan(10)
    await assertFlingLoafBudget(reopened)
    await expectTrayBounded(reopened, 'polka thumb-warm-slice after the fling')
    await expect
      .poll(() => thumbStats(reopened), { timeout: 240_000 })
      .toMatchObject({ entries: COUNT, pending: 0, state: 'done' })
  })
})
