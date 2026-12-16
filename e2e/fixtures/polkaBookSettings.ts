import type { Locator, Page } from '@playwright/test'
import { expect } from './coverage'

/* Book settings in the new editor (Designer Spec rd-prod-w5 §8 P37b, P37c): open the test library's book, open the
   popover by the bar's size button, seed the library's print shops and the book's shop through the library folder. */

export const pop = (page: Page) => page.locator('.pk-bs')
export const sizeButton = (page: Page) => page.locator('.pk-topbar .pk-size')
/** The size button's `W × H cm`. */
export const topSize = (page: Page) =>
  sizeButton(page).locator('.pk-size-parts > span').first()
export const pageSize = (page: Page) =>
  pop(page).getByRole('button', { name: /Page size/ })

export async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = window.__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

/** A faded-in layer's settled state. */
export async function settled(loc: Locator) {
  await expect(loc).toBeVisible()
  await expect(loc).not.toHaveAttribute('data-entering')
  await expect.poll(() => css(loc, 'opacity')).toBe('1')
}

/** The session has a book open and nothing pending. */
async function bookOpen(page: Page) {
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect(page.locator('header.pk-topbar')).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = window.__photobooksProject?.getSnapshot() as
          | {
              restorePending: boolean
              actionBusy: boolean
              bookId: string | null
            }
          | undefined
        return (
          s !== undefined &&
          !s.restorePending &&
          !s.actionBusy &&
          s.bookId !== null
        )
      }),
    )
    .toBe(true)
}

/** `?ui=polka&testLibrary` opens the test library's book in the new editor at `size` (the kit's sample book: 280 ×
 *  210 mm, 110 pages, by default). */
export async function openProduct(
  page: Page,
  size: { widthMm: number; heightMm: number; pages: number } = {
    widthMm: 280,
    heightMm: 210,
    pages: 110,
  },
) {
  await page.goto('/?ui=polka&testLibrary')
  await bookOpen(page)
  await dispatch(page, {
    type: 'setTrim',
    widthMm: size.widthMm,
    heightMm: size.heightMm,
  })
  await dispatch(page, { type: 'setPageCount', pages: size.pages })
  await page.evaluate(() => document.fonts.ready)
}

/**
 * The library's own print shops (`library.json` `printProfiles`) and the book's shop id (`book.json`), written into
 * the test library's folder; the page then loads again and opens the book with them, as a library made elsewhere.
 */
export async function seedLibrary(
  page: Page,
  seed: { printProfiles?: readonly object[]; bookShop?: string },
) {
  // `saveBookNow` only starts the save: the files are written once it has landed, or the save still in flight (or
  // the leave copy the reload keeps of unsaved edits) puts the book back without the seeded shop.
  await page.evaluate(() => {
    ;(
      window.__photobooksProject as unknown as { saveBookNow: () => void }
    ).saveBookNow()
  })
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = window.__photobooksProject?.getSnapshot() as
          { savePhase: string; dirty: boolean } | undefined
        return s?.savePhase === 'idle' && !s.dirty
      }),
    )
    .toBe(true)
  await page.evaluate(async ({ printProfiles, bookShop }) => {
    const root = await (
      await navigator.storage.getDirectory()
    ).getDirectoryHandle('photobooks-e2e-library')
    const write = async (dir: FileSystemDirectoryHandle, doc: object) => {
      const file = await dir.getFileHandle(
        dir === root ? 'library.json' : 'book.json',
        { create: true },
      )
      const out = await file.createWritable()
      await out.write(JSON.stringify(doc))
      await out.close()
    }
    if (printProfiles) {
      await write(root, {
        schemaVersion: 4,
        books: {},
        templates: [],
        printProfiles,
        defaultPrintProfileId: 'generic',
      })
    }
    if (bookShop !== undefined) {
      const dir = await (
        await root.getDirectoryHandle('books')
      ).getDirectoryHandle('session-book')
      const book = JSON.parse(
        await (await (await dir.getFileHandle('book.json')).getFile()).text(),
      ) as Record<string, unknown>
      await write(dir, {
        ...book,
        printProfile: { id: bookShop, overrides: {} },
      })
    }
  }, seed)
  await page.reload()
  await bookOpen(page)
  if (seed.bookShop !== undefined) {
    // the book opened again names the seeded shop
    await expect
      .poll(() =>
        page.evaluate(() => {
          const api = window.__photobooksProject as unknown as {
            getBookStoreSnapshot: () => {
              book: { printProfile?: { id: string } }
            }
          }
          return api.getBookStoreSnapshot().book.printProfile?.id
        }),
      )
      .toBe(seed.bookShop)
  }
  await page.evaluate(() => document.fonts.ready)
}

/** Spread `index` open on the table (the frame's test seam stands in for its click in the whole book). */
export async function openSpread(page: Page, index: number) {
  await page.evaluate((i) => {
    const frame = (
      window as unknown as { __polkaFrame?: { open: (n: number) => void } }
    ).__polkaFrame
    if (!frame) throw new Error('no __polkaFrame')
    frame.open(i)
  }, index)
  await expect(
    page.locator('.spread-view:not(.spread-view--thumb)').first(),
  ).toBeVisible()
}

/** Book settings opened by the size button, as the user opens it. */
export async function openSettings(page: Page) {
  await sizeButton(page).click()
  await settled(pop(page))
}
