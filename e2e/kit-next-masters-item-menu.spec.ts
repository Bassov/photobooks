import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's master items on a spread (redesign stage rd-masters, item M12): Designer spec `rd-masters` 3
// (`MasterItem` under the pointer: 1 px ink outside the dashed line, 150.2 × 16.2 on the right running head at Fit;
// `ItemMenu` master: 214 wide, `Override on this spread`, `Hide on this spread`, 68 tall), 4.5 (the line with the
// Select tool only; a press starts nothing, the click's sentence; the menu at the pointer; Ctrl Shift click
// overrides at once), 6 M12 (MI02: the line, none with another tool; MI03: nothing selected, the sentence 2.5 s;
// MI04: menu 214 × 68, two rows; Ctrl Shift click overrides; MI08: the item gone, toast, `Undo` brings it back).
// Hand-off rd-masters 4.5 (`06`, `06d`, `49`). 1440 × 900, feature `master-items`.

const NEXT = '/uikit/next/'
const SLUG = 'master-items'
const INK = 'rgb(18, 19, 17)'
const SAID = 'Right-click to change this on the spread. It comes from master A'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

interface Box {
  x: number
  y: number
  width: number
  height: number
}
const box = (loc: Locator): Promise<Box> =>
  loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
const near = (got: number, want: number) => {
  expect(Math.abs(got - want)).toBeLessThanOrEqual(0.5)
}

/** The item on the page: drawn by the item layer, or as the spread's own text once overridden (rd-masters M249). */
const item = (page: Page, id: string) =>
  page.locator(`.pk-design-paper [data-item="${id}"]`)
const items = (page: Page) => page.locator('.pk-master-item')
const status = (page: Page) => page.locator('.pk-table-status')
const menu = (page: Page) => page.getByRole('menu', { name: 'Master item' })

/** The ink line under the pointer (Studio `.k-hov`: 1 px ink ring around the item's box): the item's `::before`,
 *  its ring and the box it rings (the item's own, `::before` is the item's size at the screen's scale). */
const RING = `${INK} 0px 0px 0px 1px`
const line = (loc: Locator) =>
  loc.evaluate((el: HTMLElement) => {
    const s = getComputedStyle(el, '::before')
    const r = el.getBoundingClientRect()
    const zoom = parseFloat(s.getPropertyValue('--pk-zoom'))
    // `::before` is laid out at the item's size × zoom and scaled back; the camera scales both to the screen
    return {
      content: s.content,
      ring: s.boxShadow,
      w: (parseFloat(s.width) / zoom) * (r.width / el.offsetWidth),
      h: (parseFloat(s.height) / zoom) * (r.height / el.offsetHeight),
      item: { w: r.width, h: r.height },
    }
  })

/** The darkest channel's top along a 24 px run on each of the two pixel rows of the ring above the item: a
 *  solid line keeps one row dark throughout; the dashed line at rest leaves light gaps in both. */
async function ringRows(page: Page, id: string): Promise<number[]> {
  const paper = page.locator('.pk-design-paper')
  const pb = await box(paper)
  const ib = await box(item(page, id))
  const rows = [-0.5, -1.5].map((dy) => ib.y - pb.y + dy)
  const xs = Array.from({ length: 24 }, (_, k) => ib.x - pb.x + 20 + k)
  const px = await pixelsAt(
    paper,
    rows.flatMap((y) => xs.map((x) => ({ x, y }))),
  )
  return rows.map((_, r) =>
    Math.max(
      ...px
        .slice(r * xs.length, (r + 1) * xs.length)
        .map((p) => Math.max(p[0] ?? 255, p[1] ?? 255, p[2] ?? 255)),
    ),
  )
}

/** The ring rings the item's own box; the Spec's 150.2 is the Studio renderer's text width, this run's own is the
 *  item's (Spec 6: text widths by the run's own measure), its height the Spec's 16.2. */
function ringsItem(l: Awaited<ReturnType<typeof line>>) {
  expect(l.ring).toBe(RING)
  near(l.w, l.item.w)
  near(l.h, l.item.h)
  near(l.h, 16.2)
  // the book's title `Thailand, summer 2026` in the head's type: 166.6 at Fit (the run's own measure)
  expect(Math.abs(l.w - 166.6)).toBeLessThan(3)
}

test('MI01 at rest: the master items drawn, no line', async ({ page }) => {
  await open(page, 'At rest')
  await expect(items(page)).toHaveCount(4)
  for (const id of ['head-l', 'head-r', 'number-l', 'number-r']) {
    await expect(item(page, id)).toHaveAttribute('data-live', '')
    expect((await line(item(page, id))).content).toBe('none')
  }
  await expect(status(page)).toHaveCount(0)
})

test('MI02 under the pointer: 1 px ink around the item, over its dashed line; painted', async ({
  page,
}) => {
  await open(page, 'Under the pointer')
  ringsItem(await line(item(page, 'head-r')))

  // paint: one pixel row of the ring above the item is dark all along; at rest the dashes leave light gaps
  const on = await ringRows(page, 'head-r')
  expect(Math.min(...on)).toBeLessThan(110)
  await open(page, 'At rest')
  const off = await ringRows(page, 'head-r')
  expect(Math.min(...off)).toBeGreaterThan(180)
})

