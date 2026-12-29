import type { Locator, Page } from '@playwright/test'
import { pageLabel } from '../src/core/pages'
import { newSpreadToast } from '../uikit/src/book/demo/dropPlaces'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Tester T-67 (carried-photo-lights-no-spread): photos carried from the tray over the whole book. A spread's paper
// takes no photo (Spec rd-prod-w2 §9 P13: only a gap of the whole book does), so while photos are carried the grid
// is the kit's `data-carrying` (rd-book Spec 4.3) and the paper under the pointer looks as the others do: no 4 px
// lift, no hover shadow, by paint. A gap shows the line with `New spread` and a drop there makes a spread. Once the
// carry ends (a drop or Esc) a paper lifts under the pointer again. One photo, several, a carry ended with Esc.

test.use({ viewport: { width: 1440, height: 900 } })

const IDS = ['e2e-a', 'e2e-b', 'e2e-c', 'e2e-d']
const YELLOW = [255, 212, 0]
const LIFT = 'matrix(1, 0, 0, 1, 0, -4)'

interface Spread {
  id: string
  frames: { id: string; assetId?: string }[]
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

const grid = (page: Page) => page.locator('.pk-fp-grid')
const cells = (page: Page) =>
  grid(page).locator('> .pk-fp-cell[data-kind="spread"]')
const paperOf = (page: Page, i: number) =>
  cells(page).nth(i).locator('.pk-fp-paper')
const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')
const tile = (page: Page, id: string) =>
  tray(page).locator(`.pk-tray-strip [data-photo="${id}"]`)
const carried = (page: Page) => page.locator('.pk-carried')
const line = (page: Page) => page.locator('.pk-fp-wrap .pk-insline')
const toast = (page: Page) => page.locator('.pk-toasts')

/** `value`, or a failed run naming `what`. */
function need<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`)
  return value
}

const rect = async (loc: Locator) => need(await loc.boundingBox(), 'box')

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

/** `/?testLibrary`: 20 pages of 280 × 210 mm (11 spreads), four photos in the tray; the whole book stands. */
async function openBook(page: Page) {
  await page.goto('/?testLibrary')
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
  await page.evaluate(() => document.fonts.ready)
  await expect(cells(page)).toHaveCount(11)
  await expect(tray(page).locator('.pk-tray-strip [data-photo]')).toHaveCount(
    IDS.length,
  )
}

/** The first pair after page 1 whose next cell is a pair in the same row: the paper hovered and its neighbour. */
async function pairInRow(page: Page): Promise<number> {
  const row = await cells(page).evaluateAll((els) =>
    els.map((el) => ({
      top: el.getBoundingClientRect().top,
      pair: !el.hasAttribute('data-side'),
    })),
  )
  const i = row.findIndex(
    (c, k) =>
      k > 0 &&
      c.pair &&
      row[k + 1]?.pair === true &&
      Math.abs(c.top - (row[k + 1]?.top ?? -1e9)) < 1,
  )
  if (i < 0) throw new Error('no two pairs in a row')
  return i
}

/** Tiles `ids` picked in the tray (a click, then Ctrl+clicks). */
async function pickTiles(page: Page, ids: readonly string[]) {
  for (const [i, id] of ids.entries())
    await tile(page, id).click(i === 0 ? {} : { modifiers: ['Control'] })
  await expect(tray(page).locator('.pk-tray-picked')).toHaveText(
    `${String(ids.length)} selected`,
  )
}

/** A press on tile `id` carried past the kit's 4 px onto the middle of spread `i`'s paper (the button held). */
async function carryOnto(page: Page, id: string, i: number) {
  await tile(page, id).scrollIntoViewIfNeeded()
  const from = await rect(tile(page, id))
  const to = await rect(paperOf(page, i))
  const x = from.x + from.width / 2
  const y = from.y + from.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 6, y - 6, { steps: 2 })
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
    steps: 8,
  })
  await expect(carried(page)).toBeVisible()
}

/** The point in a paper's cell 2 px above the paper's resting lower edge, a quarter in: paper when it rests, the
 *  hover shadow below it when it lifts 4 px. Measured on a paper that rests (`rest`). */
async function edgeProbe(page: Page, rest: number) {
  const cell = await rect(cells(page).nth(rest))
  const p = await rect(paperOf(page, rest))
  return {
    x: p.x - cell.x + p.width / 4,
    y: p.y - cell.y + p.height - 2,
  }
}

/** The look of spread `i`'s paper: its transform, its shadow and its paint at `probe` in its cell. */
async function lookOf(page: Page, i: number, probe: { x: number; y: number }) {
  const paper = paperOf(page, i)
  const [px] = await pixelsAt(cells(page).nth(i), [probe])
  return {
    transform: await paper.evaluate((el) => getComputedStyle(el).transform),
    shadow: await paper.evaluate((el) => getComputedStyle(el).boxShadow),
    paint: need(px, 'pixel').slice(0, 3),
  }
}

const close = (a: number[], b: number[], tol = 6) =>
  a.every((v, k) => Math.abs(v - (b[k] ?? -1e9)) <= tol)

/** The paper under the pointer (`i`) looks as its neighbour `i + 1` that nothing touches. */
async function expectStill(page: Page, i: number) {
  await expect(grid(page)).toHaveAttribute('data-carrying')
  const probe = await edgeProbe(page, i + 1)
  const hovered = await lookOf(page, i, probe)
  const other = await lookOf(page, i + 1, probe)
  expect(hovered.transform).toBe('none')
  expect(hovered.shadow).toBe(other.shadow)
  expect(
    close(hovered.paint, other.paint),
    `paint ${JSON.stringify(hovered.paint)} vs ${JSON.stringify(other.paint)}`,
  ).toBe(true)
}

/** The pointer on spread `i`'s paper lifts it 4 px: nothing is carried. */
async function expectLifts(page: Page, i: number) {
  await expect(grid(page)).not.toHaveAttribute('data-carrying')
  const to = await rect(paperOf(page, i))
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2 + 1, {
    steps: 2,
  })
  await expect
    .poll(() =>
      paperOf(page, i).evaluate((el) => getComputedStyle(el).transform),
    )
    .toBe(LIFT)
}

/** Over the gap after spread `i`: the line with `New spread`, painted yellow. */
async function overGap(page: Page, i: number) {
  const a = await rect(cells(page).nth(i))
  await page.mouse.move(a.x + a.width + 9, a.y + a.height / 2, { steps: 4 })
  await expect(line(page)).toBeVisible()
  await expect(line(page)).toContainText('New spread')
  const l = await rect(line(page))
  const [mid] = await pixelsAt(line(page), [{ x: l.width / 2, y: 4 }])
  expect(close(need(mid, 'line pixel').slice(0, 3), YELLOW, 8)).toBe(true)
}

test.describe('polka whole book: photos carried from the tray (T-67)', () => {
  test('one photo: no paper lifts under it; a gap shows New spread and a drop makes a spread; then papers lift again', async ({
    page,
  }) => {
    await openBook(page)
    const i = await pairInRow(page)
    await expectLifts(page, i)
    await carryOnto(page, 'e2e-b', i)
    await expectStill(page, i)
    await overGap(page, i)
    await page.mouse.up()
    await expect.poll(async () => (await spreads(page)).length).toBe(12)
    const made = need((await spreads(page))[i + 1], 'new spread')
    expect(
      made.frames.filter((f) => f.assetId !== undefined).map((f) => f.assetId),
    ).toEqual(['e2e-b'])
    await expect(toast(page)).toContainText(
      newSpreadToast(pageLabel(i + 1, 12), 1),
    )
    await expect(carried(page)).toHaveCount(0)
    await expectLifts(page, i)
  })

  test('several photos: no paper lifts under them; the drop in a gap makes a spread of them; then papers lift again', async ({
    page,
  }) => {
    await openBook(page)
    const i = await pairInRow(page)
    const three = IDS.slice(1, 4)
    await pickTiles(page, three)
    await carryOnto(page, 'e2e-d', i)
    await expect(carried(page).locator('.pk-carried-n')).toHaveText('3')
    await expectStill(page, i)
    await overGap(page, i)
    await page.mouse.up()
    await expect.poll(async () => (await spreads(page)).length).toBe(12)
    const made = need((await spreads(page))[i + 1], 'new spread')
    expect(made.frames.filter((f) => f.assetId !== undefined)).toHaveLength(3)
    await expect(toast(page)).toContainText(
      newSpreadToast(pageLabel(i + 1, 12), 3),
    )
    await expectLifts(page, i)
  })

  test('Esc ends the carry: nothing is made and the paper under the pointer lifts again', async ({
    page,
  }) => {
    await openBook(page)
    const i = await pairInRow(page)
    await carryOnto(page, 'e2e-b', i)
    await expectStill(page, i)
    await page.keyboard.press('Escape')
    await expect(carried(page)).toHaveCount(0)
    await page.mouse.up()
    await expectLifts(page, i)
    expect(await spreads(page)).toHaveLength(11)
    await expect(line(page)).toHaveCount(0)
  })
})
