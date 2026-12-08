import { readFileSync } from 'node:fs'
import type { Locator } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { createBookViaLibrary } from './fixtures/createBookViaLibrary'
import { dragPlaceFirstFilmstripItem } from './fixtures/dropAssetOnFrame'
import {
  ensurePhotoFixtures,
  photoFixturePaths,
} from './fixtures/ensurePhotoFixtures'
import {
  installPhotoDirectoryPickerStub,
  queuePhotoDirectoryPicker,
  type StubPhotoFile,
} from './fixtures/photoDirectoryPicker'

// Two camera exports whose names agree on the first 48 characters: the part
// `mintAssetId` keeps, so the n-th new photo of each session gets the same
// `asset-<n>-<name>` id unless the counter outlives the book reopen.
const SHARED = 'Holiday_in_the_mountains_2026-12-01_day_one_card'
const fileA: StubPhotoFile = {
  name: `${SHARED}_A.png`,
  mime: 'image/png',
  base64: '',
}
const fileB: StubPhotoFile = {
  name: `${SHARED}_B.jpg`,
  mime: 'image/jpeg',
  base64: '',
}

/**
 * RGB at the centre of the picture `frame` paints (its image's decoded
 * pixels, so a dialog over the canvas does not hide a wrong photo); [] while
 * the frame has no loaded image.
 */
function centrePixel(frame: Locator): Promise<number[]> {
  return frame.evaluate(async (el) => {
    const img = el.querySelector('img')
    if (img === null || !img.complete || img.naturalWidth === 0) return []
    const bitmap = await createImageBitmap(img)
    const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext(
      '2d',
    )
    if (ctx === null) throw new Error('no 2d context')
    ctx.drawImage(bitmap, 0, 0)
    const x = Math.floor(bitmap.width / 2)
    const y = Math.floor(bitmap.height / 2)
    return [...ctx.getImageData(x, y, 1, 1).data.subarray(0, 3)]
  })
}

/** Largest per-channel gap between two RGB samples (∞ if one is missing). */
function rgbGap(p: readonly number[], q: readonly number[]): number {
  if (p.length !== 3 || q.length !== 3) return Number.POSITIVE_INFINITY
  return Math.max(...p.map((v, k) => Math.abs(v - (q[k] ?? 0))))
}

async function waitForSaveIdle(
  page: import('@playwright/test').Page,
): Promise<void> {
  await page.waitForFunction(
    () => {
      const snap = window.__photobooksProject?.getSnapshot() as
        { savePhase: string; dirty: boolean } | undefined
      return snap?.savePhase === 'idle' && !snap.dirty
    },
    undefined,
    { timeout: 20_000 },
  )
}

test('a photo found after reopening the book gets a fresh id; the placed frame keeps its photo', async ({
  page,
}) => {
  test.setTimeout(120_000)
  ensurePhotoFixtures({ includeLargeJpeg: false })
  const a = {
    ...fileA,
    base64: readFileSync(photoFixturePaths.samplePng).toString('base64'),
  }
  const b = {
    ...fileB,
    base64: readFileSync(photoFixturePaths.metaLake).toString('base64'),
  }
  expect(a.name.slice(0, 48)).toBe(b.name.slice(0, 48))
  await installPhotoDirectoryPickerStub(page)
  await page.goto('/?testLibrary=1')
  await expect(page.getByTestId('book-size')).toContainText(/· saved$/, {
    timeout: 15_000,
  })
  await createBookViaLibrary(page, 'Two cards')

  // Session 1: bind the folder with card A's photo and place it.
  await queuePhotoDirectoryPicker(page, [a])
  await page.getByTestId('film-add-folder').click()
  const items = page.getByTestId('filmstrip-item')
  await expect(items).toHaveCount(1, { timeout: 30_000 })
  await expect(page.getByTestId('filmstrip-thumb')).toBeVisible({
    timeout: 30_000,
  })
  const placed = await dragPlaceFirstFilmstripItem(page)
  const frame = page.locator(`.spread-frame[data-asset-id="${placed}"]`)
  await expect(frame).toHaveCount(1)
  const centre = () => centrePixel(frame)
  // Wait until the frame paints the photo (two equal reads of a loaded image).
  let before: number[] = []
  await expect
    .poll(
      async () => {
        const now = await centre()
        const gap = rgbGap(now, before)
        before = now
        return gap
      },
      { timeout: 30_000, intervals: [500] },
    )
    .toBe(0)
  // Card A is teal: green above blue (card B's blue is the other way round).
  expect(before[1] ?? 0).toBeGreaterThan(before[2] ?? 0)
  await waitForSaveIdle(page)

  // Card B's export is copied into the same folder.
  await page.evaluate((entry) => {
    const dir = (
      window as Window & {
        __pbLastPhotoDir?: { addFile?: (next: typeof entry) => void }
      }
    ).__pbLastPhotoDir
    if (dir?.addFile === undefined) {
      throw new Error('photo directory stub handle missing addFile')
    }
    dir.addFile(entry)
  }, b)

  // Session 2: work on another book, then reopen this one (a fresh load, as
  // after a reload); the folder rescan finds card B's photo.
  await createBookViaLibrary(page, 'Other book')
  await expect(items).toHaveCount(0)
  await page.getByTestId('go-library').click()
  await expect(page.getByTestId('library-screen')).toBeVisible({
    timeout: 15_000,
  })
  const tile = page
    .locator('[data-testid^="library-book-"]')
    .filter({ hasText: 'Two cards' })
    .first()
  const bookId = (await tile.getAttribute('data-testid'))?.replace(
    'library-book-',
    '',
  )
  expect(bookId).toBeTruthy()
  const opened = await page.evaluate(async (id) => {
    const api = window.__photobooksProject
    if (!api) throw new Error('missing api')
    return api.openBookFromLibrary(id)
  }, bookId ?? '')
  expect(opened.ok).toBe(true)
  await expect(page.getByTestId('editor-shell')).toBeVisible({
    timeout: 15_000,
  })

  // Both photos are in the filmstrip under distinct ids.
  await expect(items).toHaveCount(2, { timeout: 30_000 })
  const ids = await items.evaluateAll((nodes) =>
    nodes.map((n) => n.getAttribute('data-asset-id') ?? ''),
  )
  expect(new Set(ids).size).toBe(2)
  // The placed id still names card A's file, not card B's.
  await expect(
    page.locator(`[data-testid="filmstrip-item"][data-asset-id="${placed}"]`),
  ).toHaveAttribute('aria-label', a.name)

  // The placed frame still paints card A's teal photo, not card B's blue
  // one (60, 110, 150): tiers re-encode, so allow a small colour gap.
  await expect(frame).toHaveCount(1)
  await expect
    .poll(async () => rgbGap(await centre(), before), {
      timeout: 30_000,
      intervals: [500],
    })
    .toBeLessThanOrEqual(12)
})
