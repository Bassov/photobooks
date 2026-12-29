import path from 'node:path'
import type { Browser, Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { fillMadeBook } from './fixtures/madeBook'
import { pixelsAt } from './fixtures/paintProbe'
import { editorOpen } from './fixtures/polkaSaving'
import {
  expectPolkaSurface,
  polkaTopBar,
  polkaBookReady,
} from './fixtures/polkaHost'
import { polkaPrint, readExportBytes } from './fixtures/printJob'
import { standInPng } from './fixtures/samplePhotos'

/* book-switch-forgets-photos: a photo's id is a counter that starts again at each page load plus the file name, so
   two books each made first after a page load from folders with the same file names hold equal ids. Going from one
   to the other, each shows (tray tiles, painted) and prints (the saved PDF, rendered) its own photos, never the
   other book's; with the second book's folder gone, its PDF holds no photo of the first one either. */

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
  }
}

const ROOT = path.resolve(import.meta.dirname, '..')
const PAGES = path.join(ROOT, 'scripts/pdf-pages.mjs')
const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
const LIBRARY = 'Polka'
const RED = '#c03020'
const BLUE = '#2050c0'
const NAMES = ['p01.png', 'p02.png'] as const

test.use({ viewport: { width: 1440, height: 900 } })

interface PagesScript {
  pdfjsDir: () => string
  renderPdfPages: (input: object) => Promise<{
    count: number
    pages: { png: Buffer }[]
  }>
}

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

/** The next folder dialogs answer `answers`. */
const answerPicker = (page: Page, answers: string[]) =>
  page.evaluate((given) => {
    window.__pickerCalls = 0
    window.__pickerAnswers = given
  }, answers)

/** An OPFS folder `name` holding `NAMES`, every photo painted `colour`. */
async function folder(page: Page, name: string, colour: string) {
  const files = NAMES.map((file) => [file, [...standInPng(600, 400, colour)]])
  await page.evaluate(
    async ({ name, files }) => {
      const root = await navigator.storage.getDirectory()
      const dir = await root.getDirectoryHandle(name, { create: true })
      for (const [file, bytes] of files) {
        const handle = await dir.getFileHandle(String(file), { create: true })
        const writable = await handle.createWritable()
        await writable.write(new Uint8Array(bytes as number[]))
        await writable.close()
      }
    },
    { name, files },
  )
}

const removeFolder = (page: Page, name: string) =>
  page.evaluate(async (name) => {
    const root = await navigator.storage.getDirectory()
    await root.removeEntry(name, { recursive: true })
  }, name)

interface Read {
  title: string
  gallery: string[]
  importRunning: boolean
}

const bookRead = (page: Page): Promise<Read> =>
  page.evaluate(() => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => {
        importRunning: boolean
        book: { title?: string; gallery: string[] }
      }
    }
    const { book, importRunning } = api.getBookStoreSnapshot()
    return { title: book.title ?? '', gallery: book.gallery, importRunning }
  })

const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')
const tile = (page: Page, id: string): Locator =>
  tray(page).locator(`.pk-tray-strip [data-photo="${id}"]`)

/** The editor on a book of `n` photos, no read running and the making's show over. */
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

/** Red or blue, by which channel leads (a placed photo's tile is drawn faded, the hue stays). */
const hue = (px: number[] | undefined): string => {
  const [r = 0, , b = 0] = px ?? []
  if (Math.abs(r - b) < 40) return 'grey'
  return r > b ? 'red' : 'blue'
}

/** Every tray tile of the open book paints `want` (red / blue). */
async function expectTiles(page: Page, want: string) {
  const { gallery } = await bookRead(page)
  for (const id of gallery) {
    const el = tile(page, id)
    await el.scrollIntoViewIfNeeded()
    await expect
      .poll(
        async () => {
          const b = await el.boundingBox()
          const [px] = await pixelsAt(el, [
            { x: (b?.width ?? 0) * 0.5, y: (b?.height ?? 0) * 0.5 },
          ])
          return hue(px)
        },
        { timeout: 30_000, message: `tile ${id}` },
      )
      .toBe(want)
  }
}

/** The tray tiles of the open book never paint `colour` (red / blue): a placeholder or the book's own. */
async function expectNoTile(page: Page, colour: string) {
  const { gallery } = await bookRead(page)
  for (const id of gallery) {
    const el = tile(page, id)
    await el.scrollIntoViewIfNeeded()
    const b = await el.boundingBox()
    const [px] = await pixelsAt(el, [
      { x: (b?.width ?? 0) * 0.5, y: (b?.height ?? 0) * 0.5 },
    ])
    expect(hue(px), `tile ${id}`).not.toBe(colour)
  }
}

/** Books → `Open <title>`; the editor on it, `n` photos. */
async function openBook(page: Page, title: string, n: number) {
  await polkaTopBar(page).getByRole('button', { name: 'Books' }).click()
  await expectPolkaSurface(page, 'library')
  await page.getByRole('button', { name: `Open ${title}`, exact: true }).click()
  await settled(page, n)
  expect((await bookRead(page)).title).toBe(title)
}

