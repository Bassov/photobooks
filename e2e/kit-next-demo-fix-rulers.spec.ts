import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer spec rd-design 3, row Rulers: 22 px bands along the Design table's top and left, a tick every 5 mm and a
// figure every 50 mm (11 px, `--ink-3`). On `#/demo` Design (Rulers on from the start), and on the feature page that starts with
// them on, each band's svg spans the band and its figures paint (the kit's base `svg` rule had sized it 16 × 16).

const NEXT = '/uikit/'
const BAND = [247, 248, 246]

test.use({ viewport: { width: 1440, height: 900 } })

const ruler = (page: Page, axis: 'h' | 'v') =>
  page.locator(`.pk-ruler[data-ruler="${axis}"]`)
const spread = (page: Page) =>
  page
    .getByRole('application', { name: /^Spread, pages / })
    .getByRole('group', { name: /^Pages / })
    .first()

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** Figures of a band whose boxes are non-empty and lie inside the band. */
async function figuresIn(band: Locator) {
  const b = await box(band)
  const boxes = await band.locator('text').evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect()
      return { x: r.x, y: r.y, width: r.width, height: r.height }
    }),
  )
  return boxes.filter(
    (r) =>
      r.width > 0 &&
      r.height > 0 &&
      r.x >= b.x &&
      r.y >= b.y - 0.5 &&
      r.x + r.width <= b.x + b.width &&
      r.y + r.height <= b.y + b.height + 0.5,
  )
}

/** The band's svg spans it; ≥ 5 figures in it; ink (darker than the band) inside the first figure's box. */
async function expectPainted(page: Page, axis: 'h' | 'v') {
  const band = ruler(page, axis)
  const b = await box(band)
  const svg = await box(band.locator('svg'))
  expect(svg.width, `${axis} svg width`).toBeGreaterThanOrEqual(b.width - 1)
  expect(svg.height, `${axis} svg height`).toBeGreaterThanOrEqual(b.height - 1)
  const figs = await figuresIn(band)
  expect(figs.length, `${axis} figures painted`).toBeGreaterThanOrEqual(5)
  const f = figs[1] ?? figs[0]
  if (f === undefined) throw new Error('no figure')
  const points = Array.from({ length: 49 }, (_, i) => ({
    x: f.x - b.x + ((i % 7) + 0.5) * (f.width / 7),
    y: f.y - b.y + (Math.floor(i / 7) + 0.5) * (f.height / 7),
  }))
  const px = await pixelsAt(band, points)
  const darkest = Math.min(
    ...px.map((p) =>
      Math.min(...p.slice(0, 3).map((v, k) => v - (BAND[k] ?? 0))),
    ),
  )
  expect(darkest, `${axis} ink under a figure`).toBeLessThan(-40)
}

test('#/demo Design: Rulers on, both bands paint their ticks and figures', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/demo?scenario=Design&still=1`)
  await expect(page.locator('main[data-page="demo"] .pk-demo')).toHaveAttribute(
    'data-place',
    'Design',
  )
  await page.evaluate(() => document.fonts.ready)
  // demo-rulers-on: Design starts with Rulers on, the bands paint without a click
  await expect(
    page
      .getByRole('toolbar', { name: 'Spread' })
      .getByRole('button', { name: 'Rulers', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(ruler(page, 'h')).toBeVisible()
  const top = await box(ruler(page, 'h').locator('svg'))
  expect(top.width).toBeGreaterThanOrEqual((await box(spread(page))).width)
  await expectPainted(page, 'h')
  await expectPainted(page, 'v')
})

test("card Rulers (M333): page 1 alone, the nought's tick and the spine's mark on the page's left edge, 50 mm 50 px in", async ({
  page,
}) => {
  await page.goto(`${NEXT}#/components/rulers`)
  const card = page.locator('#card-rulers')
  await card.scrollIntoViewIfNeeded()
  await page.evaluate(() => document.fonts.ready)
  const band = card.locator('.pk-ruler[data-ruler="h"]')
  const pageBox = await box(card.locator('[data-page="1"]'))
  const tickX = async (f: string) => {
    const b = await box(
      band
        .locator('g')
        .filter({
          has: page.locator('text', { hasText: new RegExp(`^${f}$`) }),
        })
        .locator('line'),
    )
    return b.x + b.width / 2
  }
  expect(Math.abs((await tickX('0')) - pageBox.x)).toBeLessThanOrEqual(0.5)
  expect(Math.abs((await tickX('50')) - pageBox.x - 50)).toBeLessThanOrEqual(1)
  expect(Math.abs((await tickX('-50')) - pageBox.x + 50)).toBeLessThanOrEqual(1)
  const spine = await box(band.locator('.pk-ruler-spine'))
  expect(Math.abs(spine.x + spine.width / 2 - pageBox.x)).toBeLessThanOrEqual(1)
  await expectPainted(page, 'h')
})

test('feature page Grid on: the rulers paint their figures', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/full/layout-grids-render-snap?scenario=Grid%20on`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expectPainted(page, 'h')
  await expectPainted(page, 'v')
})
