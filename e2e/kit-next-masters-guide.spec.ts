import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// A master's guide on a spread in the new kit (redesign stage rd-masters, item M15): Designer spec `rd-masters` 4.5
// "A master's guide on a spread" (rd-design's `GuideLine`, cyan, it does not move: rd-frame's `Guide locked`; a
// right click on its 7 px strip opens `ItemMenu`; overridden it moves as the spread's own guide and its row reads
// `Guide at 14 mm, across` `moved`; hidden, `hidden`), 6 M15 (MI13). The words: `uikit/next/src/masters/demo/
// changeWord.test.ts`. 1440 × 900, feature `master-items`.

const NEXT = '/uikit/next/'
const SLUG = 'master-items'
const GUIDE = 'master-across'
/** rd-design's guide colour (GuideLine.css, Studio kit.css `.k-guide`). */
const CYAN = [0, 163, 224]
const NAME = 'Guide at 14 mm, across'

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

const paper = (page: Page) => page.locator('.pk-design-paper')
const guide = (page: Page) => page.locator(`.pk-guide[data-guide="${GUIDE}"]`)
const status = (page: Page) => page.locator('.pk-table-status')
const menu = (page: Page) => page.getByRole('menu', { name: 'Master item' })
const insp = (page: Page) => page.locator('.pk-frame-insp')
const rows = (page: Page) =>
  insp(page)
    .getByRole('list', { name: 'Changed on this spread' })
    .getByRole('listitem')
const row = (page: Page, what: string) => rows(page).filter({ hasText: what })
const toastSaying = (page: Page, words: string) =>
  page.locator('.pk-toast:not([data-exiting])', { hasText: words })

/** The guide's strip where the spread's height puts `mm` (from its top): 7 px, its 1 px line 3 px in. */
async function expectAt(page: Page, mm: number) {
  const p = await box(paper(page))
  const g = await box(guide(page))
  near(g.y, p.y + (mm / 210) * p.height - 3)
  near(g.height, 7)
}

/** A point on the strip's line over the left page (a quarter of the spread in). */
async function onLine(page: Page) {
  const p = await box(paper(page))
  const g = await box(guide(page))
  return { x: Math.round(p.x + p.width / 4), y: g.y + 3.5 }
}

/** A point on the line in the left page's outer margin, 6 mm in: white paper on both sides (further in, the line
 *  runs along the top edge of the page's photo, the master's margin). */
async function inMargin(page: Page) {
  const p = await box(paper(page))
  const g = await box(guide(page))
  return { x: Math.round(p.x + (6 / 560) * p.width), y: g.y + 3.5 }
}

/** What the page shows topmost at a client point (hit test, every layer counted). */
const topAt = (page: Page, x: number, y: number) =>
  page.evaluate(
    ([px, py]) => {
      const el = document.elementFromPoint(px, py)
      return {
        guide: el?.closest('.pk-guide')?.getAttribute('data-guide') ?? null,
        item: el?.closest('[role="menuitem"]')?.textContent ?? null,
      }
    },
    [x, y] as const,
  )

/** The pixels of the rows around the line on the white paper, 2 px either side: the 1 px line on a fractional
 *  place is blended over two device rows (14 mm is 26.4 px at Fit). */
async function aroundLine(page: Page, at: { x: number; y: number }) {
  const p = await box(paper(page))
  return pixelsAt(
    paper(page),
    [-2, -1, 0, 1, 2].map((dy) => ({ x: at.x - p.x, y: at.y - p.y + dy })),
  )
}

/** The bar's `Grid` off: the probe reads the guide alone, no grid line under it. */
async function gridOff(page: Page) {
  const grid = page
    .getByRole('toolbar', { name: 'Spread' })
    .getByRole('button', { name: 'Grid', exact: true })
  await grid.click()
  await expect(grid).toHaveAttribute('aria-pressed', 'false')
}

/** How much of the cyan a pixel holds over white (0 white, 1 the cyan itself), or null when it is not a blend of
 *  the two (another hue): each channel is `255 − a·(255 − cyan)` for one `a`, ±3. */
function cyanShare(px: number[]): number | null {
  const a = (255 - (px[0] ?? 0)) / (255 - (CYAN[0] ?? 0))
  const mix = CYAN.every(
    (c, k) => Math.abs((px[k] ?? -1) - (255 - a * (255 - c))) <= 3,
  )
  return mix ? a : null
}

async function drag(page: Page, a: { x: number; y: number }, dy: number) {
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  await page.mouse.move(a.x, a.y + dy, { steps: 6 })
}

test("MI13 a master's guide: cyan across at 14 mm, locked, no row", async ({
  page,
}) => {
  await open(page, "A master's guide")
  await expect(guide(page)).toHaveCount(1)
  await expect(guide(page)).toHaveAttribute('data-locked', '')
  await expectAt(page, 14)
  expect(
    await guide(page).evaluate((el) => getComputedStyle(el).cursor),
  ).not.toBe('row-resize')

  // paint: the line is rd-design's cyan, and the strip is what a press there takes
  const at = await inMargin(page)
  await gridOff(page)
  const shares = (await aroundLine(page, at)).map(cyanShare)
  // every pixel is white, the cyan or a blend of the two; the line's two rows hold most of one pixel of it
  expect(shares).not.toContain(null)
  const ink = shares.map((s) => s ?? 0).sort((a, b) => b - a)
  expect((ink[0] ?? 0) + (ink[1] ?? 0)).toBeGreaterThan(0.8)
  expect((await topAt(page, at.x, at.y)).guide).toBe(GUIDE)

  // a master's guide that follows its master has no row: `06`'s two only
  await expect(rows(page)).toHaveCount(2)
  await expect(row(page, 'Guide')).toHaveCount(0)
})

