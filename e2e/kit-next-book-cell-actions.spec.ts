import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's spread actions in the whole book (redesign stage rd-book, item B3): Designer spec `rd-book` 3
// (FlatplanCell's hover row, SpreadMenu), hand-off 4.7 (add, duplicate, delete with Undo, the limits) and the B3
// check line; rd-cover-3 B3 (the right end takes no room while away) and rd-masters B3 (a third place after the
// "…", empty in Arrange). Scenarios WB02, WB03, WB05, WB07 on `#/full/spread-list-panel`. Numbers are the
// Studio's `02` (out-measure.txt: Shuffle 72 × 22 at 1038, 528.25; "…" 24 × 22 at 1112; the menu 188 wide, 6 px
// under the "…", right edges together); sizes ≤ 0.5 px, colours exact.

const NEXT = '/uikit/'
const SLUG = 'spread-list-panel'
const INK = 'rgb(18, 19, 17)'
const TINT_ON = 'rgba(18, 19, 17, 0.1)'
const HOVER =
  'rgba(18, 19, 17, 0.42) 0px 0px 0px 1px, rgba(18, 19, 17, 0.16) 0px 3px 6px 0px, rgba(18, 19, 17, 0.5) 0px 22px 36px -12px'
const MENU = 'Add spread after, Duplicate, Delete'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(cells(page).first()).toBeVisible()
}

async function box(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
}

