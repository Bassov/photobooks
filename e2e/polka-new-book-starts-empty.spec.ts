import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import {
  bookNow,
  dispatch,
  editorOpen,
  expectSaved,
  openSpread,
  snapshot,
  topBar,
  trayTile,
} from './fixtures/polkaSaving'
import { standInPng } from './fixtures/samplePhotos'
import { expectStripCount } from './fixtures/trayStrip'

/* new-book-starts-empty: a book made from a folder is never laid out by the app. The editor opens on the new book
   with its empty pages, the folder's photos arrive in the tray, and nothing lands in a frame when the read ends; a
   photo the person places during the read is the only one placed, also when a reload cuts the read short. Filling
   stays the tray's button (polka-fill-book-undo). The sample trip keeps its making (polka-sample-making). */

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
    __pbHeldAt?: number
    /** `src/editor/readHold.ts`: the read waits before `batch` for what this returns. */
    __pbHoldRead?: (batch: number) => Promise<void> | undefined
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
const N = 40

test.use({ viewport: { width: 1440, height: 900 } })

type FileSpec = readonly [name: string, bytes: number[]]

const colourOf = (i: number) => {
  const r = (37 * i + 60) % 200
  const g = (91 * i + 30) % 200
  const b = (53 * i + 120) % 200
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`
}
const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const nameOf = (i: number) => `p${String(i + 1).padStart(2, '0')}.png`
const photos = (n: number): FileSpec[] =>
  Array.from(
    { length: n },
    (_, i) => [nameOf(i), [...standInPng(600, 400, colourOf(i))]] as const,
  )

/** The folder dialog double: each call takes the next answer, an OPFS folder by name. */
async function stubPicker(page: Page, answers: string[]) {
  await page.addInitScript((given) => {
    window.__pickerCalls = 0
    window.__pickerAnswers = given
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      value: async () => {
        const answer = window.__pickerAnswers?.[window.__pickerCalls ?? 0]
        window.__pickerCalls = (window.__pickerCalls ?? 0) + 1
        if (answer === undefined) throw new DOMException('closed', 'AbortError')
        const root = await navigator.storage.getDirectory()
        return root.getDirectoryHandle(answer, { create: true })
      },
    })
  }, answers)
}

/** An OPFS folder `name` holding `files`. */
async function folder(page: Page, name: string, files: readonly FileSpec[]) {
  await page.evaluate(
    async ({ name, files }) => {
      const root = await navigator.storage.getDirectory()
      const dir = await root.getDirectoryHandle(name, { create: true })
      for (const [file, bytes] of files) {
        const handle = await dir.getFileHandle(file, { create: true })
        const writable = await handle.createWritable()
        await writable.write(new Uint8Array(bytes))
        await writable.close()
      }
    },
    { name, files },
  )
}

interface BookRead {
  gallery: string[]
  names: Record<string, string>
  importRunning: boolean
  /** The photos in frames, spread by spread. */
  placed: string[]
}

const bookRead = (page: Page): Promise<BookRead> =>
  page.evaluate(() => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => {
        importRunning: boolean
        book: {
          gallery: string[]
          assets: Record<string, { relativePath?: string }>
          spreads: { frames: { assetId?: string }[] }[]
        }
      }
    }
    const { book, importRunning } = api.getBookStoreSnapshot()
    const names: Record<string, string> = {}
    for (const [id, a] of Object.entries(book.assets))
      names[id] = a.relativePath?.split('/').pop() ?? id
    const placed = book.spreads
      .flatMap((s) => s.frames)
      .flatMap((f) => (f.assetId === undefined ? [] : [f.assetId]))
    return { gallery: book.gallery, names, importRunning, placed }
  })

const strip = (page: Page) =>
  page.locator('.pk-frame-tray > .pk-tray .pk-tray-strip')
const undo = (page: Page) => topBar(page).getByRole('button', { name: 'Undo' })

/** The library `Polka` chosen, the folder `Trip` of `n` photos written; the read held from batch `holdFrom` (16
 *  photos a batch) when given; then `Choose a photo folder…`. */
async function chooseTrip(page: Page, n: number, holdFrom?: number) {
  await stubPicker(page, ['Polka', 'Trip'])
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await folder(page, 'Trip', photos(n))
  if (holdFrom !== undefined)
    await page.evaluate((at) => {
      window.__pbHoldRead = (batch) => {
        if (batch < at) return undefined
        window.__pbHeldAt = batch
        return new Promise<void>(() => undefined)
      }
    }, holdFrom)
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await editorOpen(page)
}

/** The read is over: every photo of the folder in the book and in the tray, the import idle. */
async function readToAll(page: Page, n: number) {
  await expect
    .poll(
      async () => {
        const b = await bookRead(page)
        return b.importRunning ? -1 : b.gallery.length
      },
      { timeout: 120_000 },
    )
    .toBe(n)
  // the strip draws only the tiles in view: its row count is every photo it holds
  await expectStripCount(strip(page), n, 30_000)
}

/** The middle of the left page of the spread on the table, in page px. */
async function leftPageMiddle(page: Page) {
  const p = await page.locator('.pk-ontable .pk-spread').boundingBox()
  if (p === null) throw new Error('no spread on the table')
  return { x: p.x + p.width / 4, y: p.y + p.height / 2 }
}

/** Whether the table paints one of the folder's photo colours at `at` (page px). */
async function paintsAPhoto(page: Page, at: { x: number; y: number }) {
  const spread = page.locator('.pk-ontable .pk-spread')
  const box = await spread.boundingBox()
  if (box === null) throw new Error('no spread')
  const [px] = await pixelsAt(spread, [{ x: at.x - box.x, y: at.y - box.y }])
  if (px === undefined) throw new Error('no pixel read')
  return photos(N).some((_, i) =>
    rgb(colourOf(i)).every((v, k) => Math.abs((px[k] ?? -999) - v) <= 24),
  )
}

/** Photo `id` placed in the first frame of pages 2–3: one step of the book's history, as a drop is. */
async function placeOnPages23(page: Page, id: string) {
  await expect(trayTile(page, id)).toBeVisible()
  const spread = (await bookNow(page)).spreads[1]
  const frame = spread?.frames[0]
  if (spread === undefined || frame === undefined)
    throw new Error('pages 2–3 hold no frame')
  await dispatch(page, {
    type: 'place',
    spreadId: spread.id,
    frameId: frame.id,
    assetId: id,
  })
}

/** The open book's folder binding in the session's IndexedDB (`photobooks-session` / `book-photo-roots`); `reading`
 *  given, its unfinished-read mark is written over first (what an earlier version wrote in the middle of a making). */
async function photoRootMark(
  page: Page,
  bookId: string,
  reading?: 'making' | 'folder',
): Promise<string | null> {
  return page.evaluate(
    async ({ bookId, reading }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open('photobooks-session')
        open.onsuccess = () => {
          resolve(open.result)
        }
        open.onerror = () => {
          reject(new Error('no session db'))
        }
      })
      const tx = db.transaction('book-photo-roots', 'readwrite')
      const store = tx.objectStore('book-photo-roots')
      const value = await new Promise<Record<string, unknown> | undefined>(
        (resolve) => {
          const got = store.get(bookId)
          got.onsuccess = () => {
            resolve(got.result as Record<string, unknown> | undefined)
          }
        },
      )
      if (value === undefined) throw new Error('no binding for the book')
      if (reading !== undefined) store.put({ ...value, reading }, bookId)
      await new Promise<void>((resolve) => {
        tx.oncomplete = () => {
          resolve()
        }
      })
      db.close()
      const mark = reading ?? value.reading
      return typeof mark === 'string' ? mark : null
    },
    { bookId, reading },
  )
}

test('a book made from a folder of 40 photos starts empty: the tray holds 40, no frame a photo, Undo off', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await chooseTrip(page, N)
  await readToAll(page, N)

  const { placed, gallery } = await bookRead(page)
  expect(placed).toEqual([])
  expect(gallery).toHaveLength(N)
  expect(new Set(gallery).size).toBe(N)
  await expect(undo(page)).toHaveAttribute('aria-disabled', 'true')

  // what the person sees: pages 2–3 on the table hold no photo in their first frame (none of the folder's colours)
  await openSpread(page, 1)
  expect(await paintsAPhoto(page, await leftPageMiddle(page))).toBe(false)
  // still nothing placed after the table drew (no late fill)
  expect((await bookRead(page)).placed).toEqual([])
})

test('a photo placed during the read, then a reload: only that photo is placed when the read ends', async ({
  page,
}) => {
  test.setTimeout(180_000)
  // 16 photos a batch: held after the first batch
  await chooseTrip(page, N, 1)
  await expect
    .poll(() => page.evaluate(() => window.__pbHeldAt), { timeout: 60_000 })
    .toBe(1)
  await expect
    .poll(async () => (await bookRead(page)).gallery.length, {
      timeout: 30_000,
    })
    .toBeGreaterThan(0)

  // the person opens pages 2–3 while the folder is read and places one photo there (the kit's tray takes no carry
  // while it reads, `uikit/src/frame/Tray/Tray.tsx` onCarry: the book's own place op stands in for the hand)
  await openSpread(page, 1)
  const id = (await bookRead(page)).gallery[0] ?? ''
  await placeOnPages23(page, id)
  await expect.poll(async () => (await bookRead(page)).placed).toEqual([id])
  await expectSaved(page)

  await page.reload()
  await editorOpen(page)
  await readToAll(page, N)

  const after = await bookRead(page)
  expect(after.placed).toEqual([id])
  expect(
    (await bookNow(page)).spreads[1]?.frames.map((f) => f.assetId),
  ).toContain(id)
})

test('a book an earlier version saved in the middle of its making opens, reads on and stays unfilled', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await chooseTrip(page, N, 1)
  await expect
    .poll(() => page.evaluate(() => window.__pbHeldAt), { timeout: 60_000 })
    .toBe(1)
  const bookId = (await snapshot(page)).bookId ?? ''
  expect(bookId).not.toBe('')
  // this version marks the read as a plain one; the earlier one marked it `making` (and filled the book once read)
  expect(await photoRootMark(page, bookId)).toBe('folder')
  await photoRootMark(page, bookId, 'making')
  await expectSaved(page)

  await page.reload()
  await editorOpen(page)
  expect((await snapshot(page)).bookId).toBe(bookId)
  await readToAll(page, N)

  expect((await bookRead(page)).placed).toEqual([])
  await expect(undo(page)).toHaveAttribute('aria-disabled', 'true')
  // the read is over: the mark is gone, so the next opening only checks the folder
  await expect.poll(() => photoRootMark(page, bookId)).toBeNull()
  expect((await bookRead(page)).placed).toEqual([])
})
