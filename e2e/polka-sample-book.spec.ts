import type { Locator, Page } from '@playwright/test'
import { BASE, PHOTOS } from '../uikit/src/sample/thailand.data'
import { expect, test } from './fixtures/coverage'

// Designer Spec rd-prod-w1 §9 P08b (item polka-sample-book): Start's sample
// line on A01 and A02 opens the kit's trip as a book with no library (S2),
// writes nothing (S3), ends on reload (S4); the host failing says the toast
// and Start stays (S5). The line's parity with the kit (S1) is in
// polka-start-first-run. The new tree's editor is not rebuilt yet: its way
// back to the books is the session's `leaveEditorForLibrary()`.

const SAMPLE_ORIGIN = new URL(BASE).origin
const FIRST_RUN =
  'Give it a folder of photos and get back a book, already laid out.'
const FAILED =
  'The sample trip did not load. Check the connection and try again.'

/** The parts of the page's test API this spec reads. */
interface Api {
  leaveEditorForLibrary: () => Promise<void>
  listLibraryBooks: () => Promise<
    { ok: true; value: readonly unknown[] } | { ok: false }
  >
  getSnapshot: () => { surface: string; bookId: string | null }
  getBookStoreSnapshot: () => {
    book: {
      title?: string
      settings: { trim: { widthMm: number; heightMm: number } }
      gallery: string[]
    }
  }
}

const api = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __photobooksProject?: Api }
    return w.__photobooksProject !== undefined
  })

/** The sample host: a stand-in picture, or no network at all. */
async function host(page: Page, state: 'up' | 'offline') {
  await page.route(`${SAMPLE_ORIGIN}/**`, async (route) => {
    if (state === 'offline') {
      await route.abort('internetdisconnected')
      return
    }
    await route.fulfill({
      status: 200,
      headers: {
        'access-control-allow-origin': '*',
        'content-type': 'image/webp',
      },
      body: Buffer.from('RIFF'),
    })
  })
}

/** Chrome's folder dialog answers the OPFS folder `Polka`. */
async function stubPicker(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      value: async () => {
        const root = await navigator.storage.getDirectory()
        return root.getDirectoryHandle('Polka', { create: true })
      },
    })
  })
}

const h1 = (page: Page) => page.getByRole('heading', { level: 1 })
const line = (page: Page) => page.locator('.pk-sample')
const tryIt = (page: Page) =>
  page.getByRole('link', { name: 'Try the sample trip' })

async function openStart(page: Page) {
  await page.goto('/?ui=polka')
  await expect(h1(page)).toHaveText(FIRST_RUN)
  await expect.poll(() => api(page)).toBe(true)
}

/** The line says the kit's words and is what paints at the link's centre. */
async function expectLine(page: Page) {
  await expect(line(page)).toHaveText(
    'Try the sample trip91 photos, nothing is saved',
  )
  expect(await topIsInside(tryIt(page))).toBe(true)
}

const topIsInside = (locator: Locator) =>
  locator.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return r.width > 0 && r.height > 0 && top !== null && el.contains(top)
  })

/** Everything a library write would change: every IndexedDB row, the
 *  library folder's files, and the listed books. */
const footprint = (page: Page) =>
  page.evaluate(async () => {
    const rows: Record<string, number> = {}
    for (const { name } of await indexedDB.databases()) {
      if (name === undefined) continue
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open(name)
        open.onsuccess = () => {
          resolve(open.result)
        }
        open.onerror = () => {
          reject(open.error ?? new Error('open'))
        }
      })
      for (const store of db.objectStoreNames) {
        const count = db.transaction(store).objectStore(store).count()
        rows[`${name}/${store}`] = await new Promise<number>((resolve) => {
          count.onsuccess = () => {
            resolve(count.result)
          }
        })
      }
      db.close()
    }
    const files: string[] = []
    const walk = async (dir: FileSystemDirectoryHandle, path: string) => {
      for await (const [name, entry] of (
        dir as unknown as {
          entries: () => AsyncIterable<[string, FileSystemHandle]>
        }
      ).entries()) {
        files.push(`${path}${name}`)
        if (entry.kind === 'directory') {
          await walk(entry as FileSystemDirectoryHandle, `${path}${name}/`)
        }
      }
    }
    await walk(await navigator.storage.getDirectory(), '')
    const project = (window as unknown as { __photobooksProject?: Api })
      .__photobooksProject
    if (!project) throw new Error('no test api')
    const listed = await project.listLibraryBooks()
    return {
      rows,
      files: files.sort(),
      books: listed.ok ? listed.value.length : null,
    }
  })

