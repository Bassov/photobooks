import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { fillMadeBook } from './fixtures/madeBook'
import { editorOpen, topBar } from './fixtures/polkaSaving'
import { standInPng } from './fixtures/samplePhotos'

/* making-belongs-to-its-book, new-book-starts-empty: a new book left while its folder is read. The library holds
   `Other` (six photos, filled by the tray's button, one taken off its page by the user); `Trip` (60 photos) is made
   from a folder, its read held before its second batch (`window.__pbHoldRead`). The user goes to Books and opens
   `Other`: no making shows there, its pages stay as they are and its Undo takes the user's step back, also once the
   left read is let go. `Trip`, opened again (at once, or after a reload), reads its folder on and stays empty: the
   app never lays out a folder's book. */

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
    __pbHeldAt?: number
    __pbRelease?: () => void
    /** `src/editor/readHold.ts`: the read waits before `batch` for what this returns. */
    __pbHoldRead?: (batch: number) => Promise<void> | undefined
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
const TRIP_PHOTOS = 60
const OTHER_PHOTOS = 6

test.use({ viewport: { width: 1440, height: 900 } })

type FileSpec = readonly [name: string, bytes: number[]]

const colourOf = (i: number) => {
  const r = (37 * i + 60) % 200
  const g = (91 * i + 30) % 200
  const b = (53 * i + 120) % 200
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`
}
const photos = (prefix: string, n: number): FileSpec[] =>
  Array.from(
    { length: n },
    (_, i) =>
      [
        `${prefix}${String(i + 1).padStart(2, '0')}.png`,
        [...standInPng(300, 200, colourOf(i))],
      ] as const,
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
  id: string
  title: string
  gallery: number
  importRunning: boolean
  /** The placed frames, `spread/frame=photo`, in the book's order. */
  placed: string[]
  spreads: { id: string; frames: { id: string; assetId?: string }[] }[]
}

const bookRead = (page: Page): Promise<BookRead> =>
  page.evaluate(() => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => {
        importRunning: boolean
        book: {
          id: string
          title?: string
          gallery: string[]
          spreads: { id: string; frames: { id: string; assetId?: string }[] }[]
        }
      }
    }
    const { book, importRunning } = api.getBookStoreSnapshot()
    const placed = book.spreads.flatMap((s) =>
      s.frames
        .filter((f) => f.assetId !== undefined)
        .map((f) => `${s.id}/${f.id}=${f.assetId ?? ''}`),
    )
    return {
      id: book.id,
      title: book.title ?? '',
      gallery: book.gallery.length,
      importRunning,
      placed,
      spreads: book.spreads.map((s) => ({
        id: s.id,
        frames: s.frames.map((f) => ({
          id: f.id,
          ...(f.assetId === undefined ? {} : { assetId: f.assetId }),
        })),
      })),
    }
  })

const makingSheet = (page: Page) => page.locator('.pk-table > .pk-making')
const skip = (page: Page) =>
  topBar(page).getByRole('button', { name: 'Skip', exact: true })
const undo = (page: Page) => topBar(page).locator('button[aria-label="Undo"]')

/** The book in the editor is `title` with every photo of its folder read; no making shows. */
async function readInFull(page: Page, title: string, n: number) {
  await editorOpen(page)
  await expect
    .poll(
      async () => {
        const b = await bookRead(page)
        return b.title === title && !b.importRunning ? b.gallery : -1
      },
      { timeout: 120_000 },
    )
    .toBe(n)
  await expect(makingSheet(page)).toHaveCount(0)
}

/** `Trip` read on to its end and left empty: every photo in the tray, none on a page. */
async function tripReadOnEmpty(page: Page) {
  await readInFull(page, 'Trip', TRIP_PHOTOS)
  expect((await bookRead(page)).placed).toEqual([])
}

/** The library `Polka` with `Other` made from its folder (all six placed by the tray's fill), then `Trip` made from
 *  New book…, its read held before batch 1 (16 photos a batch: one batch read, the rest not). */
async function tripHeldWithOther(page: Page) {
  await stubPicker(page, ['Polka', 'Other', 'Trip'])
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await folder(page, 'Other', photos('o', OTHER_PHOTOS))
  await folder(page, 'Trip', photos('t', TRIP_PHOTOS))
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await readInFull(page, 'Other', OTHER_PHOTOS)
  await fillMadeBook(page, OTHER_PHOTOS)
  expect((await bookRead(page)).placed).toHaveLength(OTHER_PHOTOS)

  await topBar(page).getByRole('button', { name: 'Books' }).click()
  await page.evaluate(() => {
    window.__pbHoldRead = (batch) => {
      if (batch < 1) return undefined
      window.__pbHeldAt = batch
      return new Promise<void>((resolve) => {
        window.__pbRelease = resolve
      })
    }
  })
  await page.getByRole('button', { name: 'New book…' }).click()
  await expect
    .poll(() => page.evaluate(() => window.__pbHeldAt), { timeout: 60_000 })
    .toBe(1)
  // a folder's book shows no making: the editor stands on its empty pages
  await expect(makingSheet(page)).toHaveCount(0)
  await expect(skip(page)).toHaveCount(0)
}

/** "Books" while `Trip` is read, then `Other` opened: it shows as itself; with `takeOneOff` the user takes one
 *  photo off a page (one step to undo, one photo unplaced). Resolves with `Other` as the user left it. */
async function leaveForOther(
  page: Page,
  takeOneOff: boolean,
): Promise<BookRead> {
  await topBar(page).getByRole('button', { name: 'Books' }).click()
  await page.getByRole('button', { name: 'Open Other' }).click()
  await editorOpen(page)
  await expect.poll(async () => (await bookRead(page)).title).toBe('Other')
  await expect(makingSheet(page)).toHaveCount(0)
  await expect(skip(page)).toHaveCount(0)
  const opened = await bookRead(page)
  expect(opened.placed).toHaveLength(OTHER_PHOTOS)
  if (!takeOneOff) {
    return opened
  }
  const spread = opened.spreads.find((s) =>
    s.frames.some((f) => f.assetId !== undefined),
  )
  const frame = spread?.frames.find((f) => f.assetId !== undefined)
  await page.evaluate(
    (op) => {
      window.__photobooksProject?.dispatchBookOpForTests(op)
    },
    { type: 'unplace', spreadId: spread?.id ?? '', frameId: frame?.id ?? '' },
  )
  const left = await bookRead(page)
  expect(left.placed).toHaveLength(OTHER_PHOTOS - 1)
  return left
}

/** The held read of `Trip` let go: its batch reads, sees another book open and stops; whatever the making does
 *  after its read runs in the frames that follow. */
async function letGo(page: Page) {
  await page.evaluate(async () => {
    delete window.__pbHoldRead
    window.__pbRelease?.()
    for (let i = 0; i < 30; i += 1) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
  })
  await expect
    .poll(async () => (await bookRead(page)).importRunning)
    .toBe(false)
}

/** `Other` is as the user left it: no making on it, its pages unchanged; a step the user took, Undo takes back. */
async function expectOtherAsLeft(page: Page, left: BookRead) {
  await expect(makingSheet(page)).toHaveCount(0)
  await expect(skip(page)).toHaveCount(0)
  const now = await bookRead(page)
  expect(now.id).toBe(left.id)
  expect(now.placed).toEqual(left.placed)
  expect(now.gallery).toBe(OTHER_PHOTOS)
  if (left.placed.length === OTHER_PHOTOS) {
    return
  }
  await expect(undo(page)).not.toHaveAttribute('aria-disabled', 'true')
  await undo(page).click()
  await expect
    .poll(async () => (await bookRead(page)).placed.length)
    .toBe(OTHER_PHOTOS)
}

test('a new book left for another book with an unplaced photo: that book stays as it is; the new book, opened again at once, reads on and stays empty', async ({
  page,
}) => {
  test.setTimeout(240_000)
  await tripHeldWithOther(page)
  const left = await leaveForOther(page, true)
  await letGo(page)
  await expectOtherAsLeft(page, left)

  await topBar(page).getByRole('button', { name: 'Books' }).click()
  await page.getByRole('button', { name: 'Open Trip' }).click()
  await tripReadOnEmpty(page)
})

test('a new book left for another book with every photo placed, then a reload: the new book, opened again, reads on and stays empty', async ({
  page,
}) => {
  test.setTimeout(240_000)
  await tripHeldWithOther(page)
  const left = await leaveForOther(page, false)
  await letGo(page)
  await expectOtherAsLeft(page, left)

  await page.reload()
  await editorOpen(page)
  await topBar(page).getByRole('button', { name: 'Books' }).click()
  await page.getByRole('button', { name: 'Open Trip' }).click()
  await tripReadOnEmpty(page)
})

test('a new book left for Books only: the new book, opened again at once, reads on and stays empty', async ({
  page,
}) => {
  test.setTimeout(240_000)
  await tripHeldWithOther(page)
  await topBar(page).getByRole('button', { name: 'Books' }).click()
  await expect(page.getByRole('button', { name: 'Open Trip' })).toBeVisible()
  await expect(makingSheet(page)).toHaveCount(0)
  await page.evaluate(() => {
    delete window.__pbHoldRead
    window.__pbRelease?.()
  })

  await page.getByRole('button', { name: 'Open Trip' }).click()
  await tripReadOnEmpty(page)
})
