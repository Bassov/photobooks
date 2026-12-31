import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page, TestInfo } from '@playwright/test'
import { BIG_FOLDER, buildBigFolder } from '../scripts/test-library.mjs'
import { expect, test } from './fixtures/coverage'
import { STRIP } from './fixtures/polkaPhotoPipeline'
import { bookOf, leftOutLink, startBook, tray } from './fixtures/polkaImport'
import { bookNow, dispatch, openSpread } from './fixtures/polkaSaving'
import {
  browserStartLoafScripts,
  browserTakeLoafScripts,
  type LoafScriptRow,
} from './perf/perfFixture'

/* big-folder-gate: the folder the Owner's editor slowed on, made by the test library tool (`buildBigFolder`:
   12,300 files in 30 nested folders, 8,333 of them photos, 20 HEIC that Chromium cannot open), written into the OPFS
   folder `Trip` and chosen on Start through the app's own folder walk, plain and at 4x CPU throttle. While the
   folder is read the person scrolls the tray, clicks a tile, places a photo and undoes it. The page measures itself:
   the click on `Choose a photo folder…` to a usable editor, to the first tile painted in the tray (its picture there), the longest
   main-thread task from the click to the read's end (`longtask`), each input's delay (from the event's time to the
   first listener, capture on `window`), and the longest task of the placing. Every number is logged before it is
   judged. The editor and first-tile limits fail at once; the others are judged when the read ends or its time box
   (180 s plain, 300 s at 4x) runs out, so a slow build is red within the box, never waited for to the end. */

test.use({ viewport: { width: 1440, height: 900 } })

interface Limits {
  /** Folder chosen to a usable editor, ms. */
  editor: number
  /** Folder chosen to the first tile in the tray, ms. */
  firstTile: number
  /** The longest main-thread task from the choice to the read's end, ms. */
  longestTask: number
  /** The p95 of the inputs' delays during the read, ms. */
  inputP95: number
  /** The longest task of placing a photo, ms. */
  place: number
  /** The read's end, ms after the choice (a time box, not a limit of the item). */
  readBox: number
}

const RUNS: { throttle: number; limits: Limits }[] = [
  {
    throttle: 1,
    limits: {
      editor: 500,
      firstTile: 3000,
      longestTask: 100,
      inputP95: 50,
      place: 100,
      readBox: 180_000,
    },
  },
  {
    throttle: 4,
    limits: {
      editor: 1000,
      firstTile: 5000,
      longestTask: 200,
      inputP95: 100,
      place: 100,
      readBox: 300_000,
    },
  },
]

interface Probe {
  /** `performance.now()` of the pointerdown on `Choose a photo folder…`. */
  t0: number | null
  editorAt: number | null
  firstTileAt: number | null
  firstPaintAt: number | null
  readEndAt: number | null
  sawRead: boolean
  tasks: { start: number; duration: number }[]
  inputs: { type: string; at: number; delay: number }[]
  /** The frame loop's times (`performance.now()` in each frame callback) from the choice to the read's end. */
  frameTimes: number[]
  /** The tray strip's scroll events (page clock), to tell a wheel that scrolled from one still waiting. */
  scrolls: number[]
  /** Event Timing entries over 16 ms: which input types the browser times and where their time went. */
  timings: {
    name: string
    start: number
    processingStart: number
    duration: number
  }[]
}

declare global {
  interface Window {
    __bigFolder?: Probe
  }
}

