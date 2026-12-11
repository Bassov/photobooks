import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's tag menu on a spread (redesign stage rd-masters, item M6): Designer spec `rd-masters` 3
// (`MasterTagButton` states, `TagMenu` 208 wide, 6 px under the tag, right edges together; 135 tall, 96 on a spread
// with no master), 4.2 (opens on a click, Enter, Space, ↓; Tab from the spread to its tag, Shift Tab back; Esc
// closes and returns focus; the kept items and the toast), 5 (TG02–TG06) and 6 (M6); hand-off 4.2, Studio `09`,
// `47`. 1440 × 900, ≤ 0.5 px, colours exact.

const NEXT = '/uikit/next/'
const TG01 = 'Tags in the whole book'
const TG02 = 'Tag under the pointer and in focus'
const TG03 = 'Tag menu'
const TG04 = 'A spread with no master'
const TG05 = 'Another master, nothing changed'
const TG06 = 'Another master, changed items kept'
const INK = 'rgb(18, 19, 17)'
const INK_RING = 'rgb(18, 19, 17) 0px 0px 0px 1px inset'
const OPEN_RING = 'rgb(18, 19, 17) 0px 0px 0px 1.5px inset'
const KEPT = 'Pages 7–8 use master B. 2 changed items stay as the spread’s own'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/master-tag?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
}

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what}: ${String(got)} vs ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, props: readonly string[]) =>
  loc.evaluate(
    (el, ps) =>
      Object.fromEntries(
        ps.map((p) => [p, getComputedStyle(el).getPropertyValue(p)]),
      ),
    props,
  )

const grid = (page: Page) => page.locator('.pk-fp-grid')
const cell = (page: Page, pages: string) =>
  grid(page)
    .locator('.pk-fp-cell[data-kind="spread"]')
    .filter({
      has: page.locator(`.pk-mtag[aria-label^="Master of pages ${pages}:"]`),
    })
const tag = (page: Page, pages: string) =>
  grid(page).locator(`.pk-mtag[aria-label^="Master of pages ${pages}:"]`)
const menu = (page: Page) => page.getByRole('menu')

/** The menu under its tag: 208 wide, 6 px under it, right edges together. */
async function underTag(
  page: Page,
  pages: string,
  height: number,
  side: 'under' | 'over' = 'under',
) {
  const t = await box(tag(page, pages))
  const m = await box(menu(page))
  near(m.width, 208, 'menu width')
  near(m.height, height, 'menu height')
  if (side === 'under') near(m.y, t.y + t.height + 6, 'menu 6 px under the tag')
  else near(m.y + m.height, t.y - 6, 'menu 6 px over the tag (flipped)')
  near(m.x + m.width, t.x + t.width, 'right edges together')
}

test('TG02: the tag under the pointer and in focus', async ({ page }) => {
  await open(page, TG02)
  // forced in the scenario: 7–8 and None on 15–16 under the pointer, 9–10 in focus
  expect(await css(tag(page, '7–8'), ['box-shadow', 'color'])).toEqual({
    'box-shadow': INK_RING,
    color: INK,
  })
  expect(await css(tag(page, '15–16'), ['box-shadow', 'color'])).toEqual({
    'box-shadow': INK_RING,
    color: INK,
  })
  expect(
    await css(tag(page, '9–10'), [
      'outline-style',
      'outline-width',
      'outline-color',
      'outline-offset',
    ]),
  ).toEqual({
    'outline-style': 'solid',
    'outline-width': '2px',
    'outline-color': INK,
    'outline-offset': '2px',
  })

  // the real pointer: 5–6's edge goes to full ink, 1 px
  const t56 = tag(page, '5–6')
  await t56.hover()
  expect(await css(t56, ['box-shadow', 'color'])).toEqual({
    'box-shadow': INK_RING,
    color: INK,
  })
  const tb = await box(t56)
  near(tb.width, 20, 'tag width')
  near(tb.height, 18, 'tag height')
})

