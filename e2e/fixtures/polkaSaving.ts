import type { Locator, Page } from '@playwright/test'
import { expect } from './coverage'
import { OPFS_MID_WRITE, readOpfsText } from './opfsText'

/* Saving, reopening and the library on Polka (e2e-saving-polka): the test library's book opened in the new editor,
   the bar's saving word, the session and the files the library folder holds. */

export const TEST_LIBRARY = 'photobooks-e2e-library'

interface Snap {
  restorePending: boolean
  actionBusy: boolean
  bookId: string | null
  surface: string
  savePhase: string
  dirty: boolean
  accessPhase: string
  libraryOpen: boolean
}

export interface BookFrame {
  id: string
  kind?: string
  assetId?: string
  locked?: boolean
  text?: string
  rect: { x: number; y: number; width: number; height: number }
}

export interface BookSpread {
  id: string
  frames: BookFrame[]
}

/** The session snapshot (src/editor/projectSession.ts `ProjectSessionSnapshot`). */
export const snapshot = (page: Page): Promise<Snap> =>
  page.evaluate(() => window.__photobooksProject?.getSnapshot() as Snap)

/** The book in the store now. */
export const bookNow = (
  page: Page,
): Promise<{ title?: string; spreads: BookSpread[]; gallery?: unknown }> =>
  page.evaluate(
    () =>
      (
        window.__photobooksProject as unknown as {
          getBookStoreSnapshot: () => {
            book: { title?: string; spreads: BookSpread[] }
          }
        }
      ).getBookStoreSnapshot().book,
  )

export async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = window.__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** The editor shows a library book, nothing in flight, the frame's test seam up. */
export async function editorOpen(page: Page): Promise<void> {
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
    { timeout: 20_000 },
  )
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const s = window.__photobooksProject?.getSnapshot() as
            Snap | undefined
          return (
            s !== undefined &&
            !s.restorePending &&
            !s.actionBusy &&
            s.bookId !== null &&
            (window as unknown as { __polkaFrame?: unknown }).__polkaFrame !==
              undefined
          )
        }),
      { timeout: 20_000 },
    )
    .toBe(true)
}

/** `?ui=polka&testLibrary` at 1440 × 900: the test library's book in the editor. */
export async function openTestLibraryBook(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/?ui=polka&testLibrary')
  await editorOpen(page)
}

export const topBar = (page: Page): Locator => page.locator('header.pk-topbar')

/** The bar's saving word (uikit SavingWord): `Saved`, `Unsaved changes`, `Saving…`. */
export const savingWord = (page: Page): Locator =>
  topBar(page).locator('.pk-saved')

/** Nothing waits to be written: the word reads Saved and the session agrees. */
export async function expectSaved(page: Page): Promise<void> {
  await expect(savingWord(page)).toHaveText('Saved', { timeout: 20_000 })
  await expect
    .poll(async () => {
      const s = await snapshot(page)
      return s.savePhase === 'idle' && !s.dirty
    })
    .toBe(true)
}

/** Every `books/<id>/book.json` of an OPFS library folder, as text (a file mid-write is skipped). */
export function storedBooks(
  page: Page,
  folder: string = TEST_LIBRARY,
): Promise<string[]> {
  return page.evaluate(async (name) => {
    const root = await navigator.storage.getDirectory()
    const lib = await root.getDirectoryHandle(name)
    const books = await lib.getDirectoryHandle('books')
    const out: string[] = []
    for await (const entry of books.values()) {
      if (entry.kind !== 'directory') continue
      try {
        const file = await entry.getFileHandle('book.json')
        out.push(await (await file.getFile()).text())
      } catch {
        // a book folder mid-write
      }
    }
    return out
  }, folder)
}

/** The library folder's `library.json`; null mid-write (a poll tries again). */
export async function libraryJson(
  page: Page,
  folder: string = TEST_LIBRARY,
): Promise<Record<string, unknown> | null> {
  const text = await readOpfsText(page, [folder, 'library.json'])
  if (text === OPFS_MID_WRITE) return null
  try {
    return JSON.parse(text) as Record<string, unknown>
  } catch {
    return null
  }
}

/** The open spread `index` on the table (the frame's test seam stands in for its click in the whole book). */
export async function openSpread(page: Page, index: number): Promise<void> {
  await page.evaluate((i) => {
    ;(
      window as unknown as { __polkaFrame?: { open: (n: number) => void } }
    ).__polkaFrame?.open(i)
  }, index)
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
}