/** The big folder written into the OPFS folder `Trip`: each body sent once, every file written from it. */
async function writeBigFolder(page: Page, only = '') {
  const { dir, manifest: made } = buildBigFolder()
  const manifest = {
    ...made,
    entries: made.entries.filter((e) => e.path.startsWith(only)),
  }
  const bodies = manifest.bodies.map((file) =>
    readFileSync(join(dir, file)).toString('base64'),
  )
  await page.evaluate(
    async ({ bodies, entries }) => {
      const bytes = bodies.map((b) =>
        Uint8Array.from(atob(b), (c) => c.charCodeAt(0)),
      )
      const root = await navigator.storage.getDirectory()
      const trip = await root.getDirectoryHandle('Trip', { create: true })
      const dirs = new Map<string, Promise<FileSystemDirectoryHandle>>()
      const dirOf = (path: string): Promise<FileSystemDirectoryHandle> => {
        if (path === '') return Promise.resolve(trip)
        let at = dirs.get(path)
        if (at === undefined) {
          const cut = path.lastIndexOf('/')
          at = dirOf(cut < 0 ? '' : path.slice(0, cut)).then((parent) =>
            parent.getDirectoryHandle(path.slice(cut + 1), { create: true }),
          )
          dirs.set(path, at)
        }
        return at
      }
      let next = 0
      const worker = async () => {
        for (;;) {
          const entry = entries[next]
          next += 1
          if (entry === undefined) return
          const cut = entry.path.lastIndexOf('/')
          const parent = await dirOf(entry.path.slice(0, Math.max(0, cut)))
          const handle = await parent.getFileHandle(entry.path.slice(cut + 1), {
            create: true,
          })
          const out = await handle.createWritable()
          const body = bytes[entry.body]
          if (body === undefined) throw new Error('no body')
          await out.write(body)
          await out.close()
        }
      }
      await Promise.all(Array.from({ length: 32 }, worker))
    },
    { bodies, entries: manifest.entries },
  )
  return manifest
}

/** In the page: the probe up before the choice (long tasks, inputs, and a frame loop for the editor, the first
 *  tile and the read's end). */
function installProbe(strip: string) {
  const probe: Probe = {
    t0: null,
    editorAt: null,
    firstTileAt: null,
    firstPaintAt: null,
    readEndAt: null,
    sawRead: false,
    tasks: [],
    inputs: [],
    frameTimes: [],
    scrolls: [],
    timings: [],
  }
  new PerformanceObserver((list) => {
    for (const e of list.getEntries() as PerformanceEventTiming[])
      probe.timings.push({
        name: e.name,
        start: e.startTime,
        processingStart: e.processingStart,
        duration: e.duration,
      })
  }).observe({
    type: 'event',
    durationThreshold: 16,
  } as PerformanceObserverInit)
  window.addEventListener(
    'scroll',
    (e) => {
      if (e.target instanceof Element && e.target.matches(strip))
        probe.scrolls.push(performance.now())
    },
    { capture: true, passive: true },
  )
  window.__bigFolder = probe
  new PerformanceObserver((list) => {
    for (const e of list.getEntries())
      probe.tasks.push({ start: e.startTime, duration: e.duration })
  }).observe({ type: 'longtask' })
  const onInput = (e: Event) => {
    if (!e.isTrusted) return
    if (
      probe.t0 === null &&
      e.type === 'pointerdown' &&
      e.target instanceof Element &&
      e.target.closest('button')?.textContent.includes('Choose a photo folder')
    )
      probe.t0 = e.timeStamp
    const now = performance.now()
    probe.inputs.push({ type: e.type, at: now, delay: now - e.timeStamp })
  }
  for (const type of [
    'pointerdown',
    'pointerup',
    'pointermove',
    'wheel',
    'keydown',
  ])
    window.addEventListener(type, onInput, { capture: true, passive: true })
  interface Api {
    getBookStoreSnapshot: () => { importRunning: boolean }
  }
  const frame = () => {
    if (probe.t0 !== null) {
      const now = performance.now()
      probe.frameTimes.push(now)
      const root = document.querySelector('main.po-root')
      if (
        probe.editorAt === null &&
        root?.getAttribute('data-surface') === 'editor' &&
        document.querySelector('.pk-frame-tray > .pk-tray') !== null &&
        (window as unknown as { __polkaFrame?: unknown }).__polkaFrame !==
          undefined
      )
        probe.editorAt = now
      if (
        probe.firstTileAt === null &&
        document.querySelector(`${strip} [data-photo]`) !== null
      )
        probe.firstTileAt = now
      // the first tile with its picture painted (an empty place or a tile still waiting for its thumb is not one)
      if (probe.firstPaintAt === null) {
        const painted = [
          ...document.querySelectorAll<HTMLImageElement>(
            `${strip} [data-photo] img.pk-pic:not(.pk-pic-under)`,
          ),
        ].some(
          (img) =>
            img.dataset.pic === 'there' && img.complete && img.naturalWidth > 0,
        )
        if (painted) probe.firstPaintAt = now
      }
      const api = window.__photobooksProject as unknown as Api | undefined
      const running = api?.getBookStoreSnapshot().importRunning ?? false
      if (running) probe.sawRead = true
      else if (probe.sawRead && probe.readEndAt === null) probe.readEndAt = now
    }
    // on after the read too: the frames of the inputs after it, for their wheels' detail
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

const probeOf = (page: Page) =>
  page.evaluate(() => {
    const p = window.__bigFolder
    if (p === undefined) throw new Error('no probe')
    return p
  })

/** The longest task that ran (in part) in [from, to] of the page clock; 0 when none passed 50 ms. */
const longestIn = (p: Probe, from: number, to: number) =>
  Math.max(
    0,
    ...p.tasks
      .filter((t) => t.start <= to && t.start + t.duration >= from)
      .map((t) => t.duration),
  )

/** The `q` quantile of `values` (nearest rank); 0 when there are none. */
const quantile = (values: number[], q: number) => {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.max(0, Math.ceil(sorted.length * q) - 1)] ?? 0
}

const p95 = (values: number[]) => quantile(values, 0.95)

/** The inputs' delays by event type, for the log: `type p95/max (n)`. */
function delaysByType(inputs: Probe['inputs']) {
  const by = new Map<string, number[]>()
  for (const e of inputs) by.set(e.type, [...(by.get(e.type) ?? []), e.delay])
  return [...by]
    .map(
      ([type, d]) =>
        `${type} ${ms(p95(d))}/${ms(Math.max(...d))} (${String(d.length)})`,
    )
    .join(', ')
}

/** Where the long frames of [from, to] spent their time: the scripts by function, the most first (`fn@pos invoker
 *  total ms`), for the log. */
function topScripts(rows: LoafScriptRow[], from: number, to: number) {
  const total = new Map<string, number>()
  for (const row of rows) {
    if (row.timing.start < from || row.timing.start > to) continue
    if (row.timing.duration < 50) continue
    for (const s of row.scripts) {
      const file = s.url.split('/').pop() ?? ''
      const key = `${file}:${s.fn || '?'}@${String(s.pos)} ${s.invoker}`
      total.set(key, (total.get(key) ?? 0) + s.duration)
    }
  }
  return [...total]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([key, sum]) => `${key} ${String(sum)}`)
    .join('; ')
}

