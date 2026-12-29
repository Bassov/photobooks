import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  ensurePhotoFixtures,
  photoFixturePaths,
} from './fixtures/ensurePhotoFixtures'
import { fillMadeBook } from './fixtures/madeBook'
import { bookOf, tray } from './fixtures/polkaImport'
import {
  chooseFolder,
  folderWritten,
  saveAndOpen,
  settledWith,
  stageBook,
} from './fixtures/polkaPhotoPipeline'

// The photo tiers on Polka's table (e2e-photos-perf-polka), twins of `editor-hidpi-photos` (DPR 2 paints the 2560
// tier, DPR 1 the 1280 working preview, no blank frame and no flip-back once painted), `reload-real-size` (a 24 MP
// photo keeps its 6000 × 4000 after a reload, never the cached thumb's size: no low-res mark, the table on a tier)
// and `blob-url-revoke` (swaps, a reload and a reopen ask no revoked blob URL).

interface FrameWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __tierSamples?: { src: string; naturalWidth: number; tier: string | null }[]
}

const TABLE_IMAGE = '.pk-ontable [data-testid="spread-frame-image"]'

/** The first spread with at least `n` filled frames: its index and its filled frame ids, in order. */
async function filledSpread(page: Page, n: number) {
  const { spreads } = await bookOf(page)
  const index = spreads.findIndex(
    (s) => s.frames.filter((f) => f.assetId !== undefined).length >= n,
  )
  if (index < 0) throw new Error(`no spread with ${String(n)} photos`)
  return index
}

/** Spread `index` open on the table (Polka's own seam, as `polka-place-replace` opens one). */
async function openSpread(page: Page, index: number) {
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as FrameWindow).__polkaFrame !== undefined,
      ),
    )
    .toBe(true)
  await page.evaluate((i) => {
    ;(window as unknown as FrameWindow).__polkaFrame?.open(i)
  }, index)
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
}

/** The book of one 24 MP photo (6000 × 4000), made and its folder written. */
async function largeBook(page: Page) {
  await stageBook(
    page,
    [readFileSync(photoFixturePaths.largeJpeg)],
    [{ name: 'large.jpg', body: 0 }],
  )
  await chooseFolder(page)
  await settledWith(page, 1)
  await folderWritten(page, 1)
  // the new book starts empty: the tray's Fill empty frames lays it out
  await fillMadeBook(page, 1)
}

/** Record the table's photo on every frame from now on. */
const startSampler = (page: Page) =>
  page.evaluate((sel) => {
    const w = window as unknown as FrameWindow
    w.__tierSamples = []
    const tick = () => {
      const img = document.querySelector<HTMLImageElement>(sel)
      if (img !== null)
        w.__tierSamples?.push({
          src: img.getAttribute('src') ?? '',
          naturalWidth: img.naturalWidth,
          tier: img.dataset.tier ?? null,
        })
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }, TABLE_IMAGE)

const samples = (page: Page) =>
  page.evaluate(() => (window as unknown as FrameWindow).__tierSamples ?? [])

/** Long edges of the table's photo: decoded pixels vs on-screen CSS px. */
const edges = (page: Page) =>
  page.locator(TABLE_IMAGE).evaluate(async (el) => {
    const img = el as HTMLImageElement
    await img.decode()
    const box = img.getBoundingClientRect()
    return {
      natural: Math.max(img.naturalWidth, img.naturalHeight),
      css: Math.max(box.width, box.height),
    }
  })

/** The photo's decoded size as the session holds it (what the low-res rule and the tiers read). */
const sessionSize = (page: Page) =>
  page.evaluate(() => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => {
        sessionMeta: ReadonlyMap<
          string,
          { correctedWidth: number; correctedHeight: number }
        >
      }
    }
    return [...api.getBookStoreSnapshot().sessionMeta.values()].map((m) => [
      m.correctedWidth,
      m.correctedHeight,
    ])
  })

/** Carry the open spread's first filled frame's photo onto the second (Arrange's frame-to-frame drag): they swap. */
async function swapFirstTwo(page: Page) {
  const frames = page.locator(
    '.pk-ontable .spread-view [data-frame-id][data-asset-id]',
  )
  await expect(frames.nth(1)).toBeVisible({ timeout: 30_000 })
  const [a, b] = await frames.evaluateAll((els) =>
    els.slice(0, 2).map((el) => {
      const r = el.getBoundingClientRect()
      return {
        id: el.getAttribute('data-frame-id') ?? '',
        asset: el.getAttribute('data-asset-id') ?? '',
        x: r.x + r.width / 2,
        y: r.y + r.height / 2,
      }
    }),
  )
  if (a === undefined || b === undefined) throw new Error('no two frames')
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  await page.mouse.move(a.x + 6, a.y - 6, { steps: 2 })
  await page.mouse.move(b.x, b.y, { steps: 8 })
  await page.mouse.up()
  await expect
    .poll(() =>
      page
        .locator(`.pk-ontable .spread-view [data-frame-id="${a.id}"]`)
        .getAttribute('data-asset-id'),
    )
    .toBe(b.asset)
}

test.beforeAll(() => {
  ensurePhotoFixtures()
})

const VIEWPORT = { width: 1920, height: 1080 }

