import { expect } from '@playwright/test'

import { test } from './fixtures/coverage'
import {
  expectPhotosFound,
  expectShelf,
  openShelfBook,
  openTestLibrary,
} from './fixtures/testLibrary'

/* `pnpm agent library folder` (scripts/test-library.mjs): one book whose folder holds 5000 photos. */

test.use({ viewport: { width: 1440, height: 900 } })

test('the test library "folder" opens Polka on a book of 5000 photos, every one found in its folder', async ({
  page,
}) => {
  test.setTimeout(240_000)
  const opened = await openTestLibrary(page, 'folder')
  expect(opened.manifest.books).toEqual([
    { id: 'big-folder', title: 'Five thousand photos', photos: 5000 },
  ])
  await expectShelf(page, opened)
  await openShelfBook(page, 'Five thousand photos')
  await expectPhotosFound(page, 5000)
})
