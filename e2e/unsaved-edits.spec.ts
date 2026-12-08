import type { Page } from '@playwright/test'
import { createBookViaLibrary } from './fixtures/createBookViaLibrary'
import { expect, test } from './fixtures/coverage'

// review-f7-unsaved-edits: closing or reloading the tab keeps the last edits,
// the open text box included, and Ctrl+S saves from inside the text box.

const spreadView = (page: Page) => page.getByTestId('spread-view').first()
const frameTexts = (page: Page) =>
  spreadView(page)
    .locator('button.spread-frame[data-kind="text"]')
    .getByTestId('frame-text')
const editBox = (page: Page) => page.getByTestId('text-edit')

/** A fresh library book, saved and clean. */
async function openFreshBook(page: Page, title: string) {
  await page.goto('/?testLibrary=1')
  await expect(page.getByTestId('book-size')).toContainText(/· saved$/, {
    timeout: 15_000,
  })
  page.once('dialog', (dialog) => {
    void dialog.accept(title)
  })
  await createBookViaLibrary(page)
  await expect(page.getByTestId('editor-status')).toHaveText('Book created')
}

/** Text tool click on the spread; the edit box opens focused. */
async function openTextBox(page: Page) {
  const box = await spreadView(page).boundingBox()
  if (box === null) {
    throw new Error('no spread')
  }
  await page.keyboard.press('t')
  await page.mouse.click(box.x + box.width * 0.55, box.y + box.height * 0.3)
  await expect(editBox(page)).toBeFocused()
}

/** Every stored book.json of the e2e OPFS library, as text. */
function storedBooks(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const root = await navigator.storage.getDirectory()
    const lib = await root.getDirectoryHandle('photobooks-e2e-library')
    const books = await lib.getDirectoryHandle('books')
    const out: string[] = []
    for await (const entry of books.values()) {
      if (entry.kind !== 'directory') continue
      try {
        const file = await entry.getFileHandle('book.json')
        out.push(await (await file.getFile()).text())
      } catch {
        // A book folder mid-write or without book.json yet.
      }
    }
    return out
  })
}

async function expectRestoredText(page: Page, text: string) {
  await expect(page.getByTestId('editor-status')).toHaveText('Book restored', {
    timeout: 20_000,
  })
  await expect(frameTexts(page)).toHaveText([text])
}

test.describe('unsaved edits', () => {
  test('text typed in the open box survives a reload within a second', async ({
    page,
  }) => {
    test.setTimeout(90_000)
    await openFreshBook(page, 'Typed reload')
    await openTextBox(page)
    await page.keyboard.type('Typed then closed')
    await page.reload()
    await expectRestoredText(page, 'Typed then closed')
    // The recovered edit lands in the library file too.
    await expect(page.getByTestId('book-size')).toHaveText(/· saved$/, {
      timeout: 15_000,
    })
    await expect
      .poll(async () =>
        (await storedBooks(page)).some((json) =>
          json.includes('Typed then closed'),
        ),
      )
      .toBe(true)
  })

  test('Ctrl+S in the text box saves the typed text', async ({ page }) => {
    test.setTimeout(90_000)
    await openFreshBook(page, 'Ctrl S text')
    await openTextBox(page)
    await page.keyboard.type('Saved from the box')
    await page.keyboard.press('Control+s')
    await expect(page.getByTestId('book-size')).toHaveText(/· saved$/, {
      timeout: 15_000,
    })
    await expect(page.getByTestId('editor-status')).toHaveText('Book saved')
    await expect
      .poll(async () =>
        (await storedBooks(page)).some((json) =>
          json.includes('Saved from the box'),
        ),
      )
      .toBe(true)
  })

  test('an edit right before close survives a reload', async ({ page }) => {
    test.setTimeout(90_000)
    await openFreshBook(page, 'Edit then close')
    await openTextBox(page)
    await page.keyboard.type('Last edit')
    await page.keyboard.press('Escape')
    await expect(editBox(page)).toHaveCount(0)
    await expect(page.getByTestId('book-size')).toHaveText(
      /· (unsaved|saving…)$/,
    )
    await page.reload()
    await expectRestoredText(page, 'Last edit')
  })
})
