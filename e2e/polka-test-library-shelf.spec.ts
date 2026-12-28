import { expect } from '@playwright/test'

import { test } from './fixtures/coverage'
import {
  expectPhotosFound,
  expectShelf,
  openShelfBook,
  openTestLibrary,
} from './fixtures/testLibrary'

/* `pnpm agent library shelf` (scripts/test-library.mjs): 100 books of 4 photos each. */

test.use({ viewport: { width: 1440, height: 900 } })

test('the test library "shelf" opens Polka on 100 books; the last one has its 4 photos found', async ({
  page,
}) => {
  test.setTimeout(120_000)
  const opened = await openTestLibrary(page, 'shelf')
  const { books } = opened.manifest
  expect(books).toHaveLength(100)
  expect(new Set(books.map((b) => b.title)).size).toBe(100)
  expect(books.every((b) => b.photos === 4)).toBe(true)
  await expectShelf(page, opened)
  await openShelfBook(page, books.at(-1)?.title ?? '')
  await expectPhotosFound(page, 4)
})
