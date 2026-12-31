import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { bookOf, tray } from './fixtures/polkaImport'
import {
  chooseFolder,
  derivedThumbCount,
  entries,
  folderWritten,
  saveAll,
  saveAndOpen,
  settledWith,
  smoothJpeg,
  stageBook,
  trayTiles,
} from './fixtures/polkaPhotoPipeline'

// reload-finishes-each-photo: a reload in the middle of the first read of a folder leaves no photo half read. Every
// photo ends measured (its pixel size: the tray's low-res count reads it) and with its small picture stored, the
// reload's own read and a later opening of the book alike. Before, the read after a reload only re-attached the files
// of the photos the book already listed: those whose size the folder's manifest had lost (its size patches wait a
// few seconds before they are written) stayed without one for good.

test.use({ viewport: { width: 1440, height: 900 } })

const COUNT = 300

/** The tray's `N low-res` toggle: these small photos are all low-res once measured. */
const lowRes = (page: Page) =>
  tray(page).getByRole('button', { name: /low-res$/ })

/** How many of the book's photos have no pixel size (neither its record nor its session meta holds one). */
const unsized = (page: Page) =>
  page.evaluate(() => {
    const a = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => {
        book: {
          gallery: string[]
          assets: Record<string, { widthPx?: number } | undefined>
        }
        sessionMeta: ReadonlyMap<
          string,
          { correctedWidth: number; correctedHeight: number }
        >
      }
    }
    const { book, sessionMeta } = a.getBookStoreSnapshot()
    return book.gallery.filter((id) => {
      const meta = sessionMeta.get(id)
      const measured =
        meta !== undefined &&
        meta.correctedWidth > 1 &&
        meta.correctedHeight > 1
      return !measured && book.assets[id]?.widthPx === undefined
    }).length
  })

/** Every photo measured, its small picture stored, the tray counts all of them low-res and paints its drawn tiles. */
async function everyPhotoFinished(page: Page) {
  await expect.poll(() => unsized(page), { timeout: 60_000 }).toBe(0)
  await expect(lowRes(page)).toHaveAccessibleName(`${String(COUNT)} low-res`)
  await expect
    .poll(() => derivedThumbCount(page), { timeout: 120_000 })
    .toBe(COUNT)
  await expect
    .poll(
      async () => {
        const drawn = await trayTiles(page)
        return drawn.length > 0 && drawn.every((t) => t.painted)
      },
      { timeout: 60_000 },
    )
    .toBe(true)
}

/** The folder's manifest entries in IndexedDB (its photos' sizes by path) for every photo folder. */
const manifestSizes = (page: Page, strip: boolean) =>
  page.evaluate(async (strip) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('photobooks-session')
      open.onsuccess = () => {
        resolve(open.result)
      }
      open.onerror = () => {
        reject(open.error ?? new Error('idb'))
      }
    })
    const tx = db.transaction('source-root-entry-index', 'readwrite')
    const store = tx.objectStore('source-root-entry-index')
    let sized = 0
    let stripped = 0
    await new Promise<void>((resolve, reject) => {
      const cursor = store.openCursor()
      cursor.onsuccess = () => {
        const at = cursor.result
        if (at === null) {
          resolve()
          return
        }
        const value = at.value as {
          entries: Record<string, { width?: number; height?: number }>
        }
        Object.entries(value.entries).forEach(([, entry], i) => {
          if (entry.width === undefined) return
          sized += 1
          // every third photo's size lost, as a reload loses a read's last size patches
          if (strip && i % 3 === 0) {
            delete entry.width
            delete entry.height
            stripped += 1
          }
        })
        if (strip) at.update(value)
        at.continue()
      }
      cursor.onerror = () => {
        reject(cursor.error ?? new Error('cursor'))
      }
    })
    await new Promise<void>((resolve) => {
      tx.oncomplete = () => {
        resolve()
      }
    })
    db.close()
    return { sized, stripped }
  }, strip)

test('a reload in the middle of the first read of 300 photos: every photo ends measured and with its small picture, and so on its next opening', async ({
  page,
}) => {
  test.setTimeout(360_000)
  await stageBook(page, [smoothJpeg(900, 600)], entries(COUNT, 'photo', 'jpg'))
  await chooseFolder(page)
  await expect
    .poll(
      async () => (await bookOf(page).catch(() => null))?.gallery.length ?? 0,
      { timeout: 120_000, intervals: [50] },
    )
    .toBeGreaterThanOrEqual(100)
  expect((await bookOf(page)).importRunning).toBe(true)
  await page.reload()
  await settledWith(page, COUNT, 240_000)
  await folderWritten(page, COUNT)
  await everyPhotoFinished(page)
  // the book opened again right away (its folder's last size patches may not be written yet)
  await saveAndOpen(page, COUNT)
  await folderWritten(page, COUNT)
  await everyPhotoFinished(page)
})

test('a book whose folder lost some of its photos’ sizes gets them measured the next time its folder is read', async ({
  page,
}) => {
  test.setTimeout(360_000)
  await stageBook(page, [smoothJpeg(900, 600)], entries(COUNT, 'photo', 'jpg'))
  await chooseFolder(page)
  await settledWith(page, COUNT, 240_000)
  await folderWritten(page, COUNT)
  await everyPhotoFinished(page)
  await saveAll(page)
  // every size is written to the folder's manifest, then a third of them are lost (the state an old reload left)
  await expect
    .poll(async () => (await manifestSizes(page, false)).sized, {
      timeout: 60_000,
    })
    .toBe(COUNT)
  expect((await manifestSizes(page, true)).stripped).toBe(COUNT / 3)
  await page.reload()
  await settledWith(page, COUNT)
  await folderWritten(page, COUNT)
  await everyPhotoFinished(page)
  // the folder remembers them again: the opening after this one starts with every size
  await expect
    .poll(async () => (await manifestSizes(page, false)).sized, {
      timeout: 60_000,
    })
    .toBe(COUNT)
})
