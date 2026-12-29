import { basename } from 'node:path'
import type { Page, TestInfo } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  ensurePhotoFixtures,
  photoFixturePaths,
} from './fixtures/ensurePhotoFixtures'
import { fillMadeBook } from './fixtures/madeBook'
import { makeBook, type FolderFile } from './fixtures/polkaImport'
import { standInPng } from './fixtures/samplePhotos'
import { PERF_BUDGETS } from './perf/budgets'
import {
  applyCpuThrottling,
  browserAssertNoLoaf,
  browserStartLoafScripts,
  browserTakeLoafScripts,
  clearPerfScenario,
  waitFrames,
} from './perf/perfFixture'

// image-derivatives on Polka (e2e-import-polka): the derivative pool (src/derivatives/pool.ts, test builds) in
// the Polka tree: deterministic output, served from the cache; a frame gesture on Polka's table while the pool
// encodes three 24 MP photos records no LoAF.

test.use({ viewport: { width: 1440, height: 900 } })

/** Fixture library: every decodable sample, served same-origin. */
const LIBRARY = [
  photoFixturePaths.samplePng,
  photoFixturePaths.transparentCornersPng,
  photoFixturePaths.sampleOrient6,
  photoFixturePaths.sampleOrient6Landscape,
  photoFixturePaths.sampleOrient1Landscape,
  photoFixturePaths.sampleLossyWebp,
  photoFixturePaths.sampleLosslessWebp,
  photoFixturePaths.largeJpeg,
]
const FIXTURE_ROUTE = '/__derivative-fixtures/'

interface BrowserResult {
  assetHash: string
  presetId: string
  cacheHit: boolean
  ms: number
  decodeMs?: number
  outputHash?: string
  byteLength?: number
  width?: number
  height?: number
  error?: string
}

/** `window.__photobooksDerivatives` (src/derivatives/pool.ts, test builds). */
interface DerivativesSeam {
  requestDerivatives: (
    requests: { assetHash: string; readSource: () => Promise<Blob> }[],
  ) => Promise<BrowserResult[]>
  getDerivative: (
    assetHash: string,
    presetId: string,
  ) => Promise<{ bytes: ArrayBuffer; mimeType: string } | undefined>
  forgetDerivatives: (assetHash: string) => Promise<void>
}

declare global {
  interface Window {
    __photobooksDerivatives?: DerivativesSeam
  }
}

/** The background run of the drag scenario, set when it settles. */
type DragWindow = Window & {
  __drv?: { done: number; results: BrowserResult[] }
}

async function serveLibrary(page: Page): Promise<void> {
  for (const path of LIBRARY) {
    await page.route(`**${FIXTURE_ROUTE}${basename(path)}`, (route) =>
      route.fulfill({ path }),
    )
  }
}

/** All presets for `names` (asset hash = file name), awaited in the page. */
function browserDerive(args: {
  route: string
  names: string[]
}): Promise<BrowserResult[]> {
  const api = window.__photobooksDerivatives
  if (api === undefined) throw new Error('__photobooksDerivatives missing')
  return api.requestDerivatives(
    args.names.map((name) => ({
      assetHash: name,
      readSource: async () => (await fetch(`${args.route}${name}`)).blob(),
    })),
  )
}

async function browserForget(names: string[]): Promise<void> {
  const api = window.__photobooksDerivatives
  if (api === undefined) throw new Error('__photobooksDerivatives missing')
  await Promise.all(names.map((name) => api.forgetDerivatives(name)))
}

