import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's Print shops at rest (redesign stage rd-settings, item T4): Designer spec `rd-settings` 0, 3, 4.6, 5
// and its T4 check line. Numbers are the Studio's `14` and board `52` (figs 4, 7) in
// `shared/design/rd-settings/out/measure.json`, two built-in shops as hand-off 4.7 has them; sizes ≤ 0.5 px,
// colours exact.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const TINT = 'rgba(18, 19, 17, 0.07)'
const SURFACE = 'rgb(250, 251, 248)'
const PAPER = [243, 244, 242]

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/settings-print-shops?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.pk-set')).toBeVisible()
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`${loc.toString()} has no box`)
  return b
}

async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want)) {
    const got = b[k as keyof typeof b]
    expect(
      Math.abs(got - v),
      `${loc.toString()} ${k} ${String(got)} ≈ ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
  }
}

const css = (loc: Locator, props: string[]) =>
  loc.evaluate(
    (el, ps) =>
      Object.fromEntries(
        ps.map((p) => [p, getComputedStyle(el).getPropertyValue(p)]),
      ),
    props,
  )

const builtIn = (page: Page) =>
  page.getByRole('grid', { name: 'Built-in print shops' }).getByRole('row')
const own = (page: Page) =>
  page.getByRole('grid', { name: 'Your print shops' }).getByRole('row')
const card = (page: Page) => page.locator('.pk-set-sheet')
const field = (page: Page, label: string) =>
  card(page).getByRole('textbox', { name: label, exact: true })

test('PS01 A shop of your own: the grid, the list, the card 392 × 682.19 at 848, 132', async ({
  page,
}) => {
  await open(page, 'A shop of your own')
  expect(
    (await css(page.locator('.pk-set'), ['grid-template-columns']))[
      'grid-template-columns'
    ],
  ).toBe('148px 420px 392px')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Print shops',
  )
  await expect(page.locator('.pk-set-lead')).toHaveCount(0)

  // the column: For new books, Built in with two rows, Your own with one, New print shop
  await expectBox(page.locator('.pk-select-btn'), {
    x: 546,
    y: 132,
    width: 262,
    height: 28,
  })
  await expect(page.locator('.pk-select-btn')).toHaveText('Generic')
  const heads = page.locator('.pk-shops-head')
  await expect(heads).toHaveText(['Built in', 'Your own'])
  await expectBox(heads.nth(0), { x: 388, y: 170, width: 420, height: 34 })
  await expectBox(heads.nth(1), { x: 388, y: 327, height: 34 })
  await expect(builtIn(page)).toHaveCount(2)
  await expectBox(builtIn(page).nth(0), {
    x: 388,
    y: 205,
    width: 420,
    height: 54,
  })
  await expectBox(builtIn(page).nth(1), { y: 259, height: 54 })
  await expect(builtIn(page).nth(0)).toContainText(
    'Bleed 3 mm, safe 5 mm, 20–120 pages',
  )
  await expect(builtIn(page).nth(1)).toContainText(
    'Bleed 3.2 mm, safe 12.7 mm, 24–240 pages',
  )
  const dup = builtIn(page)
    .nth(0)
    .getByRole('button', { name: 'Duplicate Generic' })
  await expectBox(dup, { x: 728, y: 217.5, width: 80, height: 28 })
  expect(await css(dup, ['background-color'])).toEqual({
    'background-color': TINT,
  })
  await expect(own(page)).toHaveCount(1)
  await expectBox(own(page).nth(0), { x: 388, y: 362, height: 54 })
  await expect(own(page).nth(0)).toHaveAttribute('aria-selected', 'true')
  await expect(own(page).nth(0).locator('.pk-li-end svg')).toHaveCount(1)
  await expectBox(own(page).nth(0).locator('.pk-li-end svg'), {
    width: 14,
    height: 14,
  })
  expect(
    await css(own(page).nth(0).locator('.pk-li-name'), [
      'font-size',
      'font-weight',
      'color',
    ]),
  ).toEqual({ 'font-size': '14px', 'font-weight': '600', color: INK })
  expect(
    await css(own(page).nth(0).locator('.pk-li-facts'), ['font-size', 'color']),
  ).toEqual({ 'font-size': '11.5px', color: INK_2 })
  await expectBox(page.getByRole('button', { name: 'New print shop' }), {
    x: 388,
    y: 430,
    width: 133,
    height: 28,
  })

  // the card: 14's numbers at 1026, field 194, rows 34 apart, groups 182 / 149 / 183 / 115
  await expectBox(card(page), { x: 848, y: 132, width: 392, height: 682.19 })
  await expect(card(page)).toHaveAttribute('aria-label', 'Generic copy')
  expect(
    await css(card(page), ['background-color', 'border-radius', 'padding']),
  ).toEqual({
    'background-color': SURFACE,
    'border-radius': '12px',
    padding: '6px 20px 8px',
  })
  const name = card(page).getByRole('heading', { level: 2 })
  await expect(name).toHaveText('Generic copy')
  expect(
    await css(name, ['font-size', 'font-weight', 'letter-spacing']),
  ).toEqual({
    'font-size': '16px',
    'font-weight': '600',
    'letter-spacing': '-0.16px',
  })
  await expectBox(card(page).locator('.pk-shop-head'), {
    y: 144.6,
    height: 30,
  })
  const groups = card(page).locator('.pk-shop-group')
  await expect(groups.locator('h3')).toHaveText([
    'Page',
    'Pages',
    'Cover',
    'Image quality',
  ])
  const spans: [number, number][] = [
    [177.19, 182],
    [359.19, 149],
    [508.19, 183],
    [691.19, 115],
  ]
  for (const [i, [y, h]] of spans.entries())
    await expectBox(groups.nth(i), { x: 868, y, width: 352, height: h })
  const values: [string, string, number][] = [
    ['Smallest page side', '100', 217.19],
    ['Largest page side', '320', 251.19],
    ['Bleed', '5', 285.19],
    ['Safe margin', '8', 319.19],
    ['Fewest', '24', 400.19],
    ['Most', '200', 434.19],
    ['Step', '2', 468.19],
    ['Spine base', '6', 549.19],
    ['Spine per page', '0.12', 583.19],
    ['Wrap', '15', 617.19],
    ['Hinge', '8', 651.19],
    ['Warn under', '150', 732.19],
    ['Minimum', '100', 766.19],
  ]
  for (const [label, value, y] of values) {
    await expect(field(page, label)).toHaveValue(value)
    await expectBox(
      card(page)
        .locator('.pk-fld')
        .nth(values.findIndex((v) => v[0] === label)),
      {
        x: 1026,
        y,
        width: 194,
        height: 28,
      },
    )
  }
  expect(
    await css(groups.nth(0).locator('.pk-label').first(), [
      'font-size',
      'color',
    ]),
  ).toEqual({ 'font-size': '13px', color: INK_2 })

  // painted once: the card's surface on the paper, the picked row's ink bar 12 px left of the row
  const set = page.locator('.pk-set')
  const s = await box(set)
  const [ground, bar, paper] = await pixelsAt(set, [
    { x: 848 - s.x + 10, y: 132 - s.y + 3 },
    { x: 388 - 12 + 1.5 - s.x, y: 362 + 27 - s.y },
    { x: 388 - 30 - s.x, y: 362 + 27 - s.y },
  ])
  expect(ground?.slice(0, 3)).toEqual([250, 251, 248])
  for (const c of bar?.slice(0, 3) ?? []) expect(c).toBeLessThan(60)
  expect(paper?.slice(0, 3)).toEqual(PAPER)
})

test('PS01: a number kept changes the row’s facts; an empty field goes back', async ({
  page,
}) => {
  await open(page, 'A shop of your own')
  const facts = own(page).nth(0).locator('.pk-li-facts')
  await expect(facts).toHaveText('Bleed 5 mm, safe 8 mm, 24–200 pages')

  // typed, not yet kept: the facts stand
  await field(page, 'Bleed').fill('6')
  await expect(facts).toHaveText('Bleed 5 mm, safe 8 mm, 24–200 pages')
  // Enter keeps
  await field(page, 'Bleed').press('Enter')
  await expect(facts).toHaveText('Bleed 6 mm, safe 8 mm, 24–200 pages')
  // leaving keeps
  await field(page, 'Most').fill('160')
  await field(page, 'Most').press('Tab')
  await expect(facts).toHaveText('Bleed 6 mm, safe 8 mm, 24–160 pages')
  // empty is not kept
  await field(page, 'Safe margin').fill('')
  await field(page, 'Safe margin').press('Tab')
  await expect(field(page, 'Safe margin')).toHaveValue('8')
  await expect(facts).toHaveText('Bleed 6 mm, safe 8 mm, 24–160 pages')
})

test('PS01: Duplicate adds the copy last under Your own and picks it', async ({
  page,
}) => {
  await open(page, 'A shop of your own')
  await builtIn(page)
    .nth(0)
    .getByRole('button', { name: 'Duplicate Generic' })
    .click()
  await expect(own(page)).toHaveCount(2)
  await expect(own(page).locator('.pk-li-name')).toHaveText([
    'Generic copy',
    'Generic copy 2',
  ])
  await expect(own(page).nth(1)).toHaveAttribute('aria-selected', 'true')
  await expect(own(page).nth(0)).toHaveAttribute('aria-selected', 'false')
  await expect(own(page).nth(1)).toContainText(
    'Bleed 3 mm, safe 5 mm, 20–120 pages',
  )
  await expect(card(page)).toHaveAttribute('aria-label', 'Generic copy 2')
  await expect(field(page, 'Smallest page side')).toHaveValue('50')
  await expect(field(page, 'Spine base')).toHaveValue('5.8')
  await expectBox(own(page).nth(1), { y: 416, height: 54 })
  await expectBox(card(page), { x: 848, y: 132, width: 392, height: 682.19 })

  // a copy of Lulu, then picking the first again: its card comes back
  await builtIn(page)
    .nth(1)
    .getByRole('button', { name: 'Duplicate Lulu Photo book' })
    .click()
  await expect(own(page).nth(2)).toHaveText(/Lulu Photo book copy/)
  await expect(field(page, 'Smallest page side')).toHaveValue('152')
  await own(page).nth(0).click()
  await expect(card(page)).toHaveAttribute('aria-label', 'Generic copy')
  await expect(field(page, 'Smallest page side')).toHaveValue('100')
  await expect(own(page).nth(0).locator('.pk-li-end svg')).toHaveCount(1)
  await expect(own(page).nth(2).locator('.pk-li-end svg')).toHaveCount(0)
})

test('PS02 None of your own: the 44 line over a hairline, New print shop, no card', async ({
  page,
}) => {
  await open(page, 'None of your own')
  await expect(own(page)).toHaveCount(0)
  const none = page.locator('.pk-shops-none > p')
  await expect(none).toHaveText(
    'None yet. Duplicate a built-in shop, or start a new one.',
  )
  await expectBox(none, { x: 388, y: 362, width: 420, height: 44 })
  expect(
    await css(none, [
      'font-size',
      'line-height',
      'color',
      'border-bottom-width',
    ]),
  ).toEqual({
    'font-size': '13px',
    'line-height': '18.2px',
    color: INK_2,
    'border-bottom-width': '1px',
  })
  await expectBox(page.getByRole('button', { name: 'New print shop' }), {
    x: 388,
    y: 420,
  })
  await expect(card(page)).toHaveCount(0)
  await expect(page.locator('.pk-set-card')).toHaveCount(0)

  // Duplicate from none: the list comes back with the copy picked, and its card
  await builtIn(page)
    .nth(0)
    .getByRole('button', { name: 'Duplicate Generic' })
    .click()
  await expect(own(page)).toHaveCount(1)
  await expect(own(page).nth(0)).toHaveAttribute('aria-selected', 'true')
  await expect(card(page)).toHaveAttribute('aria-label', 'Generic copy')
})

test('PS08 Three of your own: three rows 54 apart, the second picked', async ({
  page,
}) => {
  await open(page, 'Three of your own')
  await expect(own(page).locator('.pk-li-name')).toHaveText([
    'Generic copy',
    'Lulu Photo book copy',
    'Generic copy 2',
  ])
  for (const [i, y] of [362, 416, 470].entries())
    await expectBox(own(page).nth(i), { x: 388, y, width: 420, height: 54 })
  await expect(own(page).nth(1)).toHaveAttribute('aria-selected', 'true')
  await expect(own(page).locator('.pk-li-end svg')).toHaveCount(1)
  await expect(own(page).nth(1).locator('.pk-li-end svg')).toHaveCount(1)
  await expect(own(page).nth(1)).toContainText(
    'Bleed 5 mm, safe 15 mm, 24–240 pages',
  )
  await expect(card(page)).toHaveAttribute('aria-label', 'Lulu Photo book copy')
  await expectBox(card(page), { x: 848, y: 132, width: 392, height: 682.19 })
  await expectBox(page.getByRole('button', { name: 'New print shop' }), {
    y: 538,
  })
})

test('PS08: a window lower than the page scrolls under the bar, not the document', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 700 })
  await open(page, 'Three of your own')
  const scroll = page.locator('.pk-set-scroll')
  const m = await scroll.evaluate((el) => ({
    over: el.scrollHeight - el.clientHeight,
    doc:
      document.documentElement.scrollHeight -
      document.documentElement.clientHeight,
  }))
  expect(m.over).toBeGreaterThan(0)
  expect(m.doc).toBeLessThanOrEqual(0)
})

test('PS09 For new books: the select open, Built in and Your own', async ({
  page,
}) => {
  await open(page, 'For new books')
  const list = page.getByRole('listbox')
  await expect(list).toBeVisible()
  await expect(list.locator('.pk-list-head')).toHaveText([
    'Built in',
    'Your own',
  ])
  await expect(list.getByRole('option')).toHaveText([
    'Generic',
    'Lulu Photo book',
    'Generic copy',
  ])
  await expect(
    list.getByRole('option', { name: 'Generic', exact: true }),
  ).toHaveAttribute('aria-selected', 'true')
  const pop = await box(list)
  await expectBox(list, { x: 546, width: 262 })
  expect(Math.abs(pop.y - (132 + 28 + 4))).toBeLessThanOrEqual(0.5)

  // picking one of one's own: the field reads it
  await list.getByRole('option', { name: 'Generic copy' }).click()
  await expect(list).toBeHidden()
  await expect(page.locator('.pk-select-btn')).toHaveText('Generic copy')
})
