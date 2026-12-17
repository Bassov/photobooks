import type { Locator, Page } from '@playwright/test'
import { animationsSettled } from './fixtures/animationsSettled'
import { pixelsAt } from './fixtures/paintProbe'
import { openProduct } from './fixtures/polkaBookSettings'
import { resting } from './fixtures/restingBoxes'
import { expect, test } from './fixtures/coverage'

// Designer Spec rd-prod-w2 §7 P11c, Must B5, with rd-prod-w2-1 §3.6: a spread carried by its label row in the new
// editor's whole book against the kit's `spread-list-panel` scenario "Spread carried" (spread 9 held over gap 4,
// the pointer on the label row's middle, 20 px into the label). Rects relative to the grid within 0.5 px; the line
// 3 px wide, yellow by paint; the two cells beside it 5 px aside, the others in place; a drop is one `moveSpread`
// with an `Undo` toast; Esc returns. Page 1 and the last page are not carried, and no line opens before page 1 or
// after the last page. The product's 20-page book: 11 spreads, `1`, `2–3` … `18–19`, `20`.

test.use({ viewport: { width: 1440, height: 900 } })

const YELLOW = 'rgb(255, 212, 0)'
const LIFTED =
  'rgba(18, 19, 17, 0.14) 0px 2px 2px 0px, rgba(18, 19, 17, 0.36) 0px 30px 50px -16px'
/** The kit scenario's spread and gap (`spreadCarry: { index: 9, gap: 4 }`), and its grip in the paper. */
const INDEX = 9
const GAP = 4
const GRIP_X = 20
const LABEL_MID = 12

const grid = (page: Page) => page.locator('.pk-fp-grid')
const spreadCell = (page: Page, i: number) =>
  grid(page).locator('> .pk-fp-cell[data-kind="spread"]').nth(i)
const hand = (page: Page) => page.locator('.pk-spreadhand')
const line = (page: Page) => page.locator('.pk-insline')
const toast = (page: Page, text: string) =>
  page.locator('.pk-toast', { hasText: text })

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

/** The spreads' ids in book order. */
function spreadIds(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const api = window.__photobooksProject as unknown as
      | { getBookStoreSnapshot: () => { book: { spreads: { id: string }[] } } }
      | undefined
    if (!api) throw new Error('no test api')
    return api.getBookStoreSnapshot().book.spreads.map((x) => x.id)
  })
}

const moved = (list: string[], from: number, to: number) => {
  const out = [...list]
  const [x] = out.splice(from, 1)
  out.splice(to, 0, x ?? '')
  return out
}

/** A box relative to the grid's top left corner. */
async function rel(page: Page, loc: Locator) {
  const g = await resting(grid(page))
  const b = await resting(loc)
  return { x: b.x - g.x, y: b.y - g.y, width: b.width, height: b.height }
}

/** The hand's paper as it stands untransformed, relative to the grid, and its transform. */
const handBox = (page: Page) =>
  hand(page).evaluate((el) => {
    const w =
      el.closest('.pk-fp-wrap')?.getBoundingClientRect() ?? new DOMRect()
    const g =
      document.querySelector('.pk-fp-grid')?.getBoundingClientRect() ??
      new DOMRect()
    const s = getComputedStyle(el)
    return {
      x: w.left + parseFloat(s.left) - g.left,
      y: w.top + parseFloat(s.top) - g.top,
      width: parseFloat(s.width),
      height: parseFloat(s.height),
      transform: s.transform,
    }
  })

/** What the carry shows, relative to the grid: the hand, the line, the halves of the cells beside it and of a
 *  third cell. `cellAt(i)`: spread `i`'s cell. */
async function carryLook(page: Page, cellAt: (i: number) => Locator) {
  await expect(hand(page)).toHaveCount(1)
  await expect(line(page)).toHaveCount(1)
  await animationsSettled(hand(page))
  await animationsSettled(grid(page))
  return {
    hand: await handBox(page),
    line: await rel(page, line(page)),
    l: (
      await rel(
        page,
        cellAt(GAP - 1)
          .locator('.pk-fp-half')
          .first(),
      )
    ).x,
    r: (await rel(page, cellAt(GAP).locator('.pk-fp-half').first())).x,
    stays: (
      await rel(
        page,
        cellAt(GAP + 1)
          .locator('.pk-fp-half')
          .first(),
      )
    ).x,
  }
}

