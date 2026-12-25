import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { editorOpen, snapshot, storedBooks } from './fixtures/polkaSaving'
import { standInPng } from './fixtures/samplePhotos'

/* polka-import-survives-reload: a reload while a new book's folder is read. The test holds the read before a
   batch (`window.__pbHoldRead`, no timing), reloads (a) right after the new book's first saved state, before any
   photo is read, and (b) in the middle of the read; both times Polka reads on by itself with the making's
   `Reading photos` row, and every photo of the folder ends in the tray, painted, none missing, none twice. */

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
    __pbHeldAt?: number
    __pbRows?: string[]
    /** `src/editor/readHold.ts`: the read waits before `batch` for what this returns. */
    __pbHoldRead?: (batch: number) => Promise<void> | undefined
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'

test.use({ viewport: { width: 1440, height: 900 } })

type FileSpec = readonly [name: string, bytes: number[]]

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

/** Every page load records each run row the tray stands (`Reading photos`, `Checking photos`) in order of first
 *  sight, however short it stands: the resumed read of a few photos ends faster than a poll. */
async function recordRows(page: Page) {
  await page.addInitScript(() => {
    window.__pbRows = []
    new MutationObserver(() => {
      for (const row of document.querySelectorAll('.pk-tray-l2')) {
        const label = /^(Reading|Checking) photos/.exec(row.textContent)?.[0]
        if (label !== undefined && !window.__pbRows?.includes(label))
          window.__pbRows?.push(label)
      }
    }).observe(document, {
      subtree: true,
      childList: true,
      characterData: true,
    })
  })
}

/** Holds this page's folder reads from batch `from` on, for good (a reload ends the page and the hold). */
async function holdReadFrom(page: Page, from: number) {
  await page.evaluate((at) => {
    window.__pbHoldRead = (batch) => {
      if (batch < at) return undefined
      window.__pbHeldAt = batch
      return new Promise<void>(() => undefined)
    }
  }, from)
}

interface BookRead {
  gallery: string[]
  names: Record<string, string>
  importRunning: boolean
  /** Photos in frames. */
  placed: number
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
      .filter((f) => f.assetId !== undefined).length
    return { gallery: book.gallery, names, importRunning, placed }
  })

const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')
const tiles = (page: Page) => tray(page).locator('.pk-tray-strip [data-photo]')

const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const near = (a: number[] | undefined, b: number[], tol = 24) =>
  a !== undefined && b.every((v, i) => Math.abs((a[i] ?? 0) - v) <= tol)

/** The library `Polka` chosen, the folder `Trip` of `n` photos written, the read held from `from`; then the
 *  making starts and the test waits until the read is held. */
async function makeHeld(page: Page, n: number, from: number) {
  await stubPicker(page, ['Polka', 'Trip'])
  await recordRows(page)
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/?ui=polka')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await folder(page, 'Trip', photos(n))
  await holdReadFrom(page, from)
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await expect
    .poll(() => page.evaluate(() => window.__pbHeldAt), { timeout: 60_000 })
    .toBe(from)
}

/** After the reload: Polka reads the rest on by itself, in the `Reading photos` row; every photo of the folder
 *  once in the tray, painted, none missing. */
async function readOnToAll(page: Page, n: number) {
  await editorOpen(page)
  await expect(tray(page)).toBeVisible({ timeout: 30_000 })
  await expect
    .poll(
      async () => {
        const b = await bookRead(page)
        return b.importRunning ? -1 : b.gallery.length
      },
      { timeout: 120_000 },
    )
    .toBe(n)
  const { gallery, names } = await bookRead(page)
  expect(new Set(gallery.map((id) => names[id])).size).toBe(n)
  await expect(tiles(page)).toHaveCount(n, { timeout: 30_000 })
  await expect(
    tray(page).getByRole('button', { name: /missing$/ }),
  ).toHaveCount(0)
  // the rows the tray stood since the reload: the read went on as the read, never as a check
  await expect
    .poll(() => page.evaluate(() => window.__pbRows ?? []))
    .toEqual(['Reading photos'])
  // the making goes on to its end: the read photos land in the book
  await expect
    .poll(async () => (await bookRead(page)).placed, { timeout: 30_000 })
    .toBeGreaterThan(0)
  // the tiles at the start, middle and end of the strip paint their own photo (a missing one paints none)
  for (const at of [0, Math.floor(n / 2), n - 1]) {
    const id = gallery[at] ?? ''
    const el = tray(page).locator(`.pk-tray-strip [data-photo="${id}"]`)
    await el.scrollIntoViewIfNeeded()
    const i = Number(/p(\d+)/.exec(names[id] ?? '')?.[1]) - 1
    await expect
      .poll(
        async () => {
          const box = await el.boundingBox()
          const [px] = await pixelsAt(el, [
            { x: (box?.width ?? 0) * 0.6, y: (box?.height ?? 0) * 0.6 },
          ])
          // the making placed it: a placed photo's tile is its own colour faded (about 60 % white over it)
          const want = rgb(colourOf(i))
          const faded = want.map((v) => v + (255 - v) * 0.6)
          return near(px, want) || near(px, faded)
            ? 'painted'
            : JSON.stringify({ tile: names[id], px })
        },
        { timeout: 30_000 },
      )
      .toBe('painted')
  }
}

test('a reload right after the new book is first saved, before a photo is read: Polka reads the whole folder', async ({
  page,
}) => {
  test.setTimeout(180_000)
  const n = 20
  await makeHeld(page, n, 0)
  // the new book is written before the read starts: the reload finds it
  await expect
    .poll(async () => (await storedBooks(page, 'Polka')).length)
    .toBe(1)
  const bookId = (await snapshot(page)).bookId
  expect(bookId).not.toBeNull()
  await page.reload()
  await readOnToAll(page, n)
  expect((await snapshot(page)).bookId).toBe(bookId)
})

test('a reload in the middle of the read: Polka reads on, each photo once', async ({
  page,
}) => {
  test.setTimeout(180_000)
  const n = 40
  // 16 photos a batch: held after two batches, the third not read
  await makeHeld(page, n, 2)
  await expect
    .poll(async () => (await bookRead(page)).gallery.length)
    .toBeGreaterThan(0)
  await page.reload()
  await readOnToAll(page, n)
})
