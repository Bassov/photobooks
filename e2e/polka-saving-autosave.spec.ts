import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  assetIn,
  editorOpen,
  emptySpreadInDesign,
  expectSaved,
  openTestLibraryBook,
  placeFromTray,
  savingWord,
  bookNow,
  storedBooks,
  textToolClick,
  twoEmptyFrames,
} from './fixtures/polkaSaving'

/* polka-saving-autosave: the old `autosave` and `unsaved-edits` on Polka. An edit is written to the library folder
   without Ctrl S and the reload opens the book with it; text typed in an open field (left open, saved by Ctrl S
   from inside it, or ended just before the reload) is kept. */

const field = (page: Page) => page.locator('textarea.pk-typing-field')
const UNSAVED = /^(Unsaved changes|Saving…)$/

/** The book in the store holds `text` (a text frame's words). */
const bookHolds = async (page: Page, text: string) =>
  JSON.stringify(await bookNow(page)).includes(text)

/** A `book.json` of the library folder holds `text`. */
const storedHolds = async (page: Page, text: string) =>
  (await storedBooks(page)).some((json) => json.includes(text))

test('autosave: a placement is written without Ctrl S; the reload opens the book with it', async ({
  page,
}) => {
  await openTestLibraryBook(page)
  await twoEmptyFrames(page, ['e2e-a', 'e2e-b'])
  await expectSaved(page)

  await placeFromTray(page, 'e2e-a', 'r1')
  await expect.poll(() => assetIn(page, 1, 'r1')).toBe('e2e-a')
  await expect(savingWord(page)).toHaveText(UNSAVED)
  // no Ctrl S: the word comes back to Saved and the file holds the photo in its frame
  await expectSaved(page)
  await expect
    .poll(async () =>
      (await storedBooks(page)).some((json) => {
        const book = JSON.parse(json) as {
          spreads?: { frames: { id: string; assetId?: string }[] }[]
        }
        return (
          book.spreads?.[1]?.frames.find((f) => f.id === 'r1')?.assetId ===
          'e2e-a'
        )
      }),
    )
    .toBe(true)

  await page.reload()
  await editorOpen(page)
  expect(await assetIn(page, 1, 'r1')).toBe('e2e-a')
  expect(await assetIn(page, 1, 'r2')).toBeUndefined()
  await expectSaved(page)
})

test.describe('unsaved edits', () => {
  test.beforeEach(async ({ page }) => {
    await openTestLibraryBook(page)
    await emptySpreadInDesign(page)
    await expectSaved(page)
    await textToolClick(page, { x: 150, y: 40 })
  })

  test('text typed in the open field survives a reload at once', async ({
    page,
  }) => {
    await page.keyboard.type('Typed then closed')
    await page.reload()
    await editorOpen(page)
    expect(await bookHolds(page, 'Typed then closed')).toBe(true)
    // the kept edit lands in the library's file too
    await expectSaved(page)
    await expect.poll(() => storedHolds(page, 'Typed then closed')).toBe(true)
  })

  test('Ctrl S in the field saves the typed text', async ({ page }) => {
    await page.keyboard.type('Saved from the box')
    await page.keyboard.press('Control+s')
    await expectSaved(page)
    await expect.poll(() => storedHolds(page, 'Saved from the box')).toBe(true)
    // Ctrl S writes, it does not end the typing
    await expect(field(page)).toBeFocused()
  })

  test('an edit right before the reload survives it', async ({ page }) => {
    await page.keyboard.type('Last edit')
    await page.keyboard.press('Escape')
    await expect(field(page)).toHaveCount(0)
    await expect(savingWord(page)).toHaveText(UNSAVED)
    await page.reload()
    await editorOpen(page)
    expect(await bookHolds(page, 'Last edit')).toBe(true)
  })
})