/** How many of the PDF's rendered pixels (every page) are painted red, and how many blue. */
async function pdfColours(
  browser: Browser,
  bytes: Uint8Array,
): Promise<{ red: number; blue: number }> {
  const { renderPdfPages, pdfjsDir } = (await import(PAGES)) as PagesScript
  const rendered = await renderPdfPages({
    browser,
    bytes: Buffer.from(bytes),
    libDir: pdfjsDir(),
    scale: 0.25,
  })
  // Each page's PNG decoded in a blank page; a pixel within 24 of a colour on every channel counts for it.
  const counter = await browser.newPage()
  try {
    return await counter.evaluate(
      async ({ pngs, colours }) => {
        const rgb = (hex: string) =>
          [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
        const wants = colours.map(rgb)
        const counts = colours.map(() => 0)
        for (const b64 of pngs) {
          const blob = await (
            await fetch(`data:image/png;base64,${b64}`)
          ).blob()
          const bitmap = await createImageBitmap(blob)
          const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
          const context = canvas.getContext('2d')
          if (context === null) throw new Error('no 2d context')
          context.drawImage(bitmap, 0, 0)
          const { data } = context.getImageData(
            0,
            0,
            bitmap.width,
            bitmap.height,
          )
          for (let i = 0; i < data.length; i += 4) {
            wants.forEach((want, k) => {
              if (want.every((v, c) => Math.abs((data[i + c] ?? 0) - v) <= 24))
                counts[k] = (counts[k] ?? 0) + 1
            })
          }
        }
        return { red: counts[0] ?? 0, blue: counts[1] ?? 0 }
      },
      {
        pngs: rendered.pages.map((one) => one.png.toString('base64')),
        colours: [RED, BLUE],
      },
    )
  } finally {
    await counter.close()
  }
}

/** Finish → Save PDF of the open book; its pages' file, rendered. */
async function printedColours(page: Page, browser: Browser) {
  const [pagesFile = ''] = await polkaPrint(page)
  const bytes = await readExportBytes(page, LIBRARY, pagesFile)
  await page.keyboard.press('Escape')
  return pdfColours(browser, bytes)
}

test('two books with equal photo ids each show and print their own photos, the second folder readable or gone', async ({
  page,
  browser,
}) => {
  test.setTimeout(300_000)
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await stubPicker(page, [LIBRARY, 'Alpha'])
  await page.goto('/')
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory()
    for (const name of ['Polka', 'Alpha', 'Beta']) {
      await root.removeEntry(name, { recursive: true }).catch(() => undefined)
    }
  })
  await page.reload()

  // Book A, first after a page load: the library, then a folder of red photos.
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await folder(page, 'Alpha', RED)
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await settled(page, NAMES.length)
  const idsA = (await bookRead(page)).gallery
  await expectTiles(page, 'red')

  // An empty book is the last one open, so the next page load starts its counter again.
  await page.evaluate(async () => {
    const api = window.__photobooksProject
    if (!api) throw new Error('no test api')
    const made = await api.createBookInLibrary('Empty')
    if (!made.ok) throw new Error(made.code)
  })
  await polkaBookReady(page, { saved: true })
  await page.reload()
  await editorOpen(page)

  // Book B, first after this page load: the same file names, blue photos; the same ids as A's.
  await folder(page, 'Beta', BLUE)
  await answerPicker(page, ['Beta'])
  await polkaTopBar(page).getByRole('button', { name: 'Books' }).click()
  await expectPolkaSurface(page, 'library')
  await page.getByRole('button', { name: 'New book…' }).click()
  await settled(page, NAMES.length)
  // a folder's book starts empty: B's photos go on its pages with the tray's fill, so its PDF prints them
  await fillMadeBook(page, NAMES.length)
  await polkaBookReady(page, { saved: true })
  expect((await bookRead(page)).gallery).toEqual(idsA)
  await expectTiles(page, 'blue')

  // There and back, B's folder readable: each shows its own, and B's PDF holds B's photos only.
  await openBook(page, 'Alpha', NAMES.length)
  await expectTiles(page, 'red')
  await openBook(page, 'Beta', NAMES.length)
  await expectTiles(page, 'blue')
  const readable = await printedColours(page, browser)
  expect(readable.red).toBe(0)
  expect(readable.blue).toBeGreaterThan(0)

  // B's folder gone: A shows its own; B never shows nor prints A's photos.
  await removeFolder(page, 'Beta')
  await openBook(page, 'Alpha', NAMES.length)
  await expectTiles(page, 'red')
  await openBook(page, 'Beta', NAMES.length)
  await expectNoTile(page, 'red')
  const gone = await printedColours(page, browser)
  expect(gone.red).toBe(0)
})
