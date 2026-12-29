import { expect } from '@playwright/test'

import { test } from './fixtures/coverage'
import {
  expectPhotosFound,
  expectShelf,
  openShelfBook,
  openTestLibrary,
} from './fixtures/testLibrary'

/* `pnpm agent library portraits` (scripts/test-library.mjs): one book of 60 portrait photos. */

test.use({ viewport: { width: 1440, height: 900 } })

test('the test library "portraits" opens Polka on a book of 60 portrait photos, all found', async ({
  page,
}) => {
  test.setTimeout(90_000)
  const opened = await openTestLibrary(page, 'portraits')
  expect(opened.manifest.books).toEqual([
    { id: 'portraits', title: 'Portraits', photos: 60 },
  ])
  await expectShelf(page, opened)
  await openShelfBook(page, 'Portraits')
  await expectPhotosFound(page, 60)
  // every photo of the book is taller than wide
  const sizes = await page.evaluate(() => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => {
        book: {
          assets: Record<string, { widthPx?: number; heightPx?: number }>
        }
      }
    }
    return Object.values(api.getBookStoreSnapshot().book.assets)
  })
  expect(sizes).toHaveLength(60)
  expect(sizes.every((s) => (s.heightPx ?? 0) > (s.widthPx ?? 0))).toBe(true)
})