test('MI02 the line follows the real pointer with the Select tool, none with another tool', async ({
  page,
}) => {
  await open(page, 'At rest')
  const head = item(page, 'head-r')
  await head.hover()
  ringsItem(await line(head))
  await page.mouse.move(5, 450)
  expect((await line(head)).content).toBe('none')

  // the Text tool: no line, a click says nothing
  await page.locator('.pk-design-table').focus()
  await page.keyboard.press('t')
  await expect(page.locator('.pk-design-table')).toHaveAttribute(
    'data-tool',
    'text',
  )
  await head.hover()
  expect((await line(head)).content).toBe('none')
})

test('MI03 a click picks nothing and says where it comes from for 2.5 s', async ({
  page,
}) => {
  await open(page, 'A click says')
  await expect(status(page)).toHaveText(SAID)
  await expect(status(page).locator('b')).toHaveText('master A')

  await open(page, 'At rest')
  // a frame selected first stays as it was: the press on the item starts nothing
  await item(page, 'head-r').click()
  const t0 = Date.now()
  await expect(status(page)).toHaveText(SAID)
  await expect(page.locator('[data-frame][data-selected]')).toHaveCount(0)
  await expect(page.locator('.pk-design-table [data-hit]')).toHaveCount(0)
  await expect(status(page)).toHaveCount(0, { timeout: 5000 })
  const stood = Date.now() - t0
  expect(stood).toBeGreaterThanOrEqual(2300)
  expect(stood).toBeLessThan(3500)

  // a drag from the item draws no marquee
  const hb = await box(item(page, 'head-r'))
  await page.mouse.move(hb.x + 10, hb.y + hb.height / 2)
  await page.mouse.down()
  await page.mouse.move(hb.x - 120, hb.y + 120, { steps: 6 })
  await expect(page.locator('[data-frame][data-selected]')).toHaveCount(0)
  await page.mouse.up()
  await expect(page.locator('[data-frame][data-selected]')).toHaveCount(0)
})

test('MI04 the item menu: at the pointer, 214 × 68, two rows', async ({
  page,
}) => {
  await open(page, 'Item menu')
  await expect(menu(page)).toBeVisible()
  await expect(menu(page).getByRole('menuitem')).toHaveText([
    'Override on this spread',
    'Hide on this spread',
  ])

  await open(page, 'At rest')
  const hb = await box(item(page, 'head-r'))
  const x = Math.round(hb.x + 20)
  const y = Math.round(hb.y + hb.height / 2)
  await page.mouse.click(x, y, { button: 'right' })
  await expect(menu(page)).toBeVisible()
  const mb = await box(menu(page))
  near(mb.width, 214)
  near(mb.height, 68)
  near(mb.x, x)
  near(mb.y, y)
  await expect(menu(page).getByRole('menuitem')).toHaveCount(2)
  await expect(page.locator('[data-frame][data-selected]')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)

  // another tool: no menu
  await page.locator('.pk-design-table').focus()
  await page.keyboard.press('t')
  await page.mouse.click(x, y, { button: 'right' })
  await expect(menu(page)).toHaveCount(0)
})

test('MI04 Override from the menu and by Ctrl Shift click: the spread’s own, said once a kind', async ({
  page,
}) => {
  await open(page, 'At rest')
  const head = item(page, 'head-r')
  await head.click({ button: 'right' })
  await menu(page)
    .getByRole('menuitem', { name: 'Override on this spread' })
    .click()
  await expect(menu(page)).toHaveCount(0)
  await expect(head).toHaveAttribute('data-own', '')
  await expect(head).not.toHaveAttribute('data-live', '')
  await expect(status(page)).toHaveText(
    'This running head is the spread’s own now. Master A no longer changes it',
  )

  // Ctrl Shift click: at once, no menu, no click sentence
  const number = item(page, 'number-l')
  await number.click({ modifiers: ['Control', 'Shift'] })
  await expect(number).toHaveAttribute('data-own', '')
  await expect(menu(page)).toHaveCount(0)
  await expect(status(page)).toHaveText(
    'This page number is the spread’s own now. Master A no longer changes it',
  )
  // the two overridden are the spread's own texts now (rd-masters M249), the other two still the master's items
  await expect(items(page)).toHaveCount(2)
  await expect(page.locator('.pk-design-paper .pk-master-text')).toHaveCount(2)
})

test('MI08 Hide: the item gone, the toast, Undo brings it back', async ({
  page,
}) => {
  await open(page, 'Hidden, with Undo')
  await expect(item(page, 'number-l')).toHaveCount(0)
  await expect(page.getByText('Page number hidden on pages 7–8')).toBeVisible()

  await open(page, 'At rest')
  const head = item(page, 'head-r')
  await head.click({ button: 'right' })
  await menu(page)
    .getByRole('menuitem', { name: 'Hide on this spread' })
    .click()
  await expect(head).toHaveCount(0)
  await expect(items(page)).toHaveCount(3)
  const toast = page.getByText('Running head hidden on pages 7–8')
  await expect(toast).toBeVisible()
  await page.locator('.pk-toast-act', { hasText: 'Undo' }).click()
  await expect(head).toHaveCount(1)
  await expect(items(page)).toHaveCount(4)
  await expect(head).toHaveAttribute('data-live', '')
})
