import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  assetIn,
  bookNow,
  dispatch,
  editorOpen,
  expectSaved,
  openTestLibraryBook,
  placeFromTray,
  storedBooks,
  TEST_LIBRARY,
  twoEmptyFrames,
} from './fixtures/polkaSaving'

/* book-never-saved-unopenable: a photo taken off its page (or the cover), then removed from the book, never comes
   back through Undo/Redo; the book saved after it opens again with all its pages. A book saved with such a dead
   reference before the fix opens with that place empty and says so. */

interface StoredBook {
  id: string
  assets: Record<string, unknown>
  gallery: string[]
  cover: { front: { assetId?: string } }
  spreads: { id: string; frames: { id: string; assetId?: string }[] }[]
}

/** Every stored book.json names only photos its own `assets` holds. */
async function storedClean(page: Page): Promise<boolean> {
  const books = (await storedBooks(page)).map(
    (json) => JSON.parse(json) as StoredBook,
  )
  return (
    books.length > 0 &&
    books.every((b) => {
      const held = (id: string | undefined) =>
        id === undefined || id in b.assets
      return (
        held(b.cover.front.assetId) &&
        b.spreads.every((s) => s.frames.every((f) => held(f.assetId)))
      )
    })
  )
}

async function reloadOpens(page: Page, spreads: number): Promise<void> {
  await page.reload()
  await editorOpen(page)
  expect((await bookNow(page)).spreads).toHaveLength(spreads)
  await expectSaved(page)
}

const remove = (page: Page, ids: string[]) =>
  dispatch(page, { type: 'removeManyFromGallery', assetIds: ids })

test('a page photo: place, Undo, remove, Redo/Undo, reload — the book opens with all its pages', async ({
  page,
}) => {
  await openTestLibraryBook(page)
  await twoEmptyFrames(page, ['e2e-a', 'e2e-b'])
  await expectSaved(page)
  const spreads = (await bookNow(page)).spreads.length

  await placeFromTray(page, 'e2e-a', 'r1')
  await expect.poll(() => assetIn(page, 1, 'r1')).toBe('e2e-a')
  await page.keyboard.press('Control+z')
  await expect.poll(() => assetIn(page, 1, 'r1')).toBeUndefined()
  // both photos leave the book at once; only the unplaced one was ever placed
  await remove(page, ['e2e-a', 'e2e-b'])
  for (let i = 0; i < 3; i += 1) {
    await page.keyboard.press('Control+Shift+z')
    await page.keyboard.press('Control+z')
  }
  await page.keyboard.press('Control+Shift+z')
  expect(await assetIn(page, 1, 'r1')).toBeUndefined()
  await expectSaved(page)
  expect(await storedClean(page)).toBe(true)

  await reloadOpens(page, spreads)
  expect(await assetIn(page, 1, 'r1')).toBeUndefined()
})

test('the cover photo: set, Undo, remove, Redo, reload — the book opens, the cover empty', async ({
  page,
}) => {
  await openTestLibraryBook(page)
  await dispatch(page, { type: 'addToGallery', assetIds: ['e2e-cover'] })
  await expectSaved(page)
  const spreads = (await bookNow(page)).spreads.length

  await dispatch(page, { type: 'setCoverPhoto', assetId: 'e2e-cover' })
  await page.keyboard.press('Control+z')
  await remove(page, ['e2e-cover'])
  await page.keyboard.press('Control+Shift+z')
  await expectSaved(page)
  expect(await storedClean(page)).toBe(true)

  await reloadOpens(page, spreads)
  const cover = await page.evaluate(
    () =>
      (
        window.__photobooksProject as unknown as {
          getBookStoreSnapshot: () => { book: StoredBook }
        }
      ).getBookStoreSnapshot().book.cover.front.assetId,
  )
  expect(cover).toBeUndefined()
})

test('a book saved with a dead photo before the fix opens with that place empty', async ({
  page,
}) => {
  await openTestLibraryBook(page)
  await twoEmptyFrames(page, ['e2e-a'])
  await expectSaved(page)
  const spreads = (await bookNow(page)).spreads.length

  // the damage the bug wrote: r1 and the front cover name a photo `assets` no longer holds
  await page.evaluate(async (folder) => {
    const root = await navigator.storage.getDirectory()
    const books = await (
      await root.getDirectoryHandle(folder)
    ).getDirectoryHandle('books')
    for await (const entry of books.values()) {
      if (entry.kind !== 'directory') continue
      const handle = await entry.getFileHandle('book.json')
      const book = JSON.parse(await (await handle.getFile()).text()) as {
        cover: { front: Record<string, unknown> }
        spreads: { frames: Record<string, unknown>[] }[]
      }
      const r1 = book.spreads[1]?.frames.find((f) => f.id === 'r1')
      if (r1 === undefined) continue
      r1.assetId = 'gone.jpg'
      book.cover.front.assetId = 'gone.jpg'
      const writable = await handle.createWritable()
      await writable.write(JSON.stringify(book))
      await writable.close()
    }
  }, TEST_LIBRARY)

  await page.reload()
  await editorOpen(page)
  expect((await bookNow(page)).spreads).toHaveLength(spreads)
  expect(await assetIn(page, 1, 'r1')).toBeUndefined()
  expect(await assetIn(page, 1, 'r2')).toBeUndefined()
  // the table's status line says it in the preflight's words, painted on top
  const line = page.locator('.pk-status.pk-table-status')
  await expect(line).toHaveText(
    'Book restored. 1 photo can’t be found; its place is empty',
  )
  const box = await line.boundingBox()
  expect(box).not.toBeNull()
  expect(
    await page.evaluate(
      ({ x, y }) => {
        // hit testing skips pointer-events: none (the line takes no pointer); look through it for the probe
        const css = document.head.appendChild(document.createElement('style'))
        css.textContent = '* { pointer-events: auto !important }'
        const top = document.elementsFromPoint(x, y)[0]
        css.remove()
        return top?.closest('.pk-table-status') != null
      },
      {
        x: (box?.x ?? 0) + (box?.width ?? 0) / 2,
        y: (box?.y ?? 0) + (box?.height ?? 0) / 2,
      },
    ),
  ).toBe(true)
  // the repaired book is what the library holds after the next save
  await dispatch(page, { type: 'setTitle', title: 'Opened again' })
  await expectSaved(page)
  await expect.poll(() => storedClean(page)).toBe(true)
})
