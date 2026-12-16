import type { Locator, Page } from '@playwright/test'
import { animationsSettled } from './fixtures/animationsSettled'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { resting } from './fixtures/restingBoxes'

// The kit's single sample in the whole book (KS4): Designer Spec rd-prod-w2-1 §3.6 and §4, §5's KS4 row (S9–S13).
// Page `#/full/single-pages`, 1440 × 900: page 1 in column 3 (cell x 587), its paper the right half; the ends keep
// their places (no line before page 1 or after `110`, the two sentences, nothing moves), photos join page 1 as a
// page, the delete toast follows §4 with `Undo`, the last page's "…" menu has three rows, none off.

const SLUG = 'single-pages'
const YELLOW = [255, 212, 0]

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `/uikit/#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(page1(page)).toBeVisible()
}

const near = (got: number, want: number, what: string) => {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const grid = (page: Page) =>
  page.getByRole('region', { name: 'Whole book' }).getByRole('list')
const page1 = (page: Page) => page.locator('.pk-fp-cell[data-side="right"]')
const last = (page: Page) => page.locator('.pk-fp-cell[data-side="left"]')
const cell = (page: Page, pages: string) =>
  grid(page)
    .locator('.pk-fp-cell')
    .filter({
      has: page.getByRole('group', { name: `Pages ${pages}`, exact: true }),
    })
const line = (page: Page) => page.locator('.pk-insline')
const status = (page: Page) => page.locator('.pk-fp-status')
const toast = (page: Page, text: string) =>
  page.locator('.pk-toast', { hasText: text })
const tile = (page: Page, id: string) =>
  page
    .getByRole('region', { name: 'Photos' })
    .locator(`.pk-tile[data-photo="${id}"]`)

/** The spreads' looks in reading order (layout and photos, not page numbers): what moved, what did not. */
const looks = (page: Page) =>
  grid(page)
    .locator('.pk-fp-cell[data-kind="spread"]')
    .evaluateAll((els) =>
      els.map((el) =>
        [
          el.querySelector('.pk-spread')?.getAttribute('data-layout') ?? '',
          ...[...el.querySelectorAll('img')].map((i) => i.getAttribute('src')),
        ].join(' '),
      ),
    )

/** The cells' names in reading order (`Page 1`, `Pages 2–3, 1 empty`, …), as the list says them. */
const names = async (page: Page) => {
  const items = grid(page).getByRole('listitem')
  const out: string[] = []
  for (const item of await items.all()) {
    const name = (await item.getAttribute('aria-label')) ?? ''
    if (name.startsWith('Page')) out.push(name)
  }
  return out
}

/** The paint at window point `p`: what `elementsFromPoint` finds there (layers that take no pointer too), and the
 *  pixel of a clip around it. */
async function paintAt(page: Page, p: { x: number; y: number }) {
  const hits = await page.evaluate(({ x, y }) => {
    const css = document.head.appendChild(document.createElement('style'))
    css.textContent = '* { pointer-events: auto !important }'
    const found = document
      .elementsFromPoint(x, y)
      .map((e) => e.getAttribute('class') ?? '')
    css.remove()
    return found
  }, p)
  const g = await resting(grid(page))
  const [px] = await pixelsAt(grid(page), [{ x: p.x - g.x, y: p.y - g.y }])
  return { hits, rgb: px?.slice(0, 3) ?? [] }
}

/** The middle of the 18 px gap after `box`, on its label row's height. */
const gapAfter = (
  box: { x: number; y: number; width: number },
  paperH: number,
) => ({
  x: box.x + box.width + 9,
  y: box.y + paperH + 12,
})

test.describe('kit single ends (rd-prod-w2-1 KS4)', () => {
  test('S9: pages 4–5 carried: the line 3 px yellow, as tall as the paper, mid-gap after page 1; neighbours 5 px aside; none before page 1 or after 110; drop moves 4–5 before 2–3', async ({
    page,
  }) => {
    await open(page, 'Spread carried to the start')
    await expect(line(page)).toHaveCount(1)
    await animationsSettled(grid(page))
    const p1 = await resting(page1(page))
    const p1Paper = await resting(page1(page).locator('.pk-fp-paper'))
    const lb = await resting(line(page))
    // 274 from page 1's cell left: x 860.5–863.5
    near(lb.x, p1.x + 266 + 7.5, 'line x')
    near(lb.x, 860.5, 'line x at 1440')
    near(lb.width, 3, 'line width')
    near(lb.height, 99.75, 'line height')
    near(lb.height, p1Paper.height, 'line as tall as the paper')
    // paint: the line is on top at its middle, yellow
    const mid = await paintAt(page, { x: lb.x + 1.5, y: lb.y + lb.height / 2 })
    expect(mid.hits[0]).toContain('pk-insline')
    expect(mid.rgb).toEqual(YELLOW)
    // the two cells beside it step 5 px aside
    near(
      (await resting(page1(page).locator('.pk-fp-half'))).x,
      587 - 5,
      'page 1 aside',
    )
    near(
      (await resting(cell(page, '2–3').locator('.pk-fp-half'))).x,
      871 + 5,
      '2–3 aside',
    )

    // before page 1 (after the front endpaper): no line, no yellow
    const endpaper = await resting(
      grid(page).locator('.pk-fp-cell[data-kind="endpaper"]').first(),
    )
    const before = gapAfter(endpaper, 99.75)
    await page.mouse.move(before.x, before.y)
    await expect(line(page)).toHaveCount(0)
    const none = await paintAt(page, { x: before.x - 0.5, y: endpaper.y + 50 })
    expect(none.hits.some((h) => h.includes('pk-insline'))).toBe(false)
    expect(none.rgb).not.toEqual(YELLOW)

    // after 110: no line; before 110 (after 108–109) the line stands
    await last(page).scrollIntoViewIfNeeded()
    await animationsSettled(grid(page))
    const end = await resting(last(page))
    const after = gapAfter(end, 99.75)
    await page.mouse.move(after.x, after.y)
    await expect(line(page)).toHaveCount(0)
    const away = await paintAt(page, { x: after.x - 0.5, y: end.y + 50 })
    expect(away.hits.some((h) => h.includes('pk-insline'))).toBe(false)
    expect(away.rgb).not.toEqual(YELLOW)
    await page.mouse.move(end.x - 9, after.y)
    await expect(line(page)).toHaveCount(1)

    // back to the gap after page 1 and drop
    await page1(page).scrollIntoViewIfNeeded()
    await animationsSettled(grid(page))
    const p1Now = await resting(page1(page))
    const drop = gapAfter(p1Now, 99.75)
    await page.mouse.move(drop.x, drop.y)
    await expect(line(page)).toHaveCount(1)
    const was = await looks(page)
    await page.mouse.down()
    await page.mouse.up()
    await expect(toast(page, 'Pages 4–5 moved before 2–3')).toBeVisible()
    const now = await looks(page)
    expect(now.slice(0, 3)).toEqual([was[0], was[2], was[1]])
  })

  test('S10: page 1 pressed and moved: the sentence, nothing lifts; the row has no grab cursor', async ({
    page,
  }) => {
    await open(page, 'Page 1 does not move')
    await expect(status(page)).toHaveText('Page 1 stays the first page')
    await expect(status(page)).toHaveAttribute('role', 'status')
    await expect(page.locator('.pk-spreadhand')).toHaveCount(0)
    await expect(line(page)).toHaveCount(0)
    const cursor = await css(page1(page).locator('.pk-fp-label'), 'cursor')
    // the browser's default cursor, no grab (w2-1 §3: "no `data-carries` and the default cursor"; the computed
    // value is `auto`, as `kit-single-cell.spec.ts` S4 pins for the same row)
    expect(cursor).toBe('auto')
    expect(
      await page1(page).locator('.pk-fp-label').getAttribute('data-carries'),
    ).toBeNull()
  })

  test('S10: the real pointer on page 1 and on 110: the two sentences while held, gone after release; nothing moves', async ({
    page,
  }) => {
    await open(page, 'Whole book: single pages')
    const was = await looks(page)
    const notes = page1(page).locator('.pk-fp-notes')
    const n = await resting(notes)
    await page.mouse.move(n.x + 4, n.y + n.height / 2)
    await page.mouse.down()
    await page.mouse.move(n.x + 6, n.y + n.height / 2)
    await expect(status(page)).toHaveCount(0)
    await page.mouse.move(n.x + 12, n.y + n.height / 2 + 2)
    await expect(status(page)).toHaveText('Page 1 stays the first page')
    await expect(page.locator('.pk-spreadhand')).toHaveCount(0)
    await page.mouse.move(n.x + 300, n.y + 40)
    await expect(line(page)).toHaveCount(0)
    await page.mouse.up()
    await expect(status(page)).toHaveCount(0)
    expect(await looks(page)).toEqual(was)

    await last(page).scrollIntoViewIfNeeded()
    const m = await resting(last(page).locator('.pk-fp-notes'))
    await page.mouse.move(m.x + 4, m.y + m.height / 2)
    await page.mouse.down()
    await page.mouse.move(m.x + 4, m.y + m.height / 2 + 8)
    await expect(status(page)).toHaveText('Page 110 stays the last page')
    await page.mouse.up()
    await expect(status(page)).toHaveCount(0)
    expect(await looks(page)).toEqual(was)
  })

  test('S10: Alt ↑ ↓ at the four places: the two sentences, nothing moves; a pair between still moves', async ({
    page,
  }) => {
    await open(page, 'Whole book: the last page, focus')
    const was = await looks(page)
    await expect(last(page)).toBeFocused()
    const say = async (key: string, text: string) => {
      await page.keyboard.press(key)
      await expect(status(page)).toHaveText(text)
      expect(await looks(page)).toEqual(was)
    }
    await say('Alt+ArrowDown', 'Page 110 stays the last page')
    await say('Alt+ArrowUp', 'Page 110 stays the last page')
    await page.keyboard.press('ArrowLeft')
    await expect(cell(page, '108–109')).toBeFocused()
    await say('Alt+ArrowDown', 'Page 110 stays the last page')
    await page.keyboard.press('Home')
    await expect(page1(page)).toBeFocused()
    await say('Alt+ArrowUp', 'Page 1 stays the first page')
    await say('Alt+ArrowDown', 'Page 1 stays the first page')
    await page.keyboard.press('ArrowRight')
    await expect(cell(page, '2–3')).toBeFocused()
    await say('Alt+ArrowUp', 'Page 1 stays the first page')
    // a pair that may move: the product's labels
    await page.keyboard.press('Alt+ArrowDown')
    await expect(status(page)).toHaveText('Pages 2–3 moved after 4–5')
    const now = await looks(page)
    expect(now.slice(0, 3)).toEqual([was[0], was[2], was[1]])
  })

  test('S11: photos carried: no New spread before page 1 or after 110; page 1 takes them as a page, with Undo', async ({
    page,
  }) => {
    await open(page, 'Page 1 does not move')
    await page.mouse.move(10, 10)
    await page.mouse.up()
    const t = await resting(tile(page, '89'))
    await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2)
    await page.mouse.down()
    await page.mouse.move(t.x + t.width / 2 + 20, t.y + t.height / 2 + 20, {
      steps: 4,
    })
    await expect(page.locator('.pk-carried')).toHaveCount(1)
    // before page 1: nothing
    const endpaper = await resting(
      grid(page).locator('.pk-fp-cell[data-kind="endpaper"]').first(),
    )
    const before = gapAfter(endpaper, 99.75)
    await page.mouse.move(before.x, before.y, { steps: 4 })
    await expect(line(page)).toHaveCount(0)
    await expect(
      page.locator('.pk-dropword', { hasText: 'New spread' }),
    ).toHaveCount(0)
    // after page 1: the gap takes them, `New spread`
    const p1 = await resting(page1(page))
    const after1 = gapAfter(p1, 99.75)
    await page.mouse.move(after1.x, after1.y, { steps: 4 })
    await expect(line(page)).toHaveCount(1)
    await expect(page.locator('.pk-insline .pk-dropword')).toHaveText(
      'New spread',
    )
    // page 1's white takes them
    const paper = await resting(page1(page).locator('.pk-fp-paper'))
    await page.mouse.move(
      paper.x + paper.width / 2,
      paper.y + paper.height / 2,
      {
        steps: 4,
      },
    )
    await expect(line(page)).toHaveCount(0)
    await expect(page1(page).locator('.pk-pagedrop[data-target]')).toHaveCount(
      1,
    )
    await page.mouse.up()
    await expect(
      toast(page, 'Added. The page laid itself out again.'),
    ).toBeVisible()
    // the photo stands on page 1's half: painted inside its paper
    const img = page1(page).locator('img')
    await expect(img).toHaveCount(1)
    const ib = await resting(img)
    expect(ib.x).toBeGreaterThanOrEqual(paper.x - 0.5)
    expect(ib.x + ib.width).toBeLessThanOrEqual(paper.x + paper.width + 0.5)
    const [mid] = await pixelsAt(page1(page).locator('.pk-fp-paper'), [
      { x: ib.x - paper.x + ib.width / 2, y: ib.y - paper.y + ib.height / 2 },
    ])
    expect(mid?.slice(0, 3)).not.toEqual([255, 255, 255])
    await toast(page, 'Added. The page laid itself out again.')
      .getByRole('button', { name: 'Undo' })
      .click()
    await expect(page1(page).locator('img')).toHaveCount(0)
  })

  test('S11: after 110 no line, no New spread', async ({ page }) => {
    await open(page, 'Page 1 does not move')
    await page.mouse.move(10, 10)
    await page.mouse.up()
    const t = await resting(tile(page, '90'))
    await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2)
    await page.mouse.down()
    await page.mouse.move(t.x + t.width / 2 + 20, t.y + t.height / 2 + 20, {
      steps: 4,
    })
    await expect(page.locator('.pk-carried')).toHaveCount(1)
    await last(page).scrollIntoViewIfNeeded()
    await animationsSettled(grid(page))
    const end = await resting(last(page))
    const after = gapAfter(end, 99.75)
    await page.mouse.move(after.x, after.y, { steps: 4 })
    await expect(line(page)).toHaveCount(0)
    await expect(
      page.locator('.pk-dropword', { hasText: 'New spread' }),
    ).toHaveCount(0)
    await page.mouse.move(end.x - 9, after.y, { steps: 4 })
    await expect(line(page)).toHaveCount(1)
    await page.keyboard.press('Escape')
  })

  test('S12: Page 1 deleted: the toast by §4 (2–3 is page 1 now, the photos back); Undo puts both back', async ({
    page,
  }) => {
    await open(page, 'Whole book: single pages')
    const was = await looks(page)
    const wasNames = await names(page)
    await open(page, 'Page 1 deleted')
    const words = page.locator('.pk-toast')
    await expect(words).toHaveCount(1)
    // page 1 had no photo; 2–3's two photos stay on it as `Offset pair` (rd-prod-w2-2 §4): none goes back
    // one sentence, so the toast's short form: no second line
    await expect(words.locator('.pk-toast-words')).toHaveCount(0)
    await expect(words.locator(':scope > span')).toHaveText('Page deleted.')
    await expect(words).toHaveText(/^Page deleted\.\s*Undo$/)
    await expect(words.getByRole('button', { name: 'Undo' })).toBeVisible()
    // the new page 1 is one page, the right half, laid out again
    await expect(page1(page)).toHaveCount(1)
    const now = await looks(page)
    expect(now.length).toBe(was.length - 1)
    expect(now[0]).not.toEqual(was[1])
    await words.getByRole('button', { name: 'Undo' }).click()
    await expect(page.locator('.pk-toast')).toHaveCount(0)
    expect(await looks(page)).toEqual(was)
    expect(await names(page)).toEqual(wasNames)
  })

  test('S13: the "…" menu on 110: three rows, none off; Add spread after makes 112, 110 a pair', async ({
    page,
  }) => {
    await open(page, 'Whole book: the last page, focus')
    await expect(last(page)).toBeFocused()
    await page.keyboard.press('Shift+F10')
    const menu = page.getByRole('menu')
    await expect(menu).toBeVisible()
    const rows = menu.getByRole('menuitem')
    await expect(rows).toHaveText(['Add spread after', 'Duplicate', 'Delete'])
    for (const r of await rows.all()) {
      expect(await r.getAttribute('aria-disabled')).toBeNull()
    }
    await expect(
      page.getByRole('button', {
        name: 'Page 110: Add spread after, Duplicate, Delete',
      }),
    ).toHaveCount(1)
    await rows.first().click()
    await expect(menu).toHaveCount(0)
    const list = await names(page)
    expect(list.at(-1)).toMatch(/^Page 112\b/)
    expect(list.at(-2)).toMatch(/^Pages 110–111\b/)
  })
})
