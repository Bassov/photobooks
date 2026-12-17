import type { Locator, Page } from '@playwright/test'
import { pageLabel } from '../src/core/pages'
import { addSpread } from '../src/core/ops/spreads'
import type { Book } from '../src/core/schema'
import { bestTemplateId } from '../src/core/templates/best'
import { FULL, newSpreadToast } from '../uikit/src/book/demo/dropPlaces'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer Spec rd-prod-w2 §9 P13 (polka-place-replace), addendum rd-prod-w2-1 §9: photos carried by the pointer
// from the tray (one tile or several) or from a frame, dropped on the spread on the table or into a gap of the
// whole book, with the kit's drop places, words and timing (`uikit#/feature/drag-place-replace`, the kit's `#/demo`
// carry). D1–D7 at 1440 × 900 and 1024 × 768; D7 re-checks the behaviours of `e2e/drag-place.spec.ts` and
// `e2e/drag-swap.spec.ts` on the new screen. The test library's photos have no file: a frame is told by the asset
// the engine paints in it (`elementsFromPoint`), the places by their rects and pixels.

const SIZES = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
] as const
/** The test book's spread: two pages of 280 × 210 mm. */
const SPREAD_MM = { width: 560, height: 210 }
const IDS = 'abcdefghij'.split('').map((c) => `e2e-${c}`)

interface Box {
  x: number
  y: number
  width: number
  height: number
}
interface Frame {
  id: string
  kind?: string
  assetId?: string
  rect: Box
}
interface Spread {
  id: string
  templateId?: string
  frames: Frame[]
}
interface Api {
  getBookStoreSnapshot: () => { book: { spreads: Spread[] } }
  dispatchBookOpForTests: (op: Record<string, unknown>) => void
  getSnapshot: () => {
    restorePending: boolean
    actionBusy: boolean
    bookId: string | null
  }
}
interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
}

/** The first spread cell after page 1 whose next cell stands in the same row. */
async function sameRow(cells: Locator): Promise<number> {
  const tops = await cells.evaluateAll((els) =>
    els.map((el) => el.getBoundingClientRect().top),
  )
  const i = tops.findIndex(
    (top, k) => k > 0 && Math.abs(top - (tops[k + 1] ?? -1e9)) < 1,
  )
  if (i < 0) throw new Error('no two cells in a row')
  return i
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    ;(window.__photobooksProject as unknown as Api).dispatchBookOpForTests(
      bookOp,
    )
  }, op)
}

const spreads = (page: Page): Promise<Spread[]> =>
  page.evaluate(
    () =>
      (window.__photobooksProject as unknown as Api).getBookStoreSnapshot().book
        .spreads,
  )

const bookNow = (page: Page): Promise<Book> =>
  page.evaluate(
    () =>
      (window.__photobooksProject as unknown as Api).getBookStoreSnapshot()
        .book as unknown as Book,
  )

async function spreadAt(page: Page, index: number): Promise<Spread> {
  const s = (await spreads(page))[index]
  if (s === undefined) throw new Error(`no spread ${String(index)}`)
  return s
}

/** The asset in frame `id` of spread `index` (undefined: empty). */
async function assetIn(page: Page, index: number, id: string) {
  return (await spreadAt(page, index)).frames.find((f) => f.id === id)?.assetId
}

/**
 * `?ui=polka&testLibrary`: 20 pages of 280 × 210 mm, ten photos in the tray (e2e-a … e2e-j). Pages 2–3: e2e-a in
 * the left page's frame (`f0`); the right page holds three empty frames high up (`r1`–`r3`), its lower half white.
 * Pages 4–5: eight empty frames, four on each page, a white band between their rows.
 */
