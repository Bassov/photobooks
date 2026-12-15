import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import {
  assertDocumentFitsViewport,
  assertNamedScrollport,
} from './fixtures/assertDocumentFitsViewport'
import { createBookViaLibrary } from './fixtures/createBookViaLibrary'
import { expect, test } from './fixtures/coverage'
import {
  ensurePhotoFixtures,
  photoFixturePaths,
} from './fixtures/ensurePhotoFixtures'
import { browserFlingAndProbe, FLING_STEP_PX } from './fixtures/filmstripFling'
import {
  applyCpuThrottling,
  browserBeginLoafScenarioWindow,
  browserStartLoafScripts,
  browserTakeLoafScripts,
} from './perf/perfFixture'
import { assertFlingLoafBudget } from './perf/flingLoafGate'

const COUNT = 400

/**
 * `COUNT` copies of the 3×2 sample PNG in a real OPFS directory as the photo
 * folder: unlike the picker double, its handle survives IDB structured
 * clone, so reload restores folder access. (A 1×1 image never counts as
 * known dims, so each hydrate would re-derive its aspect.)
 */
async function pickOpfsPhotoFolder(page: Page): Promise<void> {
  ensurePhotoFixtures()
  const base64 = readFileSync(photoFixturePaths.samplePng).toString('base64')
  await page.evaluate(
    async ({ count, base64 }) => {
      const root = await navigator.storage.getDirectory()
      const dir = await root.getDirectoryHandle('bulk-hydrate-photos', {
        create: true,
      })
      const binary = atob(base64)
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i)
      }
      for (let i = 0; i < count; i += 1) {
        const name = `bulk-${String(i).padStart(4, '0')}.png`
        const handle = await dir.getFileHandle(name, { create: true })
        const writable = await handle.createWritable()
        await writable.write(bytes)
        await writable.close()
      }
      Object.defineProperty(window, 'showDirectoryPicker', {
        configurable: true,
        value: () => Promise.resolve(dir),
      })
    },
    { count: COUNT, base64 },
  )
  await page.getByTestId('film-add-folder').click()
}

function thumbStats(page: Page) {
  return page.evaluate(() => {
    const api = window.__photobooksThumbs
    if (!api) {
      throw new Error('window.__photobooksThumbs is not available')
    }
    const { entries, pending } = api.getThumbCacheStatsForTests()
    const { state, missed } = api.getThumbBulkHydrateStatsForTests()
    return { entries, pending, state, missed }
  })
}

/** New library book, import `COUNT` photos, every thumb cached, then save. */
async function saveBookWithCachedThumbs(page: Page): Promise<void> {
  page.once('dialog', (dialog) => {
    void dialog.accept('Bulk hydrate')
  })
  await createBookViaLibrary(page)
  await pickOpfsPhotoFolder(page)
  await expect(page.getByTestId('filmstrip')).toHaveAttribute(
    'data-gallery-count',
    String(COUNT),
    { timeout: 240_000 },
  )
  await expect(page.getByTestId('import-progress')).toBeHidden({
    timeout: 120_000,
  })
  await expect
    .poll(async () => (await thumbStats(page)).entries, { timeout: 120_000 })
    .toBe(COUNT)
  // Save awaits the DerivedCache puts, so reload finds every thumb.
  await page.keyboard.press('Control+s')
  await expect(page.getByTestId('editor-status')).toHaveText('Book saved', {
    timeout: 60_000,
  })
}

/** Reload, or open `url` (same tab, same storage), until the book is back. */
async function reloadUntilRestored(page: Page, url?: string): Promise<void> {
  if (url === undefined) {
    await page.reload()
  } else {
    await page.goto(url)
  }
  await expect(page.getByTestId('editor-status')).toHaveText('Book restored', {
    timeout: 60_000,
  })
  await expect(page.getByTestId('filmstrip')).toHaveAttribute(
    'data-gallery-count',
    String(COUNT),
    { timeout: 60_000 },
  )
}

test('reload hydrates every cached thumb; a fling shows no placeholder', async ({
  page,
}) => {
  test.setTimeout(300_000)
  await page.goto('/?testLibrary=1')
  await expect(page.getByTestId('book-size')).toContainText(/· saved$/, {
    timeout: 15_000,
  })
  await saveBookWithCachedThumbs(page)

  await reloadUntilRestored(page)
  // Hydrate-done seam: no tile was scrolled into view, yet all are hot.
  await expect
    .poll(() => thumbStats(page), { timeout: 60_000 })
    .toEqual({ entries: COUNT, pending: 0, state: 'done', missed: 0 })

  const probe = await page.evaluate(browserFlingAndProbe, FLING_STEP_PX)
  console.log(`thumb-bulk-hydrate probe: ${JSON.stringify(probe)}`)
  expect(probe.frames).toBeGreaterThan(100)
  expect(probe.placeholderFrames).toBe(0)
  expect(probe.maxPlaceholders).toBe(0)
  // The fling ends at the far end; the scrollport nudge needs room to move.
  await page.getByTestId('filmstrip-scroll').evaluate((node) => {
    node.scrollLeft = 0
  })
  await assertDocumentFitsViewport(page)
  await assertNamedScrollport(page, 'filmstrip-scroll')
})

test.describe('frame-budget gates', () => {
  test('reload then immediate filmstrip scroll while hydrate runs stays at 0 LoAF', async ({
    page,
  }) => {
    test.setTimeout(300_000)
    await page.goto('/?testLibrary=1&perf=1')
    await page.waitForFunction(() => window.__photobooksPerf !== undefined)
    await applyCpuThrottling(page)
    await expect(page.getByTestId('book-size')).toContainText(/· saved$/, {
      timeout: 15_000,
    })
    await saveBookWithCachedThumbs(page)

    // Reload with the restore pass held until the filmstrip is on screen.
    await reloadUntilRestored(page, '/?testLibrary=1&perf=1&holdBulkHydrate=1')
    // Same rate again in case the reload dropped the emulation.
    await applyCpuThrottling(page)
    // The pass was held at boot: on CI it used to finish while the lazy
    // editor chunk loaded, before the strip could scroll (#1221).
    expect((await thumbStats(page)).state).toBe('idle')
    await page.evaluate(() => {
      window.__photobooksThumbs?.releaseThumbBulkHydrateForTests()
    })
    await expect
      .poll(async () => (await thumbStats(page)).state, {
        intervals: [16],
        timeout: 30_000,
      })
      .toBe('running')
    await page.evaluate(browserBeginLoafScenarioWindow)
    await page.evaluate(browserStartLoafScripts)
    const probe = await page.evaluate(browserFlingAndProbe, FLING_STEP_PX)
    console.log(`thumb-bulk-hydrate perf probe: ${JSON.stringify(probe)}`)
    const loaf = await page.evaluate(
      () => window.__photobooksPerf?.getLoafEntries().length ?? -1,
    )
    console.log(`thumb-bulk-hydrate perf loaf: ${String(loaf)}`)
    const attribution = await page.evaluate(browserTakeLoafScripts)
    console.log(
      `thumb-bulk-hydrate perf loaf scripts: ${JSON.stringify(attribution)}`,
    )
    await assertFlingLoafBudget(page)
    // The pass still finishes after the scroll.
    await expect
      .poll(() => thumbStats(page), { timeout: 60_000 })
      .toMatchObject({ entries: COUNT, state: 'done' })
  })
})
