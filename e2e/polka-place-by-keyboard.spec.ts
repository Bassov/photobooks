import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// filmstrip "Pick a photo for a frame from the filmstrip" (place-photo-by-keyboard, T-82): while "Place photo…" /
// "Replace photo…" waits for a photo, Tab and the arrows only move the focus over the tray's tiles; Enter places the
// focused photo as one undo step, Esc leaves the frame as it was, and a click on a tile half in view places that
// tile. On the old strip the focus landing on a tile placed it.

test.use({ viewport: { width: 1440, height: 900 } })

/** The test library: ten photos (no files), told apart by the book's state. */
const LIBRARY = '/?testLibrary'
const IDS = 'abcdefghij'.split('').map((c) => `e2e-${c}`)

interface BookFrame {
  id: string
  assetId?: string
}

interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __polkaPanel?: { pick: (spreadId: string, frameIds: string[]) => void }
  __photobooksProject?: {
    dispatchBookOpForTests: (op: Record<string, unknown>) => void
    getBookStoreSnapshot: () => {
      book: {
        gallery: string[]
        spreads: { id: string; frames: BookFrame[] }[]
      }
    }
  }
}

function need<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`)
  return value
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = (window as unknown as TestWindow).__photobooksProject
    if (!api) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** Pages 2–3 and the gallery. */
function book(page: Page) {
  return page.evaluate(() => {
    const api = (window as unknown as TestWindow).__photobooksProject
    if (!api) throw new Error('no test api')
    const { book: b } = api.getBookStoreSnapshot()
    return {
      gallery: b.gallery,
      spread: b.spreads[1] ?? { id: '', frames: [] },
    }
  })
}

async function assetIn(page: Page, id: string): Promise<string | undefined> {
  return (await book(page)).spread.frames.find((f) => f.id === id)?.assetId
}

const frameBox = (page: Page, id: string) =>
  page.locator(`.pk-design-frame[data-frame="${id}"]`)
const strip = (page: Page) =>
  page.locator('.pk-frame-tray > .pk-tray .pk-tray-strip')
const tiles = (page: Page) => strip(page).locator('[data-photo]')
const choosing = (page: Page) =>
  page.locator('p.pk-status.pk-table-status', { hasText: 'Esc' })

/** The test library's pages 2–3 at 280 × 210 mm, `ids` in the tray (its ten photos): `e2e-a` in `e2e-wide` on page
 *  2, an empty `e2e-empty` on page 3; open on the table in Design. */
async function openDesign(
  page: Page,
  ids: readonly string[] = IDS,
): Promise<{ spreadId: string; first: string }> {
  await page.goto(LIBRARY)
  await expect(page.locator('header.pk-topbar')).toBeVisible()
  await expect
    .poll(() => page.evaluate(() => '__polkaFrame' in window))
    .toBe(true)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'addToGallery', assetIds: ids })
  const { spread } = await book(page)
  const first = need(IDS[0], 'photo')
  await dispatch(page, {
    type: 'removeFrames',
    spreadId: spread.id,
    frameIds: spread.frames.map((f) => f.id),
  })
  await dispatch(page, {
    type: 'addFrame',
    spreadId: spread.id,
    id: 'e2e-wide',
    rect: { x: 40, y: 60, width: 200, height: 80 },
  })
  await dispatch(page, {
    type: 'place',
    spreadId: spread.id,
    frameId: 'e2e-wide',
    assetId: first,
  })
  await dispatch(page, {
    type: 'addFrame',
    spreadId: spread.id,
    id: 'e2e-empty',
    rect: { x: 320, y: 60, width: 120, height: 80 },
  })
  await page.evaluate(() => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(1)
  })
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
  await page
    .locator('.pk-mode')
    .getByRole('radio', { name: 'Design', exact: true })
    .click()
  await expect(page.locator('.pk-design-table')).toBeVisible()
  await expect
    .poll(() => page.evaluate(() => '__polkaPanel' in window))
    .toBe(true)
  return { spreadId: spread.id, first }
}

async function middle(locator: Locator) {
  const b = need(await locator.boundingBox(), 'box')
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}

/** Picks frame `id`, then its menu's `row` ("Place photo…" / "Replace photo…"): the tray waits for a photo. */
async function startChoosing(
  page: Page,
  spreadId: string,
  id: string,
  row: string,
) {
  await page.evaluate(
    ([s, f]) => {
      ;(window as unknown as TestWindow).__polkaPanel?.pick(s, [f])
    },
    [spreadId, id] as const,
  )
  await expect(frameBox(page, id)).toHaveAttribute('data-selected', '')
  const at = await middle(frameBox(page, id))
  await page.mouse.click(at.x, at.y, { button: 'right' })
  const menu = page.getByRole('menu', { name: 'Frame' })
  await menu.getByRole('menuitem', { name: row }).click()
  await expect(menu).toHaveCount(0)
  await expect(page.locator('.pk-tray')).toHaveAttribute('data-choose', '')
  await expect(tiles(page).first()).toBeVisible()
}

/** The photo of the tile the keyboard focus is on (null: the focus is not on a tile of the strip). */
const focusedTile = (page: Page) =>
  page.evaluate(
    () =>
      document.activeElement
        ?.closest('.pk-tray-strip [data-photo]')
        ?.getAttribute('data-photo') ?? null,
  )

/** Tab until the focus is on a tile of the strip; frame `frame` keeps `was` at each step (the old strip placed the
 *  tile the focus landed on, and the mode ended). */
async function tabToStrip(
  page: Page,
  frame: string,
  was: string | undefined,
): Promise<string> {
  for (let i = 0; i < 40; i++) {
    expect(await assetIn(page, frame)).toBe(was)
    const id = await focusedTile(page)
    if (id !== null) return id
    await page.keyboard.press('Tab')
  }
  throw new Error('Tab never reached the strip')
}

/** The step Undo names in its tooltip. */
async function undoName(page: Page): Promise<string> {
  await page.mouse.move(2, 400)
  const undo = page.locator('header.pk-topbar button[aria-label="Undo"]')
  const at = await middle(undo)
  await page.mouse.move(at.x, at.y, { steps: 2 })
  const tip = page.getByRole('tooltip')
  await expect(tip).toBeVisible()
  const text = (await tip.textContent()) ?? ''
  await page.mouse.move(2, 400)
  await expect(tip).toHaveCount(0)
  return text
}

async function undo(page: Page) {
  await page.locator('header.pk-topbar button[aria-label="Undo"]').click()
}

/** Tab to the strip and two arrows on: the focused tile's photo, the third one from where the focus came in. */
async function walk(
  page: Page,
  frame: string,
  was: string | undefined,
): Promise<string> {
  const entered = await tabToStrip(page, frame, was)
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press('ArrowRight')
    expect(await assetIn(page, frame)).toBe(was)
  }
  const id = need(await focusedTile(page), 'focused tile')
  expect(id).not.toBe(entered)
  return id
}

test('Place photo…: Tab and two arrows place nothing and add no step; Enter places the focused photo as one step', async ({
  page,
}) => {
  test.setTimeout(120_000)
  const { spreadId } = await openDesign(page)
  const before = await undoName(page)
  await startChoosing(page, spreadId, 'e2e-empty', 'Place photo…')

  const id = await walk(page, 'e2e-empty', undefined)
  await expect(choosing(page)).toHaveCount(1)

  await page.keyboard.press('Enter')
  await expect.poll(() => assetIn(page, 'e2e-empty')).toBe(id)
  await expect(choosing(page)).toHaveCount(0)
  // the step's name: the engine's place op (it names a photo set into an empty frame "Replace photo" too)
  expect(await undoName(page)).toMatch(/^Undo (Place|Replace) photo/)
  // one step: a single Undo empties the frame and brings back the step before
  await undo(page)
  await expect.poll(() => assetIn(page, 'e2e-empty')).toBeUndefined()
  expect(await undoName(page)).toBe(before)
})

test('Replace photo…: the old photo stays while the focus walks; Enter replaces it as one step', async ({
  page,
}) => {
  test.setTimeout(120_000)
  const { spreadId, first } = await openDesign(page)
  const before = await undoName(page)
  await startChoosing(page, spreadId, 'e2e-wide', 'Replace photo…')

  const id = await walk(page, 'e2e-wide', first)
  expect(id).not.toBe(first)
  await expect(choosing(page)).toHaveCount(1)

  await page.keyboard.press('Enter')
  await expect.poll(() => assetIn(page, 'e2e-wide')).toBe(id)
  expect(await undoName(page)).toMatch(/^Undo Replace photo/)
  await undo(page)
  await expect.poll(() => assetIn(page, 'e2e-wide')).toBe(first)
  expect(await undoName(page)).toBe(before)
})

test('Replace photo…: Esc after the walk leaves the frame and the history as they were', async ({
  page,
}) => {
  test.setTimeout(120_000)
  const { spreadId, first } = await openDesign(page)
  const before = await undoName(page)
  await startChoosing(page, spreadId, 'e2e-wide', 'Replace photo…')
  await walk(page, 'e2e-wide', first)
  await page.keyboard.press('Escape')
  await expect(choosing(page)).toHaveCount(0)
  expect(await assetIn(page, 'e2e-wide')).toBe(first)
  expect(await undoName(page)).toBe(before)
})

test('Place photo…: a click on a tile half in view places that tile', async ({
  page,
}) => {
  test.setTimeout(120_000)
  // a narrow window: the ten tiles do not all fit
  await page.setViewportSize({ width: 1024, height: 768 })
  const { spreadId } = await openDesign(page)
  await startChoosing(page, spreadId, 'e2e-empty', 'Place photo…')
  // the first tile cut by the strip's right edge
  const half = await strip(page).evaluate((el) => {
    const s = el.getBoundingClientRect()
    for (const t of el.querySelectorAll('[data-photo]')) {
      const r = t.getBoundingClientRect()
      if (r.left < s.right - 8 && r.right > s.right + 8)
        return {
          id: t.getAttribute('data-photo'),
          x: (r.left + s.right) / 2,
          y: r.top + r.height / 2,
        }
    }
    return null
  })
  const cut = need(half, 'tile half in view')
  const id = need(cut.id, 'its photo')
  await page.mouse.click(cut.x, cut.y)
  await expect.poll(() => assetIn(page, 'e2e-empty')).toBe(id)
  await expect(choosing(page)).toHaveCount(0)
})

test('Place photo…: one photo in the strip, already on a page: the focus on it and an arrow place nothing; Enter places it', async ({
  page,
}) => {
  test.setTimeout(120_000)
  const { spreadId, first } = await openDesign(page, [need(IDS[0], 'photo')])
  await startChoosing(page, spreadId, 'e2e-empty', 'Place photo…')
  await expect(tiles(page)).toHaveCount(1)
  expect(await tabToStrip(page, 'e2e-empty', undefined)).toBe(first)
  await page.keyboard.press('ArrowRight')
  expect(await focusedTile(page)).toBe(first)
  expect(await assetIn(page, 'e2e-empty')).toBeUndefined()
  await expect(choosing(page)).toHaveCount(1)

  await page.keyboard.press('Enter')
  await expect.poll(() => assetIn(page, 'e2e-empty')).toBe(first)
  await expect(choosing(page)).toHaveCount(0)
})
