import { expect } from '@playwright/test'

import { test } from './fixtures/coverage'
import { bookOf } from './fixtures/polkaImport'
import {
  expectPhotosFound,
  expectShelf,
  openShelfBook,
  openTestLibrary,
} from './fixtures/testLibrary'

/* `pnpm agent library mixed` (scripts/test-library.mjs): portrait, landscape, square, HEIC, PNG, a broken
   file and a photo with no date in one book. */

test.use({ viewport: { width: 1440, height: 900 } })

test('the test library "mixed" opens Polka on a book of 7 kinds of file, each one in the tray', async ({
  page,
}) => {
  test.setTimeout(90_000)
  const opened = await openTestLibrary(page, 'mixed')
  expect(opened.manifest.books).toEqual([
    { id: 'mixed', title: 'Mixed photos', photos: 7 },
  ])
  await expectShelf(page, opened)
  await openShelfBook(page, 'Mixed photos')
  await expectPhotosFound(page, 7)
  expect(Object.values((await bookOf(page)).names).sort()).toEqual([
    'broken.jpg',
    'landscape.jpg',
    'no-date.jpg',
    'phone.heic',
    'portrait.jpg',
    'screenshot.png',
    'square.jpg',
  ])
})
