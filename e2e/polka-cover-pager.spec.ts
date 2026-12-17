import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Designer Spec rd-prod-w5 §7 P36b (polka-cover-pager), Musts Q1–Q3: one walk over the new editor's screens, the
// Cover, the front endpaper (while endpapers are on), the spreads, the back endpaper. ← → and the pager's arrows
// walk it; Previous is off on the Cover, Next on the last screen; Esc with nothing picked goes back to the whole book.

/** The fewest pages the book takes (the store raises a smaller count). */
const PAGES = 20

const coverCell = (page: Page) =>
  page.locator('.pk-fp-grid > .pk-fp-cell[data-kind="cover"]')
const previous = (page: Page) =>
  page.getByRole('button', { name: 'Previous spread' })
const next = (page: Page) => page.getByRole('button', { name: 'Next spread' })

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = window.__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** The book's spreads, as the store holds them. */
function spreadCount(page: Page): Promise<number> {
  return page.evaluate(() => {
    // the seam carries the book store's snapshot; its e2e type leaves it out
    const api = window.__photobooksProject as unknown as
      | { getBookStoreSnapshot: () => { book: { spreads: unknown[] } } }
      | undefined
    if (!api) throw new Error('no test api')
    return api.getBookStoreSnapshot().book.spreads.length
  })
}

/** `?ui=polka&testLibrary`: the test library's book in the new editor, 280 × 210, six pages, endpapers `on`. */
async function openBook(page: Page, endpapers: boolean) {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = window.__photobooksProject?.getSnapshot() as
          | { restorePending: boolean; actionBusy: boolean; bookId: unknown }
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
  await dispatch(page, { type: 'setPageCount', pages: PAGES })
  await dispatch(page, { type: 'setEndpapersEnabled', enabled: endpapers })
  await expect(coverCell(page)).toBeVisible()
}

async function openCover(page: Page) {
  await coverCell(page).locator('.pk-fp-paper').click()
  await expect(page.locator('.pk-coverset')).toBeVisible()
}

/** The screen on the table: `cover`, `front` / `back` (an endpaper), the spread bar's pager words, or `book`. */
async function screenOn(page: Page): Promise<string> {
  await expect(
    page.locator(
      '.pk-coverset, .pk-endsheet-paper, .pk-spreadbar, .pk-fp-grid',
    ),
  ).toHaveCount(1)
  if ((await page.locator('.pk-coverset').count()) > 0) return 'cover'
  const sheet = page.locator('.pk-endsheet-paper')
  if ((await sheet.count()) > 0)
    return (await sheet.getAttribute('data-side')) ?? '?'
  const bar = page.locator('.pk-spreadbar .pk-pager-label')
  if ((await bar.count()) > 0) return (await bar.textContent()) ?? '?'
  return 'book'
}

/** The walk a book of `spreads` spreads should run. */
function walkOf(spreads: string[], endpapers: boolean): string[] {
  return endpapers
    ? ['cover', 'front', ...spreads, 'back']
    : ['cover', ...spreads]
}

/** Steps `walk.length - 1` times with `step`, reading each screen. */
async function walkWith(
  page: Page,
  count: number,
  step: () => Promise<void>,
): Promise<string[]> {
  const seen = [await screenOn(page)]
  for (let i = 1; i < count; i++) {
    await step()
    seen.push(await screenOn(page))
  }
  return seen
}

/** The spreads' pager words, read by turning the spreads from the first. */
async function spreadWords(page: Page): Promise<string[]> {
  const n = await spreadCount(page)
  expect(n).toBeGreaterThan(2)
  // page 1 alone, the pairs, the last page alone: 2 (n - 1) pages
  const pages = String(2 * (n - 1))
  return Array.from({ length: n }, (_, i) =>
    i === 0
      ? `1 / ${pages}`
      : i === n - 1
        ? `${pages} / ${pages}`
        : `${String(2 * i)}–${String(2 * i + 1)} / ${pages}`,
  )
}

test.describe('Q1 one walk: Cover → Front endpaper → 1 … last → Back endpaper and back', () => {
  test('← → walk the screens; Previous off on the Cover, Next off on the back endpaper', async ({
    page,
  }) => {
    await openBook(page, true)
    const walk = walkOf(await spreadWords(page), true)
    await openCover(page)
    await expect(previous(page)).toBeDisabled()
    expect(
      await walkWith(page, walk.length, () =>
        page.keyboard.press('ArrowRight'),
      ),
    ).toEqual(walk)
    // the last screen: Next off, → goes nowhere
    await expect(next(page)).toBeDisabled()
    await page.keyboard.press('ArrowRight')
    expect(await screenOn(page)).toBe('back')
    expect(
      await walkWith(page, walk.length, () => page.keyboard.press('ArrowLeft')),
    ).toEqual([...walk].reverse())
    await expect(previous(page)).toBeDisabled()
    await page.keyboard.press('ArrowLeft')
    expect(await screenOn(page)).toBe('cover')
  })

  test('the pager’s arrows walk the same screens', async ({ page }) => {
    await openBook(page, true)
    const walk = walkOf(await spreadWords(page), true)
    await openCover(page)
    expect(await walkWith(page, walk.length, () => next(page).click())).toEqual(
      walk,
    )
    await expect(next(page)).toBeDisabled()
    expect(
      await walkWith(page, walk.length, () => previous(page).click()),
    ).toEqual([...walk].reverse())
    await expect(previous(page)).toBeDisabled()
  })
})

test('Q2 endpapers off: the walk has no endpaper; Next off on the last spread', async ({
  page,
}) => {
  await openBook(page, false)
  const walk = walkOf(await spreadWords(page), false)
  await openCover(page)
  expect(await walkWith(page, walk.length, () => next(page).click())).toEqual(
    walk,
  )
  await expect(next(page)).toBeDisabled()
  expect(
    await walkWith(page, walk.length, () => page.keyboard.press('ArrowLeft')),
  ).toEqual([...walk].reverse())
  await expect(page.locator('.pk-endsheet-paper')).toHaveCount(0)
})

test('Q3 Esc with nothing picked goes back to the whole book from the Cover, an endpaper and a spread', async ({
  page,
}) => {
  await openBook(page, true)
  const walk = walkOf(await spreadWords(page), true)
  for (const [at, steps] of [
    ['cover', 0],
    ['front', 1],
    [walk[2], 2],
    ['back', walk.length - 1],
  ] as const) {
    await openCover(page)
    for (let i = 0; i < steps; i++) await page.keyboard.press('ArrowRight')
    expect(await screenOn(page)).toBe(at)
    await page.keyboard.press('Escape')
    expect(await screenOn(page)).toBe('book')
    await expect(coverCell(page)).toBeVisible()
  }
})
