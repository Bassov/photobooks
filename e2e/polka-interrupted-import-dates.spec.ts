import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  ensurePhotoFixtures,
  photoFixturePaths,
} from './fixtures/ensurePhotoFixtures'
import {
  folder,
  offSampleHost,
  stubPicker,
  type FolderFile,
} from './fixtures/polkaImport'
import { editorOpen, storedBooks } from './fixtures/polkaSaving'

/* interrupted-import-dates: (a) a reload in the middle of a big folder read: the photos read before the reload
   and the ones read after it all carry their date taken and camera once Polka has read on, as after a read
   nobody interrupted (the read is held before a batch, `window.__pbHoldRead`, no timing); (b) a book whose photo
   list is lost opens with one calm line on the table, the tray fills again from the folder and every photo has
   its date. */

declare global {
  interface Window {
    __pbHeldAt?: number
    __pbHoldRead?: (batch: number) => Promise<void> | undefined
  }
}

const LIBRARY = 'Polka'
const TAKEN = '2025:07:12 08:35:00'
const LOST_LINE =
  'The photo list could not be read. Photos on your pages are safe.'

/** `n` JPEGs, each with its own date taken (EXIF DateTimeOriginal, minute `i`), all from one Canon. */
function datedPhotos(n: number): FolderFile[] {
  ensurePhotoFixtures()
  const base = readFileSync(photoFixturePaths.metaLake)
  const at = base.indexOf(TAKEN, 0, 'latin1')
  expect(at).toBeGreaterThan(0)
  return Array.from({ length: n }, (_, i) => {
    const bytes = Buffer.from(base)
    const day = String(1 + Math.floor(i / 60)).padStart(2, '0')
    const minute = String(i % 60).padStart(2, '0')
    bytes.write(`2025:07:${day} 08:${minute}:00`, at, 'latin1')
    return [`d${String(i + 1).padStart(3, '0')}.jpg`, [...bytes]] as const
  })
}

interface Dated {
  gallery: number
  dated: number
  /** Distinct dates: each photo's own, read from its own file. */
  dates: number
  withCamera: number
  importRunning: boolean
}

const datedNow = (page: Page): Promise<Dated> =>
  page.evaluate(() => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => {
        importRunning: boolean
        book: {
          gallery: string[]
          assets: Record<
            string,
            { capturedAt?: string; meta?: { camera?: string } }
          >
        }
      }
    }
    const { book, importRunning } = api.getBookStoreSnapshot()
    const rows = book.gallery.map((id) => book.assets[id])
    const dates = rows.flatMap((a) =>
      a?.capturedAt === undefined ? [] : [a.capturedAt],
    )
    return {
      gallery: book.gallery.length,
      dated: dates.length,
      dates: new Set(dates).size,
      withCamera: rows.filter((a) => a?.meta?.camera !== undefined).length,
      importRunning,
    }
  })

/** The library `Polka` chosen, the folder `Trip` of `n` dated photos written; the read held from batch `holdFrom`
 *  (16 photos a batch) when given. The making starts; the test waits until the read is held. */
async function makeTrip(page: Page, n: number, holdFrom?: number) {
  await stubPicker(page, [LIBRARY, 'Trip'])
  await offSampleHost(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await folder(page, 'Trip', datedPhotos(n))
  if (holdFrom !== undefined) {
    await page.evaluate((at) => {
      window.__pbHoldRead = (batch) => {
        if (batch < at) return undefined
        window.__pbHeldAt = batch
        return new Promise<void>(() => undefined)
      }
    }, holdFrom)
  }
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  if (holdFrom !== undefined) {
    await expect
      .poll(() => page.evaluate(() => window.__pbHeldAt), { timeout: 90_000 })
      .toBe(holdFrom)
  }
}

/** The tray holds all `n` photos, the read over; then each has its own date and its camera. */
async function allDated(page: Page, n: number) {
  await expect
    .poll(
      async () => {
        const d = await datedNow(page)
        return d.importRunning ? -1 : d.gallery
      },
      { timeout: 180_000 },
    )
    .toBe(n)
  await expect
    .poll(
      async () => {
        const { dated, dates, withCamera } = await datedNow(page)
        return { dated, dates, withCamera }
      },
      { timeout: 30_000 },
    )
    .toEqual({ dated: n, dates: n, withCamera: n })
}

test('a reload at about 100 of 200 dated photos: after the read goes on, all 200 have their date and camera', async ({
  page,
}) => {
  test.setTimeout(240_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const n = 200
  // held before the seventh batch: 96 photos read, 104 listed and not read
  await makeTrip(page, n, 6)
  await page.reload()
  await editorOpen(page)
  await allDated(page, n)
})

/** The saved book loses its photo list: `book.json` says its tray is in `photos.json`, which is not there, and
 *  keeps only the photos on its pages (none in a new book). */
async function loseTheList(page: Page, n: number) {
  await expect
    .poll(async () => {
      const [text] = await storedBooks(page, LIBRARY)
      return text === undefined
        ? -1
        : (JSON.parse(text) as { gallery: string[] }).gallery.length
    })
    .toBe(n)
  await page.evaluate(async (name) => {
    const root = await navigator.storage.getDirectory()
    const books = await (
      await root.getDirectoryHandle(name)
    ).getDirectoryHandle('books')
    for await (const entry of books.values()) {
      if (entry.kind !== 'directory') continue
      const handle = await entry.getFileHandle('book.json')
      const book = JSON.parse(await (await handle.getFile()).text()) as Record<
        string,
        unknown
      >
      const gallery = book.gallery as string[]
      book.photoList = { count: gallery.length }
      book.gallery = []
      book.assets = {}
      const writable = await handle.createWritable()
      await writable.write(JSON.stringify(book))
      await writable.close()
    }
  }, LIBRARY)
}

for (const { name, width, height } of [
  { name: 'wide', width: 1440, height: 900 },
  { name: 'narrow', width: 1024, height: 768 },
]) {
  test(`a lost photo list (${name}): one calm line on the table, the tray fills again and every photo has its date`, async ({
    page,
  }) => {
    test.setTimeout(180_000)
    await page.setViewportSize({ width, height })
    const n = 40
    await makeTrip(page, n)
    await editorOpen(page)
    await allDated(page, n)
    await loseTheList(page, n)
    await page.reload()
    await editorOpen(page)
    const line = page.locator('.pk-status.pk-table-status')
    await expect(line).toHaveText(LOST_LINE)
    // painted on top, inside the window: the table's status line, under the bar
    const box = await line.boundingBox()
    expect(box).not.toBeNull()
    const b = box ?? { x: 0, y: 0, width: 0, height: 0 }
    expect(b.x).toBeGreaterThanOrEqual(0)
    expect(b.x + b.width).toBeLessThanOrEqual(width)
    expect(b.y + b.height).toBeLessThanOrEqual(height)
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
        { x: b.x + b.width / 2, y: b.y + b.height / 2 },
      ),
    ).toBe(true)
    await allDated(page, n)
    // one line: the tray's own notice is not raised for it
    await expect(page.locator('.pk-traynotice')).toHaveCount(0)
  })
}
