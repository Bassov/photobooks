import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { dragPlaceFirstFilmstripItem } from './fixtures/dropAssetOnFrame'
import {
  ensurePhotoFixtures,
  photoFixturePaths,
} from './fixtures/ensurePhotoFixtures'
import { applyLayout } from './fixtures/layoutTiles'
import { openSessionEditor } from './fixtures/openSessionEditor'
import { pixelsAt, topAt, type Point } from './fixtures/paintProbe'
import {
  choosePhotoFolder,
  installPhotoDirectoryPickerStub,
} from './fixtures/photoDirectoryPicker'

// craft-selection-union: one editor selection. Book settings opened from the
// top bar replaces a frame selection (before, both stayed set and the spread
// kept painting the frame's handles under the Book settings inspector).

const filled = (page: Page) =>
  page.locator('[data-testid="spread-frame"][data-filled="true"]')

const context = (page: Page) => page.getByTestId('inspector-context')

async function box(locator: Locator) {
  const found = await locator.boundingBox()
  if (found === null) throw new Error('not laid out')
  return found
}

test.beforeAll(() => {
  ensurePhotoFixtures({ includeLargeJpeg: false })
})

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await installPhotoDirectoryPickerStub(page)
  await openSessionEditor(page)
  await page.bringToFront()
  await choosePhotoFolder(page, [photoFixturePaths.samplePng])
  await expect(page.getByTestId('filmstrip-thumb')).toHaveCount(1, {
    timeout: 30_000,
  })
  await applyLayout(page, 'Two portraits', { restorePanel: true })
  await dragPlaceFirstFilmstripItem(page, 0)
  await expect(page.getByTestId('spread-frame-image')).toHaveCount(1, {
    timeout: 30_000,
  })
  if (
    (await page.getByTestId('panel-r').getAttribute('data-open')) !== 'true'
  ) {
    await page.getByTestId('toggle-r').click()
  }
})

test('Book settings from the top bar drops the frame selection (no handles painted)', async ({
  page,
}) => {
  const frame = filled(page)
  await frame.click()
  await expect(context(page)).toHaveText('Photo')
  const handle = frame.locator('[data-testid="sel-handle"][data-handle="se"]')
  await expect(handle).toBeVisible()
  const spread = page.getByTestId('spread-view').first()
  const [h, s] = await Promise.all([box(handle), box(spread)])
  // The handle centre in the spread's coordinates (hit stack), and every
  // pixel of the handle box (paint), probed before and after.
  const inSpread: Point = {
    x: h.x + h.width / 2 - s.x,
    y: h.y + h.height / 2 - s.y,
  }
  const handlePixels: Point[] = Array.from(
    { length: Math.ceil(h.width) * Math.ceil(h.height) },
    (_, i) => ({
      x: h.x - s.x + (i % Math.ceil(h.width)),
      y: h.y - s.y + Math.floor(i / Math.ceil(h.width)),
    }),
  )
  const selected = await pixelsAt(spread, handlePixels)
  // The guides layer hit-tests above; the handle is in the stack below it.
  expect((await topAt(spread, inSpread)).flat()).toContain('sel-handle')

  await page.getByRole('button', { name: 'Book settings', exact: true }).click()

  await expect(context(page)).toHaveText('Book settings')
  await expect(page.getByTestId('book-settings')).toBeVisible()
  await expect(frame).not.toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('sel-handle')).toHaveCount(0)
  // Paint: nothing of a handle in the hit stack, and the handle box repainted.
  const stack = await topAt(spread, inSpread)
  expect(stack.flat()).not.toContain('sel-handle')
  expect(await pixelsAt(spread, handlePixels)).not.toEqual(selected)

  // A frame pick leaves Book settings again (the last pick wins).
  await frame.click()
  await expect(context(page)).toHaveText('Photo')
  await expect(page.getByTestId('book-settings')).toHaveCount(0)
  await expect(frame.getByTestId('sel-handle')).toHaveCount(8)
})

// craft-selection-union-b: crop mode is part of the selection. Book settings
// opened from the keyboard (no pointerdown ends the crop gesture) used to
// leave the crop chrome painted under the Book settings inspector, and the
// crop came back when Book settings closed.
test('Book settings from the keyboard ends crop mode (no crop chip painted)', async ({
  page,
}) => {
  const frame = filled(page)
  await frame.dblclick()
  await expect(frame).toHaveAttribute('data-crop-active', 'true')
  const tag = page.getByTestId('crop-overlay-tag')
  await expect(tag).toBeVisible()
  const spread = page.getByTestId('spread-view').first()
  const [t, s] = await Promise.all([box(tag), box(spread)])
  const inSpread: Point = {
    x: t.x + t.width / 2 - s.x,
    y: t.y + t.height / 2 - s.y,
  }
  const tagPixels: Point[] = Array.from({ length: 9 }, (_, i) => ({
    x: t.x - s.x + ((i % 3) + 1) * (t.width / 4),
    y: t.y - s.y + (Math.floor(i / 3) + 1) * (t.height / 4),
  }))
  const cropping = await pixelsAt(spread, tagPixels)
  expect((await topAt(spread, inSpread)).flat()).toContain('crop-overlay-tag')

  const settings = page.getByRole('button', {
    name: 'Book settings',
    exact: true,
  })
  await settings.focus()
  await page.keyboard.press('Enter')

  await expect(context(page)).toHaveText('Book settings')
  await expect(frame).not.toHaveAttribute('data-crop-active', 'true')
  await expect(tag).toHaveCount(0)
  // Paint: the chip is out of the hit stack and its pixels repainted.
  expect((await topAt(spread, inSpread)).flat()).not.toContain(
    'crop-overlay-tag',
  )
  expect(await pixelsAt(spread, tagPixels)).not.toEqual(cropping)

  // Closing Book settings does not bring the crop back.
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('book-settings')).toHaveCount(0)
  await expect(frame).not.toHaveAttribute('data-crop-active', 'true')
  await expect(tag).toHaveCount(0)
})
