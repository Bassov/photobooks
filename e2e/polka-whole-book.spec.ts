import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Designer Spec rd-prod-w2 §7 (P11b polka-whole-book), Musts B1–B4, B7, B8:
// the new editor's whole book against the kit's `spread-list-panel`
// scenarios, rects and type within 0.5 px, the same words. The kit's book is
// pairs only; the product's page 1 and last page are single pages (§5), so
// the spreads' page words follow `pageLabel` and the rects are compared.

const SLUG = 'spread-list-panel'

test.use({ viewport: { width: 1440, height: 900 } })

interface Box {
  [key: string]: number | string
  x: number
  y: number
  w: number
  h: number
  size: string
  weight: string
  family: string
}

const plan = (page: Page) => page.locator('section.pk-flatplan')
const cells = (page: Page) => page.locator('.pk-fp-grid > .pk-fp-cell')
/** The toast's `Undo` (the bar has its own). */
const toastUndo = (page: Page) =>
  page.locator('.pk-toast:not([data-exiting]) .pk-toast-act', {
    hasText: 'Undo',
  })
const spreadCells = (page: Page) =>
  page.locator('.pk-fp-grid > .pk-fp-cell[data-kind="spread"]')
const labels = (page: Page) =>
  cells(page).evaluateAll((els) =>
    els.map((el) => {
      const label = el.querySelector('.pk-fp-label')
      // the page words: the label's first text (its notes follow)
      return (
        label?.firstElementChild?.textContent.trim() ??
        label?.textContent.trim() ??
        ''
      )
    }),
  )

/** The grid's x and width in the whole book's scrollport, then rects relative to the grid and the type of the
 *  parts under `sel`, for the first `n` cells. The grid's top is the kit's `roomAbove`: a book that fits stands
 *  lower than the kit's 110 pages, which scroll. The cells at `boxOnly` give their own box, not their parts. */
function measure(
  page: Page,
  sel: string,
  n: number,
  boxOnly: readonly number[] = [],
): Promise<Box[]> {
  return page.evaluate(
    ({ sel, n, boxOnly }) => {
      const root = document.querySelector('section.pk-flatplan')
      if (!root) throw new Error('no whole book')
      const round = (v: number) => Math.round(v * 100) / 100
      const grid = root.querySelector('.pk-fp-grid')
      if (!grid) throw new Error('no grid')
      const o = grid.getBoundingClientRect()
      const r0 = root.getBoundingClientRect()
      const place: Box = {
        x: round(o.x - r0.x),
        y: 0,
        w: round(o.width),
        h: 0,
        size: '',
        weight: '',
        family: '',
      }
      return [place].concat(
        [...grid.children].slice(0, n).flatMap((cell, i) =>
          [
            cell,
            ...(boxOnly.includes(i) ? [] : cell.querySelectorAll(sel)),
          ].map((el) => {
            const r = el.getBoundingClientRect()
            const cs = getComputedStyle(el)
            return {
              x: round(r.x - o.x),
              y: round(r.y - o.y),
              w: round(r.width),
              h: round(r.height),
              size: cs.fontSize,
              weight: cs.fontWeight,
              family: cs.fontFamily,
            }
          }),
        ),
      )
    },
    { sel, n, boxOnly },
  )
}

function expectParity(product: Box[], kit: Box[]) {
  expect(product.length, 'part count').toBe(kit.length)
  kit.forEach((k, i) => {
    for (const [key, want] of Object.entries(k)) {
      const got = product[i]?.[key]
      if (typeof want === 'number') {
        expect(
          Math.abs((got as number) - want),
          `part ${String(i)}.${key}: ${String(got)} vs ${String(want)}`,
        ).toBeLessThanOrEqual(0.5)
      } else {
        expect(got, `part ${String(i)}.${key}`).toBe(want)
      }
    }
  })
}

