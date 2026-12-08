import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Round 68 of rd-book (Designer parity 2026-12-08, M226): the Layouts sheet's first row of tiles shows the
// whole 1 px ring (`04b`): ink 16 % at rest, 30 % under the pointer. The scroll body used to start at the
// tiles' own top and clip the ring's top line. Paint, not computed style: pixels of a clipped screenshot.

const NEXT = '/uikit/next/'
// --edge / --edge-hover over --surface rgb(250, 251, 248): ink rgb(18, 19, 17) at 16 % and 30 %.
const RING_REST = [213, 214, 211]
const RING_HOVER = [180, 181, 179]
const SURFACE = [250, 251, 248]
// The first row's places in `04` / `04b` (kit-next-book-layouts-sheet, kit-next-book-templates).
const ROW_Y = 173
const ROW_0 = [
  { x: 1102, y: ROW_Y },
  { x: 1268, y: ROW_Y },
]

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/layouts-shuffle?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(page.locator('.pk-ontable-paper')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const sheet = (page: Page) =>
  page.getByRole('complementary', { name: 'Layouts' })

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** The pixel one CSS px above the tile's top edge, a quarter in (clear of the corners and the centre line). */
async function topLine(page: Page, tile: Locator) {
  const [s, t] = [await box(sheet(page)), await box(tile)]
  const [px = []] = await pixelsAt(sheet(page), [
    { x: t.x - s.x + t.width / 4, y: t.y - s.y - 1 },
  ])
  return px.slice(0, 3)
}

function near(got: number[], want: number[], what: string) {
  for (const [k, w] of want.entries())
    expect(
      Math.abs((got[k] ?? -1) - w),
      `${what}: ${got.join(',')} vs ${want.join(',')}`,
    ).toBeLessThanOrEqual(3)
}

for (const { scenario, group } of [
  { scenario: 'All layouts', group: 'Layouts' },
  { scenario: 'My templates', group: 'My templates' },
]) {
  test(`${scenario}: the first row's tiles show the ring's top line at rest and under the pointer @kit-next-book-r68-sheet-ring`, async ({
    page,
  }) => {
    await open(page, scenario)
    const tiles = sheet(page)
      .getByRole('radiogroup', { name: group, exact: true })
      .getByRole('radio')
    for (const [i, want] of ROW_0.entries()) {
      const b = await box(tiles.nth(i))
      expect(
        Math.abs(b.x - want.x),
        `tile ${String(i)} x ${String(b.x)}`,
      ).toBeLessThanOrEqual(0.5)
      expect(
        Math.abs(b.y - want.y),
        `tile ${String(i)} y ${String(b.y)}`,
      ).toBeLessThanOrEqual(0.5)
    }
    // A first-row tile neither pressed nor under the pointer: the rest ring (16 %).
    const rest = sheet(page).locator(
      '.pk-lsheet-tile:not([data-selected]):not([data-hovered])',
    )
    const label = await tiles.and(rest).first().getAttribute('aria-label')
    const first = sheet(page).getByRole('radio', {
      name: label ?? '',
      exact: true,
    })
    expect(Math.abs((await box(first)).y - ROW_Y)).toBeLessThanOrEqual(0.5)
    near(await topLine(page, first), RING_REST, `${scenario} rest`)
    // Under the pointer: lifted 2 px, the ring 30 %, its top line still painted.
    // LS06 opens `Three tall`'s menu; its underlay takes the pointer, so close it first.
    await page.keyboard.press('Escape')
    await expect(page.getByRole('menu')).toHaveCount(0)
    await first.hover()
    await expect(first).toHaveAttribute('data-hovered', 'true')
    await expect
      .poll(async () => (await box(first)).y)
      .toBeCloseTo(ROW_Y - 2, 1)
    await expect
      .poll(async () => {
        const got = await topLine(page, first)
        return RING_HOVER.every((w, k) => Math.abs((got[k] ?? -1) - w) <= 3)
      })
      .toBe(true)
    // The line above the lifted ring is the sheet's ground, not a stray band.
    const [s, t] = [await box(sheet(page)), await box(first)]
    const [above = []] = await pixelsAt(sheet(page), [
      { x: t.x - s.x + t.width / 4, y: t.y - s.y - 3 },
    ])
    near(above.slice(0, 3), SURFACE, `${scenario} above the lifted ring`)
  })
}
