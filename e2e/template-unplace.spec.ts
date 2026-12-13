import { expect, test } from './fixtures/coverage'
import { assertDocumentFitsViewport } from './fixtures/assertDocumentFitsViewport'
import {
  ensurePhotoFixtures,
  photoFixturePaths,
} from './fixtures/ensurePhotoFixtures'
import {
  choosePhotoFolder,
  installPhotoDirectoryPickerStub,
} from './fixtures/photoDirectoryPicker'
import {
  dragPlaceFirstFilmstripItem,
  dropAssetOnFrame,
} from './fixtures/dropAssetOnFrame'
import { applyContactSheet, applyLayout } from './fixtures/layoutTiles'
import { openSessionEditor } from './fixtures/openSessionEditor'

test.beforeAll(() => {
  ensurePhotoFixtures({ includeLargeJpeg: false })
})

test.beforeEach(async ({ page }) => {
  await installPhotoDirectoryPickerStub(page)
})

test('empty gallery template change leaves status empty and shows no Placed badge', async ({
  page,
}) => {
  await openSessionEditor(page)

  // A new library book: the only status is the create announcement, and the
  // template change adds no unplace one (autosave may report the save).
  const status = page.getByTestId('editor-status')
  await expect(page.getByTestId('filmstrip-placed')).toHaveCount(0)
  await expect(status).toHaveText('Book created')
  await applyLayout(page, 'Hero + grid')

  await expect(page.getByTestId('filmstrip-placed')).toHaveCount(0)
  await expect(status).toHaveText(/^Book (created|saved)$/)
  await assertDocumentFitsViewport(page)
})

test.describe('template change with photos', () => {
  test('a smaller template unplaces overflow photos and announces the count', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await openSessionEditor(page)
    await page.bringToFront()
    await choosePhotoFolder(page, [
      photoFixturePaths.samplePng,
      photoFixturePaths.sampleOrient6,
    ])
    await expect(page.getByTestId('filmstrip-thumb')).toHaveCount(2, {
      timeout: 30_000,
    })

    await applyContactSheet(page, 2, 2)
    const active = page.getByTestId('spread-view').first()
    await dragPlaceFirstFilmstripItem(page, 0)
    await expect(page.getByTestId('spread-frame-image')).toHaveCount(1, {
      timeout: 30_000,
    })

    const second = page.getByTestId('filmstrip-item').nth(1)
    const secondId = await second.getAttribute('data-asset-id')
    expect(secondId).toBeTruthy()
    await dropAssetOnFrame(
      page,
      String(secondId),
      active.getByRole('button', { name: 'Place photo', exact: true }).first(),
    )
    await expect(page.getByTestId('filmstrip-placed')).toHaveCount(2, {
      timeout: 30_000,
    })

    await applyLayout(page, 'One per page')

    await expect(page.getByTestId('filmstrip-item')).toHaveCount(2)
    await expect(page.getByTestId('filmstrip-placed')).toHaveCount(1)
    await expect(page.getByTestId('editor-status')).toHaveText(
      '1 photo was unplaced from the spread',
    )
    await assertDocumentFitsViewport(page)
  })

  test('a template change that drops nothing keeps an earlier status', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await openSessionEditor(page)
    await page.bringToFront()
    await choosePhotoFolder(page, [photoFixturePaths.samplePng])
    await expect(page.getByTestId('filmstrip-thumb')).toHaveCount(1, {
      timeout: 30_000,
    })

    await dragPlaceFirstFilmstripItem(page)
    await expect(page.getByTestId('spread-frame-image')).toHaveCount(1, {
      timeout: 30_000,
    })

    await page.getByRole('grid', { name: 'Book gallery' }).focus()
    await page.keyboard.press('Escape')
    await page
      .getByRole('button', { name: 'Select photo to move' })
      .first()
      .focus()
    await page.keyboard.press('Enter')
    await page.getByRole('button', { name: 'Unplace', exact: true }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('editor-status')).toHaveText('Photo unplaced')
    await expect(page.getByTestId('filmstrip-placed')).toHaveCount(0)

    await applyLayout(page, 'Full bleed')

    await expect(page.getByTestId('editor-status')).toHaveText('Photo unplaced')
    await expect(page.getByTestId('filmstrip-placed')).toHaveCount(0)
    await assertDocumentFitsViewport(page)
  })
})
