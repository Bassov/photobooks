import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  designFrame,
  designPaper,
  frames,
  middle,
  movesFor,
  openDesign,
  openPainter,
  openSpread,
  orbit,
  PAINTER_SPREAD,
  PAINTER_SPREAD_ID,
  press,
  landOn,
  readBook,
  rect,
  spreadAt,
  throttle,
  withinBudget,
} from './fixtures/polkaGestureGate'
import { inWholeBook } from './fixtures/polkaAudit'
import { openSettings, pop } from './fixtures/polkaBookSettings'

// e2e-gestures-perf-polka, text: the old editor's text gates (text-frames typing INP, live-captions swaps,
// page-numbers-perf) on Polka's 40-spread painter book. Typing runs in Design's text frame (`&designed=1`: the
// Title over frame 4); live captions ride the Arrange table's photo swaps (`&captions=4`: four captions on pages
// 2–3, each reading its photo's title and date); page numbers go on for Master A, used by all 40 spreads
// (`&parent=a`), from Book settings, then one spread moves and every spread after it renumbers.

const TITLE = 'painter-title'
const SPREAD = PAINTER_SPREAD_ID
const field = (page: Page) => page.locator('textarea.pk-typing-field')
const spreadCells = (page: Page) =>
  page.locator('.pk-fp-grid > .pk-fp-cell[data-kind="spread"]')

async function textOf(page: Page, id: string) {
  const frame = (await spreadAt(page, PAINTER_SPREAD)).frames.find(
    (f) => f.id === id,
  ) as { content?: { text?: string; template?: string } } | undefined
  return frame?.content?.text ?? frame?.content?.template
}

// The functional half (the `functional` lane, burn-in): the same gestures, unthrottled, held to their result.
test('text typed in a text frame stands in the book after Esc', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await openPainter(page, '&designed=1')
  await openDesign(page)
  const at = middle(await rect(designFrame(page, TITLE)))
  await page.mouse.dblclick(at.x, at.y)
  await expect(field(page)).toBeFocused()
  await page.keyboard.press('End')
  await page.keyboard.type(' at dawn')
  await page.keyboard.press('Escape')
  await expect.poll(() => textOf(page, TITLE)).toBe('By the water at dawn')
  // painted on the paper (the frame itself is the overlay)
  await expect(designPaper(page)).toContainText('By the water at dawn')
})

test('page numbers on for the master stand on the spread, and a reorder renumbers the book', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await openPainter(page, '&parent=a')
  await expect(spreadCells(page)).toHaveCount(40)
  await openSpread(page, PAINTER_SPREAD)
  const folios = page.locator(
    '.spread-view:not(.spread-view--thumb) .spread-view-folio',
  )
  await expect(folios).toHaveCount(0)
  await openSettings(page)
  await pop(page).locator('.pk-bs-switch', { hasText: 'Show' }).click()
  await expect(pop(page).getByRole('switch', { name: 'Show' })).toBeChecked()
  await expect(folios).toHaveText(['2', '3'])
  await page.keyboard.press('Escape')
  await expect(pop(page)).toHaveCount(0)
  await inWholeBook(page)
  const ids = async () => (await readBook(page)).spreads.map((s) => s.id)
  const before = await ids()
  await spreadCells(page).nth(1).focus()
  await page.keyboard.press('Alt+ArrowDown')
  await expect(page.locator('.pk-fp-status')).toHaveText(
    'Pages 2–3 moved after 4–5',
  )
  await expect
    .poll(ids)
    .toEqual([before[0], before[2], before[1], ...before.slice(3)])
})

test.describe('polka text frame-budget gates', () => {
  test('typing 200 characters in a text frame keeps INP within budget', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    await openPainter(page, '&designed=1')
    await openDesign(page)
    const at = middle(await rect(designFrame(page, TITLE)))
    await page.mouse.dblclick(at.x, at.y)
    await expect(field(page)).toBeFocused()
    await page.keyboard.press('End')
    const words = 'Light on the water at six, gulls over the pier. '
    const typed = words.repeat(5).slice(0, 200)
    await throttle(page)
    await withinBudget(
      page,
      testInfo,
      'polka typing',
      async () => {
        await page.keyboard.type(typed)
        await page.keyboard.press('Escape')
      },
      { handler: 'input', inp: true },
    )
    await expect.poll(() => textOf(page, TITLE)).toBe(`By the water${typed}`)
  })

  test('swaps across a spread with 4 live captions', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    await openPainter(page, '&captions=4')
    await openSpread(page, PAINTER_SPREAD)
    const cell = (n: number) =>
      page.locator(`.pk-ontable [data-frame-id="${SPREAD}-f${String(n)}"]`)
    const spread = await rect(page.locator('.pk-ontable .pk-spread'))
    const captions = page.locator(
      '.pk-ontable [data-frame-id^="painter-caption-"]',
    )
    await expect(captions).toHaveCount(4)
    const before = await captions.allTextContents()
    expect(before[0]).toContain('Photo painter-a')
    await throttle(page)
    await withinBudget(
      page,
      testInfo,
      'polka live captions swap',
      async () => {
        for (const [from, to] of [
          [0, 3],
          [1, 2],
        ] as const) {
          await press(page, middle(await rect(cell(from))))
          await movesFor(page, 1000, orbit(spread))
          await landOn(page, middle(await rect(cell(to))))
          await frames(page, 8)
        }
      },
      { handler: 'pointermove' },
    )
    await expect
      .poll(() => captions.allTextContents())
      .toEqual([before[3], before[2], before[1], before[0]])
  })

  test('page numbers on for a master used by 40 spreads, then a reorder', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    await openPainter(page, '&parent=a')
    await expect(spreadCells(page)).toHaveCount(40)
    // pages 2–3 on the table: its two folios are the painted proof; the book's 40 spreads all take the numbers
    await openSpread(page, PAINTER_SPREAD)
    const folios = page.locator(
      '.spread-view:not(.spread-view--thumb) .spread-view-folio',
    )
    await expect(folios).toHaveCount(0)
    await openSettings(page)
    const show = pop(page).locator('.pk-bs-switch', { hasText: 'Show' })
    await throttle(page)
    await withinBudget(
      page,
      testInfo,
      'polka page numbers show',
      async () => {
        await show.click()
        await expect(
          pop(page).getByRole('switch', { name: 'Show' }),
        ).toBeChecked()
        await expect(folios).toHaveCount(2)
      },
      { inp: true },
    )
    await page.keyboard.press('Escape')
    await expect(pop(page)).toHaveCount(0)
    // Esc from the table: the whole book
    await inWholeBook(page)
    const ids = async () => (await readBook(page)).spreads.map((s) => s.id)
    const before = await ids()
    await spreadCells(page).nth(1).focus()
    await withinBudget(
      page,
      testInfo,
      'polka page numbers reorder',
      async () => {
        await page.keyboard.press('Alt+ArrowDown')
        await expect(page.locator('.pk-fp-status')).toHaveText(
          'Pages 2–3 moved after 4–5',
        )
      },
      { inp: true },
    )
    // pages 2–3 after 4–5: every spread from there renumbers
    await expect
      .poll(ids)
      .toEqual([before[0], before[2], before[1], ...before.slice(3)])
  })
})
