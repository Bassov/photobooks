import { expect, type Page } from '@playwright/test'
import { expectStripCount } from './trayStrip'

/** Generic's page limit, the limit the tray's fill added spreads within before fill-adds-no-pages. */
const MAX_PAGES = 120

interface StoreRead {
  importRunning: boolean
  gallery: number
  placed: number
  /** The book's pages: a single first and last page, two on every spread between. */
  pages: number
  /** Its empty photo frames (not text, not locked). */
  empty: number
}

const storeRead = (page: Page): Promise<StoreRead> =>
  page.evaluate(() => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => {
        importRunning: boolean
        book: {
          gallery: string[]
          spreads: {
            frames: { assetId?: string; kind?: string; locked?: boolean }[]
          }[]
        }
      }
    }
    const { book, importRunning } = api.getBookStoreSnapshot()
    const frames = book.spreads.flatMap((s) => s.frames)
    const n = book.spreads.length
    return {
      importRunning,
      gallery: book.gallery.length,
      placed: frames.filter((f) => f.assetId !== undefined).length,
      pages: n <= 1 ? n : 2 * (n - 1),
      empty: frames.filter(
        (f) =>
          f.assetId === undefined && f.kind !== 'text' && f.locked !== true,
      ).length,
    }
  })

/**
 * The book made from a folder of `photos` photos, read to its end and filled by the person (new-book-starts-empty:
 * the app never lays out a folder's book): the tray holds every photo, its reading line is gone, then the pages for
 * the photos are set (a step of their own) and its `Fill empty frames` is pressed and frames hold photos. Call it
 * once the editor stands on the new book. The fill is one step of the book's history (Undo takes it back).
 */
export async function fillMadeBook(page: Page, photos: number) {
  const tray = page.locator('.pk-frame-tray > .pk-tray')
  await expect
    .poll(
      async () => {
        const now = await storeRead(page)
        return now.importRunning ? -1 : now.gallery
      },
      { timeout: 60_000 },
    )
    .toBe(photos)
  // the strip draws only the tiles in view: its row count is the photos it holds
  await expectStripCount(tray.locator('.pk-tray-strip'), photos, 30_000)
  // a new book from a folder holds no photo of it on its pages
  expect((await storeRead(page)).placed).toBe(0)
  // the fill adds no pages (fill-adds-no-pages): the spreads it used to add come first, as it added them (two photos
  // a spread, before the last page, within Generic's 120 pages), so the book is as long as before the change
  const { pages, empty } = await storeRead(page)
  const spreads = Math.min(
    Math.ceil(Math.max(0, photos - empty) / 2),
    Math.floor((MAX_PAGES - pages) / 2),
  )
  if (spreads > 0) {
    await page.evaluate((n) => {
      const api = window.__photobooksProject as unknown as {
        dispatchBookOpForTests: (op: Record<string, unknown>) => void
        getBookStoreSnapshot: () => { book: { spreads: unknown[] } }
      }
      for (let k = 0; k < n; k += 1) {
        const at = Math.max(
          1,
          api.getBookStoreSnapshot().book.spreads.length - 1,
        )
        api.dispatchBookOpForTests({ type: 'addSpread', index: at })
      }
    }, spreads)
  }
  const fill = tray.locator('.pk-tray-fill')
  await expect(fill).toBeEnabled({ timeout: 30_000 })
  await expect(fill).not.toHaveAttribute('aria-disabled', 'true')
  await fill.click()
  await expect
    .poll(async () => (await storeRead(page)).placed, { timeout: 30_000 })
    .toBeGreaterThan(0)
}
