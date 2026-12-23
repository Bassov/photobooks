import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  editorOpen,
  expectSaved,
  openTestLibraryBook,
  snapshot,
  storedBooks,
  topBar,
} from './fixtures/polkaSaving'

/* polka-saving-titles: the old `book-titles` on Polka. A title renamed in the bar and again on its tile is written
   and kept through a reload; Books name books by title, never by id; an empty title reads "Untitled book" and is
   stored empty; Esc or an empty field keeps the title. */

const titleButton = (page: Page) => topBar(page).locator('.pk-title')
const titleField = (page: Page) =>
  topBar(page).getByRole('textbox', { name: 'Book title' })
const grid = (page: Page) => page.getByRole('list', { name: 'Your books' })
const openButton = (page: Page, title: string) =>
  grid(page).getByRole('button', { name: `Open ${title}`, exact: true })
const tileMore = (page: Page, title: string) =>
  grid(page)
    .getByRole('listitem')
    .filter({
      has: page.getByRole('button', { name: `Open ${title}`, exact: true }),
    })
    .getByRole('button', { name: 'More' })

/** The stored titles of every book of the test library. */
const storedTitles = async (page: Page) =>
  (await storedBooks(page)).map(
    (json) => (JSON.parse(json) as { title?: string }).title,
  )

async function renameInBar(page: Page, title: string) {
  await titleButton(page).click()
  await titleField(page).fill(title)
  await titleField(page).press('Enter')
}

test.use({ viewport: { width: 1440, height: 900 } })

test('renamed in the bar, then on its tile: written, kept through a reload; Books show titles, not ids', async ({
  page,
}) => {
  await openTestLibraryBook(page)
  const bookId = (await snapshot(page)).bookId ?? ''
  expect(bookId).not.toBe('')

  await renameInBar(page, 'Summer')
  await expect(titleButton(page)).toHaveText('Summer')
  await expectSaved(page)
  await expect.poll(() => storedTitles(page)).toContain('Summer')

  await topBar(page).getByRole('button', { name: 'Books' }).click()
  await expect(openButton(page, 'Summer')).toBeVisible()
  await expect(grid(page)).not.toContainText(bookId)

  await tileMore(page, 'Summer').click()
  await page.getByRole('menuitem', { name: 'Rename' }).click()
  const field = page.locator('.pk-book-title.is-edit input')
  await field.fill('HomeRename')
  await field.press('Enter')
  await expect(openButton(page, 'HomeRename')).toBeVisible()
  await expect.poll(() => storedTitles(page)).toContain('HomeRename')

  await page.evaluate(() => {
    sessionStorage.clear()
  })
  await page.reload()
  // `?testLibrary` opens the library's last book again: its title is the tile's
  await editorOpen(page)
  await expect(titleButton(page)).toHaveText('HomeRename')
  await topBar(page).getByRole('button', { name: 'Books' }).click()
  await expect(openButton(page, 'HomeRename')).toBeVisible()
  await expect(openButton(page, 'Summer')).toHaveCount(0)
  await expect(grid(page)).not.toContainText(bookId)
  await openButton(page, 'HomeRename').click()
  await editorOpen(page)
  await expect(titleButton(page)).toHaveText('HomeRename')
  expect((await snapshot(page)).bookId).toBe(bookId)
})

test('an empty title reads "Untitled book" in the bar and on its tile, and is stored empty', async ({
  page,
}) => {
  await openTestLibraryBook(page)
  // the test library's own book is untitled too: named first, so the empty title below is the new book's alone
  await titleButton(page).click()
  await titleField(page).fill('Named')
  await titleField(page).press('Enter')
  await expectSaved(page)
  await expect.poll(() => storedTitles(page)).toEqual(['Named'])
  const made = await page.evaluate(async () => {
    const api = window.__photobooksProject
    if (!api) throw new Error('no test api')
    // e2e's Window type names only the id of the made book; the session returns its stored title too
    const created = (await api.createBookInLibrary('')) as {
      ok: boolean
      value?: { id: string; title?: string }
    }
    if (!created.ok || !created.value) throw new Error('create failed')
    return { id: created.value.id, title: created.value.title ?? null }
  })
  expect(made.title).toBe('')
  await expect.poll(async () => (await snapshot(page)).bookId).toBe(made.id)
  await expect(titleButton(page)).toHaveText('Untitled book')
  await expect(page).toHaveTitle('Untitled book, Polka')
  await expectSaved(page)
  // the label is never written: the file keeps the empty title
  await expect.poll(() => storedTitles(page)).toContain('')
  expect(await storedTitles(page)).not.toContain('Untitled book')

  await topBar(page).getByRole('button', { name: 'Books' }).click()
  await expect(openButton(page, 'Untitled book')).toBeVisible()
  await expect(grid(page)).not.toContainText(made.id)
})

test('Esc or an empty field in the bar keeps the title', async ({ page }) => {
  await openTestLibraryBook(page)
  await renameInBar(page, 'KeepMe')
  await expect(titleButton(page)).toHaveText('KeepMe')
  await expectSaved(page)
  const bookId = (await snapshot(page)).bookId

  await titleButton(page).click()
  await titleField(page).fill('Other')
  await titleField(page).press('Escape')
  await expect(titleField(page)).toHaveCount(0)
  await expect(titleButton(page)).toHaveText('KeepMe')

  await renameInBar(page, '   ')
  await expect(titleButton(page)).toHaveText('KeepMe')
  await expect(page).toHaveTitle('KeepMe, Polka')
  await expectSaved(page)
  const titles = await storedTitles(page)
  expect(titles).toContain('KeepMe')
  expect(titles).not.toContain('Other')
  expect((await snapshot(page)).bookId).toBe(bookId)
})
