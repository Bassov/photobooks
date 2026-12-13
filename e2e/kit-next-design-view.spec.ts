import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The view layer of Design in the new kit (redesign stage rd-design, item D2): Designer spec `rd-design` 3 (rows
// DesignSurface, Rulers, GuideLine), 4.0 (the switches), 4.10 (Guides), 5 (GR01, GR02, GR07, GR08) and 6 D2;
// hand-off 4.7 "The view switches"; rd-masters 4 (a master's guide). At 1440 × 900, ≤ 0.5 px; colours exact.

const NEXT = '/uikit/'
const SLUG = 'layout-grids-render-snap'
/** The spread at Fit with the rulers on: 1056 × 396 at 54, 233 of the window; 1 mm is 1056 / 560 px. */
const FIT = { x: 54, y: 233, width: 1056, height: 396 }
const MM = FIT.width / 560
/** The table: 1140 × 804 at 0, 56 (the top bar over it, the inspector slot at its right). */
const TABLE = { x: 0, y: 56, width: 1140, height: 804 }
const INK_3 = 'rgb(142, 146, 139)'
const RULER = 'rgb(247, 248, 246)'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** Box against expected values (absent keys are not checked), each ≤ 0.5 px. */
async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(b[k as keyof typeof b] - v),
      `${loc.toString()} ${k} ${String(b[k as keyof typeof b])} ≠ ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

async function css<K extends string>(
  loc: Locator,
  props: readonly K[],
  pseudo?: string,
): Promise<Record<K, string>> {
  return loc.evaluate(
    (el, [ps, p]) =>
      Object.fromEntries(
        ps.map((x) => [x, getComputedStyle(el, p).getPropertyValue(x)]),
      ) as Record<K, string>,
    [props, pseudo ?? null] as const,
  )
}

/** Each channel within 2 of the wanted colour. */
function expectNear(
  probed: readonly number[] | undefined,
  want: readonly number[],
) {
  if (probed === undefined) throw new Error('no pixel')
  for (const [k, v] of want.entries())
    expect(
      Math.abs((probed[k] ?? -1) - v),
      `${String(probed)} ≈ ${String(want)}`,
    ).toBeLessThanOrEqual(2)
}

const surface = (page: Page) =>
  page.getByRole('application', { name: /^Spread, pages / })
const spread = (page: Page, pages = '7–8') =>
  surface(page).getByRole('group', { name: `Pages ${pages}` })
const ruler = (page: Page, axis: 'h' | 'v') =>
  page.locator(`.pk-ruler[data-ruler="${axis}"]`)
const corner = (page: Page) => page.locator('.pk-ruler-corner')
const guides = (page: Page) => surface(page).locator('.pk-guide')
const status = (page: Page) => page.locator('.pk-table-status')
const toggle = (page: Page, name: string) =>
  page
    .getByRole('toolbar', { name: 'Spread' })
    .getByRole('button', { name, exact: true })
const SWITCHES = ['Grid', 'Guides', 'Snap', 'Rulers'] as const

/** Press at `a`, move to each of `path` in steps, let go. */
async function drag(
  page: Page,
  a: { x: number; y: number },
  ...path: { x: number; y: number }[]
) {
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  for (const p of path) await page.mouse.move(p.x, p.y, { steps: 6 })
  await page.mouse.up()
}

test('GR01: rulers 22 px with the corner `mm`; the spread at 54, 233; two guides; paint once', async ({
  page,
}) => {
  await open(page, 'Grid on')
  await expect(toggle(page, 'Rulers')).toHaveAttribute('aria-pressed', 'true')
  await expectBox(spread(page), FIT)
  await expect(
    page
      .getByRole('toolbar', { name: 'Spread' })
      .getByRole('button', { name: /^Zoom, / }),
  ).toHaveText('86 %')

  // the rulers: 22 px along the table's top and left, the corner 22 × 22 between them
  await expectBox(ruler(page, 'h'), {
    x: TABLE.x + 22,
    y: TABLE.y,
    width: TABLE.width - 22,
    height: 22,
  })
  await expectBox(ruler(page, 'v'), {
    x: TABLE.x,
    y: TABLE.y + 22,
    width: 22,
    height: TABLE.height - 22,
  })
  await expectBox(corner(page), { x: 0, y: TABLE.y, width: 22, height: 22 })
  await expect(corner(page)).toHaveText('mm')
  expect(
    await css(corner(page), [
      'font-size',
      'color',
      'background-color',
      'box-shadow',
    ]),
  ).toEqual({
    'font-size': '11px',
    color: INK_3,
    'background-color': RULER,
    'box-shadow':
      'rgba(18, 19, 17, 0.1) 1px 0px 0px 0px, rgba(18, 19, 17, 0.1) 0px 1px 0px 0px',
  })
  expect((await css(ruler(page, 'h'), ['box-shadow']))['box-shadow']).toBe(
    'rgba(18, 19, 17, 0.1) 0px 1px 0px 0px',
  )
  expect((await css(ruler(page, 'v'), ['box-shadow']))['box-shadow']).toBe(
    'rgba(18, 19, 17, 0.1) 1px 0px 0px 0px',
  )

  // millimetres of the spread: a figure every 50 mm from its left edge and its top, 11 --ink-3; ticks ink 34 %
  const top = ruler(page, 'h')
  await expect(top.locator('text')).toHaveText(
    Array.from({ length: 12 }, (_, i) => String(i * 50)),
  )
  // the first long tick (it reaches from 6 px) is millimetre 0, on the spread's left edge
  const zero = await box(top.locator('line[y1="6"]').first())
  expect(Math.abs(zero.x + zero.width / 2 - FIT.x)).toBeLessThanOrEqual(0.5)
  expect(await css(top.locator('text').first(), ['font-size', 'fill'])).toEqual(
    { 'font-size': '11px', fill: INK_3 },
  )
  expect((await css(top.locator('line').first(), ['stroke'])).stroke).toBe(
    'rgba(18, 19, 17, 0.34)',
  )
  // the left ruler starts above the spread: millimetres before its top are negative (the Studio's `ticks`)
  await expect(ruler(page, 'v').locator('text')).toHaveText(
    Array.from({ length: 8 }, (_, i) => String(i * 50 - 50)),
  )
  // the spine's mark: ink, on the top ruler over the spread's middle
  const spine = top.locator('.pk-ruler-spine')
  const sp = await box(spine)
  expect(
    Math.abs(sp.x + sp.width / 2 - (FIT.x + FIT.width / 2)),
  ).toBeLessThanOrEqual(0.5)
  expect((await css(spine, ['fill'])).fill).toBe('rgb(18, 19, 17)')

  // the spread's two guides, on pages 7–8 as Arrange shows them: 06's left edge (424 mm), its top (18 mm); 1 px
  // cyan on a 7 px strip, across the whole table
  await expect(guides(page)).toHaveCount(2)
  const v = guides(page).and(page.locator('[data-axis="v"]'))
  const h = guides(page).and(page.locator('[data-axis="h"]'))
  await expectBox(v, { x: FIT.x + 424 * MM - 3, width: 7 })
  await expectBox(h, { y: FIT.y + 18 * MM - 3, height: 7 })
  const vb = await box(v)
  expect(vb.y).toBeLessThan(TABLE.y)
  expect(vb.y + vb.height).toBeGreaterThan(TABLE.y + TABLE.height)
  expect(await css(v, ['background-color', 'width'], '::before')).toMatchObject(
    { 'background-color': 'rgb(0, 163, 224)' },
  )
  expect((await css(v, ['cursor'])).cursor).toBe('col-resize')
  expect((await css(h, ['cursor'])).cursor).toBe('row-resize')

  // paint (one clipped screenshot of the table): the ruler's ground, a long tick, the guide's cyan on the table
  const gx = FIT.x + 424 * MM
  const px = await pixelsAt(surface(page), [
    { x: 300, y: 3 }, // the top ruler's ground, over the ticks' reach
    { x: 11, y: 300 }, // the left ruler's ground
    { x: Math.floor(gx), y: 160 - TABLE.y }, // the upright guide over the table, above the spread
    { x: Math.ceil(gx), y: 160 - TABLE.y },
  ])
  expectNear(px[0], [247, 248, 246])
  expectNear(px[1], [247, 248, 246])
  // the guide's 1 px falls across two pixels: the bluer of them is far from the table's grey
  const reds = [px[2]?.[0] ?? 255, px[3]?.[0] ?? 255]
  expect(Math.min(...reds)).toBeLessThan(150)
})

test('D2: each switch hides its layer; off reads --ink-3 with no ground; the state is kept after a reload', async ({
  page,
}) => {
  await open(page, 'Grid on')
  for (const name of SWITCHES)
    await expect(toggle(page, name)).toHaveAttribute('aria-pressed', 'true')

  // Grid: the columns go
  await toggle(page, 'Grid').click()
  await expect(surface(page).locator('.pk-grid-col')).toHaveCount(0)
  // Guides: the two guides go
  await toggle(page, 'Guides').click()
  await expect(guides(page)).toHaveCount(0)
  // Rulers: the rulers go and the spread stands where it stands without them (42, 223)
  await toggle(page, 'Rulers').click()
  await expect(ruler(page, 'h')).toHaveCount(0)
  await expect(corner(page)).toHaveCount(0)
  await expectBox(spread(page), { x: 42, y: 223, width: 1056, height: 396 })
  // Snap: a small drag of the hero (its left edge on column 3) catches nothing
  await toggle(page, 'Snap').click()
  const hero = surface(page).locator('.pk-design-frame[data-frame="hero"]')
  const hb = await box(hero)
  const c = { x: hb.x + hb.width / 2, y: hb.y + hb.height / 2 }
  await page.mouse.move(c.x, c.y)
  await page.mouse.down()
  await page.mouse.move(c.x + 4, c.y, { steps: 4 })
  await expect(surface(page).locator('.pk-snap-line')).toHaveCount(0)
  await page.mouse.up()

  // off: --ink-3, no ground. The switch fades its ground and colour over --t-state (120 ms, the Foundation's
  // state change), and the pointer has just left Snap, so its hover tint is still fading out: wait for the
  // settled values (exact), never read them once mid-fade.
  for (const name of SWITCHES) {
    await expect(toggle(page, name)).toHaveAttribute('aria-pressed', 'false')
    await expect(toggle(page, name)).toHaveCSS('color', INK_3)
    await expect(toggle(page, name)).toHaveCSS(
      'background-color',
      'rgba(0, 0, 0, 0)',
    )
  }

  // a reload of the scenario starts from the switches as they were left
  await page.reload()
  await expect(page.locator('main[data-page]')).toBeVisible()
  for (const name of SWITCHES)
    await expect(toggle(page, name)).toHaveAttribute('aria-pressed', 'false')
  await expect(surface(page).locator('.pk-grid-col')).toHaveCount(0)
  await expect(guides(page)).toHaveCount(0)
  await expect(ruler(page, 'v')).toHaveCount(0)

  // the keys turn them back on: Ctrl ' grid, Ctrl ; guides, Shift R rulers, Shift S snap
  await surface(page).focus()
  await page.keyboard.press("Control+'")
  await page.keyboard.press('Control+;')
  await page.keyboard.press('Shift+R')
  await page.keyboard.press('Shift+S')
  for (const name of SWITCHES)
    await expect(toggle(page, name)).toHaveAttribute('aria-pressed', 'true')
  await expect(surface(page).locator('.pk-grid-col')).toHaveCount(12)
  await expect(guides(page)).toHaveCount(2)
  await expectBox(spread(page), FIT)
  await page.reload()
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(ruler(page, 'h')).toBeVisible()
  for (const name of SWITCHES)
    await expect(toggle(page, name)).toHaveAttribute('aria-pressed', 'true')
})

test('GR02: all switches off: the page is the page, the master keeps its items; off icons paint no ground', async ({
  page,
}) => {
  await open(page, 'All switches off')
  await expect(spread(page, '11–12')).toBeVisible()
  for (const name of SWITCHES)
    await expect(toggle(page, name)).toHaveAttribute('aria-pressed', 'false')
  await expect(surface(page).locator('.pk-grid-col')).toHaveCount(0)
  await expect(guides(page)).toHaveCount(0)
  await expect(page.locator('.pk-ruler, .pk-ruler-corner')).toHaveCount(0)
  // master A's two page numbers (it has no running head: Designer Spec rd-demo-book 4)
  await expect(surface(page).locator('.pk-master-tag')).toHaveCount(2)
  await expectBox(spread(page, '11–12'), { x: 42, y: 223, width: 1056 })

  // paint: an off switch's corner is the bar's ground (as the gap beside it); its icon is --ink-3
  const bar = page.getByRole('toolbar', { name: 'Spread' })
  const bb = await box(bar)
  const grid = await box(toggle(page, 'Grid'))
  const px = await pixelsAt(bar, [
    { x: Math.round(grid.x - bb.x + 3), y: Math.round(grid.y - bb.y + 3) },
    { x: Math.round(grid.x - bb.x - 1), y: Math.round(grid.y - bb.y + 3) },
  ])
  expectNear(px[0], px[1] ?? [])
})

test('GR07: a guide pulled out of a ruler, moved, dropped back on its ruler is gone; the status line says where', async ({
  page,
}) => {
  await open(page, 'A guide moved and taken away')
  await expect(guides(page)).toHaveCount(2)
  const y = 400
  // out of the left ruler: an upright guide in hand, its place on the status line under the ruler (34)
  await page.mouse.move(11, y)
  await page.mouse.down()
  await page.mouse.move(200, y, { steps: 6 })
  await expect(guides(page)).toHaveCount(3)
  const fresh = guides(page).last()
  await expectBox(fresh, { x: 200 - 3, width: 7 })
  await expect(status(page)).toHaveText(
    `Vertical guide at ${String(Math.round(((200 - FIT.x) / MM) * 10) / 10)} mm on the left page`,
  )
  await expect(status(page).locator('b')).toHaveText(/ mm$/)
  await expectBox(status(page), { y: TABLE.y + 34 })
  expect((await css(surface(page), ['cursor'])).cursor).toBe('col-resize')
  await page.mouse.up()
  await expect(guides(page)).toHaveCount(3)
  await expect(status(page)).toHaveCount(0)

  // moved: it follows the pointer from where it was taken
  await drag(page, { x: 200, y: 500 }, { x: 330, y: 500 })
  await expectBox(fresh, { x: 330 - 3 })
  await expect(guides(page)).toHaveCount(3)

  // dropped back on its ruler: gone
  await drag(page, { x: 330, y: 500 }, { x: 10, y: 500 })
  await expect(guides(page)).toHaveCount(2)

  // a lying guide from the top ruler, let go outside the table: gone too
  await page.mouse.move(600, TABLE.y + 11)
  await page.mouse.down()
  await page.mouse.move(600, 300, { steps: 6 })
  await expect(guides(page)).toHaveCount(3)
  await expect(status(page)).toHaveText(
    `Horizontal guide at ${String(Math.round(((300 - FIT.y) / MM) * 10) / 10)} mm`,
  )
  await page.mouse.move(1250, 300, { steps: 6 })
  await page.mouse.up()
  await expect(guides(page)).toHaveCount(2)
  // the spread's own guides did not move
  await expectBox(guides(page).and(page.locator('[data-axis="v"]')), {
    x: FIT.x + 362.6 * MM - 3,
  })
})

test("GR08: a master's guide does not move and the status line says `Guide locked` for 2.5 s", async ({
  page,
}) => {
  await open(page, "A master's guide")
  const g = surface(page).locator('.pk-guide[data-locked]')
  await expect(g).toHaveCount(1)
  // across at 14 mm of master A
  await expectBox(g, { y: FIT.y + 14 * MM - 3, height: 7 })
  expect((await css(g, ['cursor'])).cursor).not.toBe('row-resize')
  const before = await box(g)
  const at = { x: 700, y: before.y + 3.5 }
  await drag(page, at, { x: 700, y: at.y + 120 })
  await expect(status(page)).toHaveText('Guide locked')
  const shown = Date.now()
  await expectBox(g, { y: before.y })
  await expect(status(page)).toHaveCount(0, { timeout: 6000 })
  expect(Date.now() - shown).toBeGreaterThan(2000)
})
