import { readFileSync } from 'node:fs'
import { basename } from 'node:path'

import { expect, type Page } from '@playwright/test'

import { ensurePhotoFixtures, photoFixturePaths } from './ensurePhotoFixtures'
import { expectPolkaSurface, polkaBookReady, polkaTopBar } from './polkaHost'

/** Old-tree form, kept until `polka-only` (Polka: `createBookViaPolkaLibrary`). New book from the editor:
 *  Library → New book dialog → editor (header has no New book). */
export async function createBookViaLibrary(
  page: Page,
  title = 'Test book',
): Promise<void> {
  await page.getByTestId('go-library').click()
  await expect(page.getByTestId('library-screen')).toBeVisible({
    timeout: 15_000,
  })
  await page.getByTestId('new-book').click()
  await page.getByTestId('create-title').fill(title)
  await page.getByTestId('create-book').click()
  await expect(page.getByTestId('editor-shell')).toBeVisible({
    timeout: 15_000,
  })
  await expect(page.getByTestId('book-size')).toContainText(/· saved$/, {
    timeout: 15_000,
  })
}

/** The part of the session test API the Polka form reads (e2e's `Window` type leaves it out). */
interface MadeApi {
  getBookStoreSnapshot: () => {
    book: { title: string; gallery: readonly string[] }
    importRunning: boolean
  }
}

/**
 * Polka form: a new book from Polka's editor as a user makes one. Books in the top bar → Your books →
 * `New book…`, the picker answering an OPFS folder `folder` that holds `photos` (local files, read here);
 * Polka makes the book from it, titled as the folder, and opens it in the editor (saved).
 */
export async function createBookViaPolkaLibrary(
  page: Page,
  folder = 'Test book',
  photos: readonly string[] = [photoFixturePaths.samplePng],
): Promise<void> {
  ensurePhotoFixtures()
  const files = photos.map((path) => ({
    name: basename(path),
    bytes: [...readFileSync(path)],
  }))
  await page.evaluate(
    async ({ folder, files }) => {
      const root = await navigator.storage.getDirectory()
      await root.removeEntry(folder, { recursive: true }).catch(() => undefined)
      const dir = await root.getDirectoryHandle(folder, { create: true })
      for (const { name, bytes } of files) {
        const handle = await dir.getFileHandle(name, { create: true })
        const writable = await handle.createWritable()
        await writable.write(new Uint8Array(bytes))
        await writable.close()
      }
      Object.defineProperty(window, 'showDirectoryPicker', {
        configurable: true,
        writable: true,
        value: () => Promise.resolve(dir),
      })
    },
    { folder, files },
  )
  await polkaTopBar(page).getByRole('button', { name: 'Books' }).click()
  await expectPolkaSurface(page, 'library')
  await page.getByRole('button', { name: 'New book…' }).click()
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const api = window.__photobooksProject as unknown as
            MadeApi | undefined
          const store = api?.getBookStoreSnapshot()
          return store === undefined || store.importRunning
            ? null
            : { title: store.book.title, photos: store.book.gallery.length }
        }),
      { timeout: 30_000 },
    )
    .toEqual({ title: folder, photos: files.length })
  await expectPolkaSurface(page, 'editor')
  await polkaBookReady(page, { saved: true })
}