/** The book on the editor surface. */
const opened = (page: Page) =>
  page.evaluate(() => {
    const project = (window as unknown as { __photobooksProject?: Api })
      .__photobooksProject
    if (!project) throw new Error('no test api')
    const { book } = project.getBookStoreSnapshot()
    return {
      surface: project.getSnapshot().surface,
      bookId: project.getSnapshot().bookId,
      title: book.title,
      trim: book.settings.trim,
      gallery: book.gallery,
    }
  })

const surface = (page: Page) =>
  page.evaluate(
    () =>
      (
        window as unknown as { __photobooksProject?: Api }
      ).__photobooksProject?.getSnapshot().surface,
  )

const leave = (page: Page) =>
  page.evaluate(async () => {
    const project = (window as unknown as { __photobooksProject?: Api })
      .__photobooksProject
    if (!project) throw new Error('no test api')
    await project.leaveEditorForLibrary()
  })

/** S2: the kit's trip, no library, the photos in the kit's order. */
async function expectSample(page: Page) {
  await expect.poll(() => surface(page)).toBe('editor')
  const book = await opened(page)
  expect(book).toEqual({
    surface: 'editor',
    bookId: null,
    title: 'Thailand, summer 2026',
    trim: { widthMm: 280, heightMm: 210 },
    gallery: PHOTOS.map((photo) => `sample-${photo.id}`),
  })
  expect(book.gallery).toHaveLength(91)
}

test('A01: the sample line opens the trip with no library; back is A01, nothing written; reload is Start', async ({
  page,
}) => {
  await host(page, 'up')
  await openStart(page)
  await expectLine(page)
  const before = await footprint(page)

  await tryIt(page).click()
  await expectSample(page)

  await leave(page)
  await expect(h1(page)).toHaveText(FIRST_RUN)
  expect(await surface(page)).toBe('welcome')
  await expectLine(page)
  expect(await footprint(page)).toEqual(before)

  await page.reload()
  await expect(h1(page)).toHaveText(FIRST_RUN)
  await expect.poll(() => api(page)).toBe(true)
  expect(await surface(page)).toBe('welcome')
  expect((await opened(page)).title).not.toBe('Thailand, summer 2026')
  expect(await footprint(page)).toEqual(before)
})

test('A02: the sample from a chosen library leaves its books and files as they were', async ({
  page,
}) => {
  await host(page, 'up')
  await stubPicker(page)
  await openStart(page)
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  const chosen = page.getByRole('heading', { name: 'Books are kept in Polka' })
  await expect(chosen).toBeVisible()
  await expectLine(page)
  const before = await footprint(page)
  expect(before.books).toBe(0)

  await tryIt(page).click()
  await expectSample(page)

  await leave(page)
  await expect(chosen).toBeVisible()
  expect(await surface(page)).toBe('library')
  await expectLine(page)
  expect(await footprint(page)).toEqual(before)
})

test('offline: the sample says its toast and Start stays', async ({ page }) => {
  await host(page, 'offline')
  await openStart(page)

  await tryIt(page).click()
  await expect(
    page.locator('.pk-toast:not([data-exiting])').filter({ hasText: FAILED }),
  ).toHaveCount(1)
  await expect(h1(page)).toHaveText(FIRST_RUN)
  expect(await surface(page)).toBe('welcome')
  await expect(tryIt(page)).toBeEnabled()
})
