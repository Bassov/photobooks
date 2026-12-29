import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { fillMadeBook } from './fixtures/madeBook'
import {
  bookOf,
  folder,
  makeBook,
  placedIds,
  settled,
  tiles,
} from './fixtures/polkaImport'
import { pixelsAt } from './fixtures/paintProbe'
import { standInPng } from './fixtures/samplePhotos'

// photo-id-reopen-rescan on Polka (e2e-import-polka): two camera exports whose names agree on the first 48
// characters (the part `mintAssetId` keeps), so the n-th new photo of each session would get the same
// `asset-<n>-<name>` id unless the counter outlives the book reopen. A photo found by the folder check after the
// book is opened again gets a fresh id; the placed frame keeps its photo.

test.use({ viewport: { width: 1440, height: 900 } })

const SHARED = 'Holiday_in_the_mountains_2026-12-01_day_one_card'
const A = `${SHARED}_A.png`
const B = `${SHARED}_B.png`
/** Card A teal (green over blue), card B blue (blue over green). */
const TEAL = '#16a085'
const BLUE = '#2e86c1'

/** Page 1 on the table. */
const pageOne = (page: Page) =>
  page
    .getByRole('main', { name: 'Table' })
    .getByRole('group', { name: 'Page 1' })

/** RGB painted at the centre of page 1 (its one photo, `One per page`): the paint, from a clipped screenshot. */
async function framePixel(page: Page): Promise<number[]> {
  const box = await pageOne(page).boundingBox()
  if (box === null) return []
  const [px] = await pixelsAt(pageOne(page), [
    { x: box.width / 2, y: box.height / 2 },
  ])
  return (px ?? []).slice(0, 3)
}

/** Page 1 (the making's one photo) opened from the whole book onto the table. */
async function openPageOne(page: Page) {
  const cell = page
    .getByRole('region', { name: 'Whole book' })
    .getByRole('group', { name: 'Page 1' })
  if ((await cell.count()) > 0) await cell.click()
  await expect(pageOne(page)).toBeVisible({ timeout: 15_000 })
}

/** Largest per-channel gap between two RGB samples (∞ if one is missing). */
function rgbGap(p: readonly number[], q: readonly number[]): number {
  if (p.length !== 3 || q.length !== 3) return Number.POSITIVE_INFINITY
  return Math.max(...p.map((v, k) => Math.abs(v - (q[k] ?? 0))))
}

test('a photo found after reopening the book gets a fresh id; the placed frame keeps its photo', async ({
  page,
}) => {
  test.setTimeout(120_000)
  expect(A.slice(0, 48)).toBe(B.slice(0, 48))
  // session 1: the book from the folder holding card A's photo, placed by the tray's fill
  await makeBook(page, [[A, [...standInPng(1200, 800, TEAL)]]])
  await fillMadeBook(page, 1)
  const first = await bookOf(page)
  await openPageOne(page)
  const [placed] = await placedIds(page)
  expect(placed).toBeDefined()
  expect(first.names[placed ?? '']).toBe(A)
  // the frame paints the photo: two equal reads of a decoded image
  let before: number[] = []
  await expect
    .poll(
      async () => {
        const now = await framePixel(page)
        const gap = rgbGap(now, before)
        before = now
        return gap
      },
      { timeout: 30_000, intervals: [500] },
    )
    .toBe(0)
  expect(before[1] ?? 0).toBeGreaterThan(before[2] ?? 0)
  await page.keyboard.press('Control+s')

  // card B's export is copied into the same folder
  await folder(page, 'Trip', [[B, [...standInPng(1200, 800, BLUE)]]])

  // session 2: another book, then this one opened again; the folder check finds card B's photo
  await page.evaluate(async () => {
    const api = window.__photobooksProject
    if (!api) throw new Error('no test api')
    const other = await api.createBookInLibrary('Other book', {
      trim: { widthMm: 148, heightMm: 210 },
    })
    if (!other.ok) throw new Error(other.code)
  })
  await expect.poll(async () => (await bookOf(page)).id).not.toBe(first.id)
  const opened = await page.evaluate(async (id) => {
    const api = window.__photobooksProject
    if (!api) throw new Error('no test api')
    return (await api.openBookFromLibrary(id)).ok
  }, first.id)
  expect(opened).toBe(true)
  await settled(page)
  await openPageOne(page)

  // both photos in the tray under distinct ids
  await expect(tiles(page)).toHaveCount(2, { timeout: 30_000 })
  const ids = await tiles(page).evaluateAll((els) =>
    els.map((el) => el.getAttribute('data-photo') ?? ''),
  )
  expect(new Set(ids).size).toBe(2)
  const again = await bookOf(page)
  expect(Object.values(again.names).sort()).toEqual([A, B])
  // the placed id still names card A's file, not card B's
  expect(await placedIds(page)).toEqual([placed])
  expect(again.names[placed ?? '']).toBe(A)
  // the placed frame still paints card A's teal, not card B's blue (tiers re-encode: a small gap)
  await expect
    .poll(async () => rgbGap(await framePixel(page), before), {
      timeout: 30_000,
      intervals: [500],
    })
    .toBeLessThanOrEqual(12)
})
