import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The "…" of Start's bar in the new kit (redesign stage rd-start, item S10): spec `rd-start` 3 (StartBar), 4.2
// ("The "…" of the bar"), 5 (B18) and its S10 check line: rd-frame's `MoreMenu` with `Shortcuts`, `Settings` (no
// `Preview` on Start), the box of rd-frame's 02c (188 wide, rows 28 tall inside 6 px, 8 px under the button, right
// edges in line). The "…" stands 34 × 34 at x 1390, y 11 at 1440 × 900; ≤ 0.5 px; colours exact. D8: one size.

const NEXT = '/uikit/next/'
const SURFACE = 'rgb(250, 251, 248)'
const TINT_ON = 'rgba(18, 19, 17, 0.1)'
const B01 = 'full/recents-home?scenario=Books&still=1'
const B18 = `full/recents-home?scenario=${encodeURIComponent('The “…” menu')}&still=1`

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, path: string) {
  await page.goto(`${NEXT}#/${path}`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** Box against expected values, each ≤ 0.5 px. */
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

const bar = (page: Page) => page.locator('header.pk-startbar')
const more = (page: Page) =>
  bar(page).getByRole('button', { name: 'More', exact: true })
const menu = (page: Page) => page.getByRole('menu')
const rows = (page: Page) => menu(page).getByRole('menuitem')

/** rd-frame's `MoreMenu` box under Start's "…" (button 1390, 11, 34 × 34): x 1424 − 188, y 11 + 34 + 8. */
async function expectMoreMenu(page: Page) {
  await expectBox(more(page), { x: 1390, y: 11, width: 34, height: 34 })
  await expect(menu(page)).toBeVisible()
  await expect(rows(page).locator('.pk-mi-label')).toHaveText([
    'Shortcuts',
    'Settings',
  ])
  await expectBox(menu(page), { x: 1236, y: 53, width: 188, height: 68 })
  await expectBox(rows(page).nth(0), { x: 1242, y: 59, width: 176, height: 28 })
  await expectBox(rows(page).nth(1), { x: 1242, y: 87, width: 176, height: 28 })
  await expect(rows(page).nth(0).locator('kbd')).toHaveText('?')
  expect(await css(menu(page), 'background-color')).toBe(SURFACE)
  await expect.poll(() => css(more(page), 'background-color')).toBe(TINT_ON)
  await expect(more(page)).toHaveAttribute('aria-expanded', 'true')
}

test('B18 The “…” menu: rd-frame’s MoreMenu under the bar’s “…”, Shortcuts and Settings, drawn on top', async ({
  page,
}) => {
  await open(page, B18)
  await expectMoreMenu(page)
  await expect(menu(page).getByText('Preview')).toHaveCount(0)
  // paint: the menu's surface is drawn at its two rows (on top of the head and the books)
  const px = await pixelsAt(page.locator('body'), [
    { x: 1240, y: 73 },
    { x: 1420, y: 101 },
  ])
  for (const p of px) expect(p.slice(0, 3)).toEqual([250, 251, 248])
  // Esc closes (the scenario opened it without a focus to give back: B01 checks the focus)
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)
  await expect(more(page)).not.toHaveAttribute('aria-expanded', 'true')
})

test('B01: the menu is shut; the pointer opens it, a click outside closes it, focus back on “…”', async ({
  page,
}) => {
  await open(page, B01)
  await expect(menu(page)).toHaveCount(0)
  await more(page).click()
  await expectMoreMenu(page)
  // outside: the bar's empty middle
  await page.mouse.click(700, 28)
  await expect(menu(page)).toHaveCount(0)
  await expect(more(page)).toBeFocused()
  // the keyboard opens it too
  await page.keyboard.press('Enter')
  await expectMoreMenu(page)
  await expect(rows(page).nth(0)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)
  await expect(more(page)).toBeFocused()
})
