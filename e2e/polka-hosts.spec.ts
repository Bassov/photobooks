import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { createBookViaPolkaLibrary } from './fixtures/createBookViaLibrary'
import { openPolkaLibraryBook } from './fixtures/openLibraryBook'
import { openPolkaSessionEditor } from './fixtures/openSessionEditor'
import { polkaRoot, polkaTopBar } from './fixtures/polkaHost'

// e2e-hosts-polka: the shared entries open Polka (`?ui=polka`), not the old tree. Each lands in Polka's editor on
// a saved book of the in-memory library, and the session says so.

test.use({ viewport: { width: 1440, height: 900 } })

interface HostApi {
  getBookStoreSnapshot: () => {
    book: {
      title?: string
      settings: { trim: { widthMm: number; heightMm: number } }
    }
  }
  listLibraryBooks: () => Promise<
    { ok: true; value: { title: string }[] } | { ok: false; code: string }
  >
}

const bookOf = (page: Page) =>
  page.evaluate(() => {
    const api = window.__photobooksProject as unknown as HostApi | undefined
    if (!api) throw new Error('no test api')
    const { book } = api.getBookStoreSnapshot()
    return { title: book.title ?? '', trim: book.settings.trim }
  })

const titles = (page: Page) =>
  page.evaluate(async () => {
    const api = window.__photobooksProject as unknown as HostApi | undefined
    if (!api) throw new Error('no test api')
    const listed = await api.listLibraryBooks()
    if (!listed.ok) throw new Error(listed.code)
    return listed.value.map((b) => b.title).sort()
  })

test('openPolkaSessionEditor: Polka’s editor on an untitled library book, no old shell', async ({
  page,
}) => {
  await openPolkaSessionEditor(page)
  await expect(page.locator('html')).toHaveAttribute('data-ui', 'polka')
  await expect(polkaRoot(page)).toHaveAttribute('data-surface', 'editor')
  await expect(polkaTopBar(page)).toBeVisible()
  await expect(page.locator('.editor-shell')).toHaveCount(0)
  expect((await bookOf(page)).title).toBe('')
  // the memory library holds the session's own untitled book as well as the one made
  expect(await titles(page)).toContain('')
})

test('openPolkaLibraryBook: the book’s title and trim; createBookViaPolkaLibrary: a second book from a folder', async ({
  page,
}) => {
  await openPolkaLibraryBook(page, 'Alps', { widthMm: 210, heightMm: 210 })
  expect(await bookOf(page)).toEqual({
    title: 'Alps',
    trim: { widthMm: 210, heightMm: 210 },
  })
  await expect(polkaTopBar(page)).toContainText('Alps')

  await createBookViaPolkaLibrary(page, 'Sea')
  expect((await bookOf(page)).title).toBe('Sea')
  await expect(polkaTopBar(page)).toContainText('Sea')
  expect(await titles(page)).toEqual(expect.arrayContaining(['Alps', 'Sea']))
})
