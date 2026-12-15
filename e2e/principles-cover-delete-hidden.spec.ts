import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { waitForFramePhotosReady } from './fixtures/framePhotosReady'
import { pixelsAt, type Point } from './fixtures/paintProbe'

// principles-cover-delete-hidden: frames selected on spread 2, then the Cover
// (or an Endpaper) row is clicked. Delete must not reach the frames of the
// spread that is no longer on screen. The cover / endpaper selection replaces
// the frame selection in one editor selection union (src/editor/editorSelection.ts,
// craft-selection-union #1095), so removeSelectedFrames finds no set.

/** Painter fixture spread 2 (`painter-spread-1`): a 4-grid with four photos. */
const SPREAD_ID = 'painter-spread-1'
const spread = (page: Page) =>
  page.locator(`[data-testid="spread-view"][data-spread-id="${SPREAD_ID}"]`)
const frames = (page: Page) => spread(page).getByTestId('spread-frame')
const pressed = (page: Page) =>
  page.locator('[data-testid="spread-frame"][aria-pressed="true"]')

async function assetIds(page: Page): Promise<(string | null)[]> {
  return frames(page).evaluateAll((els) =>
    els.map((el) => el.getAttribute('data-asset-id')),
  )
}

async function selectTwoFrames(page: Page): Promise<void> {
  await frames(page).nth(0).click()
  await frames(page)
    .nth(1)
    .click({ modifiers: ['Shift'] })
  await expect(pressed(page)).toHaveCount(2)
}

/** Centres of the first two frames (the selected ones), spread-relative. */
async function selectedCentres(page: Page): Promise<Point[]> {
  const s = await spread(page).boundingBox()
  if (s === null) throw new Error('spread not visible')
  const centres: Point[] = []
  for (const i of [0, 1]) {
    const f = await frames(page).nth(i).boundingBox()
    if (f === null) throw new Error('frame not visible')
    centres.push({
      x: f.x - s.x + f.width / 2,
      y: f.y - s.y + f.height / 2,
    })
  }
  return centres
}

/** Painted spread pixels where the two selected frames sit. */
interface SpreadPaint {
  at: Point[]
  rgba: number[][]
}

async function selectedPaint(page: Page): Promise<SpreadPaint> {
  // The photos swap from the preview to their tier: sample after it.
  await waitForFramePhotosReady(spread(page))
  const at = await selectedCentres(page)
  return { at, rgba: await pixelsAt(spread(page), at) }
}

/** Back to spread 2 from the list; its frames, photos and paint as before. */
async function expectSpreadIntact(
  page: Page,
  before: (string | null)[],
  paint: SpreadPaint,
): Promise<void> {
  await page.getByTestId(`spread-list-item-${SPREAD_ID}`).click()
  await expect(frames(page)).toHaveCount(4)
  expect(await assetIds(page)).toEqual(before)
  const after = await pixelsAt(spread(page), paint.at)
  after.forEach((rgba, i) => {
    rgba.forEach((v, k) => {
      expect(Math.abs(v - (paint.rgba[i]?.[k] ?? -99))).toBeLessThanOrEqual(8)
    })
  })
}

test.describe('Delete after leaving a frame selection for the cover', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/?fixture=painter')
    await expect(frames(page)).toHaveCount(4)
    await frames(page).first().scrollIntoViewIfNeeded()
  })

  test('Cover row then Delete: spread 2 keeps both selected frames; the cover keeps its photo', async ({
    page,
  }) => {
    const before = await assetIds(page)
    const paint = await selectedPaint(page)
    await selectTwoFrames(page)

    const cover = page.getByTestId('cover-list-item')
    await cover.click()
    await expect(cover).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('cover-sheet')).toBeVisible()
    // Soft: on a red run the Delete below still shows what it removes.
    await expect.soft(pressed(page)).toHaveCount(0)
    await page.keyboard.press('Delete')
    await page.keyboard.press('Backspace')

    // Delete acted on nothing: the cover stays selected with its photo.
    await expect(cover).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('cover-front')).toHaveAttribute(
      'data-photo-id',
      'painter-a',
    )
    await expectSpreadIntact(page, before, paint)
  })

  test('Endpaper row then Delete: spread 2 keeps both selected frames', async ({
    page,
  }) => {
    const before = await assetIds(page)
    const paint = await selectedPaint(page)
    await selectTwoFrames(page)

    const endpaper = page.getByTestId('endpaper-list-item-front')
    await endpaper.click()
    await expect(endpaper).toHaveAttribute('aria-pressed', 'true')
    // Soft: on a red run the Delete below still shows what it removes.
    await expect.soft(pressed(page)).toHaveCount(0)
    await page.keyboard.press('Delete')

    await expect(endpaper).toHaveAttribute('aria-pressed', 'true')
    await expectSpreadIntact(page, before, paint)
  })

  test('reverse path: Cover, then 2 frames on spread 2, Delete removes only those frames; the cover keeps its photo', async ({
    page,
  }) => {
    const before = await assetIds(page)
    const paint = await selectedPaint(page)
    await selectTwoFrames(page)
    const cover = page.getByTestId('cover-list-item')
    await cover.click()
    await expect(page.getByTestId('cover-sheet')).toBeVisible()

    await expectSpreadIntact(page, before, paint)
    await expect(cover).not.toHaveAttribute('aria-pressed', 'true')
    // The old set does not come back with the spread.
    await expect(pressed(page)).toHaveCount(0)
    await selectTwoFrames(page)
    await page.keyboard.press('Delete')

    await expect(frames(page)).toHaveCount(2)
    expect(await assetIds(page)).toEqual(before.slice(2))
    await cover.click()
    await expect(page.getByTestId('cover-front')).toHaveAttribute(
      'data-photo-id',
      'painter-a',
    )
  })
})
