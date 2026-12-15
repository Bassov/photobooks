import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Designer Spec rd-prod-w6 §5 P39b (polka-finish-show), Musts W1–W4: `Show` on the Finish sheet's check rows. One
// page: the sheet closes onto that spread, the first frame the row is about picked, the focus in the table. Several
// pages: the whole book. A place not built yet (P18, P34, P37, P38, P45): no `Show`, the pages at the right edge.
// The check's rows come through the sheet's seam (`__polkaFinish.rows`, the old check's grouped rows); the frames
// are the test book's own. The whole book on the table is P11b's (the kit's flatplan over the book store): W2 checks
// its first cell scrolled to the middle of it.

const PAGES = 20
/** W2's book: 31 cells of the whole book, five a row, so its middle row stands well below the fold. */
const LONG = 60
/** W2's first page: the left page of the spread in the whole book's middle row. */
const MIDDLE = 30
const HALF = 0.5

/** The old check's grouped row, as `checkOpenBook` returns it (only what the sheet reads). */
interface OldRow {
  id: string
  count: number
  text: string
  pages: number[]
}
const old = (id: string, count: number, pages: number[]): OldRow => ({
  id,
  count,
  text: 'x',
  pages,
})

interface ShowWindow {
  __polkaFinish?: {
    rows: (rows: readonly OldRow[] | null | undefined) => void
  }
  __photobooksProject?: {
    getSnapshot: () => unknown
    dispatchBookOpForTests?: (op: unknown) => void
    getBookStoreSnapshot: () => {
      book: { spreads: { id: string; frames: { id: string }[] }[] }
    }
  }
}

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
const rows = (page: Page) => sheet(page).locator('.pk-finish-check li')
const finishButton = (page: Page) =>
  page.locator('.pk-topbar').getByRole('button', { name: 'Finish' })

/** `?ui=polka` opens the test library's book into the new editor, 20 pages. */
async function openProduct(page: Page, pages = PAGES) {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect
    .poll(() =>
      page.evaluate(() => {
        const w = window as unknown as ShowWindow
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
          w.__polkaFinish !== undefined
        )
      }),
    )
    .toBe(true)
  await page.evaluate((pages) => {
    const api = (window as unknown as ShowWindow).__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests({ type: 'setPageCount', pages })
  }, pages)
}

/** The sheet open on `forced` rows, its check done. */
async function openSheet(page: Page, forced: readonly OldRow[]) {
  await page.evaluate((forced) => {
    const api = (window as unknown as ShowWindow).__polkaFinish
    if (!api) throw new Error('no finish seam')
    api.rows(forced)
  }, forced)
  await finishButton(page).click()
  await expect(sheet(page)).toBeVisible()
  await expect(rows(page).first()).not.toHaveAttribute('data-kind', 'checking')
}

/** The frames of spread `index`. */
function framesOf(page: Page, index: number): Promise<string[]> {
  return page.evaluate((i) => {
    const api = (window as unknown as ShowWindow).__photobooksProject
    return (api?.getBookStoreSnapshot().book.spreads[i]?.frames ?? []).map(
      (f) => f.id,
    )
  }, index)
}

const focusInTable = (page: Page) =>
  page.evaluate(
    () =>
      document
        .querySelector("main[aria-label='Table']")
        ?.contains(document.activeElement) === true,
  )

async function box(locator: Locator) {
  const b = await locator.boundingBox()
  if (b === null) throw new Error('not drawn')
  return b
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
})

test('W1, W4: a one-page row’s Show closes onto its spread, the frame picked, the focus in the table', async ({
  page,
}) => {
  await openProduct(page)
  await openSheet(page, [
    old('empty-image-frame', 1, [8]),
    old('dpi-below-warn', 3, [2, 7, 15]),
  ])
  // W4: each Show is named for its row's sentence
  const one = sheet(page).getByRole('link', {
    name: 'Show: 1 empty frame on page 8',
  })
  await expect(one).toBeVisible()
  await expect(
    sheet(page).getByRole('link', { name: 'Show: 3 photos under 200 ppi' }),
  ).toBeVisible()
  await expect(sheet(page).getByRole('link')).toHaveCount(2)

  await one.click()
  await expect(sheet(page)).toHaveCount(0)
  await expect(page.locator('.pk-frame')).toHaveAttribute('data-view', 'spread')
  await expect(page.locator('.pk-ontable .pk-spread')).toHaveAttribute(
    'aria-label',
    'Pages 8–9',
  )
  const picked = await page.locator('.po-spread').getAttribute('data-picked')
  expect(await framesOf(page, 4)).toContain(picked)
  expect(await focusInTable(page)).toBe(true)
  await expect(page.locator('[inert]')).toHaveCount(0)

  // paint: the paper is what stands at its centre, nothing of the sheet over it
  const paper = await box(page.locator('.pk-ontable-paper').first())
  const stack = await page.evaluate(
    ([x, y]) =>
      document
        .elementsFromPoint(x, y)
        .map((el) =>
          el.closest('.pk-finish-scrim, .pk-finish')
            ? 'sheet'
            : el.closest('.pk-ontable-paper')
              ? 'paper'
              : '',
        ),
    [paper.x + paper.width / 2, paper.y + paper.height / 2] as const,
  )
  expect(stack[0]).toBe('paper')
  expect(stack).not.toContain('sheet')
})

