import { expect } from '@playwright/test'

import { test } from './fixtures/coverage'
import { bookOf } from './fixtures/polkaImport'
import {
  expectShelf,
  openShelfBook,
  openTestLibrary,
} from './fixtures/testLibrary'

/* `pnpm agent library old` (scripts/test-library.mjs): the books of e2e/fixtures/old-libraries in one folder.
   Their photo folders are not there: what the old books show is pinned by polka-old-library.spec.ts. */

test.use({ viewport: { width: 1440, height: 900 } })

test('the test library "old" opens Polka on the 4 books of the old formats, each with its tray', async ({
  page,
}) => {
  test.setTimeout(90_000)
  const opened = await openTestLibrary(page, 'old')
  const { books } = opened.manifest
  expect(books.map((b) => b.title).sort()).toEqual([
    '',
    'Garden',
    'Mountains',
    'Summer by the sea',
  ])
  await expectShelf(page, opened)
  const mountains = books.find((b) => b.title === 'Mountains')
  await openShelfBook(page, 'Mountains')
  expect((await bookOf(page)).gallery).toHaveLength(mountains?.photos ?? -1)
})