test('MI13 the guide does not move: a drag says `Guide locked`', async ({
  page,
}) => {
  await open(page, "A master's guide")
  const at = await onLine(page)
  await drag(page, at, 120)
  await expect(status(page)).toHaveText('Guide locked')
  await page.mouse.up()
  await expectAt(page, 14)
  // the press started nothing else: no marquee, no frame selected
  await expect(page.locator('[data-frame][data-selected]')).toHaveCount(0)
  await expect(status(page)).toHaveCount(0, { timeout: 6000 })
})

test("MI13 its menu: a right click on the 7 px strip, `ItemMenu`'s two rows", async ({
  page,
}) => {
  await open(page, "A master's guide's menu")
  await expect(menu(page).getByRole('menuitem')).toHaveText([
    'Override on this spread',
    'Hide on this spread',
  ])

  await open(page, "A master's guide")
  const g = await box(guide(page))
  // the strip's edge row (2 px off the line) takes the right click too
  const x = (await onLine(page)).x
  const y = Math.round(g.y + 1)
  await page.mouse.click(x, y, { button: 'right' })
  await expect(menu(page)).toBeVisible()
  const mb = await box(menu(page))
  near(mb.width, 214)
  near(mb.height, 68)
  near(mb.x, x)
  near(mb.y, y)
  await expect(menu(page).getByRole('menuitem')).toHaveCount(2)
  // paint: the menu's rows are what the page shows at their middles
  for (const name of ['Override on this spread', 'Hide on this spread']) {
    const r = await box(menu(page).getByRole('menuitem', { name }))
    expect(
      (await topAt(page, r.x + r.width / 2, r.y + r.height / 2)).item,
    ).toContain(name)
  }
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)
  await expectAt(page, 14)
})

test("MI13 overridden it moves as the spread's own guide; its row reads `moved`; reset puts it back", async ({
  page,
}) => {
  await open(page, "A master's guide")
  let at = await onLine(page)
  await page.mouse.click(at.x, at.y, { button: 'right' })
  await menu(page)
    .getByRole('menuitem', { name: 'Override on this spread' })
    .click()
  await expect(menu(page)).toHaveCount(0)
  await expect(guide(page)).not.toHaveAttribute('data-locked')
  expect(await guide(page).evaluate((el) => getComputedStyle(el).cursor)).toBe(
    'row-resize',
  )
  await expect(row(page, NAME)).toHaveCount(1)
  await expect(row(page, NAME)).toContainText('changed')

  // moved 10 mm down: the status line says where while it is in hand
  const p = await box(paper(page))
  const dy = (10 / 210) * p.height
  at = await onLine(page)
  await drag(page, at, dy)
  await expect(status(page)).toHaveText('Horizontal guide at 24 mm')
  await page.mouse.up()
  await expectAt(page, 24)
  await expect(row(page, NAME)).toContainText('moved')
  // the list's order: changed items, hidden ones, then the guide
  await expect(rows(page)).toHaveCount(3)
  await expect(rows(page).nth(2)).toContainText(NAME)

  // Esc in hand gives it back
  at = await onLine(page)
  await drag(page, at, 40)
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expectAt(page, 24)

  // its row's button: the master's guide back, locked, at 14 mm
  await insp(page)
    .getByRole('button', { name: `Reset ${NAME} to master` })
    .click()
  await expect(guide(page)).toHaveAttribute('data-locked', '')
  await expectAt(page, 14)
  await expect(row(page, NAME)).toHaveCount(0)
})

test('MI13 hidden it is gone, the toast with `Undo`; its row reads `hidden`', async ({
  page,
}) => {
  await open(page, "A master's guide")
  const at = await onLine(page)
  const stood = await inMargin(page)
  await page.mouse.click(at.x, at.y, { button: 'right' })
  await menu(page)
    .getByRole('menuitem', { name: 'Hide on this spread' })
    .click()
  await expect(guide(page)).toHaveCount(0)
  // paint: nothing cyan where it stood
  await gridOff(page)
  for (const s of (await aroundLine(page, stood)).map(cyanShare))
    expect(s ?? 0).toBeLessThan(0.05)
  await expect(toastSaying(page, 'Guide hidden on pages 7–8')).toBeVisible()
  await expect(row(page, NAME)).toContainText('hidden')
  await toastSaying(page, 'Guide hidden on pages 7–8')
    .locator('.pk-toast-act', { hasText: 'Undo' })
    .click()
  await expect(guide(page)).toHaveCount(1)
  await expectAt(page, 14)
  await expect(row(page, NAME)).toHaveCount(0)
})

test("MI13 the scenarios' rows: `moved` at 24 mm, `hidden` gone", async ({
  page,
}) => {
  await open(page, "A master's guide moved")
  await expectAt(page, 24)
  await expect(guide(page)).not.toHaveAttribute('data-locked')
  await expect(rows(page)).toHaveCount(3)
  await expect(rows(page).nth(2)).toContainText(NAME)
  await expect(rows(page).nth(2)).toContainText('moved')

  await open(page, "A master's guide hidden")
  await expect(guide(page)).toHaveCount(0)
  await expect(rows(page)).toHaveCount(3)
  await expect(rows(page).nth(2)).toContainText(NAME)
  await expect(rows(page).nth(2)).toContainText('hidden')
})
