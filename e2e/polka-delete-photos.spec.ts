import { expect, test } from './fixtures/coverage'
import {
  clickFrame,
  inDesign,
  inWholeBook,
  openBook,
  placedIds,
  readBook,
  spreadAt,
  spreadCells,
  toastUndo,
} from './fixtures/polkaAudit'

// e2e-old-audit: the old `drag-swap` (Delete unplaces, the photo stays in the filmstrip), `spread-list-panel` /
// `kit10-spread-list` (a spread deleted with Undo) and `free-frames` (a frame deleted) on Polka, read in the book:
// a delete never takes a photo out of the book, and one Undo puts every frame and photo back where it was.
// `polka-design-copy-draw` and `polka-whole-book` B3 check the toasts and the ids; here the photos.

test('Delete on a picked frame: the frame goes, its photo stays in the book unplaced; Ctrl Z puts both back, Ctrl Shift Z again', async ({
  page,
}) => {
  await openBook(page)
  await inDesign(page, 1)
  const before = await spreadAt(page, 1)
  await clickFrame(page, 'B')
  await page.keyboard.press('Delete')
  await expect
    .poll(async () => (await spreadAt(page, 1)).frames.map((f) => f.id))
    .toEqual(['A', 'C'])
  const book = await readBook(page)
  expect(book.gallery).toContain('e2e-b')
  expect(await placedIds(page)).toEqual(['e2e-a', 'e2e-c'])

  await page.keyboard.press('Control+z')
  await expect.poll(() => spreadAt(page, 1)).toEqual(before)
  await page.keyboard.press('Control+Shift+z')
  await expect.poll(() => placedIds(page)).toEqual(['e2e-a', 'e2e-c'])
  expect((await readBook(page)).gallery).toContain('e2e-b')
})

test('a spread with photos deleted in the whole book: its photos stay in the book; Undo puts the spread back with them in their frames', async ({
  page,
}) => {
  await openBook(page)
  await inWholeBook(page)
  const before = await readBook(page)
  const two = await spreadAt(page, 1)
  const cell = spreadCells(page).nth(1)
  await cell.locator('.pk-fp-paper').hover()
  await cell.getByRole('button', { name: /^Pages 2–3: / }).click()
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  await expect
    .poll(async () => (await readBook(page)).spreads.map((s) => s.id))
    .not.toContain(two.id)
  const after = await readBook(page)
  expect(after.gallery).toEqual(before.gallery)
  expect(await placedIds(page)).toEqual([])

  await toastUndo(page).click()
  await expect.poll(() => readBook(page)).toEqual(before)
  expect(await spreadAt(page, 1)).toEqual(two)
})