test('W2: a row of several pages’ Show closes onto the whole book, the focus in the table', async ({
  page,
}) => {
  await openProduct(page)
  await openSheet(page, [old('dpi-below-warn', 3, [2, 7, 15])])
  await sheet(page)
    .getByRole('link', { name: 'Show: 3 photos under 200 ppi' })
    .click()
  await expect(sheet(page)).toHaveCount(0)
  await expect(page.locator('.pk-frame')).toHaveAttribute('data-view', 'book')
  await expect(page.locator('.pk-ontable')).toHaveCount(0)
  expect(await focusInTable(page)).toBe(true)
  // no page-level scroll: the window stands where it stood
  expect(
    await page.evaluate(() => [window.scrollX, window.scrollY]),
  ).toStrictEqual([0, 0])
})

test('W2: the first page’s cell of the whole book scrolled to the middle of its scrollport', async ({
  page,
}) => {
  // P11b's whole book on the table (the kit's flatplan, a `Whole book` section that is its own scrollport, a list
  // item per spread named by its pages): a book long enough that its middle cells stand below the fold
  await openProduct(page, LONG)
  await openSheet(page, [old('dpi-below-warn', 3, [MIDDLE, MIDDLE + 4])])
  await sheet(page)
    .getByRole('link', { name: 'Show: 3 photos under 200 ppi' })
    .click()
  await expect(sheet(page)).toHaveCount(0)
  const plan = page.getByRole('region', { name: 'Whole book' })
  const cell = plan.getByRole('listitem', {
    name: new RegExp(`^Pages ${String(MIDDLE)}–${String(MIDDLE + 1)}(,|$)`),
  })
  await expect(cell).toHaveCount(1)
  // by the boxes, not the DOM: the cell stands in the middle of the whole book's scrollport
  await expect
    .poll(async () => {
      const port = await box(plan)
      const r = await box(cell)
      return Math.abs(r.y + r.height / 2 - (port.y + port.height / 2))
    })
    .toBeLessThan(1)
  // the whole book did scroll to get there: the cell was not in its middle at the top
  expect(await plan.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
  expect(
    await page.evaluate(() => [window.scrollX, window.scrollY]),
  ).toStrictEqual([0, 0])
  // paint: the cell is what stands at the middle of the whole book
  const port = await box(plan)
  const hit = await cell.evaluate(
    (el, [x, y]) => el.contains(document.elementFromPoint(x, y)),
    [port.x + port.width / 2, port.y + port.height / 2] as const,
  )
  expect(hit).toBe(true)
})

test('W3: a row whose place is not built has no Show; its pages stand at the right edge as the kit’s', async ({
  page,
}) => {
  await openProduct(page)
  await openSheet(page, [
    old('asset-missing', 2, [3, 12]),
    old('dpi-below-warn', 3, [2, 7, 15]),
    old('spine-text-cut', 1, []),
  ])
  const missing = rows(page).filter({
    hasText: '2 photos are missing and print as empty frames',
  })
  const cover = rows(page).filter({
    hasText: 'The spine text is longer than the spine and is cut',
  })
  const low = rows(page).filter({ hasText: '3 photos under 200 ppi' })
  // no Show: not drawn, not named, not in the Tab order
  await expect(missing.locator('.pk-finish-check-show')).toBeHidden()
  await expect(missing.getByRole('link')).toHaveCount(0)
  await expect(cover.locator('.pk-finish-check-show')).toHaveCount(0)
  await expect(sheet(page).getByRole('link')).toHaveCount(1)

  // the pages at the row's right edge, where the Show of a row that has one ends
  const li = await box(missing)
  const pages = await box(missing.locator('.pk-finish-check-pages'))
  const show = await box(low.locator('.pk-finish-check-show'))
  expect(Math.abs(pages.x + pages.width - (li.x + li.width))).toBeLessThan(HALF)
  expect(Math.abs(pages.x + pages.width - (show.x + show.width))).toBeLessThan(
    HALF,
  )
  await expect(missing.locator('.pk-finish-check-pages')).toHaveText(
    'pages 3, 12',
  )
  // paint: the right end of the row is the pages' words, nothing over them
  const top = await page.evaluate(
    ([x, y]) =>
      document
        .elementFromPoint(x, y)
        ?.closest('.pk-finish-check-pages, .pk-finish-check-show')?.className ??
      '',
    [pages.x + pages.width - 2, pages.y + pages.height / 2] as const,
  )
  expect(top).toBe('pk-finish-check-pages')

  // pressing where the Show would be keeps the sheet open
  await page.mouse.click(li.x + li.width - 2, li.y + li.height / 2)
  await expect(sheet(page)).toBeVisible()
})
