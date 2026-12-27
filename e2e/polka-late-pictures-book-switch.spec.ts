import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { editorOpen } from './fixtures/polkaSaving'
import {
  expectPolkaSurface,
  polkaTopBar,
  polkaBookReady,
} from './fixtures/polkaHost'
import { standInPng } from './fixtures/samplePhotos'

/* late-pictures-stay-in-their-book: two books made first after a page load from folders with the same file names
   hold equal photo ids. Book A is left while its import still runs, for B: B's tiles paint its own photos, never
   one A's import finished after the switch; back in A and in B again, each shows its own. */

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
const RED = '#c03020'
const BLUE = '#2050c0'
const NAMES = Array.from(
  { length: 24 },
  (_, i) => `p${String(i + 1).padStart(2, '0')}.png`,
)

test.use({ viewport: { width: 1440, height: 900 } })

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

/** An OPFS folder `name` holding `NAMES`, every photo painted `colour`. */
async function folder(page: Page, name: string, colour: string) {
  const bytes = [...standInPng(1600, 1200, colour)]
  await page.evaluate(
    async ({ name, names, bytes }) => {
      const root = await navigator.storage.getDirectory()
      const dir = await root.getDirectoryHandle(name, { create: true })
      for (const file of names) {
        const handle = await dir.getFileHandle(file, { create: true })
        const writable = await handle.createWritable()
        await writable.write(new Uint8Array(bytes))
        await writable.close()
      }
    },
    { name, names: NAMES, bytes },
  )
}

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
      { timeout: 90_000 },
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

/** The tile's hue, scrolled into view first; `detached` while the strip re-renders it. */
const tileHue = async (el: Locator): Promise<string> => {
  try {
    await el.scrollIntoViewIfNeeded({ timeout: 2_000 })
  } catch {
    return 'detached'
  }
  const b = await el.boundingBox()
  const [px] = await pixelsAt(el, [
    { x: (b?.width ?? 0) * 0.5, y: (b?.height ?? 0) * 0.5 },
  ])
  return hue(px)
}

/** Every tray tile of the open book paints `want`, and none ever paints `never` on the way. */
async function expectTiles(page: Page, want: string, never: string) {
  const { gallery } = await bookRead(page)
  for (const id of gallery) {
    const el = tile(page, id)
    await expect
      .poll(
        async () => {
          const seen = await tileHue(el)
          expect(seen, `tile ${id}`).not.toBe(never)
          return seen
        },
        { timeout: 60_000, message: `tile ${id}` },
      )
      .toBe(want)
  }
}

/** Books → `Open <title>`. */
async function openFromBooks(page: Page, title: string) {
  await polkaTopBar(page).getByRole('button', { name: 'Books' }).click()
  await expectPolkaSurface(page, 'library')
  await page.getByRole('button', { name: `Open ${title}`, exact: true }).click()
}

test('a book left during its import never shows its pictures in the book opened next, there and back', async ({
  page,
}) => {
  test.setTimeout(420_000)
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await stubPicker(page, ['Polka', 'Beta'])
  await page.goto('/')
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory()
    for (const name of ['Polka', 'Alpha', 'Beta']) {
      await root.removeEntry(name, { recursive: true }).catch(() => undefined)
    }
  })
  await page.reload()

  // Book B, first after a page load: blue photos.
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await folder(page, 'Beta', BLUE)
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await settled(page, NAMES.length)
  await polkaBookReady(page, { saved: true })
  const idsB = (await bookRead(page)).gallery

  // An empty book is the last one open, so the next page load starts its counter again.
  await page.evaluate(async () => {
    const api = window.__photobooksProject
    if (!api) throw new Error('no test api')
    const made = await api.createBookInLibrary('Empty')
    if (!made.ok) throw new Error(made.code)
  })
  await polkaBookReady(page, { saved: true })
  await page.evaluate(() => {
    window.__pickerAnswers = ['Alpha']
  })
  await page.reload()
  await editorOpen(page)
  await page.evaluate(() => {
    window.__pickerCalls = 0
    window.__pickerAnswers = ['Alpha']
  })

  // Book A, first after this page load: the same file names (the same ids), red photos; left at once for B.
  await folder(page, 'Alpha', RED)
  await polkaTopBar(page).getByRole('button', { name: 'Books' }).click()
  await expectPolkaSurface(page, 'library')
  await page.getByRole('button', { name: 'New book…' }).click()
  await editorOpen(page)
  await expect
    .poll(async () => (await bookRead(page)).gallery.length, {
      timeout: 30_000,
    })
    .toBeGreaterThan(0)
  const leftDuringImport = (await bookRead(page)).importRunning
  await openFromBooks(page, 'Beta')
  await settled(page, NAMES.length)
  expect((await bookRead(page)).gallery).toEqual(idsB)
  await expectTiles(page, 'blue', 'red')
  test.info().annotations.push({
    type: 'left-during-import',
    description: String(leftDuringImport),
  })

  // There and back: A shows its own red photos (its ids equal B's), B its blue ones.
  await openFromBooks(page, 'Alpha')
  await settled(page, NAMES.length)
  expect((await bookRead(page)).gallery).toEqual(idsB)
  await expectTiles(page, 'red', 'blue')
  await openFromBooks(page, 'Beta')
  await settled(page, NAMES.length)
  await expectTiles(page, 'blue', 'red')
})
