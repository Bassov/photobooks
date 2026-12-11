import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The spread in Design in the new kit (redesign stage rd-design, item D1): Designer spec `rd-design` 3 (rows
// DesignSurface, GridUnder, MasterItem), 5 (GR01, with rulers since D2) and 6 D1; `rd-masters` 7 (the tag 11.1 px from
// its item, its `changed` look). Numbers are the Studio's `05` and `06c` at 1440 × 900, ≤ 0.5 px; colours exact.

const NEXT = '/uikit/next/'
const SLUG = 'layout-grids-render-snap'
/** The spread at Fit: 1056 × 396 at 42, 223 of the window, at 54, 233 with the rulers on (GR01 has them since D2,
 *  `kit-next-design-view.spec.ts`); 1 mm of the 560 × 210 mm spread is 1056 / 560 px. */
const FIT = { x: 54, y: 233, width: 1056, height: 396 }
const MM = FIT.width / 560
const INK_2 = 'rgb(91, 95, 89)'
const SURFACE = 'rgb(250, 251, 248)'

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

/** A probed pixel's red, green, blue. */
function rgb(c: readonly number[] | undefined): [number, number, number] {
  if (c === undefined) throw new Error('no pixel')
  return [c[0] ?? -1, c[1] ?? -1, c[2] ?? -1]
}

/** Each channel within 2 of the wanted colour. */
function expectNear(
  probed: readonly number[] | undefined,
  want: readonly number[],
) {
  const c = rgb(probed)
  for (const [k, v] of want.entries())
    expect(
      Math.abs((c[k] ?? -1) - v),
      `${String(c)} ≈ ${String(want)}`,
    ).toBeLessThanOrEqual(2)
}

/** A CSS value as the browser computes it (so literal colours compare exactly). */
async function resolved(page: Page, prop: string, value: string) {
  return page.evaluate(
    ([p, v]) => {
      const el = document.createElement('div')
      el.style.setProperty(p, v)
      document.body.append(el)
      const out = getComputedStyle(el).getPropertyValue(p)
      el.remove()
      return out
    },
    [prop, value] as const,
  )
}

const surface = (page: Page) =>
  page.getByRole('application', { name: 'Spread, pages 7–8' })
const spread = (page: Page) =>
  surface(page).getByRole('group', { name: 'Pages 7–8' })
const cols = (page: Page) => spread(page).locator('.pk-grid-col')
const rowLines = (page: Page) => spread(page).locator('.pk-grid-row')
const margins = (page: Page) => spread(page).locator('.pk-grid-margin')
const items = (page: Page) => spread(page).locator('.pk-master-item')
const tags = (page: Page) => spread(page).locator('.pk-master-tag')

test('GR01: the Design table, the spread at Fit, the grid under the photographs', async ({
  page,
}) => {
  await open(page, 'Grid on')
  // the table's ground (spec 3 DesignSurface)
  expect(
    (await css(surface(page), ['background-image']))['background-image'],
  ).toBe(
    await resolved(
      page,
      'background-image',
      'linear-gradient(180deg, #e9ebe7, #e3e6e0)',
    ),
  )
  await expectBox(surface(page), { x: 0, y: 56, width: 1140, height: 804 })
  // the spread at Fit, 86 %, and the paper's shadow
  await expectBox(spread(page), FIT)
  await expect(
    page
      .getByRole('toolbar', { name: 'Spread' })
      .getByRole('button', { name: /^Zoom, / }),
  ).toHaveText('86 %')
  expect((await css(spread(page), ['box-shadow']))['box-shadow']).toBe(
    'rgba(18, 19, 17, 0.16) 0px 1px 1px 0px, rgba(18, 19, 17, 0.3) 0px 10px 26px -12px',
  )

  // 12 columns, 12 row lines, two margin boxes 454.5 × 328.1 (6 × 4 a page in 18 / 21 mm margins, gutters 5)
  await expect(cols(page)).toHaveCount(12)
  await expect(rowLines(page)).toHaveCount(12)
  await expect(margins(page)).toHaveCount(2)
  // a page is 280 mm less 18 + 21 of margins: six columns and five gutters of 5 mm
  const colW = (280 - 18 - 21 - 25) / 6
  const rowH = (174 - 15) / 4
  // each page's margin box starts at its outside (18 mm) or inside (280 + 21 mm) margin
  for (const [i, left] of [18, 280 + 21].entries()) {
    await expectBox(margins(page).nth(i), {
      x: FIT.x + left * MM,
      y: FIT.y + 18 * MM,
      width: 454.5,
      height: 328.1,
    })
    for (let c = 0; c < 6; c++)
      await expectBox(cols(page).nth(i * 6 + c), {
        x: FIT.x + (left + c * (colW + 5)) * MM,
        y: FIT.y + 18 * MM,
        width: colW * MM,
        height: 328.1,
      })
    for (let r = 0; r < 3; r++)
      for (const [k, gap] of [0, 5].entries())
        await expectBox(rowLines(page).nth(i * 6 + r * 2 + k), {
          x: FIT.x + left * MM,
          y: FIT.y + (18 + (r + 1) * rowH + r * 5 + gap) * MM,
          width: 454.5,
          height: 1,
        })
  }
  const col = await css(cols(page).first(), ['background-color', 'box-shadow'])
  expect(col['background-color']).toBe(
    await resolved(page, 'background-color', 'rgba(0, 163, 224, 0.045)'),
  )
  expect(col['box-shadow']).toMatch(
    /^rgba\(0, 163, 224, 0\.4\) [\d.]+px 0px 0px 0px inset, rgba\(0, 163, 224, 0\.4\) -[\d.]+px 0px 0px 0px inset$/,
  )
  expect(
    (await css(rowLines(page).first(), ['background-color']))[
      'background-color'
    ],
  ).toBe(await resolved(page, 'background-color', 'rgba(0, 163, 224, 0.32)'))
  expect(
    (await css(margins(page).first(), ['box-shadow']))['box-shadow'],
  ).toMatch(/^rgba\(0, 163, 224, 0\.7\) 0px 0px 0px [\d.]+px inset$/)

  // under the photographs: at a column inside the hero, the photo is hit before the column
  const order = await spread(page)
    .locator('.pk-slot[data-kind="photo"]')
    .first()
    .evaluate((hero) => {
      const r = hero.getBoundingClientRect()
      // the grid takes no pointer: hit-test every layer for the paint order
      const all = document.head.appendChild(document.createElement('style'))
      all.textContent = '* { pointer-events: auto !important }'
      const stack = document.elementsFromPoint(r.x + 20, r.y + r.height / 2)
      all.remove()
      return {
        photo: stack.findIndex((n) => hero.contains(n)),
        col: stack.findIndex((n) => n.classList.contains('pk-grid-col')),
      }
    })
  expect(order.photo).toBeGreaterThanOrEqual(0)
  expect(order.col).toBeGreaterThan(order.photo)

  // the empty frame on page 8: the ground, its edge, its words in mono 11 --ink-2 on the screen
  const empty = spread(page).locator('.pk-slot[data-kind="empty"]')
  await expectBox(empty, {
    x: FIT.x + (301 + 0 * (colW + 5)) * MM,
    y: FIT.y + (18 + 2 * (rowH + 5)) * MM,
    width: (2 * colW + 5) * MM,
    height: (2 * rowH + 5) * MM,
  })
  const ground = await css(empty, ['background-color'])
  expect(ground['background-color']).toBe('rgb(238, 240, 236)')
  const words = await css(empty, ['content', 'color', 'font-size'], '::after')
  expect(words.content).toBe('"Drop a photo"')
  expect(words.color).toBe(INK_2)
  const zoom = 1056 / 1224
  expect(parseFloat(words['font-size']) * zoom).toBeCloseTo(11, 2)
})

test('GR01: the master items dashed, their tags 17 tall beside them; paint once', async ({
  page,
}) => {
  await open(page, 'Grid on')
  // pages 7–8: master A has no running head (Designer Spec rd-demo-book 4): page 7's number and page 8's
  await expect(items(page)).toHaveCount(2)
  await expect(tags(page)).toHaveText(['A', 'A'])
  await expectBox(items(page).nth(0), { x: FIT.x + 18 * MM })
  await expectBox(items(page).nth(1), {
    x: FIT.x + FIT.width - 18 * MM - (await box(items(page).nth(1))).width,
  })
  const outline = await css(
    items(page).first(),
    ['outline-style', 'outline-color', 'outline-width'],
    '::after',
  )
  expect(outline).toEqual({
    'outline-style': 'dashed',
    'outline-color': 'rgba(18, 19, 17, 0.5)',
    'outline-width': '1px',
  })
  // the dashed outline is the item's box on the screen (the camera does not thin it)
  const after = await items(page)
    .first()
    .evaluate((el) => {
      const s = getComputedStyle(el, '::after')
      return { w: parseFloat(s.width), scale: parseFloat(s.scale) }
    })
  expect(after.w * after.scale).toBeCloseTo(
    await items(page)
      .first()
      .evaluate((el) => el.clientWidth),
    0,
  )

  // the tags: mono 11 / 500 --ink-2 on --surface, ring ink 28 %, 17 tall; 11.1 px beside the item, on its middle line
  for (const [i, width] of [18, 18].entries()) {
    const item = await box(items(page).nth(i))
    const tag = await box(tags(page).nth(i))
    expect(Math.abs(tag.height - 17)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(tag.width - width)).toBeLessThanOrEqual(0.5)
    expect(
      Math.abs(tag.y + tag.height / 2 - (item.y + item.height / 2)),
    ).toBeLessThanOrEqual(0.5)
    // left of a right-hand item, right of the others: the one of the two distances that is not negative
    const gap = Math.max(
      item.x - (tag.x + tag.width),
      tag.x - (item.x + item.width),
    )
    expect(
      Math.abs(gap - 11.1),
      `tag ${String(i)} gap ${String(gap)}`,
    ).toBeLessThanOrEqual(0.5)
  }
  expect(
    await css(tags(page).first(), [
      'font-family',
      'font-size',
      'font-weight',
      'color',
      'background-color',
      'box-shadow',
      'padding',
      'border-radius',
    ]),
  ).toEqual({
    // --font-mono as the kit resolves it beside the tag
    'font-family': await tags(page)
      .first()
      .evaluate((el) => {
        const probe = document.createElement('span')
        probe.style.fontFamily = 'var(--font-mono)'
        el.after(probe)
        const out = getComputedStyle(probe).fontFamily
        probe.remove()
        return out
      }),
    'font-size': '11px',
    'font-weight': '500',
    color: INK_2,
    'background-color': SURFACE,
    'box-shadow': 'rgba(18, 19, 17, 0.28) 0px 0px 0px 1px',
    padding: '3px 5px',
    'border-radius': '3px',
  })

  // paint (one clipped screenshot): the column's cyan wash and its edge, the paper between columns, a tag's ground
  const s = await box(spread(page))
  // page 8's first column (301 mm): 120 px down it lies between the Title and `hand-1` (05 covers page 7's)
  const col = await box(cols(page).nth(6))
  const tag = await box(tags(page).nth(1))
  const y = Math.round(col.y + 120 - s.y)
  const px = await pixelsAt(spread(page), [
    { x: Math.round(col.x + col.width / 2 - s.x), y },
    { x: Math.floor(col.x + col.width - s.x), y }, // the pixel most of the right edge falls on
    { x: Math.round(col.x + col.width + 2.7 - s.x), y },
    { x: Math.round(tag.x + 2 - s.x), y: Math.round(tag.y + 2 - s.y) },
  ])
  expectNear(px[0], [244, 251, 254]) // the wash
  expectNear(px[2], [255, 255, 255]) // the paper
  expectNear(px[3], [250, 251, 248]) // the tag's ground
  // the 1 px edge: cyan 40 % over the wash, far from the paper's white
  const [edgeR, , edgeB] = rgb(px[1])
  expect(edgeR).toBeLessThan(205)
  expect(edgeB).toBeGreaterThan(235)
})

test("the grid follows the bar's Grid switch; lines and tags keep their screen size when zoomed", async ({
  page,
}) => {
  await open(page, 'Grid on')
  const grid = page.getByRole('button', { name: 'Grid' })
  await expect(grid).toHaveAttribute('aria-pressed', 'true')
  await grid.click()
  await expect(grid).toHaveAttribute('aria-pressed', 'false')
  await expect(cols(page)).toHaveCount(0)
  await expect(margins(page)).toHaveCount(0)
  // the master's items are Design, not a view: they stay
  await expect(tags(page)).toHaveCount(2)
  await grid.click()
  await expect(cols(page)).toHaveCount(12)

  await surface(page).focus()
  await page.keyboard.press('Control+=')
  await expect(
    page
      .getByRole('toolbar', { name: 'Spread' })
      .getByRole('button', { name: /^Zoom, / }),
  ).toHaveText('108 %')
  await expectBox(spread(page), { width: 1056 * 1.25 })
  await expectBox(tags(page).nth(1), { height: 17, width: 18 })
  await expectBox(rowLines(page).first(), { height: 1 })
})