/** The slowest wheels of [from, to], for the log: each one's delay, the frames the page drew while it waited (and
 *  the longest gap between two of them), the long frames over that wait, and when the strip scrolled after it. Then
 *  the Event Timing entries of [from, to] by name: count and the slowest one's input delay / duration. */
function wheelDetail(
  p: Probe,
  rows: LoafScriptRow[],
  from: number,
  to: number,
) {
  const wheels = p.inputs
    .filter((e) => e.type === 'wheel' && e.at > from && e.at <= to)
    .sort((a, b) => b.delay - a.delay)
    .slice(0, 5)
  const each = wheels.map((w) => {
    const stamp = w.at - w.delay
    const before = p.frameTimes.filter((t) => t <= stamp).pop() ?? stamp
    const after = p.frameTimes.find((t) => t >= w.at) ?? w.at
    const span = p.frameTimes.filter((t) => t >= before && t <= after)
    const gap = Math.max(0, ...span.slice(1).map((t, i) => t - (span[i] ?? t)))
    const loaf = rows
      .filter(
        (r) =>
          r.timing.start <= w.at && r.timing.start + r.timing.duration >= stamp,
      )
      .reduce((sum, r) => sum + r.timing.duration, 0)
    const scroll = p.scrolls.find((t) => t >= w.at)
    return `${ms(w.delay)} ms: ${String(span.length - 2)} frames in the wait, longest gap ${ms(gap)} ms, long frames ${ms(loaf)} ms, scrolled +${ms(scroll === undefined ? null : scroll - w.at)} ms`
  })
  const byName = new Map<string, Probe['timings']>()
  for (const e of p.timings)
    if (e.start > from && e.start <= to)
      byName.set(e.name, [...(byName.get(e.name) ?? []), e])
  const timed = [...byName]
    .map(([name, list]) => {
      const worst = list.reduce((a, b) => (b.duration > a.duration ? b : a))
      return `${name} ${String(list.length)} (worst delay ${ms(worst.processingStart - worst.start)}/duration ${ms(worst.duration)})`
    })
    .join(', ')
  return `slowest wheels ${each.join('; ')}; event timing over 16 ms: ${timed || 'none'}`
}