async function openBook(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size)
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = (
          window.__photobooksProject as unknown as Api | undefined
        )?.getSnapshot()
        return (
          s !== undefined &&
          !s.restorePending &&
          !s.actionBusy &&
          s.bookId !== null &&
          (window as unknown as TestWindow).__polkaFrame !== undefined
        )
      }),
    )
    .toBe(true)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setPageCount', pages: 20 })
  await dispatch(page, { type: 'addToGallery', assetIds: IDS })
  const [, two, four] = await spreads(page)
  if (two === undefined || four === undefined) throw new Error('no spreads')
  const [f0, f1] = two.frames
  if (f0 === undefined || f1 === undefined) throw new Error('no frames')
  await dispatch(page, {
    type: 'place',
    spreadId: two.id,
    frameId: f0.id,
    assetId: 'e2e-a',
  })
  await dispatch(page, {
    type: 'removeFrames',
    spreadId: two.id,
    frameIds: [f1.id],
  })
  for (const [i, x] of [300, 380, 460].entries())
    await dispatch(page, {
      type: 'addFrame',
      spreadId: two.id,
      id: `r${String(i + 1)}`,
      rect: { x, y: 20, width: 70, height: 60 },
    })
  await dispatch(page, {
    type: 'removeFrames',
    spreadId: four.id,
    frameIds: four.frames.map((f) => f.id),
  })
  for (const [i, x] of [20, 80, 140, 200, 300, 360, 420, 480].entries())
    await dispatch(page, {
      type: 'addFrame',
      spreadId: four.id,
      id: `g${String(i + 1)}`,
      rect: { x, y: 20, width: 50, height: 60 },
    })
  await page.evaluate(() => document.fonts.ready)
  await expect(tiles(page)).toHaveCount(IDS.length)
  return { two: two.id, four: four.id, f0: f0.id }
}

async function openSpread(page: Page, index: number) {
  await page.evaluate((i) => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(i)
  }, index)
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
}

const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')
const tiles = (page: Page) => tray(page).locator('.pk-tray-strip [data-photo]')
const tile = (page: Page, id: string) =>
  tray(page).locator(`.pk-tray-strip [data-photo="${id}"]`)
const paper = (page: Page) => page.locator('.pk-ontable .pk-spread')
const carried = (page: Page) => page.locator('.pk-carried')
const lit = (page: Page) => page.locator('.po-spread [data-target]')
const line = (page: Page) => page.locator('.pk-fp-wrap .pk-insline')

async function rect(locator: Locator): Promise<Box> {
  const b = await locator.boundingBox()
  if (b === null) throw new Error('not drawn')
  return b
}

const middle = (b: Box) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 })

/** A point of the spread on the table, in mm. */
async function at(page: Page, x: number, y: number) {
  const p = await rect(paper(page))
  return {
    x: p.x + (x / SPREAD_MM.width) * p.width,
    y: p.y + (y / SPREAD_MM.height) * p.height,
  }
}

/** Frame `id` of the open spread on the screen. */
async function frameBox(page: Page, index: number, id: string): Promise<Box> {
  const f = (await spreadAt(page, index)).frames.find((x) => x.id === id)
  if (f === undefined) throw new Error(`no frame ${id}`)
  const p = await rect(paper(page))
  return {
    x: p.x + (f.rect.x / SPREAD_MM.width) * p.width,
    y: p.y + (f.rect.y / SPREAD_MM.height) * p.height,
    width: (f.rect.width / SPREAD_MM.width) * p.width,
    height: (f.rect.height / SPREAD_MM.height) * p.height,
  }
}

const near = (a: Box, b: Box, tol = 1.5) =>
  Math.abs(a.x - b.x) <= tol &&
  Math.abs(a.y - b.y) <= tol &&
  Math.abs(a.width - b.width) <= tol &&
  Math.abs(a.height - b.height) <= tol

/** Presses at `from`, moves past the kit's 4 px and on to `to`; released unless `hold`. */
async function carry(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
  hold = false,
) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 6, from.y - 6, { steps: 2 })
  await page.mouse.move(to.x, to.y, { steps: 8 })
  if (!hold) await page.mouse.up()
}

/** Tiles `ids` picked in the tray (a click, then Ctrl+clicks). */
async function pickTiles(page: Page, ids: readonly string[]) {
  for (const [i, id] of ids.entries())
    await tile(page, id).click(i === 0 ? {} : { modifiers: ['Control'] })
  await expect(tray(page).locator('.pk-tray-picked')).toHaveText(
    `${String(ids.length)} selected`,
  )
}

/** The middle of a tile, scrolled into the strip's view first. */
async function tileMiddle(page: Page, id: string) {
  await tile(page, id).scrollIntoViewIfNeeded()
  return middle(await rect(tile(page, id)))
}

/** The step Undo names in its tooltip. */
async function undoName(page: Page): Promise<string> {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur()
  })
  await page.mouse.move(2, 400)
  const undo = await rect(
    page.locator('header.pk-topbar button[aria-label="Undo"]'),
  )
  await page.mouse.move(undo.x + undo.width / 2, undo.y + undo.height / 2, {
    steps: 2,
  })
  const tip = page.getByRole('tooltip')
  await expect(tip).toBeVisible()
  const text = (await tip.textContent()) ?? ''
  await page.mouse.move(2, 400)
  return text
}