/** `value`, or a failed run naming `what`. */
function need<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`)
  return value
}

const round = (ms: number) => Math.round(ms * 10) / 10

async function logBench(testInfo: TestInfo, name: string, value: unknown) {
  const body = JSON.stringify(value)
  console.log(`derivative-bench ${name}: ${body}`)
  await testInfo.attach(`derivative-bench-${name}`, {
    body,
    contentType: 'application/json',
  })
}

test.beforeAll(() => {
  ensurePhotoFixtures()
})

test('fixture library derivatives are deterministic and served from the cache in the Polka tree', async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000)
  await serveLibrary(page)
  await page.goto('/')
  await expect(page.locator('main.po-root')).toBeVisible()
  await page.waitForFunction(() => window.__photobooksDerivatives !== undefined)
  const names = LIBRARY.map((path) => basename(path))
  const args = { route: FIXTURE_ROUTE, names }
  await page.evaluate(browserForget, names)

  const first = await page.evaluate(browserDerive, args)
  await page.evaluate(browserForget, names)
  const second = await page.evaluate(browserDerive, args)
  const third = await page.evaluate(browserDerive, args)

  expect(first.filter((r) => r.error !== undefined)).toEqual([])
  expect(first).toHaveLength(names.length * 4)
  expect(first.every((r) => !r.cacheHit && r.outputHash !== undefined)).toBe(
    true,
  )
  // same input, same output hash, twice
  expect(second.map((r) => [r.assetHash, r.presetId, r.outputHash])).toEqual(
    first.map((r) => [r.assetHash, r.presetId, r.outputHash]),
  )
  expect(third.every((r) => r.cacheHit)).toBe(true)

  const size = (asset: string, preset: string) => {
    const hit = first.find(
      (r) => r.assetHash === asset && r.presetId === preset,
    )
    return [hit?.width, hit?.height]
  }
  expect(size('large-24mp.jpg', 'site-thumb')).toEqual([480, 320])
  expect(size('large-24mp.jpg', 'site-display')).toEqual([1600, 1067])
  expect(size('large-24mp.jpg', 'site-large')).toEqual([3200, 2133])
  // EXIF orientation 6 on raw 20×40 pixels: upright 40×20, never upscaled
  expect(size('sample-orient6-landscape.jpg', 'site-large')).toEqual([40, 20])

  const entry = await page.evaluate(async () => {
    const value = await window.__photobooksDerivatives?.getDerivative(
      'large-24mp.jpg',
      'site-large',
    )
    return { mimeType: value?.mimeType, byteLength: value?.bytes.byteLength }
  })
  expect(entry.mimeType).toBe('image/webp')
  expect(entry.byteLength ?? 0).toBeGreaterThan(0)
  await logBench(testInfo, 'polka-unthrottled', {
    presetMs: first.map((r) => round(r.ms)),
  })
})

/** The crop of the frame on page 1 (the fill's first photo). */
const pageOneCrop = (page: Page) =>
  page.evaluate(() => {
    const api = window.__photobooksProject as unknown as
      | {
          getBookStoreSnapshot: () => {
            book: {
              spreads: { frames: { assetId?: string; crop?: unknown }[] }[]
            }
          }
        }
      | undefined
    const frame = api
      ?.getBookStoreSnapshot()
      .book.spreads.flatMap((s) => s.frames)
      .find((f) => f.assetId !== undefined)
    return JSON.stringify(frame?.crop ?? null)
  })

test.describe('frame-budget gates', () => {
  test('polka: moving a photo in its frame while derivatives encode records zero LoAF', async ({
    page,
  }, testInfo) => {
    test.setTimeout(180_000)
    const names = ['drag-a.jpg', 'drag-b.jpg', 'drag-c.jpg']
    await page.route(`**${FIXTURE_ROUTE}drag-*.jpg`, (route) =>
      route.fulfill({ path: photoFixturePaths.largeJpeg }),
    )
    const files: FolderFile[] = ['#c0392b', '#2e86c1', '#28b463'].map(
      (ground, i) =>
        [`p${String(i + 1)}.png`, [...standInPng(1800, 1200, ground)]] as const,
    )
    await makeBook(page, files, [], '&perf=1')
    // a folder's book starts empty: the tray's fill puts a photo on page 1 to move
    await fillMadeBook(page, files.length)
    await page.waitForFunction(() => window.__photobooksPerf !== undefined)
    await page.evaluate(browserForget, names)

    const pageOne = page
      .getByRole('main', { name: 'Table' })
      .getByRole('group', { name: 'Page 1' })
    await page
      .getByRole('region', { name: 'Whole book' })
      .getByRole('group', { name: 'Page 1' })
      .click()
    await expect(pageOne).toBeVisible({ timeout: 15_000 })
    const box = need(await pageOne.boundingBox(), 'page 1 box')
    const cx = box.x + box.width / 2
    const cy = box.y + box.height / 2
    // the photo picked: a drag on it moves it in its frame
    await page.mouse.click(cx, cy)
    await expect(page.locator('.po-crop-ring')).toBeVisible()
    const cropBefore = await pageOneCrop(page)
    // a first gesture before the window (the first drag's own LoAF)
    await page.mouse.move(cx, cy)
    await page.mouse.down()
    await page.mouse.move(cx + 4, cy, { steps: 2 })
    await page.mouse.up()
    await applyCpuThrottling(page)

    await page.evaluate(browserStartLoafScripts)
    await clearPerfScenario(page)
    await page.evaluate(
      ({ route, names: assets }) => {
        const state = window as DragWindow
        const api = window.__photobooksDerivatives
        if (api === undefined)
          throw new Error('__photobooksDerivatives missing')
        void api
          .requestDerivatives(
            assets.map((name) => ({
              assetHash: name,
              readSource: async () => (await fetch(`${route}${name}`)).blob(),
            })),
          )
          .then((results) => {
            state.__drv = { done: performance.now(), results }
          })
      },
      { route: FIXTURE_ROUTE, names },
    )
    const dragStart = await page.evaluate(() => performance.now())
    await page.mouse.move(cx, cy)
    await page.mouse.down()
    const start = Date.now()
    let tick = 0
    while (Date.now() - start < 4_000) {
      tick += 1
      await page.mouse.move(
        cx + 30 + Math.sin(tick / 10) * box.width * 0.2,
        cy + Math.cos(tick / 10) * box.height * 0.1,
      )
      await waitFrames(page)
    }
    await page.mouse.up()
    const dragEnd = await page.evaluate(() => performance.now())
    await logBench(testInfo, 'polka-drag-loaf-scripts', {
      rows: await page.evaluate(browserTakeLoafScripts),
    })
    await page.evaluate(browserAssertNoLoaf, PERF_BUDGETS.loafEntriesMax)
    // the gesture moved the photo
    expect(await pageOneCrop(page)).not.toBe(cropBefore)

    await expect
      .poll(
        () => page.evaluate(() => (window as DragWindow).__drv !== undefined),
        { timeout: 120_000 },
      )
      .toBe(true)
    const { done, results } = await page.evaluate(() => {
      const drv = (window as DragWindow).__drv
      if (drv === undefined) throw new Error('derivatives not settled')
      return drv
    })
    expect(results.filter((r) => r.error !== undefined)).toEqual([])
    expect(results).toHaveLength(names.length * 4)
    // the encode overlapped the drag instead of finishing before it
    expect(done).toBeGreaterThan(dragStart)
    await logBench(testInfo, 'polka-drag-throttled', {
      dragMs: round(dragEnd - dragStart),
      encodeDoneAfterDragStartMs: round(done - dragStart),
    })
  })
})
