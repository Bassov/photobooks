import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  need,
  openBook,
  rect,
  SPREAD_MM,
  spreadAt,
} from './fixtures/polkaAudit'
import {
  editorOpen,
  expectSaved,
  openSpread,
  savingWord,
  storedBooks,
  topBar,
} from './fixtures/polkaSaving'

/* typed-text-is-never-lost: text typed in a field that writes into the book reaches the book a moment after the
   last key, without Enter, and the bar does not say Saved while it waits. The test library stands in for the
   library folder and the photo folder ("My books", "Trip"); frame C is a photo on page 3 of spread 2–3. */

const WORDS = 'Sunset at the lake'
const UNSAVED = /^(Unsaved changes|Saving…)$/
const captionField = (page: Page) =>
  page.getByRole('textbox', { name: 'Caption' })
const photoBar = (page: Page) => page.getByRole('toolbar', { name: 'Photo' })

/** Spread 2–3 open, frame C picked by a click on its middle, `Caption` pressed: the field focused. */
async function openCaption(page: Page): Promise<void> {
  await openSpread(page, 1)
  const frame = need((await spreadAt(page, 1)).frames.find((f) => f.id === 'C'))
  const paper = await rect(page.locator('.pk-ontable .pk-spread'))
  await page.mouse.click(
    paper.x +
      ((frame.rect.x + frame.rect.width / 2) / SPREAD_MM.width) * paper.width,
    paper.y +
      ((frame.rect.y + frame.rect.height / 2) / SPREAD_MM.height) *
        paper.height,
  )
  await expect(page.locator('.po-spread')).toHaveAttribute('data-picked', 'C')
  await photoBar(page)
    .getByRole('button', { name: 'Caption', exact: true })
    .click()
  await expect(captionField(page)).toBeFocused()
}

const captionInBook = async (page: Page) =>
  (
    (await spreadAt(page, 1)).frames.find((f) => f.id === 'C') as
      { caption?: string } | undefined
  )?.caption

test('a caption typed without Enter is in the book, saved, and back after a reload', async ({
  page,
}) => {
  await openBook(page)
  await expectSaved(page)
  await openCaption(page)
  await page.keyboard.type(WORDS)
  // the typed text waits a moment: the bar does not say Saved meanwhile
  await expect(savingWord(page)).toHaveText(UNSAVED)
  // no Enter: the caption reaches the book, the field still open, and the library's file
  await expect.poll(() => captionInBook(page)).toBe(WORDS)
  await expect(captionField(page)).toBeFocused()
  await expectSaved(page)
  await expect
    .poll(async () =>
      (await storedBooks(page)).some((json) => json.includes(WORDS)),
    )
    .toBe(true)
  // one typing, one step
  await expect(topBar(page).getByRole('button', { name: 'Undo' })).toBeEnabled()

  await page.reload()
  await editorOpen(page)
  expect(await captionInBook(page)).toBe(WORDS)
  await openCaption(page)
  await expect(captionField(page)).toHaveValue(WORDS)
})

test('a book title typed without Enter is kept after a reload', async ({
  page,
}) => {
  await openBook(page)
  await expectSaved(page)
  await topBar(page).locator('.pk-title').click()
  const field = page.getByRole('textbox', { name: 'Book title' })
  await expect(field).toBeFocused()
  await page.keyboard.type('Lake days')
  await expect(savingWord(page)).toHaveText(UNSAVED)
  await expect
    .poll(async () =>
      (await storedBooks(page)).some((json) => json.includes('Lake days')),
    )
    .toBe(true)
  await expectSaved(page)
  await page.reload()
  await editorOpen(page)
  await expect(topBar(page).locator('.pk-title')).toHaveText('Lake days')
})