/** The switch on Design; the design table up. */
export async function toDesign(page: Page): Promise<void> {
  await page
    .locator('.pk-mode')
    .getByRole('radio', { name: 'Design', exact: true })
    .click()
  await expect(page.locator('.pk-design-table')).toBeVisible()
}

/** Pages 2–3 of a 20-page 280 × 210 mm book cleared of frames, opened in Design. */
export async function emptySpreadInDesign(page: Page): Promise<string> {
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setPageCount', pages: 20 })
  const spread = (await bookNow(page)).spreads[1]
  if (spread === undefined) throw new Error('no pages 2–3')
  await dispatch(page, {
    type: 'removeFrames',
    spreadId: spread.id,
    frameIds: spread.frames.map((f) => f.id),
  })
  await openSpread(page, 1)
  await toDesign(page)
  await page.evaluate(() => document.fonts.ready)
  return spread.id
}

export const trayTile = (page: Page, id: string): Locator =>
  page.locator(`.pk-frame-tray > .pk-tray .pk-tray-strip [data-photo="${id}"]`)

/**
 * A 20-page 280 × 210 mm book, photos `ids` in the tray (the test library's photos have no file), pages 2–3 holding
 * two empty frames `r1`, `r2` and opened on the table; saved before the test's own edit.
 */
export async function twoEmptyFrames(
  page: Page,
  ids: readonly string[],
): Promise<string> {
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setPageCount', pages: 20 })
  await dispatch(page, { type: 'addToGallery', assetIds: ids })
  const spread = (await bookNow(page)).spreads[1]
  if (spread === undefined) throw new Error('no pages 2–3')
  await dispatch(page, {
    type: 'removeFrames',
    spreadId: spread.id,
    frameIds: spread.frames.map((f) => f.id),
  })
  for (const [i, x] of [40, 320].entries())
    await dispatch(page, {
      type: 'addFrame',
      spreadId: spread.id,
      id: `r${String(i + 1)}`,
      rect: { x, y: 40, width: 120, height: 100 },
    })
  await openSpread(page, 1)
  await expect(trayTile(page, ids[0] ?? '')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  return spread.id
}

/** The asset in frame `id` of spread `index` (undefined: empty). */
export async function assetIn(
  page: Page,
  index: number,
  id: string,
): Promise<string | undefined> {
  return (await bookNow(page)).spreads[index]?.frames.find((f) => f.id === id)
    ?.assetId
}

/** The middle of frame `id` of spread `index` on the table (the spread is 560 × 210 mm). */
export async function frameMiddle(
  page: Page,
  index: number,
  id: string,
): Promise<{ x: number; y: number }> {
  const f = (await bookNow(page)).spreads[index]?.frames.find(
    (x) => x.id === id,
  )
  if (f === undefined) throw new Error(`no frame ${id}`)
  const p = await page.locator('.pk-ontable .pk-spread').boundingBox()
  if (p === null) throw new Error('no spread on the table')
  return {
    x: p.x + ((f.rect.x + f.rect.width / 2) / 560) * p.width,
    y: p.y + ((f.rect.y + f.rect.height / 2) / 210) * p.height,
  }
}

/** Presses at `from`, moves past the kit's 4 px and on to `to`, lets go. */
export async function carry(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
): Promise<void> {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 6, from.y - 6, { steps: 2 })
  await page.mouse.move(to.x, to.y, { steps: 8 })
  await page.mouse.up()
}

/** Tray tile `asset` carried onto frame `frame` of pages 2–3. */
export async function placeFromTray(
  page: Page,
  asset: string,
  frame: string,
): Promise<void> {
  const tile = trayTile(page, asset)
  await tile.scrollIntoViewIfNeeded()
  const b = await tile.boundingBox()
  if (b === null) throw new Error(`no tile ${asset}`)
  await carry(
    page,
    { x: b.x + b.width / 2, y: b.y + b.height / 2 },
    await frameMiddle(page, 1, frame),
  )
}

/** The Text tool's click at (x, y) mm of the spread paper: a frame typed in at once. */
export async function textToolClick(
  page: Page,
  mm: { x: number; y: number },
): Promise<void> {
  const paper = await page.locator('.pk-design-paper').boundingBox()
  if (paper === null) throw new Error('no paper')
  const k = paper.width / 560
  await page.keyboard.press('t')
  await expect(page.locator('.pk-design-table')).toHaveAttribute(
    'data-tool',
    'text',
  )
  await page.mouse.click(paper.x + mm.x * k, paper.y + mm.y * k)
  await expect(page.locator('textarea.pk-typing-field')).toBeFocused()
}