/** The kit's "Spread carried" at 1440 × 900. */
async function kitLook(page: Page) {
  await page.goto(
    `/uikit/#/full/spread-list-panel?scenario=${encodeURIComponent('Spread carried')}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  return carryLook(page, (i) =>
    grid(page).locator('> .pk-fp-cell[data-kind="spread"]').nth(i),
  )
}

async function open(page: Page) {
  await openProduct(page, { widthMm: 280, heightMm: 210, pages: 20 })
  await expect(page.locator('section.pk-flatplan')).toBeVisible()
  await expect(
    grid(page).locator('> .pk-fp-cell[data-kind="spread"]'),
  ).toHaveCount(11)
  await animationsSettled(grid(page))
}

/** Presses spread `i`'s label row at the kit's grip and moves 20 px down-right: a carry once past 4 px. */
async function take(page: Page, i: number) {
  const p = await resting(spreadCell(page, i).locator('.pk-fp-paper'))
  const x = p.x + GRIP_X
  const y = p.y + p.height + LABEL_MID
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 3, y + 3)
  await page.mouse.move(x + 20, y + 20)
}

/** The pointer on the label row's middle, in the middle of the gap between spreads `at - 1` and `at`. */
async function overGap(page: Page, at: number) {
  const a = await resting(spreadCell(page, at - 1))
  const b = await resting(spreadCell(page, at))
  const p = await resting(spreadCell(page, at - 1).locator('.pk-fp-paper'))
  const x = (a.x + a.width + b.x) / 2
  const y = a.y + p.height + LABEL_MID
  await page.mouse.move(x - 2, y - 2)
  await page.mouse.move(x, y)
}

test.describe('polka whole book: a spread carried (B5)', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('the hand, the line 3 px between the cells and the cells aside equal the kit scenario; the line paints yellow', async ({
    page,
  }) => {
    const kit = await kitLook(page)
    await open(page)
    await take(page, INDEX)
    await overGap(page, GAP)
    const got = await carryLook(page, (i) => spreadCell(page, i))
    for (const k of ['x', 'y', 'width', 'height'] as const) {
      near(got.hand[k], kit.hand[k], `hand ${k}`)
      near(got.line[k], kit.line[k], `line ${k}`)
    }
    expect(got.hand.transform).toBe(kit.hand.transform)
    near(got.line.width, 3, 'line width')
    near(got.l, kit.l, 'cell before the line aside')
    near(got.r, kit.r, 'cell after the line aside')
    near(got.stays, kit.stays, 'third cell in place')
    expect(await css(hand(page), 'box-shadow')).toBe(LIFTED)
    expect(await css(line(page), 'background-color')).toBe(YELLOW)
    // the line is seen: yellow paint at its middle, over the hand and the cells
    const [mid] = await pixelsAt(line(page), [
      { x: 1.5, y: got.line.height / 2 },
    ])
    expect(mid?.slice(0, 3)).toEqual([255, 212, 0])
    // the neighbours keep their places: the cells' own boxes do not move, only their halves step aside
    const before = await resting(spreadCell(page, GAP))
    await page.keyboard.press('Escape')
    await expect(hand(page)).toHaveCount(0)
    const after = await resting(spreadCell(page, GAP))
    near(after.x, before.x, 'cell x')
    near(after.y, before.y, 'cell y')
  })

  test('a drop on the line moves 18–19 before 8–9 in one step; Undo puts the order back', async ({
    page,
  }) => {
    await open(page)
    const was = await spreadIds(page)
    await take(page, INDEX)
    await overGap(page, GAP)
    await expect(line(page)).toHaveCount(1)
    await page.mouse.up()
    await expect(hand(page)).toHaveCount(0)
    await expect(line(page)).toHaveCount(0)
    await expect.poll(() => spreadIds(page)).toEqual(moved(was, INDEX, GAP))
    await expect(grid(page).locator('[data-source]')).toHaveCount(0)
    const t = toast(page, 'Pages 18–19 moved before 8–9')
    await expect(t).toBeVisible()
    await t.getByRole('button', { name: 'Undo' }).click()
    await expect.poll(() => spreadIds(page)).toEqual(was)
  })

  test('Esc: the paper goes back to its own place and nothing changes', async ({
    page,
  }) => {
    await open(page)
    const was = await spreadIds(page)
    await take(page, INDEX)
    await overGap(page, GAP)
    await expect(hand(page)).toHaveCount(1)
    await expect(spreadCell(page, INDEX)).toHaveAttribute('data-source')
    await page.keyboard.press('Escape')
    await expect(hand(page)).toHaveAttribute('data-back')
    await expect(hand(page)).toHaveCount(0)
    await expect(line(page)).toHaveCount(0)
    await page.mouse.up()
    expect(await spreadIds(page)).toEqual(was)
    await expect(page.locator('.pk-toast')).toHaveCount(0)
  })

  test('page 1 and the last page are not carried', async ({ page }) => {
    await open(page)
    for (const i of [0, 10]) {
      await take(page, i)
      await page.mouse.move(700, 500)
      await expect(hand(page)).toHaveCount(0)
      await expect(grid(page).locator('[data-source]')).toHaveCount(0)
      await page.mouse.up()
    }
  })

  test('no line before page 1 or after the last page; one after page 1 and before the last page', async ({
    page,
  }) => {
    await open(page)
    const was = await spreadIds(page)
    await take(page, 5)
    // before page 1: between the front endpaper and page 1
    const first = await resting(spreadCell(page, 0))
    const ahead = await resting(
      grid(page)
        .locator('> .pk-fp-cell')
        .nth((await leadOf(page)) - 1),
    )
    const pFirst = await resting(spreadCell(page, 0).locator('.pk-fp-paper'))
    await page.mouse.move(
      (ahead.x + ahead.width + first.x) / 2,
      first.y + pFirst.height + LABEL_MID,
    )
    await expect(hand(page)).toHaveCount(1)
    await expect(line(page)).toHaveCount(0)
    // after the last page: between it and the back endpaper
    const last = await resting(spreadCell(page, 10))
    const behind = await resting(
      grid(page)
        .locator('> .pk-fp-cell')
        .nth((await leadOf(page)) + 11),
    )
    await page.mouse.move(
      (last.x + last.width + behind.x) / 2,
      last.y + pFirst.height + LABEL_MID,
    )
    await expect(line(page)).toHaveCount(0)
    // the gap after page 1 and the gap before the last page take it
    await overGap(page, 1)
    await expect(line(page)).toHaveCount(1)
    await overGap(page, 10)
    await expect(line(page)).toHaveCount(1)
    await page.mouse.up()
    await expect.poll(() => spreadIds(page)).toEqual(moved(was, 5, 9))
    // into the gap before the last page: `after` the pair before it (§3.6)
    await expect(toast(page, 'Pages 10–11 moved after 18–19')).toBeVisible()
  })
})

/** The cells before page 1's (the cover, the front endpaper). */
function leadOf(page: Page): Promise<number> {
  return grid(page).evaluate((g) =>
    [...g.children].findIndex((c) => c.getAttribute('data-kind') === 'spread'),
  )
}
