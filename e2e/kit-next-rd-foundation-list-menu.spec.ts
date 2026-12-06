import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer parity rd-foundation (2026-12-07), Musts M166 and M168 in the new kit:
// M166 the card List is rows across the card between hairlines (not the Select's floating box),
// the selected row has its ink bar at the left edge, a row's chevron 16 (the selected one 14),
// the first row's facts on one line. M168 a menu row's leading icon 16 (words 36 px into the row)
// on Menu and on the select's list; the key hint 11.5 / 400.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

async function css(loc: Locator, props: readonly string[]) {
  return loc.evaluate(
    (el, ps) =>
      Object.fromEntries(
        ps.map((p) => [p, getComputedStyle(el).getPropertyValue(p)]),
      ),
    props,
  )
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

async function open(page: Page) {
  await page.goto(`${NEXT}#/components`)
  await expect(page.locator('#card-lists')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await page.mouse.move(0, 0)
}

function near(a: number, b: number) {
  expect(Math.abs(a - b)).toBeLessThanOrEqual(0.5)
}

const rows = (page: Page) => page.locator('#card-lists .pk-li')

/** R, G, B of a probed pixel (none: empty, so every comparison below fails). */
const rgb = (p: number[] | undefined) => (p ?? []).slice(0, 3)
const sum = (p: number[] | undefined) => rgb(p).reduce((a, b) => a + b, 0)

test('M166: List rows 538.98 × 54 across the card between hairlines, not a floating box', async ({
  page,
}) => {
  await open(page)
  const list = page.locator('#card-lists [role="grid"]')
  await list.scrollIntoViewIfNeeded()
  expect(
    await css(list, [
      'border-top-left-radius',
      'box-shadow',
      'background-color',
      'padding-top',
      'border-top-width',
    ]),
  ).toEqual({
    'border-top-left-radius': '0px',
    'box-shadow': 'none',
    'background-color': 'rgba(0, 0, 0, 0)',
    'padding-top': '0px',
    'border-top-width': '1px',
  })
  const lb = await box(list)
  await expect(rows(page)).toHaveCount(4)
  for (let i = 0; i < 4; i++) {
    const r = await box(rows(page).nth(i))
    near(r.width, 538.98)
    near(r.height, 54)
    near(r.x, lb.x)
  }

  // the first row's facts on one line: as tall as a one-word facts line
  const first = await box(rows(page).nth(0).locator('.pk-li-facts'))
  const one = await box(rows(page).nth(1).locator('.pk-li-facts'))
  await expect(rows(page).nth(0).locator('.pk-li-facts')).toHaveText(
    'Bleed 3 mm, safe 5 mm, 20–120 pages',
  )
  near(first.height, one.height)

  // the hairlines are painted: above the first row and under each row, at the row's middle x
  // ("Generic": between its words and Duplicate), darker than the row's own ground
  // (--hair is ink 10 %; a 1 px line at a fractional y spreads over two pixel rows: the darkest of
  // a 4 px strip around it)
  const b0 = await box(rows(page).nth(0))
  const x = b0.width * 0.6
  const at = (y: number) => [-2, -1, 0, 1].map((d) => ({ x, y: y + d }))
  const under = b0.y - lb.y + b0.height
  const px = await pixelsAt(list, [
    { x, y: under - b0.height / 2 },
    ...at(2),
    ...at(under),
  ])
  const ground = sum(px[0])
  expect(rgb(px[0])).toHaveLength(3)
  const darkest = (ps: number[][]) => Math.min(...ps.map((p) => sum(p)))
  expect(darkest(px.slice(1, 5))).toBeLessThan(ground - 15)
  expect(darkest(px.slice(5, 9))).toBeLessThan(ground - 15)
})

test('M166: the selected row has its ink bar at the left edge; chevrons 16 and 14', async ({
  page,
}) => {
  await open(page)
  const sel = rows(page).nth(2)
  await expect(sel).toHaveAttribute('aria-selected', 'true')
  await sel.scrollIntoViewIfNeeded()

  // the bar by paint: 3 px ink, 12 px left of the row, 12 px in from top and bottom; the row at
  // rest above it (same x) has none
  const card = page.locator('#card-lists')
  const cb = await box(card)
  const sb = await box(sel)
  const rb = await box(rows(page).nth(0))
  const x = sb.x - 12 + 1.5 - cb.x
  const [bar, barTop, barOff, rest] = await pixelsAt(card, [
    { x, y: sb.y + sb.height / 2 - cb.y },
    { x, y: sb.y + 13 - cb.y },
    { x, y: sb.y + 10 - cb.y },
    { x, y: rb.y + rb.height / 2 - cb.y },
  ])
  for (const ink of [bar, barTop]) {
    expect(rgb(ink)).toHaveLength(3)
    expect(Math.max(...rgb(ink))).toBeLessThan(60)
  }
  for (const none of [barOff, rest]) {
    expect(rgb(none)).toHaveLength(3)
    expect(Math.min(...rgb(none))).toBeGreaterThan(200)
  }

  // chevrons: the hover row's 16, the selected row's 14, --ink-2
  near((await box(rows(page).nth(1).locator('.pk-li-end svg'))).width, 16)
  near((await box(rows(page).nth(1).locator('.pk-li-end svg'))).height, 16)
  near((await box(sel.locator('.pk-li-end svg'))).width, 14)
  near((await box(sel.locator('.pk-li-end svg'))).height, 14)
})

test('M168: menu rows lead with a 16 px icon, words 36 px in; keys 11.5 / 400', async ({
  page,
}) => {
  await open(page)
  const marks = page.locator(
    '#card-menus .pk-cell[data-label="Marks at the left"] .pk-mi',
  )
  await expect(marks.locator('.pk-mi-label')).toHaveText([
    'Check for new photos',
    'Change photo folder…',
  ])
  for (let i = 0; i < 2; i++) {
    const row = await box(marks.nth(i))
    const icon = await box(marks.nth(i).locator('svg.pk-mi-mark'))
    near(icon.width, 16)
    near(icon.height, 16)
    near(icon.x - row.x, 10)
    near((await box(marks.nth(i).locator('.pk-mi-label'))).x - row.x, 36)
  }

  // the select's list: "New print shop…" the same
  const shop = page
    .locator('#card-select-list')
    .getByRole('option', { name: 'New print shop…' })
  const sr = await box(shop)
  near((await box(shop.locator('.pk-list-mark'))).width, 16)
  near((await box(shop.locator('.pk-list-text'))).x - sr.x, 36)

  // the key hint: mono 11.5 / 400 --ink-2
  const keys = page
    .locator('#card-menus .pk-cell[data-label="Keys; a row that is off"]')
    .locator('kbd.pk-mi-keys')
  await expect(keys.first()).toHaveText('Ctrl X')
  for (const k of await keys.all())
    expect(await css(k, ['font-size', 'font-weight'])).toEqual({
      'font-size': '11.5px',
      'font-weight': '400',
    })
})
