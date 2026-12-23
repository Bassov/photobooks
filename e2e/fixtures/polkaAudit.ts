import type { Locator, Page } from '@playwright/test'
import { expect } from './coverage'

// The audit's Polka specs (e2e-old-audit): the test library's book on `?ui=polka&testLibrary` at 1440 × 900, 20
// pages of 280 × 210 mm, ten stand-in photos e2e-a … e2e-j in the tray; pages 2–3 hold only frames A, B and C (with
// `photos`: e2e-a, e2e-b, e2e-c in them). The specs read the book itself (`getBookStoreSnapshot`), not the paint.

export const SIZE = { width: 1440, height: 900 }
/** A spread of the test book: two pages of 280 × 210 mm. */
export const SPREAD_MM = { width: 560, height: 210 }
export const IDS = 'abcdefghij'.split('').map((c) => `e2e-${c}`)

export interface Box {
  x: number
  y: number
  width: number
  height: number
}
export interface Frame {
  id: string
  kind?: string
  rect: Box
  assetId?: string
  locked?: boolean
  /** Text frames: their words. */
  content?: unknown
}
export interface Spread {
  id: string
  templateId?: string
  parentId?: string | null
  frames: Frame[]
}
export interface Book {
  gallery: string[]
  spreads: Spread[]
  parents?: { id: string; letter?: string }[]
}
interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __polkaLayouts?: { take: (spreadId: string, templateId: string) => void }
  __photobooksProject?: {
    getSnapshot: () => unknown
    dispatchBookOpForTests: (op: unknown) => void
    getBookStoreSnapshot: () => { book: Book }
  }
}

/** The frames on pages 2–3 (mm): A and B on the left page, C on the right; no edge or middle lines up. */
export const OWN: Readonly<Record<'A' | 'B' | 'C', Box>> = {
  A: { x: 150, y: 80, width: 30, height: 30 },
  B: { x: 220, y: 130, width: 30, height: 30 },
  C: { x: 330, y: 50, width: 40, height: 40 },
}

export function need<T>(v: T | undefined | null, what = 'value'): T {
  if (v === undefined || v === null) throw new Error(`missing ${what}`)
  return v
}

export async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = (window as unknown as TestWindow).__photobooksProject
    if (!api) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

export function readBook(page: Page): Promise<Book> {
  return page.evaluate(() => {
    const api = (window as unknown as TestWindow).__photobooksProject
    if (!api) throw new Error('no test api')
    return api.getBookStoreSnapshot().book
  })
}

export async function spreadAt(page: Page, index: number): Promise<Spread> {
  return need((await readBook(page)).spreads[index], `spread ${String(index)}`)
}

/** Each spread's photo frames as `frameId=assetId` (empty frames as `frameId=`), spread by spread. */
export async function placements(page: Page): Promise<string[][]> {
  return (await readBook(page)).spreads.map((s) =>
    s.frames
      .filter((f) => f.kind !== 'text')
      .map((f) => `${f.id}=${f.assetId ?? ''}`),
  )
}

/** Every asset placed in a frame of the book, in spread and frame order. */
export async function placedIds(page: Page): Promise<string[]> {
  return (await readBook(page)).spreads.flatMap((s) =>
    s.frames.flatMap((f) => (f.assetId === undefined ? [] : [f.assetId])),
  )
}

/** The session has the book open, nothing pending, the frame's test hook up. */
export async function ready(page: Page) {
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
    { timeout: 15_000 },
  )
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const w = window as unknown as TestWindow
          const s = w.__photobooksProject?.getSnapshot() as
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
            s.bookId !== null &&
            w.__polkaFrame !== undefined
          )
        }),
      { timeout: 15_000 },
    )
    .toBe(true)
}