async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(b[k as keyof typeof b] - v),
      `${loc.toString()} ${k} = ${String(b[k as keyof typeof b])}, want ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const book = (page: Page) => page.getByRole('region', { name: 'Whole book' })
const grid = (page: Page) => book(page).getByRole('list')
const cells = (page: Page) => grid(page).getByRole('listitem')
const spreads = (page: Page) =>
  grid(page).locator('.pk-fp-cell[data-kind="spread"]')
const cell = (page: Page, name: string) =>
  grid(page).getByRole('listitem', { name, exact: true })
const paperOf = (c: Locator) => c.locator('.pk-fp-paper')
const shuffleOf = (c: Locator) =>
  c.getByRole('button', { name: /^Shuffle pages/ })
const moreOf = (c: Locator) =>
  c.getByRole('button', { name: new RegExp(`: ${MENU}$`) })
const menu = (page: Page) => page.getByRole('menu')
const toast = (page: Page) => page.locator('.pk-toast')

/** The spreads' names in reading order. */
const names = (page: Page) =>
  spreads(page).evaluateAll((els) =>
    els.map((e) => e.getAttribute('aria-label')),
  )

/** The pointer on a cell's paper, then a click on its "…" and on the menu's row. */
async function act(
  page: Page,
  c: Locator,
  row: 'Add spread after' | 'Duplicate' | 'Delete',
) {
  // the cells of the last change have glided to their places (240 ms), so the pointer lands on the paper
  await grid(page).evaluate((el) =>
    // a transition cut short rejects `finished`: settled is enough
    Promise.allSettled(
      el.getAnimations({ subtree: true }).map((a) => a.finished),
    ),
  )
  const p = await box(paperOf(c))
  await page.mouse.move(p.x + p.width / 2, p.y + p.height / 2)
  await moreOf(c).click()
  await menu(page).getByRole('menuitem', { name: row }).click()
  await expect(menu(page)).toHaveCount(0)
}

test.describe('rd-book B3: a spread`s hover row, its menu, add / duplicate / delete', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('WB02: pages 23–24 under the pointer: lifted, Shuffle 72 × 22 and "…" 24 × 22 at its label row`s right end', async ({
    page,
  }) => {
    await open(page, 'Spread under the pointer')
    const c = cell(page, 'Pages 23–24')
    await expectBox(c, { x: 871, y: 367.5, width: 266 })
    const paper = paperOf(c)
    await expect
      .poll(() => css(paper, 'transform'))
      .toBe('matrix(1, 0, 0, 1, 0, -4)')
    expect(await css(paper, 'box-shadow')).toBe(HOVER)
    const shuffle = shuffleOf(c)
    const more = moreOf(c)
    await expect(shuffle).toHaveText('Shuffle')
    await expectBox(shuffle, { x: 1038, y: 468.25, width: 72, height: 22 })
    await expectBox(more, { x: 1112, y: 468.25, width: 24, height: 22 })
    for (const b of [shuffle, more]) {
      expect(await css(b, 'border-radius')).toBe('6px')
      expect(await css(b, 'color')).toBe(INK)
      expect(await css(b, 'background-color')).toBe('rgba(0, 0, 0, 0)')
    }
    expect(await css(shuffle, 'font-size')).toBe('12px')
    expect(await css(shuffle, 'font-weight')).toBe('600')
    expect(await css(shuffle, 'padding')).toBe('0px 7px')
    expect(await css(shuffle, 'gap')).toBe('5px')
    await expect(more).toHaveAttribute('aria-expanded', 'false')
    // rd-masters B3: the third place after the "…" is empty in Arrange; the "…" ends 1 px inside the cell
    await expect(c.locator('.pk-fp-tag')).toHaveCount(0)
    const m = await box(more)
    expect(Math.abs(m.x + m.width - (871 + 266 - 1))).toBeLessThanOrEqual(0.5)
    // the other spreads show no row
    await expect(grid(page).locator('.pk-fp-end:visible')).toHaveCount(1)
  })

  test('rd-cover-3 B3: the right end takes no room while away; the pointer shows it on any spread, never on the cover', async ({
    page,
  }) => {
    // R2 (rd-demo-book 4): 06 out of its frame on pages 7–8, so the row has its count
    await open(page, 'Book, a frame empty')
    const c = cell(page, 'Pages 7–8, 1 empty')
    const quiet = c.locator('.pk-fp-quiet')
    const end = c.locator('.pk-fp-end')
    const cx = (await box(c)).x
    // away: the count's box runs to the row's end (265), the end has no box
    await expect(end).toBeHidden()
    expect(await end.evaluate((el) => el.getBoundingClientRect().width)).toBe(0)
    let q = await box(quiet)
    expect(Math.abs(q.x + q.width - cx - 265)).toBeLessThanOrEqual(0.5)
    // under the pointer: Shuffle and "…" (72 + 2 + 24) 12 after the count's box, the "…" ending at 265
    const p = await box(paperOf(c))
    await page.mouse.move(p.x + p.width / 2, p.y + p.height / 2)
    await expect(end).toBeVisible()
    const e = await box(end)
    expect(Math.abs(e.width - 98)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(e.x + e.width - cx - 265)).toBeLessThanOrEqual(0.5)
    q = await box(quiet)
    expect(Math.abs(q.x + q.width + 12 - e.x)).toBeLessThanOrEqual(0.5)
    // the pointer on the cover: no row there, the spread's row away again and its count's box whole
    const cover = await box(paperOf(cell(page, 'Cover')))
    await page.mouse.move(cover.x + cover.width / 2, cover.y + cover.height / 2)
    await expect(end).toBeHidden()
    q = await box(quiet)
    expect(Math.abs(q.x + q.width - cx - 265)).toBeLessThanOrEqual(0.5)
    await expect(cell(page, 'Cover').getByRole('button')).toHaveCount(0)
  })

  test('WB03: the menu 188 wide, 6 px under the "…", right edges together; the "…" --tint-on while open', async ({
    page,
  }) => {
    await open(page, 'Spread menu')
    const c = cell(page, 'Pages 23–24')
    const more = moreOf(c)
    await expect(menu(page)).toBeVisible()
    await expect(more).toHaveAttribute('aria-expanded', 'true')
    expect(await css(more, 'background-color')).toBe(TINT_ON)
    // the cell is drawn as under the pointer while its menu is open (`02`)
    expect(await css(paperOf(c), 'box-shadow')).toBe(HOVER)
    // 6 + 3 rows of 28 + the rule (1 + 5 + 5) + 6 = 107; at 1136 − 188 = 948, 550.25 + 6 under the "…"
    await expectBox(menu(page), { x: 948, y: 496, width: 188, height: 107 })
    await expect(menu(page).getByRole('menuitem')).toHaveText([
      'Add spread after',
      'Duplicate',
      'Delete',
    ])
    await expect(menu(page).locator('.pk-msep')).toHaveCount(1)
    for (const row of await menu(page).getByRole('menuitem').all())
      expect((await box(row)).height).toBe(28)
    // Esc closes it; the scenario's open menu is spent: the cell settles, its row goes away
    await page.keyboard.press('Escape')
    await expect(menu(page)).toHaveCount(0)
    await expect(more).toBeHidden()
    await expect.poll(() => css(paperOf(c), 'transform')).toBe('none')
    // opened by a click it gives the focus back to the "…" on Esc, and the row stays while it has the focus
    const p = await box(paperOf(c))
    await page.mouse.move(p.x + p.width / 2, p.y + p.height / 2)
    await more.click()
    await expect(menu(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(more).toBeFocused()
    await page.mouse.move(5, 5)
    await expect(shuffleOf(c)).toBeVisible()
  })

  test('WB02 and WB03 by paint: the hover row`s words and the open "…", the menu`s ground and rows', async ({
    page,
  }) => {
    await open(page, 'Spread under the pointer')
    const c = cell(page, 'Pages 23–24')
    // `Shuffle` paints ink in its 72 × 22 box (the darkest pixel of its middle line near ink, the table is light)
    const s = await box(shuffleOf(c))
    const line = await pixelsAt(
      shuffleOf(c),
      Array.from({ length: Math.floor(s.width) }, (_, i) => ({
        x: i + 0.5,
        y: 11,
      })),
    )
    expect(
      Math.min(...line.map((p) => (p[0] ?? 255) + (p[1] ?? 255))),
    ).toBeLessThan(160)
    // the "…" paints its dots
    const dots = await pixelsAt(
      moreOf(c),
      Array.from({ length: 24 }, (_, i) => ({ x: i + 0.5, y: 11 })),
    )
    expect(
      Math.min(...dots.map((p) => (p[0] ?? 255) + (p[1] ?? 255))),
    ).toBeLessThan(200)
    const [rest] = await pixelsAt(moreOf(c), [{ x: 12, y: 3 }])

    await open(page, 'Spread menu')
    const open3 = cell(page, 'Pages 23–24')
    // open, the "…" is darker than at rest: --tint-on over the table
    const [on] = await pixelsAt(moreOf(open3), [{ x: 12, y: 3 }])
    expect((on?.[0] ?? 0) - (rest?.[0] ?? 0)).toBeLessThan(-10)
    // the menu: its ground --surface (#fafbf8) at its top, `Delete` painted in ink
    const [ground] = await pixelsAt(menu(page), [{ x: 94, y: 3 }])
    expect(ground?.slice(0, 3)).toEqual([250, 251, 248])
    const del = menu(page).getByRole('menuitem', { name: 'Delete' })
    const d = await box(del)
    const words = await pixelsAt(
      del,
      Array.from({ length: Math.floor(d.width / 2) }, (_, i) => ({
        x: i + 0.5,
        y: 14,
      })),
    )
    expect(
      Math.min(...words.map((p) => (p[0] ?? 255) + (p[1] ?? 255))),
    ).toBeLessThan(160)
  })

  test('WB05: a spread added after pages 11–12 is `13–14  2 empty`; the pages after it count on by two', async ({
    page,
  }) => {
    await open(page, 'Spread added')
    await expect(spreads(page)).toHaveCount(56)
    const list = await names(page)
    expect(list[6]).toBe('Pages 13–14, 2 empty')
    expect(list[5]).toBe('Pages 11–12')
    expect(list[7]).toBe('Pages 15–16')
    expect(list.at(-1)).toBe('Pages 111–112')
    const added = cell(page, 'Pages 13–14, 2 empty')
    await expect(added.locator('.pk-fp-quiet')).toHaveText('2 empty')
    await expect(added.locator('.pk-slot[data-kind="empty"]')).toHaveCount(2)
    // one frame a page
    const frames = await added.locator('.pk-slot').evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect()
        return r.x + r.width / 2
      }),
    )
    const p = await box(paperOf(added))
    expect(frames.map((x) => x < p.x + p.width / 2)).toEqual([true, false])
  })

  test('Add spread after and Duplicate from the menu: the new spread after it, the cells after it close up in 240 ms', async ({
    page,
  }) => {
    // R2 (rd-demo-book 4): 06 out of its frame on pages 7–8, so the copy shows it keeps its empty frame
    await open(page, 'Book, a frame empty')
    await act(page, cell(page, 'Pages 23–24'), 'Add spread after')
    await expect(spreads(page)).toHaveCount(56)
    expect((await names(page)).slice(11, 14)).toEqual([
      'Pages 23–24',
      'Pages 25–26, 2 empty',
      'Pages 27–28',
    ])
    // Duplicate of pages 7–8: a copy with its layout and photos after it (its empty frame too)
    await act(page, cell(page, 'Pages 7–8, 1 empty'), 'Duplicate')
    await expect(spreads(page)).toHaveCount(57)
    expect((await names(page)).slice(3, 6)).toEqual([
      'Pages 7–8, 1 empty',
      'Pages 9–10, 1 empty',
      'Pages 11–12',
    ])
    const srcs = (name: string) =>
      cell(page, name)
        .locator('img')
        .evaluateAll((els) => els.map((e) => e.getAttribute('src')))
    expect(await srcs('Pages 9–10, 1 empty')).toEqual(
      await srcs('Pages 7–8, 1 empty'),
    )
    // the cells after a delete glide to their new places in 240 ms
    await act(page, cell(page, 'Pages 9–10, 1 empty'), 'Delete')
    const moved = cell(page, 'Pages 9–10')
    const timing = await moved.evaluate((el) =>
      el
        .getAnimations()
        .map((a) => Number(a.effect?.getTiming().duration ?? 0)),
    )
    expect(timing).toContain(240)
  })

  test('WB07: pages 23–24 deleted: the toast counts its photos, they are back in the tray, Undo puts the spread back', async ({
    page,
  }) => {
    await open(page, 'Spread deleted')
    await expect(spreads(page)).toHaveCount(54)
    await expect(toast(page)).toHaveCount(1)
    await expect(toast(page)).toContainText(
      'Spread deleted. Its 2 photos are back in the tray.',
    )
    await expect(page.locator('.pk-tray-l1')).toContainText('86 of 91 placed')
    // the spreads after it count back by two
    expect((await names(page)).at(-1)).toBe('Pages 107–108')
    await toast(page).getByRole('button', { name: 'Undo' }).click()
    await expect(toast(page)).toHaveCount(0)
    await expect(spreads(page)).toHaveCount(55)
    const list = await names(page)
    expect(list.at(-1)).toBe('Pages 109–110')
    await expect(page.locator('.pk-tray-l1')).toContainText('88 of 91 placed')
    // the spread is back in its place, with its photos
    await expectBox(cell(page, 'Pages 23–24'), { x: 871, y: 367.5 })
    await expect(
      cell(page, 'Pages 23–24').locator('.pk-slot[data-kind="photo"]'),
    ).toHaveCount(2)
  })

  test('the 120-page limit: a book of 120 pages takes no more, the toast says so', async ({
    page,
  }) => {
    test.slow()
    await open(page, 'Book of 78 pages')
    await expect(spreads(page)).toHaveCount(39)
    for (let n = 39; n < 60; n++) {
      await act(page, cell(page, 'Pages 1–2'), 'Duplicate')
      await expect(spreads(page)).toHaveCount(n + 1)
    }
    await act(page, cell(page, 'Pages 1–2'), 'Add spread after')
    await expect(
      toast(page).filter({ hasText: 'A book takes up to 120 pages.' }),
    ).toHaveCount(1)
    await expect(spreads(page)).toHaveCount(60)
  })

  test('the last spread cannot be deleted: the toast says a book needs one', async ({
    page,
  }) => {
    test.slow()
    await open(page, 'Book')
    // the first spread each time
    for (let n = 55; n > 1; n--) {
      await act(page, spreads(page).first(), 'Delete')
      await expect(spreads(page)).toHaveCount(n - 1)
    }
    const last = spreads(page).first()
    await act(page, last, 'Delete')
    await expect(
      toast(page).filter({ hasText: 'A book needs at least one spread.' }),
    ).toHaveCount(1)
    await expect(spreads(page)).toHaveCount(1)
  })
})
