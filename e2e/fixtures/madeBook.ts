import { expect, type Page } from '@playwright/test'
import { expectStripCount } from './trayStrip'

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
  // the fill adds no pages (fill-adds-no-pages): the pages it used to add come first, one photo a page as its new
  // spreads took them, so every photo still finds a frame (up to the book's page limit, as before)
  const { pages, empty } = await storeRead(page)
  if (photos > empty) {
    const more = 2 * Math.ceil((photos - empty) / 2)
    await page.evaluate((n) => {
      const api = window.__photobooksProject
      if (!api?.dispatchBookOpForTests) throw new Error('no test api')
      api.dispatchBookOpForTests({ type: 'setPageCount', pages: n })
    }, pages + more)
  }
  const fill = tray.locator('.pk-tray-fill')
  await expect(fill).toBeEnabled({ timeout: 30_000 })
  await expect(fill).not.toHaveAttribute('aria-disabled', 'true')
  await fill.click()
  await expect
    .poll(async () => (await storeRead(page)).placed, { timeout: 30_000 })
    .toBeGreaterThan(0)
}
