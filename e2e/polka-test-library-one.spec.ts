import { expect } from '@playwright/test'

import { test } from './fixtures/coverage'
import { decodedTiles, placedIds } from './fixtures/polkaImport'
import {
  expectPhotosFound,
  expectShelf,
  openShelfBook,
  openTestLibrary,
} from './fixtures/testLibrary'

/* `pnpm agent library one` (scripts/test-library.mjs): a finished book, every photo on a page. */

test.use({ viewport: { width: 1440, height: 900 } })

test('the test library "one" opens Polka on one finished book of 24 photos, all found and all placed', async ({
  page,
}) => {
  test.setTimeout(90_000)
  const opened = await openTestLibrary(page, 'one')
  expect(opened.manifest.books).toEqual([
    { id: 'finished-book', title: 'Summer by the harbour', photos: 24 },
  ])
  await expectShelf(page, opened)
  await openShelfBook(page, 'Summer by the harbour')
  await expectPhotosFound(page, 24)
  expect(await placedIds(page)).toHaveLength(24)
  // the photos are read from their folder: every tray thumb has pixels
  await expect
    .poll(async () => (await decodedTiles(page)).gray, { timeout: 30_000 })
    .toBe(0)
})