/** The book as the file header says; `photos`: e2e-a, e2e-b, e2e-c in A, B, C. Returns pages 2–3's spread id. */
export async function openBook(page: Page, photos = true): Promise<string> {
  await page.setViewportSize(SIZE)
  await page.goto('/?ui=polka&testLibrary')
  await ready(page)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setPageCount', pages: 20 })
  await dispatch(page, { type: 'addToGallery', assetIds: IDS })
  const spread = await spreadAt(page, 1)
  await dispatch(page, {
    type: 'removeFrames',
    spreadId: spread.id,
    frameIds: spread.frames.map((f) => f.id),
  })
  for (const [i, [id, rect]] of Object.entries(OWN).entries()) {
    await dispatch(page, { type: 'addFrame', spreadId: spread.id, rect, id })
    if (photos)
      await dispatch(page, {
        type: 'place',
        spreadId: spread.id,
        frameId: id,
        assetId: IDS[i],
      })
  }
  await page.evaluate(() => document.fonts.ready)
  return spread.id
}

export const modeSide = (page: Page, name: string) =>
  page.locator('.pk-mode').getByRole('radio', { name, exact: true })
export const designTable = (page: Page) => page.locator('.pk-design-table')
export const designFrame = (page: Page, id: string) =>
  page.locator(`.pk-design-frame[data-frame="${id}"]`)
export const toast = (page: Page) =>
  page.locator('.pk-toast:not([data-exiting])')
export const toastUndo = (page: Page) =>
  page.locator('.pk-toast .pk-toast-act', { hasText: 'Undo' })
export const spreadCells = (page: Page) =>
  page.locator('.pk-fp-grid > .pk-fp-cell[data-kind="spread"]')

/** Spread `index` opened on the table, in the mode the table is in (Design stays Design). */
export async function openSpread(page: Page, index: number) {
  await page.evaluate((i) => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(i)
  }, index)
}

/** Spread `index` open on the table in Arrange (from the whole book or Arrange). */
export async function inArrange(page: Page, index: number) {
  await openSpread(page, index)
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
}

/** Spread `index` open in Design. */
export async function inDesign(page: Page, index: number) {
  await inArrange(page, index)
  await modeSide(page, 'Design').click()
  await expect(designTable(page)).toBeVisible()
}

/** The whole book: every spread's cell (Esc from the table goes there; the book opens on it). */
export async function inWholeBook(page: Page) {
  await expect(async () => {
    if (!(await spreadCells(page).first().isVisible()))
      await page.keyboard.press('Escape')
    await expect(spreadCells(page).first()).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 10_000 })
}

/** The layout `templateId` taken on spread `spreadId` (the Layouts row's own hook). */
export async function takeLayout(
  page: Page,
  spreadId: string,
  templateId: string,
) {
  await page.evaluate(
    ([id, t]) => {
      ;(window as unknown as TestWindow).__polkaLayouts?.take(id, t)
    },
    [spreadId, templateId] as const,
  )
}

export async function rect(locator: Locator): Promise<Box> {
  const b = await locator.boundingBox()
  if (b === null) throw new Error(`${locator.toString()} not drawn`)
  return b
}

export const middle = (b: Box) => ({
  x: b.x + b.width / 2,
  y: b.y + b.height / 2,
})

/** A press in the middle of Design frame `id` (Shift held with `shift`). */
export async function clickFrame(page: Page, id: string, shift = false) {
  const at = middle(await rect(designFrame(page, id)))
  if (shift) await page.keyboard.down('Shift')
  await page.mouse.click(at.x, at.y)
  if (shift) await page.keyboard.up('Shift')
}

/** The name of the step Undo would take back, by the bar's Undo tooltip (empty when Undo is off). */
export async function undoName(page: Page): Promise<string> {
  const button = page
    .locator('header.pk-topbar')
    .getByRole('button', { name: 'Undo' })
  if ((await button.getAttribute('aria-disabled')) === 'true') return ''
  await page.mouse.move(2, 450)
  await button.hover()
  const tip = page.getByRole('tooltip')
  await expect(tip).toBeVisible()
  const words = (await tip.textContent()) ?? ''
  await page.mouse.move(2, 450)
  return words
}
