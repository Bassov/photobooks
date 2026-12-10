import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { openDemo } from './fixtures/demoWindow'
import { pixelsAt } from './fixtures/paintProbe'

// demo-guide-shows (Designer Spec demo-behaviour 3.4, B5): in `#/demo` › Design a guide can be made and is seen. A
// guide pulled out of a ruler with Guides off turns Guides on at the first move of the pull, and its 1 px cyan line
// is painted on the paper; over a ruler with no button down the status line reads `Drag from a ruler to make a
// guide`, it goes on leave or press, and any other sentence wins over it (it is last in the status chain).

const HINT = 'Drag from a ruler to make a guide'
const paper = '.pk-design-paper'
const topRuler = '.pk-ruler[data-ruler="h"]'
/** GuideLine.css `.pk-guide::before` is rgb(0, 163, 224); under the camera's zoom the 1 px line blends with the
 *  white paper (about rgb(145, 215, 241)), so a pixel of it is one clearly bluer than it is red. */
const cyan = (px: readonly number[]) => (px[2] ?? 0) - (px[0] ?? 0) > 50

const view = (page: Page, name: 'Guides' | 'Rulers') =>
  page
    .getByRole('toolbar', { name: 'Spread' })
    .getByRole('button', { name, exact: true })
const status = (page: Page) => page.locator('.pk-table-status')

async function centre(page: Page, selector: string) {
  const b = await page.locator(selector).boundingBox()
  expect(b, selector).not.toBeNull()
  const r = b ?? { x: 0, y: 0, width: 0, height: 0 }
  return { ...r, cx: r.x + r.width / 2, cy: r.y + r.height / 2 }
}

/** Design of the walk at 1440×900 with Rulers on and Guides off. */
async function openDesign(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openDemo(page, 'Design')
  // B4 (demo-rulers-on) makes Rulers on the demo's start state; until then the bar's button turns them on
  if ((await view(page, 'Rulers').getAttribute('aria-pressed')) !== 'true')
    await view(page, 'Rulers').click()
  await expect(view(page, 'Rulers')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator(topRuler)).toBeVisible()
  if ((await view(page, 'Guides').getAttribute('aria-pressed')) === 'true')
    await view(page, 'Guides').click()
  await expect(view(page, 'Guides')).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.pk-guide')).toHaveCount(0)
}

test('a guide pulled from the top ruler with Guides off turns Guides on at the first move and is painted', async ({
  page,
}) => {
  await openDesign(page)
  const ruler = await centre(page, topRuler)
  const p = await centre(page, paper)

  await page.mouse.move(p.cx, ruler.cy)
  await page.mouse.down()
  await page.mouse.move(p.cx, ruler.cy + 12)
  // on at the first move, while the guide is still carried
  await expect(view(page, 'Guides')).toHaveAttribute('aria-pressed', 'true')
  const guide = page.locator('.pk-guide[data-guide="new-1"]')
  await expect(guide).toHaveCount(1)
  await page.mouse.move(p.cx, p.y + p.height * 0.45, { steps: 6 })
  await page.mouse.up()

  await expect(view(page, 'Guides')).toHaveAttribute('aria-pressed', 'true')
  await expect(guide).toHaveAttribute('data-axis', 'h')
  const g = await guide.boundingBox()
  expect(g).not.toBeNull()
  const gb = g ?? { x: 0, y: 0, width: 0, height: 0 }
  // paint: the line's own pixel row on the paper's left margin, one row either side for rounding
  const lineY = gb.y + gb.height / 2 - p.y
  const x = p.width * 0.02
  const rows = await pixelsAt(page.locator(paper), [
    { x, y: lineY - 1 },
    { x, y: lineY },
    { x, y: lineY + 1 },
  ])
  expect(rows.some(cyan), `pixels ${JSON.stringify(rows)}`).toBe(true)
  // and the paper 12 px below is not the guide's colour
  const [below] = await pixelsAt(page.locator(paper), [{ x, y: lineY + 12 }])
  expect(cyan(below ?? []), `pixel ${JSON.stringify(below)}`).toBe(false)

  // the switch is not part of `Add guide`: Undo takes the guide, Guides stays on
  await page
    .locator('.pk-topbar')
    .getByRole('button', { name: 'Undo', exact: true })
    .click()
  await expect(guide).toHaveCount(0)
  await expect(view(page, 'Guides')).toHaveAttribute('aria-pressed', 'true')
})

test('over a ruler with no button the status line says how to make a guide; it goes on leave and on press', async ({
  page,
}) => {
  await openDesign(page)
  const ruler = await centre(page, topRuler)
  const p = await centre(page, paper)

  await page.mouse.move(p.cx, p.cy)
  await expect(page.getByText(HINT)).toHaveCount(0)
  await page.mouse.move(p.cx, ruler.cy, { steps: 4 })
  await expect(status(page)).toHaveText(HINT)

  // leave: the pointer back on the paper
  await page.mouse.move(p.cx, p.cy, { steps: 4 })
  await expect(page.getByText(HINT)).toHaveCount(0)

  // press: the sentence goes as the press starts (the pull's own words take the line)
  await page.mouse.move(p.cx, ruler.cy, { steps: 4 })
  await expect(status(page)).toHaveText(HINT)
  await page.mouse.down()
  await expect(page.getByText(HINT)).toHaveCount(0)
  await page.mouse.up()
})

test('another status sentence wins over the ruler sentence', async ({
  page,
}) => {
  await openDesign(page)
  const ruler = await centre(page, topRuler)
  const p = await centre(page, paper)

  await page.locator('.pk-design-table').focus()
  await page.mouse.move(p.cx, ruler.cy, { steps: 4 })
  await expect(status(page)).toHaveText(HINT)
  // the layout keys' sentence (`Layout k of n, …`) while the pointer still stands on the ruler
  await page.keyboard.press('Shift+BracketRight')
  await expect(status(page)).toBeVisible()
  await expect(page.getByText(HINT)).toHaveCount(0)
  await expect(status(page)).toContainText(/layout/i)
})
