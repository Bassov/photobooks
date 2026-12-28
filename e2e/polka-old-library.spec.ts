import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { expect, type Page } from '@playwright/test'

import { test } from './fixtures/coverage'
import { polkaBookReady, polkaTopBar } from './fixtures/polkaHost'
import { snapshot } from './fixtures/polkaSaving'

/* A library made by older versions (e2e/fixtures/old-libraries) opened in Polka: every book is listed and opens
   with the same pages, photos, crops and texts, its photos missing (no folder) and nothing to repair; the next
   save writes only the book's own photos. Unit twin: src/project/oldLibraries.test.ts. */

const FIXTURES = join(process.cwd(), 'e2e/fixtures/old-libraries')
const FOLDER = 'Old library'

interface RawBook {
  id: string
  title?: string
  assets: Record<string, unknown>
  gallery: string[]
  spreads: {
    id: string
    frames: {
      id: string
      assetId?: string
      crop?: unknown
      content?: { type: string; text?: string; template?: string }
    }[]
  }[]
  cover: Record<string, { text?: string; assetId?: string; crop?: unknown }>
  removedPhotos?: unknown
}

/** Every old book of the fixtures (one library folder, the v1 `library.json`). */
function oldBooks(): { dir: string; text: string }[] {
  return readdirSync(FIXTURES).flatMap((library) => {
    const books = join(FIXTURES, library, 'books')
    return readdirSync(books).map((dir) => ({
      dir,
      text: readFileSync(join(books, dir, 'book.json'), 'utf8'),
    }))
  })
}

const raw = (dir: string): RawBook =>
  JSON.parse(
    readFileSync(
      join(
        FIXTURES,
        readdirSync(FIXTURES).find((l) =>
          readdirSync(join(FIXTURES, l, 'books')).includes(dir),
        ) ?? '',
        'books',
        dir,
        'book.json',
      ),
      'utf8',
    ),
  ) as RawBook

async function seedOldLibrary(page: Page): Promise<void> {
  await page.evaluate(
    async ({ folder, library, books }) => {
      const root = await navigator.storage.getDirectory()
      await root.removeEntry(folder, { recursive: true }).catch(() => undefined)
      const dir = await root.getDirectoryHandle(folder, { create: true })
      const write = async (
        at: FileSystemDirectoryHandle,
        name: string,
        text: string,
      ) => {
        const out = await (
          await at.getFileHandle(name, { create: true })
        ).createWritable()
        await out.write(text)
        await out.close()
      }
      await write(dir, 'library.json', library)
      const booksDir = await dir.getDirectoryHandle('books', { create: true })
      for (const book of books) {
        await write(
          await booksDir.getDirectoryHandle(book.dir, { create: true }),
          'book.json',
          book.text,
        )
      }
      Object.defineProperty(window, 'showDirectoryPicker', {
        configurable: true,
        writable: true,
        value: () => Promise.resolve(dir),
      })
    },
    {
      folder: FOLDER,
      library: readFileSync(join(FIXTURES, 'v1', 'library.json'), 'utf8'),
      books: oldBooks(),
    },
  )
}

const grid = (page: Page) => page.getByRole('list', { name: 'Your books' })

/** The book in the editor's store now. */
const storeBook = (page: Page): Promise<RawBook> =>
  page.evaluate(
    () =>
      (
        window.__photobooksProject as unknown as {
          getBookStoreSnapshot: () => { book: RawBook }
        }
      ).getBookStoreSnapshot().book,
  )

/** `books/<id>/book.json` of the old library folder, parsed. */
const storedBook = (page: Page, id: string): Promise<RawBook> =>
  page.evaluate(
    async ({ folder, id }) => {
      const root = await navigator.storage.getDirectory()
      const lib = await root.getDirectoryHandle(folder)
      const dir = await (
        await lib.getDirectoryHandle('books')
      ).getDirectoryHandle(id)
      // a save that closes over the file mid-read: take the new file and read again
      for (let read = 1; ; read += 1) {
        try {
          const handle = await dir.getFileHandle('book.json')
          return JSON.parse(await (await handle.getFile()).text()) as RawBook
        } catch (error) {
          const name = (error as Error).name
          if (
            read === 20 ||
            (name !== 'NotReadableError' && name !== 'NotFoundError')
          )
            throw error
          await new Promise((done) => setTimeout(done, 50))
        }
      }
    },
    { folder: FOLDER, id },
  )

/** What a person sees of a book: pages, photos, crops and texts. */
function seen(book: RawBook) {
  return {
    title: book.title ?? '',
    pages: book.spreads.map((s) => ({
      id: s.id,
      frames: s.frames.map((f) => ({
        id: f.id,
        assetId: f.assetId,
        crop: f.crop,
        content: f.content,
      })),
    })),
    tray: book.gallery,
    photos: Object.fromEntries(book.gallery.map((id) => [id, book.assets[id]])),
    cover: Object.fromEntries(
      ['front', 'spine', 'back'].map((p) => [p, book.cover[p]]),
    ),
    removedPhotos: book.removedPhotos,
  }
}

async function openOld(page: Page, title: string): Promise<void> {
  await grid(page)
    .getByRole('button', { name: `Open ${title}`, exact: true })
    .click()
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
    {
      timeout: 20_000,
    },
  )
  await polkaBookReady(page)
}

test.use({ viewport: { width: 1440, height: 900 } })

test('an old library opens in Polka: every book listed, each the same, the next save keeps only its own photos', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await page.goto('/')
  await seedOldLibrary(page)
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(page.getByRole('heading', { name: 'Your books' })).toBeVisible({
    timeout: 20_000,
  })
  await expect(grid(page)).not.toHaveAttribute('aria-busy')
  // every book of every old format is there; the v1 book has no title
  await expect(page.locator('.pk-bookgrid .pk-book-title')).toHaveCount(4)
  for (const title of ['Summer by the sea', 'Mountains', 'Garden']) {
    await expect(
      grid(page).getByRole('button', { name: `Open ${title}`, exact: true }),
    ).toHaveCount(1)
  }

  // #1193 format: master letters, texts, a cover and endpaper photo, and a photo of another book in `assets`
  const letters = raw('old-letters-book')
  await openOld(page, 'Summer by the sea')
  expect(seen(await storeBook(page))).toEqual(seen(letters))
  // the page's own text is on the table, nothing asks to repair anything
  await expect(page.getByText('Day one: the harbour').first()).toBeAttached()
  await expect(page.locator('.pk-toast:not([data-exiting])')).toHaveCount(0)

  // the save (⌘/Ctrl S, as a person saves) writes the book without the other book's photo
  await page.keyboard.press('ControlOrMeta+s')
  await expect
    .poll(
      async () => JSON.stringify(await storedBook(page, 'old-letters-book')),
      { timeout: 10_000 },
    )
    .not.toContain('anna-birthday')
  await expect.poll(async () => (await snapshot(page)).savePhase).toBe('idle')
  const saved = await storedBook(page, 'old-letters-book')
  expect(seen(saved)).toEqual(seen(letters))
  // the endpaper photo is not in the tray and stays
  expect(Object.keys(saved.assets)).toContain('asset-4-sand.jpg')

  // #1511 format: the photos removed from the tray stay out; its photos are missing (no folder)
  await polkaTopBar(page).getByRole('button', { name: 'Books' }).click()
  await expect(grid(page)).toBeVisible()
  await openOld(page, 'Garden')
  expect(seen(await storeBook(page))).toEqual(seen(raw('old-removed-book')))
  await expect(page.locator('.pk-toast:not([data-exiting])')).toHaveCount(0)
})
