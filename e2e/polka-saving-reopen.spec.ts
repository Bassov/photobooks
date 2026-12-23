import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { adoptIntoOpfsLibrary } from './fixtures/polkaHost'
import {
  dispatch,
  editorOpen,
  expectSaved,
  savingWord,
  snapshot,
  storedBooks,
  topBar,
} from './fixtures/polkaSaving'
import { standInPng } from './fixtures/samplePhotos'

/* polka-saving-reopen: the old `open-save` persistence on Polka. A book made from a folder, saved by Ctrl S, opens
   again after a reload with every photo in the tray (painted at the start, middle and end of the strip) and the
   photos in their frames; a fresh browser session opens the saved library and the book again (its photos missing
   until the folder is found again); a book of the session (no library) adopted into a library is written and
   comes back on the next visit; a reload while the folder is read keeps what was read, and Check for new photos
   reads the rest. */

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'

test.use({ viewport: { width: 1440, height: 900 } })

type FileSpec = readonly [name: string, bytes: number[]]

/** `n` photos `p01.png` … , 600 × 400, each its own colour (`colourOf`). */
const colourOf = (i: number) => {
  const r = (37 * i + 60) % 200
  const g = (91 * i + 30) % 200
  const b = (53 * i + 120) % 200
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`
}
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
  placed: string[]
  importRunning: boolean
}

/** The open book: its tray, file names by id, placed frames (`spread/frame=asset`) and whether a read runs. */
const bookRead = (page: Page): Promise<BookRead> =>
  page.evaluate(() => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => {
        importRunning: boolean
        book: {
          gallery: string[]
          assets: Record<string, { relativePath?: string }>
          spreads: {
            id: string
            frames: { id: string; assetId?: string }[]
          }[]
        }
      }
    }
    const { book, importRunning } = api.getBookStoreSnapshot()
    const names: Record<string, string> = {}
    for (const [id, a] of Object.entries(book.assets))
      names[id] = a.relativePath?.split('/').pop() ?? id
    const placed = book.spreads.flatMap((s) =>
      s.frames
        .filter((f) => f.assetId !== undefined)
        .map((f) => `${s.id}/${f.id}=${String(f.assetId)}`),
    )
    return { gallery: book.gallery, names, placed, importRunning }
  })

const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')
const tiles = (page: Page) => tray(page).locator('.pk-tray-strip [data-photo]')

/** The book made from the folder `Trip` in the library `Polka` (`n` photos); the making over. */
async function makeBook(page: Page, n: number) {
  await stubPicker(page, ['Polka', 'Trip'])
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/?ui=polka')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await folder(page, 'Trip', photos(n))
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await settled(page, n)
  // the making's closing toast comes once the book's photo folder is written: a reload before it finds every
  // photo missing
  await expect(
    page
      .locator('.pk-toast:not([data-exiting])')
      .filter({ hasText: `${String(n)} photos from Trip` }),
  ).toHaveCount(1, { timeout: 30_000 })
}

/** The editor with its tray, `n` photos read, no read running and the making's show over. */
async function settled(page: Page, n: number) {
  await editorOpen(page)
  await expect(tray(page)).toBeVisible({ timeout: 30_000 })
  await expect
    .poll(
      async () => {
        const b = await bookRead(page)
        return b.importRunning ? -1 : b.gallery.length
      },
      { timeout: 60_000 },
    )
    .toBe(n)
  await expect(page.locator('.pk-making')).toHaveCount(0, { timeout: 30_000 })
}

const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const near = (a: number[] | undefined, b: number[], tol = 24) =>
  a !== undefined && b.every((v, i) => Math.abs((a[i] ?? 0) - v) <= tol)

/** The tray's tiles at the start, middle and end of the strip each paint their own photo. */
async function expectTilesPainted(page: Page) {
  const { gallery, names, placed } = await bookRead(page)
  await expect(tiles(page)).toHaveCount(gallery.length, { timeout: 30_000 })
  // a placed photo's tile is drawn faded: the unplaced ones show their own colour
  const inFrames = new Set(placed.map((p) => p.split('=')[1]))
  const free = gallery.filter((id) => !inFrames.has(id))
  for (const at of [0, Math.floor(free.length / 2), free.length - 1]) {
    const id = free[at] ?? ''
    const el = tray(page).locator(`.pk-tray-strip [data-photo="${id}"]`)
    await el.scrollIntoViewIfNeeded()
    const i = Number(/p(\d+)/.exec(names[id] ?? '')?.[1]) - 1
    await expect
      .poll(
        async () => {
          const b = await el.boundingBox()
          const [px] = await pixelsAt(el, [
            { x: (b?.width ?? 0) * 0.6, y: (b?.height ?? 0) * 0.6 },
          ])
          const want = rgb(colourOf(i))
          // a miss names the tile, what is painted and what was wanted
          return near(px, want)
            ? 'painted'
            : JSON.stringify({ tile: names[id], px, want })
        },
        { timeout: 30_000 },
      )
      .toBe('painted')
  }
}

/** Every photo off the pages but the first, which stays in its frame. */
async function onlyFirstPlaced(page: Page) {
  const { placed } = await bookRead(page)
  for (const entry of placed.slice(1)) {
    const [spreadId, frameId] = (entry.split('=')[0] ?? '').split('/')
    await dispatch(page, { type: 'unplace', spreadId, frameId })
  }
  await expect.poll(async () => (await bookRead(page)).placed).toHaveLength(1)
}

test('Ctrl S, then a reload: the book opens again, every photo in the tray painted, the placed one in its frame', async ({
  page,
}) => {
  test.setTimeout(150_000)
  await makeBook(page, 24)
  await onlyFirstPlaced(page)
  await page.mouse.move(2, 450)
  await page.keyboard.press('Control+s')
  await expectSaved(page)
  const before = await bookRead(page)
  const bookId = (await snapshot(page)).bookId

  await page.reload()
  await settled(page, 24)
  const after = await bookRead(page)
  expect(after.gallery).toEqual(before.gallery)
  expect(after.placed).toEqual(before.placed)
  expect((await snapshot(page)).bookId).toBe(bookId)
  await expect(savingWord(page)).toHaveText('Saved')
  await expectTilesPainted(page)
})

test('a fresh browser session opens the saved library, then the book with its photos and frame', async ({
  page,
}) => {
  test.setTimeout(150_000)
  await makeBook(page, 6)
  await onlyFirstPlaced(page)
  await page.mouse.move(2, 450)
  await page.keyboard.press('Control+s')
  await expectSaved(page)
  const before = await bookRead(page)
  const title = (await topBar(page).locator('.pk-title').textContent()) ?? ''

  // a fresh session: nothing remembered of the library or the book
  await page.evaluate(async () => {
    sessionStorage.clear()
    localStorage.clear()
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase('photobooks-session')
      request.onsuccess = () => {
        resolve()
      }
      request.onerror = () => {
        reject(request.error ?? new Error('indexedDB delete failed'))
      }
      request.onblocked = () => {
        resolve()
      }
    })
  })
  await page.goto('/?ui=polka')
  await expect(
    page.getByRole('button', { name: 'Choose the library folder…' }),
  ).toBeVisible()
  await expect(topBar(page)).toHaveCount(0)

  const opened = await page.evaluate(async () => {
    const result =
      await window.__photobooksProject?.openOpfsTestLibrary('Polka')
    return result?.ok === true
  })
  expect(opened).toBe(true)
  // the library opened again: its last book in the editor, by title
  await settled(page, 6)
  await expect(topBar(page).locator('.pk-title')).toHaveText(title)
  const after = await bookRead(page)
  expect(after.gallery).toEqual(before.gallery)
  expect(after.placed).toEqual(before.placed)
  // the photo folder was forgotten with the session: every photo reads missing (the old missing hatch), the
  // placed one on its page, the tray offers the review
  const missing = tray(page).getByRole('button', { name: '6 missing' })
  await expect(missing).toBeVisible()
  await expect(page.getByRole('listitem', { name: /1 missing$/ })).toHaveCount(
    1,
  )

  await page.reload()
  await settled(page, 6)
  expect((await bookRead(page)).placed).toEqual(before.placed)
  await expect(missing).toBeVisible()
})

test('a session book adopted into a library is written, and the next visit opens it', async ({
  page,
}) => {
  const libraryFolder = `photobooks-e2e-adopt-${String(Date.now())}`
  await page.goto('/?ui=polka&fixture=painter')
  await expect(topBar(page)).toBeVisible()
  // no library: nothing is saved, the bar has no saving word
  await expect(savingWord(page)).toHaveCount(0)
  const before = await bookRead(page)
  expect(before.placed.length).toBeGreaterThan(0)

  await adoptIntoOpfsLibrary(page, libraryFolder)
  await expect.poll(async () => (await snapshot(page)).libraryOpen).toBe(true)
  await page.mouse.move(2, 450)
  await page.keyboard.press('Control+s')
  await expectSaved(page)
  const bookId = (await snapshot(page)).bookId
  await expect
    .poll(async () => (await storedBooks(page, libraryFolder)).length)
    .toBe(1)

  await page.goto('/?ui=polka')
  await editorOpen(page)
  expect((await snapshot(page)).bookId).toBe(bookId)
  const after = await bookRead(page)
  expect(after.placed).toEqual(before.placed)
  expect(after.gallery).toEqual(before.gallery)
  await expect(savingWord(page)).toHaveText('Saved')
})

test('a reload once the photo folder is bound keeps what was read; Check for new photos reads the rest, each once', async ({
  page,
}) => {
  test.setTimeout(180_000)
  // enough photos that the reading usually still runs once the folder is bound
  const n = 60
  await stubPicker(page, ['Polka', 'Trip'])
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/?ui=polka')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await folder(page, 'Trip', photos(n))
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  // part of the folder read and written: the reload comes before the rest
  await expect
    .poll(
      async () => {
        const s = await snapshot(page).catch(() => null)
        const b = await bookRead(page).catch(() => null)
        return s?.bookId != null && (b?.gallery.length ?? 0) >= 4
      },
      { timeout: 60_000 },
    )
    .toBe(true)
  // the book's photo folder bound first: a reload before that finds every photo missing and has no folder to
  // read on (Gaps in the PR). How far the reading got by then depends on the machine, so the reload may come
  // after the last photo; the test asserts what is kept and that the rest is read, each photo once.
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const api = window.__photobooksProject as unknown as {
            getPhotoRootSessionSnapshot: () => {
              photoFolderLabel: string | null
            }
          }
          return api.getPhotoRootSessionSnapshot().photoFolderLabel === 'Trip'
        }),
      { timeout: 60_000 },
    )
    .toBe(true)
  await page.reload()

  // what was read is kept; Polka does not read on by itself (Gaps in the PR): the tray's Check for new photos
  // reads the rest of the folder, each photo once
  await editorOpen(page)
  await expect(tray(page)).toBeVisible({ timeout: 30_000 })
  await expect
    .poll(async () => (await bookRead(page)).gallery.length, {
      timeout: 30_000,
    })
    .toBeGreaterThan(0)
  await expect(
    tray(page).getByRole('button', { name: /missing$/ }),
  ).toHaveCount(0)
  await expect
    .poll(async () => (await bookRead(page)).importRunning, { timeout: 60_000 })
    .toBe(false)
  await tray(page).locator('.pk-tray-folder').click()
  await page.getByRole('menuitem', { name: 'Check for new photos' }).click()
  await expect
    .poll(async () => (await bookRead(page)).gallery.length, {
      timeout: 120_000,
    })
    .toBe(n)
  const { gallery, names } = await bookRead(page)
  expect(new Set(gallery.map((id) => names[id])).size).toBe(n)
  await expect(tiles(page)).toHaveCount(n)
})