test.describe('HiDPI screen (DPR 2)', () => {
  test.use({ viewport: VIEWPORT, deviceScaleFactor: 2 })

  test('the table paints a 24 MP photo from the 2560 tier, at least 2× its CSS size, never blank once painted (editor-hidpi-photos)', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await largeBook(page)
    await startSampler(page)
    await openSpread(page, await filledSpread(page, 1))
    const image = page.locator(TABLE_IMAGE)
    await expect(image).toHaveAttribute('data-tier', '2560', {
      timeout: 60_000,
    })
    const e = await edges(page)
    // the frame is wider than 640 CSS px: DPR 1 would stay on 1280, so the tier is DPR 2's own
    expect(e.css).toBeGreaterThan(640)
    expect(e.natural).toBeGreaterThanOrEqual(
      Math.min(2560, Math.floor(2 * e.css)),
    )
    const all = await samples(page)
    const first = all.findIndex((s) => s.naturalWidth > 0)
    expect(first).toBeGreaterThanOrEqual(0)
    // once painted, no frame shows the photo without pixels
    expect(all.slice(first).filter((s) => s.naturalWidth === 0)).toEqual([])
    // each source in one run: at most thumb → 1280 → 2560, no flip-back
    const runs = all
      .map((s) => s.src)
      .filter((src, i, list) => i === 0 || list[i - 1] !== src)
    expect(new Set(runs).size).toBe(runs.length)
    expect(runs.length).toBeLessThanOrEqual(3)
  })
})

test.describe('normal screen (DPR 1)', () => {
  test.use({ viewport: VIEWPORT, deviceScaleFactor: 1 })

  test('the same photo stays on the 1280 working preview, never the 2560 (editor-hidpi-photos)', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await largeBook(page)
    await startSampler(page)
    await openSpread(page, await filledSpread(page, 1))
    await expect(page.locator(TABLE_IMAGE)).toHaveAttribute(
      'data-tier',
      '1280',
      { timeout: 60_000 },
    )
    const e = await edges(page)
    expect(e.natural).toBe(1280)
    expect(e.natural).toBeGreaterThanOrEqual(Math.floor(e.css))
    // the frame is wider than 640 CSS px: a DPR 2 screen takes the 2560 tier here
    expect(e.css).toBeGreaterThan(640)
    const tiers = new Set((await samples(page)).map((s) => s.tier))
    expect(tiers.has('2560')).toBe(false)
  })
})

test.describe('reload', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('a 24 MP photo keeps its 6000 × 4000 after a reload, not the cached thumb size: no low-res mark, the table on its tier (reload-real-size)', async ({
    page,
  }) => {
    test.setTimeout(240_000)
    await largeBook(page)
    const sharp = async () => {
      await expect.poll(() => sessionSize(page)).toEqual([[6000, 4000]])
      await openSpread(page, await filledSpread(page, 1))
      await expect(page.locator(TABLE_IMAGE)).toHaveAttribute(
        'data-tier',
        /^(1280|2560)$/,
        { timeout: 60_000 },
      )
      expect((await edges(page)).natural).toBeGreaterThanOrEqual(1280)
      // a 6000 px photo is never low-res; a size read off the 320 px thumb would be
      await expect(tray(page).locator('.pk-tray-qlink')).toHaveCount(0)
    }
    await sharp()
    await saveAndOpen(page, 1)
    await sharp()
  })

  test('swaps, a reload and a reopen ask no revoked blob URL (blob-url-revoke)', async ({
    page,
  }) => {
    test.setTimeout(180_000)
    const failed: string[] = []
    page.on('requestfailed', (request) => {
      if (request.url().startsWith('blob:'))
        failed.push(`${request.url()} ${request.failure()?.errorText ?? ''}`)
    })
    page.on('console', (message) => {
      if (
        message.type() === 'error' &&
        message.text().includes('ERR_FILE_NOT_FOUND')
      )
        failed.push(message.text())
    })
    const COUNT = 12
    const photo = readFileSync(photoFixturePaths.sampleOrient6)
    // one distinct byte per file, so identities differ
    const bodies = Array.from({ length: COUNT }, (_, i) =>
      Buffer.concat([photo, Buffer.from([i])]),
    )
    await stageBook(
      page,
      bodies,
      bodies.map((_, i) => ({
        name: `photo-${String(i).padStart(2, '0')}.jpg`,
        body: i,
      })),
    )
    await chooseFolder(page)
    await settledWith(page, COUNT)
    await folderWritten(page, COUNT)
    await fillMadeBook(page, COUNT)
    const index = await filledSpread(page, 2)

    await openSpread(page, index)
    for (let i = 0; i < 3; i += 1) await swapFirstTwo(page)
    await saveAndOpen(page, COUNT)
    await openSpread(page, index)
    await swapFirstTwo(page)
    // reopen: a fresh load of Polka opens the book again
    await saveAndOpen(page, COUNT, '/')
    await openSpread(page, index)
    await swapFirstTwo(page)
    // every picture's fetch settled (painted or failed) before the read
    await expect
      .poll(
        () =>
          page.evaluate(() =>
            Array.from(document.images).every((img) => img.complete),
          ),
        { timeout: 15_000 },
      )
      .toBe(true)
    expect(failed).toEqual([])
  })
})