/** The asset the engine paints at the middle of frame `id` (topmost photo there), else null. */
async function shownAt(page: Page, index: number, id: string) {
  const c = middle(await frameBox(page, index, id))
  return page.evaluate(
    ([x, y]) => {
      const hit = document
        .elementsFromPoint(x, y)
        .find(
          (el) =>
            el instanceof HTMLElement &&
            el.matches('.spread-view [data-frame-id]') &&
            el.dataset.assetId !== undefined,
        )
      return hit instanceof HTMLElement ? (hit.dataset.assetId ?? null) : null
    },
    [c.x, c.y] as const,
  )
}

const toast = (page: Page) => page.locator('.pk-toasts')

for (const size of SIZES) {
  const where = `${String(size.width)} × ${String(size.height)}`

  test(`D1 a tile to an empty frame, to a filled one (the old photo back in the tray), frame to frame (${where})`, async ({
    page,
  }) => {
    const { f0 } = await openBook(page, size)
    await openSpread(page, 1)

    await carry(
      page,
      await tileMiddle(page, 'e2e-b'),
      middle(await frameBox(page, 1, 'r1')),
    )
    await expect.poll(() => assetIn(page, 1, 'r1')).toBe('e2e-b')
    await expect.poll(() => shownAt(page, 1, 'r1')).toBe('e2e-b')
    await expect(tile(page, 'e2e-b')).toHaveAttribute('data-placed', '')
    expect(await undoName(page)).toMatch(/^Undo Place photo/)

    await carry(
      page,
      await tileMiddle(page, 'e2e-c'),
      middle(await frameBox(page, 1, f0)),
    )
    await expect.poll(() => assetIn(page, 1, f0)).toBe('e2e-c')
    await expect.poll(() => shownAt(page, 1, f0)).toBe('e2e-c')
    // the old photo is back in the tray, unplaced; the tray keeps every photo
    await expect(tile(page, 'e2e-a')).not.toHaveAttribute('data-placed', '')
    await expect(tiles(page)).toHaveCount(IDS.length)
    expect(await undoName(page)).toMatch(/^Undo Replace photo/)

    await carry(
      page,
      middle(await frameBox(page, 1, f0)),
      middle(await frameBox(page, 1, 'r1')),
    )
    await expect.poll(() => assetIn(page, 1, f0)).toBe('e2e-b')
    expect(await assetIn(page, 1, 'r1')).toBe('e2e-c')
    expect(await undoName(page)).toMatch(/^Undo Swap photos/)
    // one step each: Undo takes the swap back alone
    await page.keyboard.press('Control+z')
    await expect.poll(() => assetIn(page, 1, f0)).toBe('e2e-c')
    expect(await assetIn(page, 1, 'r1')).toBe('e2e-b')
  })

  test(`D2 three tiles on a page: the kit's drop place lit, filled by fillSpread (${where})`, async ({
    page,
  }) => {
    await openBook(page, size)
    await openSpread(page, 1)
    await pickTiles(page, ['e2e-d', 'e2e-e', 'e2e-f'])
    const to = await at(page, 420, 160)
    await carry(page, await tileMiddle(page, 'e2e-d'), to, true)

    // the white of the right page (it holds empty frames) is the kit's PageDrop, lit with `Add here`; the left page
    // (its only frame filled) takes no drop
    const drop = page.locator('.po-spread .pk-pagedrop')
    await expect(drop).toHaveCount(1)
    await expect(drop).toHaveAttribute('data-page', 'R')
    await expect(drop).toHaveAttribute('data-target', '')
    await expect(drop.locator('.pk-dropword')).toHaveText('Add here')
    await expect(carried(page).locator('.pk-carried-n')).toHaveText('3')
    const p = await rect(paper(page))
    const d = await rect(drop)
    expect(d.x).toBeGreaterThan(p.x + p.width / 2)
    expect(d.x + d.width).toBeLessThanOrEqual(p.x + p.width + 0.5)
    const topmost = await page.evaluate(
      ([x, y]) =>
        document.elementFromPoint(x, y)?.closest('.pk-pagedrop') !== null,
      [d.x + d.width - 20, d.y + d.height - 20] as const,
    )
    expect(topmost).toBe(true)
    // painted: the yellow wash over the white page, far from the carried photos
    const [wash] = await pixelsAt(paper(page), [
      { x: d.x + d.width - 20 - p.x, y: d.y + d.height - 20 - p.y },
    ])
    const [r = 0, g = 0, b = 0] = wash ?? []
    expect(r).toBeGreaterThan(230)
    expect(g).toBeGreaterThan(220)
    expect(r - b).toBeGreaterThan(20)

    await page.mouse.up()
    await expect.poll(() => assetIn(page, 1, 'r1')).toBe('e2e-d')
    expect(await assetIn(page, 1, 'r2')).toBe('e2e-e')
    expect(await assetIn(page, 1, 'r3')).toBe('e2e-f')
    await expect(toast(page)).toContainText('3 photos added')
    await expect(page.locator('.po-spread .pk-pagedrop')).toHaveCount(0)
    expect(await undoName(page)).toMatch(/^Undo Fill spread/)
  })

  test(`D3 a tile into a gap of the whole book: a new spread there by bestLayout; no gap before page 1 or after the last (${where})`, async ({
    page,
  }) => {
    await openBook(page, size)
    const cells = page.locator('.pk-fp-cell[data-kind="spread"]')
    await expect(cells).toHaveCount(11)
    const first = await rect(cells.nth(0))
    const last = await rect(cells.nth(10))
    const from = await tileMiddle(page, 'e2e-g')

    // before page 1 and after the last page: no line
    await carry(
      page,
      from,
      { x: first.x - 9, y: first.y + first.height / 2 },
      true,
    )
    await expect(carried(page)).toBeVisible()
    await expect(line(page)).toHaveCount(0)
    await page.mouse.move(last.x + last.width + 9, last.y + last.height / 2, {
      steps: 4,
    })
    await expect(line(page)).toHaveCount(0)

    // between two spreads of one row: the kit's line with `New spread`
    const i = await sameRow(cells)
    const a = await rect(cells.nth(i))
    await page.mouse.move(a.x + a.width + 9, a.y + a.height / 2, { steps: 4 })
    await expect(line(page)).toBeVisible()
    await expect(line(page)).toContainText('New spread')
    const l = await rect(line(page))
    expect(
      Math.abs(l.x + l.width / 2 - (a.x + a.width + 9)),
    ).toBeLessThanOrEqual(3)

    const before = await bookNow(page)
    await page.mouse.up()
    await expect.poll(async () => (await spreads(page)).length).toBe(12)
    const made = await spreadAt(page, i + 1)
    expect(
      made.frames.filter((f) => f.assetId !== undefined).map((f) => f.assetId),
    ).toEqual(['e2e-g'])
    // the layout is the engine's best for one photo there (the test photos have no size: square)
    const added = addSpread(before, { index: i + 1, id: made.id })
    expect(made.templateId).toBe(bestTemplateId(added, i + 1, ['square'], []))
    await expect(toast(page)).toContainText(
      newSpreadToast(pageLabel(i + 1, 12), 1),
    )
    await expect(line(page)).toHaveCount(0)
    expect(await undoName(page)).toMatch(/^Undo Insert spread/)
  })

  test(`D4 seven photos: six at most on a spread, the kit's sentences (${where})`, async ({
    page,
  }) => {
    await openBook(page, size)
    const seven = IDS.slice(1, 8)

    // seven into a gap of the whole book: a new spread of six, the kit's toast; Undo takes it back in one step
    const cells = page.locator('.pk-fp-cell[data-kind="spread"]')
    await expect(cells).toHaveCount(11)
    await pickTiles(page, seven)
    const i = await sameRow(cells)
    const from = await tileMiddle(page, 'e2e-h')
    const a = await rect(cells.nth(i))
    await carry(
      page,
      from,
      { x: a.x + a.width + 9, y: a.y + a.height / 2 },
      true,
    )
    await expect(line(page)).toBeVisible()
    await page.mouse.up()
    await expect.poll(async () => (await spreads(page)).length).toBe(12)
    const made = await spreadAt(page, i + 1)
    expect(made.frames.filter((f) => f.assetId !== undefined)).toHaveLength(6)
    await expect(toast(page)).toContainText(
      newSpreadToast(pageLabel(i + 1, 12), 6),
    )
    await page.keyboard.press('Control+z')
    await expect.poll(async () => (await spreads(page)).length).toBe(11)

    // seven onto the white of a page with eight empty frames: six join it
    await openSpread(page, 2)
    await pickTiles(page, seven)
    // from the last tile picked (the strip shows it), onto the white band under the frames of the left page
    await carry(
      page,
      await tileMiddle(page, 'e2e-h'),
      await at(page, 140, 150),
      true,
    )
    await expect(
      page.locator('.po-spread .pk-pagedrop[data-target]'),
    ).toHaveCount(1)
    await expect(carried(page).locator('.pk-carried-n')).toHaveText('7')
    await page.mouse.up()
    await expect
      .poll(
        async () =>
          (await spreadAt(page, 2)).frames.filter(
            (f) => f.assetId !== undefined,
          ).length,
      )
      .toBe(6)
    await expect(toast(page)).toContainText(
      '6 of 7 photos added. The rest stay in the tray',
    )

    // the spread holds six: a photo over its white is refused with the kit's sentence and goes back
    const before = await spreadAt(page, 2)
    await carry(
      page,
      await tileMiddle(page, 'e2e-i'),
      await at(page, 280, 150),
      true,
    )
    await expect(page.locator('.po-spread .pk-pagedrop')).toHaveCount(0)
    await expect(lit(page)).toHaveCount(0)
    await page.mouse.up()
    await expect(toast(page)).toContainText(FULL)
    await expect(carried(page)).toHaveCount(0)
    expect(await spreadAt(page, 2)).toEqual(before)
  })

  test(`D5 Esc: the carried photo goes back in the kit's time, nothing changes (${where})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openBook(page, size)
    await openSpread(page, 1)
    const book = await bookNow(page)
    const target = await frameBox(page, 1, 'r1')
    await carry(page, await tileMiddle(page, 'e2e-b'), middle(target), true)
    // painted: the photo on the pointer, the frame under it lit at its own box
    const c = await rect(carried(page))
    const m = middle(target)
    expect(Math.abs(c.x + c.width / 2 - m.x)).toBeLessThanOrEqual(2)
    expect(Math.abs(c.y + c.height / 2 - m.y)).toBeLessThanOrEqual(2)
    expect(c.width).toBeGreaterThanOrEqual(110)
    expect(c.width).toBeLessThanOrEqual(168)
    await expect(lit(page)).toHaveCount(1)
    expect(near(await rect(lit(page)), target)).toBe(true)

    await page.keyboard.press('Escape')
    await expect(carried(page)).toHaveAttribute('data-back', '')
    await expect(lit(page)).toHaveCount(0)
    const home = await rect(tile(page, 'e2e-b'))
    // the way back is the kit's: 240 ms onto the tile's box
    const way = await carried(page).evaluate((el) => {
      const [a] = el.getAnimations()
      const effect = a?.effect
      const frame: Keyframe =
        (effect instanceof KeyframeEffect
          ? effect.getKeyframes()[0]
          : undefined) ?? {}
      return {
        ms: Number(a?.effect?.getTiming().duration ?? 0),
        left: parseFloat(String(frame.left)),
        top: parseFloat(String(frame.top)),
        width: parseFloat(String(frame.width)),
        height: parseFloat(String(frame.height)),
      }
    })
    expect(way.ms).toBe(240)
    expect(
      near(
        { x: way.left, y: way.top, width: way.width, height: way.height },
        home,
      ),
    ).toBe(true)
    await expect(carried(page)).toHaveCount(0)
    await page.mouse.up()
    // Esc went to the carry only: the spread stays on the table, the book as it was
    await expect(paper(page)).toBeVisible()
    expect(await bookNow(page)).toEqual(book)
  })

  test(`D6 the tiles in the hand stay in their places at 20 % (${where})`, async ({
    page,
  }) => {
    await openBook(page, size)
    await openSpread(page, 1)
    await pickTiles(page, ['e2e-b', 'e2e-c'])
    const strip = tray(page).locator('.pk-tray-strip')
    const s = await rect(strip)
    const probe = async (id: string) => {
      const t = await rect(tile(page, id))
      const [px] = await pixelsAt(strip, [
        { x: t.x + t.width / 2 - s.x, y: t.y + t.height / 2 - s.y },
      ])
      return px ?? []
    }
    const ground = await probe('e2e-b')
    const still = await probe('e2e-d')
    await carry(
      page,
      await tileMiddle(page, 'e2e-b'),
      middle(await frameBox(page, 1, 'r1')),
      true,
    )
    for (const id of ['e2e-b', 'e2e-c']) {
      await expect(tile(page, id)).toHaveClass(/pk-tray-source/)
      await expect
        .poll(() =>
          tile(page, id).evaluate((el) => getComputedStyle(el).opacity),
        )
        .toBe('0.2')
    }
    await expect(tile(page, 'e2e-d')).not.toHaveClass(/pk-tray-source/)
    // painted: the source tile is topmost at its middle (in its place) and faint, the other tile as it was
    const t = middle(await rect(tile(page, 'e2e-b')))
    expect(
      await page.evaluate(
        ([x, y]) =>
          document
            .elementFromPoint(x, y)
            ?.closest('[data-photo]')
            ?.getAttribute('data-photo'),
        [t.x, t.y] as const,
      ),
    ).toBe('e2e-b')
    const faint = await probe('e2e-b')
    const same = await probe('e2e-d')
    expect(same).toEqual(still)
    expect(faint).not.toEqual(ground)
    await page.keyboard.press('Escape')
    await page.mouse.up()
    await expect(tile(page, 'e2e-b')).not.toHaveClass(/pk-tray-source/)
  })

  test(`D7 drag-place: the lit frame follows the pointer, clears off a frame; place then replace keep both photos in the tray (${where})`, async ({
    page,
  }) => {
    const { f0 } = await openBook(page, size)
    await openSpread(page, 1)
    const one = await frameBox(page, 1, 'r1')
    const two = await frameBox(page, 1, 'r2')
    await carry(page, await tileMiddle(page, 'e2e-b'), middle(one), true)
    await expect(lit(page)).toHaveCount(1)
    expect(near(await rect(lit(page)), one)).toBe(true)
    await page.mouse.move(middle(two).x, middle(two).y, { steps: 4 })
    await expect.poll(async () => near(await rect(lit(page)), two)).toBe(true)
    await expect(lit(page)).toHaveCount(1)
    // off every frame (the table beside the paper): nothing lit
    const p = await rect(paper(page))
    await page.mouse.move(p.x - 30, p.y + p.height / 2, { steps: 4 })
    await expect(lit(page)).toHaveCount(0)
    await page.mouse.move(middle(one).x, middle(one).y, { steps: 4 })
    await page.mouse.up()
    await expect.poll(() => assetIn(page, 1, 'r1')).toBe('e2e-b')
    await carry(page, await tileMiddle(page, 'e2e-c'), middle(one))
    await expect.poll(() => assetIn(page, 1, 'r1')).toBe('e2e-c')
    await expect(tiles(page)).toHaveCount(IDS.length)
    await expect(tile(page, 'e2e-b')).toBeVisible()
    await expect(tile(page, 'e2e-c')).toHaveAttribute('data-placed', '')
    expect(await assetIn(page, 1, f0)).toBe('e2e-a')
  })

  test(`D7 drag-swap: a frame's photo lights another frame and the tray, the source faint; on the tray it comes out; Esc cancels (${where})`, async ({
    page,
  }) => {
    const { f0 } = await openBook(page, size)
    await openSpread(page, 1)
    const source = page.locator(`.po-spread [data-frame-id="${f0}"]`)
    const one = await frameBox(page, 1, 'r1')

    // Esc cancels: the photo goes back, the source is itself again, nothing changes
    await carry(page, middle(await frameBox(page, 1, f0)), middle(one), true)
    await expect(lit(page)).toHaveCount(1)
    await expect
      .poll(() => source.evaluate((el) => getComputedStyle(el).opacity))
      .toBe('0.32')
    await page.keyboard.press('Escape')
    await expect(carried(page)).toHaveCount(0)
    await page.mouse.up()
    await expect
      .poll(() => source.evaluate((el) => getComputedStyle(el).opacity))
      .toBe('1')
    expect(await assetIn(page, 1, f0)).toBe('e2e-a')
    await expect(page.locator('.po-spread')).not.toHaveAttribute(
      'data-picked',
      /.+/,
    )

    // over another frame it is lit; over the tray no frame is; dropped there the photo comes out of its frame
    await carry(page, middle(await frameBox(page, 1, f0)), middle(one), true)
    await expect(lit(page)).toHaveCount(1)
    await page.mouse.move(
      middle(await rect(tray(page))).x,
      middle(await rect(tray(page))).y,
      { steps: 6 },
    )
    await expect(lit(page)).toHaveCount(0)
    await page.mouse.up()
    await expect.poll(() => assetIn(page, 1, f0)).toBeUndefined()
    await expect(tile(page, 'e2e-a')).not.toHaveAttribute('data-placed', '')
    await expect(tiles(page)).toHaveCount(IDS.length)
    expect(await undoName(page)).toMatch(/^Undo Remove photo/)
  })
}
