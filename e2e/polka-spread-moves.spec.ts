import { expect, test } from './fixtures/coverage'
import {
  inArrange,
  inWholeBook,
  openBook,
  readBook,
  spreadAt,
  spreadCells,
  takeLayout,
} from './fixtures/polkaAudit'

// e2e-old-audit: the old `spread-reorder` (a moved spread carries its photos; Undo restores the order; a template
// switch keeps the photos in order and unplaces the extras) and `template-unplace` on Polka, read in the book.
// `polka-whole-book` B4 and `polka-whole-book-carry` check the order of the ids; `polka-layouts-bar` Y5 the count.

test('Alt ↓ in the whole book: pages 2–3 move after 4–5 with their frames and photos; Ctrl Z puts the book back, Ctrl Shift Z moves it again', async ({
  page,
}) => {
  await openBook(page)
  await inWholeBook(page)
  const before = await readBook(page)
  const [first, two, four, ...rest] = before.spreads
  await spreadCells(page).nth(1).focus()
  await page.keyboard.press('Alt+ArrowDown')
  const moved = [first, four, two, ...rest]
  await expect.poll(async () => (await readBook(page)).spreads).toEqual(moved)
  // the photos went with their spread, nothing else changed
  expect((await readBook(page)).gallery).toEqual(before.gallery)

  await page.keyboard.press('Control+z')
  await expect.poll(() => readBook(page)).toEqual(before)
  await page.keyboard.press('Control+Shift+z')
  await expect.poll(async () => (await readBook(page)).spreads).toEqual(moved)
})

test('a layout of two frames on a spread of three photos: the first two stay in order, the third goes back to the tray; Ctrl Z restores the spread', async ({
  page,
}) => {
  const id = await openBook(page)
  await inArrange(page, 1)
  const before = await spreadAt(page, 1)
  await takeLayout(page, id, 'one-per-page')
  await expect.poll(async () => (await spreadAt(page, 1)).frames.length).toBe(2)
  const after = await spreadAt(page, 1)
  expect(after.frames.map((f) => f.assetId)).toEqual(['e2e-a', 'e2e-b'])
  const book = await readBook(page)
  // the third photo is unplaced, still the book's
  expect(book.gallery).toContain('e2e-c')
  expect(
    book.spreads.some((s) => s.frames.some((f) => f.assetId === 'e2e-c')),
  ).toBe(false)
  await expect(
    page.getByRole('status').filter({ hasText: '1 photo left in the tray' }),
  ).toBeVisible()

  await page.keyboard.press('Control+z')
  await expect.poll(() => spreadAt(page, 1)).toEqual(before)
})
