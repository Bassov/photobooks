import { test } from 'vitest'

import { serializeBook } from '../core'
import { largeBook } from '../core/testing/fixtures'
import { smallBookJson } from './photoList'
import { bigTrayBook } from './photoList.test-helpers'

const book = largeBook(40, 1000)
const SERIALIZE_BUDGET_MS = 50

test('serializeBook on 1000-asset book', async ({ bench }) => {
  const t0 = performance.now()
  serializeBook(book)
  const serializeMs = performance.now() - t0
  if (serializeMs > SERIALIZE_BUDGET_MS) {
    throw new Error(
      `serializeBook ${String(serializeMs)}ms > ${String(SERIALIZE_BUDGET_MS)}ms`,
    )
  }

  await bench('serializeBook 1000 assets', () => {
    serializeBook(book)
  }).run()
})

/*
 * A page edit of a book with 8,333 tray photos (120 on pages): before,
 * the save wrote the whole book (`serializeBook`, about 2.6 MB); after
 * (photo-list-write), it writes the small `book.json` and leaves
 * `photos.json` alone while the tray is the same.
 */
const big = bigTrayBook(8333, 120)
const PAGE_EDIT_BYTES = 100_000

test('a page edit save at 8,333 photos: whole book before, small book.json after', async ({
  bench,
}) => {
  const small = JSON.stringify(smallBookJson(big)).length
  if (small >= PAGE_EDIT_BYTES) {
    throw new Error(
      `small book.json ${String(small)} B >= ${String(PAGE_EDIT_BYTES)} B`,
    )
  }

  await bench('before: whole book.json, 8,333 photos', () => {
    JSON.stringify(serializeBook(big))
  }).run()
  await bench('after: small book.json, 8,333 photos', () => {
    JSON.stringify(smallBookJson(big))
  }).run()
})