const ms = (n: number | null) => (n === null ? 'none' : String(Math.round(n)))

/** One number of the run: logged and kept on the test, then judged. */
function note(testInfo: TestInfo, line: string) {
  console.log(`big-folder ${line}`)
  testInfo.annotations.push({ type: 'big-folder', description: line })
}

/** In the page: resolves after `n` frames. */
const frames = (page: Page, n: number) =>
  page.evaluate(
    (count) =>
      new Promise<void>((resolve) => {
        let left = count
        const step = () => {
          left -= 1
          if (left <= 0) resolve()
          else requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
      }),
    n,
  )

/** The page clock now. */
const pageNow = (page: Page) => page.evaluate(() => performance.now())

/** The CPU slowed `rate` times (1: not slowed). */
async function throttleCpu(page: Page, rate: number) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate })
}

/** The page's garbage collected now (the folder's writing leaves its bodies on the heap), so the measurement that
 *  follows does not start with a collection owed to the test's own setup (the Owner's Q-82). */
async function collectGarbage(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('HeapProfiler.collectGarbage')
  await cdp.detach()
}

/** The middle of the tray strip, in page px. */
async function stripMiddle(page: Page) {
  const box = await page.locator(STRIP).boundingBox()
  if (box === null) throw new Error('no tray strip')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** Photo `id` placed in the first frame of pages 2–3 (the tray takes no carry while it reads: the book's place op,
 *  as a drop is) and shown there; then Ctrl Z takes it back. The page clock's [from, to] of the placing back. */
async function placeAndUndo(page: Page, id: string) {
  await openSpread(page, 1)
  const spread = (await bookNow(page)).spreads[1]
  const frameId = spread?.frames[0]?.id
  if (spread === undefined || frameId === undefined)
    throw new Error('pages 2–3 hold no frame')
  const frameImg = page.locator('.pk-ontable .pk-spread img')
  await expect(frameImg).toHaveCount(0)
  const from = await pageNow(page)
  await dispatch(page, {
    type: 'place',
    spreadId: spread.id,
    frameId,
    assetId: id,
  })
  await expect(frameImg.first()).toBeVisible()
  await frames(page, 4)
  const to = await pageNow(page)
  expect(
    (await bookNow(page)).spreads[1]?.frames[0]?.assetId,
    'the photo is placed',
  ).toBe(id)
  await page.keyboard.press('Control+z')
  await expect
    .poll(async () => (await bookNow(page)).spreads[1]?.frames[0]?.assetId)
    .toBeUndefined()
  await expect(frameImg).toHaveCount(0)
  return { from, to }
}

/** Inputs until the read ends or `box` ms after `t0` pass: the pointer moved over the tray, now and then a wheel. */
async function inputsUntilReadEnd(
  page: Page,
  at: { x: number; y: number },
  t0: number,
  box: number,
) {
  for (let i = 0; ; i += 1) {
    if ((await probeOf(page)).readEndAt !== null) return
    if ((await pageNow(page)) - t0 > box) return
    await oneInput(page, at, i)
  }
}

/** Input `i` of the pattern: the pointer moved over the tray, every fifth time a wheel, then 6 frames. */
async function oneInput(page: Page, at: { x: number; y: number }, i: number) {
  await page.mouse.move(at.x + (i % 8) * 20, at.y + (i % 3) * 4)
  if (i % 5 === 0) await page.mouse.wheel(0, i % 10 === 0 ? 120 : -120)
  await frames(page, 6)
}

/** The same inputs once the read is over (40 of the pattern), their delays logged, not judged: what the input path
 *  and the frame clock cost without the read, which tells a slow read from a slow input path. Nothing when the read
 *  is not over (its time box ran out). */
async function inputsAfterTheRead(
  page: Page,
  testInfo: TestInfo,
  at: string,
  middle: { x: number; y: number },
  readEnd: number | null,
) {
  if (readEnd === null) return
  const from = await pageNow(page)
  for (let i = 0; i < 40; i += 1) await oneInput(page, middle, i)
  const idle = (await probeOf(page)).inputs.filter((e) => e.at > from)
  const delays = idle.map((e) => e.delay)
  note(
    testInfo,
    `${at} after the read input p95 ${ms(p95(delays))} ms of ${String(idle.length)} inputs (p50 ${ms(quantile(delays, 0.5))} ms; by type p95/max: ${delaysByType(idle)})`,
  )
}

/** A photo by its name as the app reads one (`src/assets/importablePhoto.ts`). */
const isPhoto = (path: string) =>
  /\.(?:jpe?g|png|webp)$/i.test(path) &&
  !path.split('/').some((s) => s.startsWith('.'))

test('one folder of the big folder: its photos in the tray, its HEIC named not added, its RAW, xmp, video and system files not read', async ({
  page,
}) => {
  test.setTimeout(180_000)
  const DIR = '2024-01/day-1/'
  await startBook(page, [])
  const { entries } = await writeBigFolder(page, DIR)
  const photos = entries.filter((e) => isPhoto(e.path))
  const heic = entries.filter((e) => e.path.endsWith('.HEIC'))
  expect([photos.length > 200, heic.length]).toEqual([true, 1])
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await expect
    .poll(
      async () => {
        const b = await bookOf(page).catch(() => null)
        return b !== null && !b.importRunning ? b.gallery.length : -1
      },
      { timeout: 120_000 },
    )
    .toBe(photos.length)
  // every photo by its own file, nothing else of the folder in the book
  const book = await bookOf(page)
  expect(Object.values(book.names).sort()).toEqual(
    photos.map((e) => e.path.split('/').pop()).sort(),
  )
  await expect(page.locator(`${STRIP} [data-photo]`).first()).toBeVisible()
  await expect(leftOutLink(page)).toHaveText('1 not added')
  await leftOutLink(page).click()
  await expect(
    page.getByRole('dialog', { name: 'Files not added' }),
  ).toContainText(heic[0]?.path.split('/').pop() ?? 'no HEIC')
})

test.describe('frame-budget gates', () => {
  for (const { throttle, limits } of RUNS) {
    test(`polka: a folder of ${String(BIG_FOLDER.files)} files (${String(BIG_FOLDER.photos)} photos) chosen at ${String(throttle)}x CPU: the editor quick all through the read (big-folder-gate)`, async ({
      page,
    }, testInfo) => {
      test.setTimeout(limits.readBox + 240_000)
      const at = `${String(throttle)}x`
      await startBook(page, [])
      await writeBigFolder(page)
      await collectGarbage(page)
      await page.evaluate(installProbe, STRIP)
      await page.evaluate(browserStartLoafScripts)
      await throttleCpu(page, throttle)

      // the choice: a usable editor, then the first tile in the tray
      await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
      await expect
        .poll(async () => (await probeOf(page)).editorAt !== null, {
          timeout: limits.editor + 30_000,
        })
        .toBe(true)
      let p = await probeOf(page)
      const t0 = p.t0 ?? Number.NaN
      const editorMs = (p.editorAt ?? Number.NaN) - t0
      note(testInfo, `${at} editor ${ms(editorMs)} ms`)
      expect(editorMs, 'folder chosen to a usable editor, ms').toBeLessThan(
        limits.editor,
      )
      await expect
        .poll(async () => (await probeOf(page)).firstPaintAt !== null, {
          timeout: limits.firstTile + 1000,
        })
        .toBe(true)
      p = await probeOf(page)
      const firstTileMs = (p.firstPaintAt ?? Number.NaN) - t0
      note(
        testInfo,
        `${at} first tile ${ms(firstTileMs)} ms (drawn ${ms((p.firstTileAt ?? Number.NaN) - t0)} ms)`,
      )
      expect(firstTileMs, 'folder chosen to the first tile, ms').toBeLessThan(
        limits.firstTile,
      )

      // during the read: the tray scrolled by the wheel
      const strip = page.locator(STRIP)
      const middle = await stripMiddle(page)
      await page.mouse.move(middle.x, middle.y)
      for (let i = 0; i < 12; i += 1) {
        await page.mouse.wheel(0, 240)
        await frames(page, 2)
        await page.mouse.move(middle.x + (i % 4) * 30, middle.y)
      }
      await expect
        .poll(() => strip.evaluate((el) => el.scrollLeft))
        .toBeGreaterThan(0)

      // a tile clicked: picked
      const tile = strip.locator('[data-photo]').nth(2)
      const tileId = (await tile.getAttribute('data-photo')) ?? ''
      // by its id: the strip grows and draws other tiles while the folder is read
      await strip.locator(`[data-photo="${tileId}"]`).click()
      await expect(
        strip.locator(`[data-photo="${tileId}"][aria-selected="true"]`),
      ).toHaveCount(1)

      // a photo placed on pages 2–3 during the read, its longest task judged, then undone
      const placing = await placeAndUndo(page, tileId)
      // a read fast enough to end before this is no fault: the log says so
      note(
        testInfo,
        `${at} the read ${(await probeOf(page)).readEndAt === null ? 'still ran' : 'was over'} when the photo was placed and undone`,
      )

      // inputs all through the read
      await inputsUntilReadEnd(page, middle, t0, limits.readBox)
      p = await probeOf(page)
      const readEnd = p.readEndAt
      const end = readEnd ?? (await pageNow(page))
      const during = p.inputs.filter((e) => e.at > t0 && e.at <= end)
      const longest = longestIn(p, t0, end)
      const placeLongest = longestIn(p, placing.from, placing.to)
      const inputP95 = p95(during.map((e) => e.delay))
      const longTasks = p.tasks.filter((t) => t.start >= t0 && t.start <= end)
      note(
        testInfo,
        `${at} read ${ms(readEnd === null ? null : readEnd - t0)} ms`,
      )
      note(
        testInfo,
        `${at} longest task ${ms(longest)} ms (${String(longTasks.length)} tasks over 50 ms)`,
      )
      note(
        testInfo,
        `${at} input p95 ${ms(inputP95)} ms of ${String(during.length)} inputs (max ${ms(Math.max(0, ...during.map((e) => e.delay)))} ms, p50 ${ms(
          quantile(
            during.map((e) => e.delay),
            0.5,
          ),
        )} ms; by type p95/max: ${delaysByType(during)})`,
      )
      // the same inputs once the read is over, logged next to the read's
      await inputsAfterTheRead(page, testInfo, at, middle, readEnd)
      const loafRows = await page.evaluate(browserTakeLoafScripts)
      note(testInfo, `${at} place longest task ${ms(placeLongest)} ms`)
      note(
        testInfo,
        `${at} photos read ${String((await bookOf(page)).gallery.length)}; long frames' scripts ${topScripts(loafRows, t0, end)}`,
      )
      note(
        testInfo,
        `${at} during the read ${wheelDetail(p, loafRows, t0, end)}`,
      )
      note(
        testInfo,
        `${at} after the read ${wheelDetail(await probeOf(page), loafRows, end, Number.POSITIVE_INFINITY)}`,
      )
      expect(readEnd, 'the read is over within its time box').not.toBeNull()

      // every photo in the book, the 20 HEIC named not added (no silently dead tiles)
      const book = await bookOf(page)
      expect(book.gallery.length).toBe(BIG_FOLDER.photos)
      await expect(leftOutLink(page)).toHaveText(
        `${String(BIG_FOLDER.heic)} not added`,
      )
      await leftOutLink(page).click()
      const list = page.getByRole('dialog', { name: 'Files not added' })
      await expect(list).toContainText(
        `${String(BIG_FOLDER.heic)} files in Trip were not added`,
      )
      await expect(list).toContainText('IMG_90001.HEIC')
      await expect(list).toContainText('IMG_90020.HEIC')
      await expect(tray(page)).toBeVisible()

      expect(
        longest,
        'the longest task during the read, ms',
      ).toBeLessThanOrEqual(limits.longestTask)
      expect(
        inputP95,
        'input delay p95 during the read, ms',
      ).toBeLessThanOrEqual(limits.inputP95)
      expect(
        placeLongest,
        'the longest task of placing a photo, ms',
      ).toBeLessThanOrEqual(limits.place)
    })
  }
})