test('TG02: Tab from the spread reaches the tag, the ring painted; Esc returns focus', async ({
  page,
}) => {
  await open(page, TG01)
  const c = cell(page, '7–8')
  const t = tag(page, '7–8')
  await c.focus()
  await page.keyboard.press('Tab')
  await expect(t).toBeFocused()
  expect(
    await css(t, ['outline-style', 'outline-width', 'outline-offset']),
  ).toEqual({
    'outline-style': 'solid',
    'outline-width': '2px',
    'outline-offset': '2px',
  })

  // painted: the ring stands 2 px off the tag, 2 px of ink; the gap between them is not ink
  const label = c.locator('.pk-fp-label')
  const [lb, tb] = [await box(label), await box(t)]
  const mid = tb.y - lb.y + tb.height / 2
  const [ring = [], gap = []] = await pixelsAt(label, [
    { x: tb.x - lb.x - 3, y: mid },
    { x: tb.x - lb.x - 1, y: mid },
  ])
  expect(ring[0] ?? 255, 'the ring in ink').toBeLessThan(60)
  expect(gap[0] ?? 0, 'the gap not ink').toBeGreaterThan(200)

  // Enter opens, Esc closes with focus back on the tag; Shift Tab goes back to the spread
  await page.keyboard.press('Enter')
  await expect(menu(page)).toBeVisible()
  await expect(t).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)
  await expect(t).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(c).toBeFocused()

  // ↓ on the tag opens its menu and leaves the book's focus where it was
  await page.keyboard.press('Tab')
  await page.keyboard.press('ArrowDown')
  await expect(menu(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(t).toBeFocused()
  // Space too
  await page.keyboard.press('Space')
  await expect(menu(page)).toBeVisible()
  await page.keyboard.press('Escape')

  // a click on the tag opens its menu, not the spread
  await t.click()
  await expect(menu(page)).toBeVisible()
  await expect(grid(page)).toBeVisible()
})

test('TG03: the tag menu, 208 × 135, 6 px under, right edges together; open inset 1.5 px', async ({
  page,
}) => {
  await open(page, TG03)
  await expect(menu(page)).toBeVisible()
  await underTag(page, '7–8', 135)
  const items = menu(page).getByRole('menuitem')
  // the tick on the spread's row is the `✓` glyph (round 67, M219)
  await expect(items).toHaveText([
    'A Default✓',
    'B Chapter opener',
    'None',
    'Edit master A',
  ])
  await expect(menu(page).locator('.pk-msep')).toHaveCount(1)
  await expect(menu(page).locator('[data-checked]')).toHaveCount(1)
  await expect(items.nth(0).locator('[data-checked]')).toHaveCount(1)

  const t = tag(page, '7–8')
  await expect(t).toHaveAttribute('aria-haspopup', 'true')
  expect(await css(t, ['box-shadow'])).toEqual({ 'box-shadow': OPEN_RING })
  // painted: 1.5 px of ink inside the edge (the second pixel column half ink, darker than the 26 % rest edge)
  const tb = await box(t)
  const [first = [], second = [], ground = []] = await pixelsAt(t, [
    { x: 0, y: tb.height / 2 },
    { x: 1, y: tb.height / 2 },
    { x: 3, y: 3 },
  ])
  expect(first[0] ?? 255, 'the first column ink').toBeLessThan(60)
  expect(second[0] ?? 255, 'the second half ink').toBeLessThan(175)
  expect(second[0] ?? 0, 'the second not solid').toBeGreaterThan(60)
  expect(ground[0] ?? 0, 'the ground --surface').toBeGreaterThan(240)
})

test('TG04: a spread with no master: 96 tall, the tick on None, no rule, no Edit master', async ({
  page,
}) => {
  await open(page, TG04)
  await expect(menu(page)).toBeVisible()
  // 109–110 is the Thailand book's last spread: the grid's scroll stops with its row low in the 900 px window, so
  // the 96 px menu has no room under the tag and flips over it, 6 px off as under
  await expect(tag(page, '109–110')).toBeInViewport()
  await underTag(page, '109–110', 96, 'over')
  const items = menu(page).getByRole('menuitem')
  await expect(items).toHaveText(['A Default', 'B Chapter opener', 'None✓'])
  await expect(menu(page).locator('.pk-msep')).toHaveCount(0)
  await expect(menu(page).locator('[data-checked]')).toHaveCount(1)
  await expect(items.nth(2).locator('[data-checked]')).toHaveCount(1)
})

test('TG05: another master with nothing changed says nothing', async ({
  page,
}) => {
  await open(page, TG05)
  await expect(tag(page, '3–4')).toHaveAccessibleName(
    'Master of pages 3–4: B Chapter opener',
  )
  await expect(tag(page, '3–4')).toHaveText('B')
  await expect(page.locator('.pk-toast')).toHaveCount(0)

  // live: None on 5–6 from its menu, still no toast
  const t = tag(page, '5–6')
  await t.click()
  await menu(page).getByRole('menuitem', { name: 'None' }).click()
  await expect(menu(page)).toHaveCount(0)
  await expect(t).toHaveText('None')
  await expect(t).toHaveAccessibleName('Master of pages 5–6: none')
  await expect(page.locator('.pk-toast')).toHaveCount(0)
})

test('TG06: changed items kept as the spread’s own, the toast and Undo', async ({
  page,
}) => {
  await open(page, TG06)
  const t = tag(page, '7–8')
  await expect(t).toHaveText('B')
  await expect(t).toHaveAttribute('data-own', '2')
  await expect(t).toHaveAttribute('data-changed', '0')
  const toast = page.locator('.pk-toast')
  await expect(toast).toHaveCount(1)
  await expect(toast).toContainText(KEPT)
  near((await box(toast)).height, 36, 'toast height')
  await toast.getByRole('button', { name: 'Undo' }).click()
  await expect(t).toHaveText('A')
  await expect(t).toHaveAttribute('data-own', '0')
  await expect(t).toHaveAttribute('data-changed', '2')

  // live from the menu: B on 7–8 again says the same
  await t.click()
  await menu(page).getByRole('menuitem', { name: 'B Chapter opener' }).click()
  await expect(t).toHaveText('B')
  await expect(page.locator('.pk-toast:not([data-exiting])')).toContainText(
    KEPT,
  )
})
