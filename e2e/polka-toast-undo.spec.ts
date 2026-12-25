import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  inWholeBook,
  need,
  openBook,
  readBook,
  spreadCells,
} from './fixtures/polkaAudit'

// toast-undo-takes-back-its-own: a toast's `Undo` takes back only the step the toast tells of. In the whole book,
// pages 10–11 moved after 12–13 (Alt ↓), then deleted (Del): once Ctrl Z took the deletion back, the deleted toast
// is gone from the screen, and nothing is left whose `Undo` would take back the move.

const order = async (page: Page) =>
  (await readBook(page)).spreads.map((s) => s.id)
const toast = (page: Page, text: string) =>
  page.locator('.pk-toast', { hasText: text })

/** What paints at the middle of the toast's box: no part of a toast. */
async function toastPaintsAt(
  page: Page,
  at: { x: number; y: number },
): Promise<boolean> {
  return page.evaluate(
    ({ x, y }) =>
      document
        .elementsFromPoint(x, y)
        .some((el) => el.closest('.pk-toast') !== null),
    at,
  )
}

/** Pages 10–11 (spread 5) moved after 12–13 with Alt ↓, then deleted with Del; returns the order after the move. */
async function moveThenDelete(page: Page): Promise<string[]> {
  await openBook(page)
  await inWholeBook(page)
  const was = await order(page)
  await spreadCells(page).nth(5).focus()
  await page.keyboard.press('Alt+ArrowDown')
  const moved = [
    ...was.slice(0, 5),
    need(was[6], 'spread 6'),
    need(was[5], 'spread 5'),
    ...was.slice(7),
  ]
  // the status line says `Pages 10–11 moved after 12–13`
  await expect.poll(() => order(page)).toEqual(moved)
  await spreadCells(page).nth(6).focus()
  await page.keyboard.press('Delete')
  await expect(toast(page, 'deleted')).toBeVisible()
  await expect.poll(() => order(page)).toHaveLength(moved.length - 1)
  return moved
}

test.describe('a toast’s Undo takes back its own step only', () => {
  test('move, delete, Ctrl Z: the deleted toast leaves the screen and the move stays', async ({
    page,
  }) => {
    const moved = await moveThenDelete(page)
    const deleted = toast(page, 'deleted')
    const box = need(await deleted.boundingBox(), 'toast box')
    const mid = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    expect(await toastPaintsAt(page, mid)).toBe(true)

    await page.keyboard.press('Control+z')
    await expect.poll(() => order(page)).toEqual(moved)
    // the deletion is undone: no toast tells of it, nor offers an Undo that would take back the move
    await expect(page.locator('.pk-toast')).toHaveCount(0)
    await expect.poll(() => toastPaintsAt(page, mid)).toBe(false)
    expect(await order(page)).toEqual(moved)
  })

  test('move, delete, the toast’s Undo: the spread is back and the move stays', async ({
    page,
  }) => {
    const moved = await moveThenDelete(page)
    await toast(page, 'deleted')
      .locator('.pk-toast-act', { hasText: 'Undo' })
      .click()
    await expect.poll(() => order(page)).toEqual(moved)
    await expect(page.locator('.pk-toast')).toHaveCount(0)
  })
})