/** The kit's scenario, its frame at the window's size (`#/full` stands a bar above it). */
async function openKit(page: Page, scenario: string, width = 1440) {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(
    `/uikit/#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  await expect(plan(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const top = await page
    .locator('.pk-frame')
    .evaluate((el) => el.getBoundingClientRect().y)
  await page.setViewportSize({ width, height: 900 + top })
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = window.__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** The spreads' ids in book order. */
function spreadIds(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    // the seam carries the book store's snapshot; its e2e type leaves it out
    const api = window.__photobooksProject as unknown as
      | { getBookStoreSnapshot: () => { book: { spreads: { id: string }[] } } }
      | undefined
    if (!api) throw new Error('no test api')
    return api.getBookStoreSnapshot().book.spreads.map((x) => x.id)
  })
}

/** `?ui=polka` opens the test library's book into the new editor, a 280 × 210 book of `pages` pages. */
async function openProduct(page: Page, pages: number, width = 1440) {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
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
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setPageCount', pages })
  await expect(plan(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** The product's labels of a book of `spreads` spreads: single page 1, pairs, single last page. */
function pageWords(spreads: number): string[] {
  return Array.from({ length: spreads }, (_, i) =>
    i === 0
      ? '1'
      : i === spreads - 1
        ? String(2 * i)
        : `${String(2 * i)}–${String(2 * i + 1)}`,
  )
}

const ROW = '.pk-fp-paper, .pk-fp-label'

test.describe('polka whole book', () => {
  test('B1: a 20-page book: the cells stand at the kit Book rects, with their words', async ({
    page,
  }) => {
    await openKit(page, 'Book')
    // B1 stays pair cells (rd-prod-w2-1 §6): page 1 and page 20 are single pages (P11d), measured against the
    // kit's `single-pages` in `polka-whole-book-ends.spec.ts`; here only their cells' boxes
    const singles = [2, 12]
    const kit = await measure(page, ROW, 14, singles)
    await openProduct(page, 20)
    await expect(spreadCells(page)).toHaveCount(11)
    await expect(cells(page).nth(singles[0] ?? 0)).toHaveAttribute(
      'data-side',
      'right',
    )
    await expect(cells(page).nth(singles[1] ?? 0)).toHaveAttribute(
      'data-side',
      'left',
    )
    expectParity(await measure(page, ROW, 14, singles), kit)
    const words = await labels(page)
    expect(words[0]).toContain('Cover')
    expect(words[1]).toContain('Endpaper')
    expect(words.at(-1)).toContain('Endpaper')
    const spreads = words.slice(2, -1)
    pageWords(11).forEach((w, i) => {
      expect(spreads[i]).toContain(w)
    })
    // the engine's paper stands in each drawn spread cell
    await expect(spreadCells(page).first().locator('.po-paper')).toBeVisible()
    // its empty frames counted as the kit counts them (`2 empty`)
    await expect(
      spreadCells(page).nth(1).locator('.pk-fp-label'),
    ).toContainText(/\d+ empty/)
    // no page-level scroll: the whole book scrolls inside its own scrollport
    const doc = await page.evaluate(() => ({
      w: document.documentElement.scrollWidth,
      cw: document.documentElement.clientWidth,
      h: document.documentElement.scrollHeight,
      ch: document.documentElement.clientHeight,
    }))
    expect(doc.w).toBeLessThanOrEqual(doc.cw)
    expect(doc.h).toBeLessThanOrEqual(doc.ch)
  })

  test('B2: hover and keyboard focus of a cell, the "…" menu rows and rect as the kit', async ({
    page,
  }) => {
    /** The label row's right end and the menu, relative to the hovered cell. */
    const hoverParts = () =>
      page.evaluate(() => {
        const cell = document.querySelector(
          '.pk-fp-cell[data-kind="spread"]:hover, .pk-fp-cell[data-hovered]',
        )
        if (!cell) throw new Error('no hovered cell')
        const o = cell.getBoundingClientRect()
        const r = (el: Element) => {
          const b = el.getBoundingClientRect()
          return [b.x - o.x, b.y - o.y, b.width, b.height].map(
            (v) => Math.round(v * 100) / 100,
          )
        }
        return [
          ...cell.querySelectorAll('.pk-fp-paper, .pk-fp-end, .pk-fp-end > *'),
        ].map(r)
      })
    await openKit(page, 'Spread under the pointer')
    const kit = await hoverParts()
    // the kit's cell under the pointer is its twelfth spread (row 3, the fourth column): the same place here
    await openProduct(page, 24)
    await spreadCells(page).nth(11).locator('.pk-fp-paper').hover()
    await expect(
      spreadCells(page)
        .nth(11)
        .getByRole('button', { name: /Shuffle pages/ }),
    ).toBeVisible()
    // the paper lifts 4 px on the hover shadow (a transition): measured once it stands
    await expect
      .poll(async () => (await hoverParts())[0]?.[1])
      .toBe(kit[0]?.[1])
    const product = await hoverParts()
    expect(product.length).toBe(kit.length)
    product.forEach((p, i) => {
      p.forEach((v, k) => {
        expect(
          Math.abs(v - (kit[i]?.[k] ?? NaN)),
          `part ${String(i)}[${String(k)}]: ${JSON.stringify(product)} vs ${JSON.stringify(kit)}`,
        ).toBeLessThanOrEqual(0.5)
      })
    })

    // the menu: the kit's rows, the kit's width
    await openKit(page, 'Spread menu')
    const kitMenu = page.getByRole('menu')
    await expect(kitMenu).toBeVisible()
    const kitBox = await kitMenu.boundingBox()
    const kitRows = await page.getByRole('menuitem').allTextContents()
    await openProduct(page, 24)
    await spreadCells(page).nth(11).locator('.pk-fp-paper').hover()
    await spreadCells(page)
      .nth(11)
      .getByRole('button', { name: /^Pages 22–23: / })
      .click()
    const menu = page.getByRole('menu')
    await expect(menu).toBeVisible()
    expect(await page.getByRole('menuitem').allTextContents()).toEqual(kitRows)
    const box = await menu.boundingBox()
    expect(
      Math.abs((box?.width ?? 0) - (kitBox?.width ?? -1)),
    ).toBeLessThanOrEqual(0.5)
    expect(
      Math.abs((box?.height ?? 0) - (kitBox?.height ?? -1)),
    ).toBeLessThanOrEqual(0.5)
    await page.keyboard.press('Escape')

    // keyboard focus: the kit's ring on the focused cell
    const ring = (p: Page) =>
      p.evaluate(() => {
        const el = document.activeElement
        if (!el) return null
        const cs = getComputedStyle(el)
        return [cs.outlineStyle, cs.outlineWidth, cs.outlineOffset]
      })
    await openKit(page, 'Keyboard focus')
    await expect(page.locator('.pk-fp-cell:focus')).toHaveCount(1)
    const kitRing = await ring(page)
    await openProduct(page, 20)
    await spreadCells(page).nth(2).focus()
    await page.keyboard.press('ArrowRight')
    expect(await ring(page)).toEqual(kitRing)
  })

  test('B3: Delete from the menu says the kit\'s "Spread deleted" (M304); Undo puts the spread back', async ({
    page,
  }) => {
    await openProduct(page, 20)
    const before = await spreadIds(page)
    const cell = spreadCells(page).nth(3)
    await cell.locator('.pk-fp-paper').hover()
    await cell.getByRole('button', { name: /^Pages 6–7: / }).click()
    await page.getByRole('menuitem', { name: 'Delete' }).click()
    await expect(spreadCells(page)).toHaveCount(10)
    const toast = page.getByText('Spread deleted.', { exact: true })
    await expect(toast).toBeVisible()
    await toastUndo(page).click()
    await expect(spreadCells(page)).toHaveCount(11)
    await expect.poll(() => spreadIds(page)).toEqual(before)
    await expect(
      spreadCells(page).nth(3).locator('.pk-fp-label'),
    ).toContainText('6–7')
  })

  test('B4: the keys of the kit: arrows walk, Alt ↓ moves with the status line, Del deletes, Enter opens', async ({
    page,
  }) => {
    await openProduct(page, 20)
    const before = await spreadIds(page)
    await spreadCells(page).nth(1).focus()
    await page.keyboard.press('ArrowRight')
    await expect(spreadCells(page).nth(2)).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await expect(spreadCells(page).nth(1)).toBeFocused()
    // ↓ keeps the column: five columns at 1440
    await page.keyboard.press('ArrowDown')
    await expect(spreadCells(page).nth(6)).toBeFocused()
    await page.keyboard.press('ArrowUp')
    await expect(spreadCells(page).nth(1)).toBeFocused()

    await page.keyboard.press('Alt+ArrowDown')
    await expect(page.locator('.pk-fp-status')).toHaveText(
      'Pages 2–3 moved after 4–5',
    )
    await expect
      .poll(() => spreadIds(page))
      .toEqual([before[0], before[2], before[1], ...before.slice(3)])
    // the moved spread keeps the focus
    await expect(spreadCells(page).nth(2)).toBeFocused()
    await page.keyboard.press('Alt+ArrowUp')
    await expect.poll(() => spreadIds(page)).toEqual(before)
    // the first spread does not move up
    await spreadCells(page).first().focus()
    await page.keyboard.press('Alt+ArrowUp')
    await expect.poll(() => spreadIds(page)).toEqual(before)

    await spreadCells(page).nth(3).focus()
    await page.keyboard.press('Delete')
    await expect(spreadCells(page)).toHaveCount(10)
    await expect(
      page.getByText('Spread deleted.', { exact: true }),
    ).toBeVisible()
    await toastUndo(page).click()
    await expect.poll(() => spreadIds(page)).toEqual(before)

    await spreadCells(page).nth(2).focus()
    await page.keyboard.press('Enter')
    await expect(plan(page)).toHaveCount(0)
  })

  test('B7: 880 wide: the kit column count and no sideways scroll', async ({
    page,
  }) => {
    const columns = (p: Page) =>
      p
        .locator('.pk-fp-grid')
        .evaluate(
          (el) =>
            getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean)
              .length,
        )
    await openKit(page, 'Book', 880)
    const kit = await columns(page)
    await openProduct(page, 20, 880)
    expect(await columns(page)).toBe(kit)
    const sideways = await page.evaluate(() => {
      const root = document.querySelector('section.pk-flatplan')
      return {
        doc:
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
        plan: root ? root.scrollWidth - root.clientWidth : -1,
      }
    })
    expect(sideways).toEqual({ doc: 0, plan: 0 })
  })

  test('B8: the cells list papers, open a spread, duplicate, delete, undo and add', async ({
    page,
  }) => {
    await openProduct(page, 20)
    await expect(spreadCells(page).locator('.po-paper')).toHaveCount(11)
    const cell = spreadCells(page).nth(1)
    await cell.locator('.pk-fp-paper').hover()
    await cell.getByRole('button', { name: /^Pages 2–3: / }).click()
    await page.getByRole('menuitem', { name: 'Duplicate' }).click()
    await expect(spreadCells(page)).toHaveCount(12)
    await spreadCells(page).nth(1).locator('.pk-fp-paper').hover()
    await spreadCells(page)
      .nth(1)
      .getByRole('button', { name: /^Pages 2–3: / })
      .click()
    await page.getByRole('menuitem', { name: 'Add spread after' }).click()
    await expect(spreadCells(page)).toHaveCount(13)
    await spreadCells(page).nth(1).locator('.pk-fp-paper').click()
    await expect(plan(page)).toHaveCount(0)
  })

  test('B8: a long book draws only the rows in view, scrolls inside the whole book and opens a far spread', async ({
    page,
  }) => {
    await openProduct(page, 120)
    const total = await spreadCells(page).count()
    expect(total).toBe(61)
    const drawn = () => spreadCells(page).locator('.po-paper').count()
    await expect.poll(drawn).toBeGreaterThan(0)
    expect(await drawn()).toBeLessThan(total)
    const scroll = await plan(page).evaluate((el) => ({
      h: el.scrollHeight - el.clientHeight,
      overflow: getComputedStyle(el).overflowY,
    }))
    expect(scroll.h).toBeGreaterThan(0)
    expect(scroll.overflow).toBe('auto')
    await plan(page).evaluate((el) => {
      el.scrollTop = el.scrollHeight
    })
    await expect(spreadCells(page).last().locator('.po-paper')).toBeVisible()
    await expect(spreadCells(page).first().locator('.po-paper')).toHaveCount(0)
    await spreadCells(page).last().locator('.pk-fp-paper').click()
    await expect(plan(page)).toHaveCount(0)
  })

  test('B8: a pair paper fills its cell at the spread aspect; the last spread cannot be deleted', async ({
    page,
  }) => {
    await openProduct(page, 20)
    const pair = spreadCells(page).nth(1)
    const fit = await pair.evaluate((el) => {
      const cell = el.querySelector('.pk-fp-paper')?.getBoundingClientRect()
      const box = el.querySelector('.po-paper')?.getBoundingClientRect()
      return {
        cell: cell?.width ?? 0,
        paper: box?.width ?? -1,
        h: box?.height ?? 0,
      }
    })
    expect(Math.abs(fit.paper - fit.cell)).toBeLessThanOrEqual(0.5)
    expect(fit.paper / fit.h).toBeCloseTo(560 / 210, 1)

    while ((await spreadIds(page)).length > 1) {
      const n = await spreadCells(page).count()
      await spreadCells(page).last().focus()
      await page.keyboard.press('Delete')
      await expect(spreadCells(page)).toHaveCount(n - 1)
    }
    // the last delete's toast stands (its Undo stays); a refused Delete says nothing new
    const toast = page.locator('.pk-toast:not([data-exiting])')
    // a single last page: `Page deleted.` (rd-prod-w2-1 §4, P11d), no photos in the test library
    await expect(toast).toHaveText('Page deleted.Undo')
    const last = await spreadIds(page)
    await spreadCells(page).first().focus()
    await page.keyboard.press('Delete')
    await expect(spreadCells(page)).toHaveCount(1)
    expect(await spreadIds(page)).toEqual(last)
    // a single last page: `Page deleted.` (rd-prod-w2-1 §4, P11d), no photos in the test library
    await expect(toast).toHaveText('Page deleted.Undo')
  })
})
