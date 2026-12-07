import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// The new kit's field labels, units and the off disclosure row (redesign stage rd-foundation, Round 51 parity
// M167, M170; rd-settings parity M182). Numbers are the Studio's (`20`, `21`, `14g`) from
// `shared/design/rd-foundation/p/live.txt` B and `shared/design/rd-settings/p/live.txt` "0 wrong field row":
// sizes ≤ 0.5 px, colours and weights exact.

const NEXT = '/uikit/next/'
const INK_2 = 'rgb(91, 95, 89)'
const INK_3 = 'rgb(142, 146, 139)'

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

async function open(page: Page, hash: string, ready: string) {
  await page.goto(`${NEXT}${hash}`)
  await expect(page.locator(ready).first()).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`${loc.toString()} has no box`)
  return b
}

const css = (loc: Locator, props: string[]) =>
  loc.evaluate(
    (el, ps) =>
      Object.fromEntries(
        ps.map((p) => [p, getComputedStyle(el).getPropertyValue(p)]),
      ),
    props,
  )

const near = (got: number, want: number, what: string) => {
  expect(
    Math.abs(got - want),
    `${what} ${String(got)} ≈ ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

test('M167: a label above a field is 12 / 500 --ink-2; a label beside one stays 12.5 / 400', async ({
  page,
}) => {
  await open(page, '#/components', '#card-fields')
  const above: [string, string][] = [
    ['#card-labels', 'Book title'],
    ['#card-labels', 'Bleed'],
    ['#card-labels', 'Dedication'],
    ['#card-links', 'Columns'],
  ]
  for (const [card, name] of above) {
    const label = page
      .locator(`${card} .pk-field > .pk-label`)
      .filter({ hasText: name })
    await expect(label).toHaveCount(1)
    expect(await css(label, ['font-size', 'font-weight', 'color'])).toEqual({
      'font-size': '12px',
      'font-weight': '500',
      color: INK_2,
    })
  }
  // live.txt: «Book title» 170 × 16.8, «Columns» 110 × 16.8
  const title = await box(
    page.locator('#card-labels .pk-label', { hasText: 'Book title' }),
  )
  near(title.width, 170, 'Book title width')
  near(title.height, 16.8, 'Book title height')
  const cols = await box(
    page.locator('#card-links .pk-label', { hasText: 'Columns' }),
  )
  near(cols.width, 110, 'Columns width')
  near(cols.height, 16.8, 'Columns height')

  // the dialog's Name: the same label
  const name = page
    .locator('#card-dialogs .pk-dlg-label', { hasText: 'Name' })
    .first()
  expect(await css(name, ['font-size', 'font-weight', 'color'])).toEqual({
    'font-size': '12px',
    'font-weight': '500',
    color: INK_2,
  })

  // a row label (Decided): 12.5 / 400, 76 × 17.5
  const pageSize = page.locator('#card-links .pk-label', {
    hasText: 'Page size',
  })
  expect(await css(pageSize, ['font-size', 'font-weight', 'color'])).toEqual({
    'font-size': '12.5px',
    'font-weight': '400',
    color: INK_2,
  })
  const ps = await box(pageSize)
  near(ps.width, 76, 'Page size width')
  near(ps.height, 17.5, 'Page size height')
})

test('M167: the unit "mm" in a number field is 12 / 400 --ink-3, 20 × 12, 8 in from the right edge', async ({
  page,
}) => {
  await open(page, '#/components', '#card-fields')
  const fld = page.locator(
    '#card-fields .pk-mx-cell[data-row="Number with a unit"][data-state="With a value"] .pk-fld',
  )
  const unit = fld.locator('.pk-fld-unit')
  await expect(unit).toHaveText('mm')
  expect(
    await css(unit, ['font-size', 'font-weight', 'line-height', 'color']),
  ).toEqual({
    'font-size': '12px',
    'font-weight': '400',
    'line-height': '12px',
    color: INK_3,
  })
  const u = await box(unit)
  near(u.width, 20, 'unit width')
  near(u.height, 12, 'unit height')
  const f = await box(fld)
  near(f.width, 162.33, 'field width')
  near(f.x + f.width - 8, u.x + u.width, 'unit right end')
})

test('M182: PS03 Largest page side, the unit ends 12 before the triangle (mm 1166–1186, triangle 1198)', async ({
  page,
}) => {
  await open(
    page,
    `#/full/settings-print-shops?scenario=${encodeURIComponent('Wrong values')}`,
    '.pk-set',
  )
  const input = page
    .locator('.pk-set-sheet')
    .getByRole('textbox', { name: 'Largest page side', exact: true })
  await expect(input).toHaveAttribute('aria-invalid', 'true')
  const fld = input.locator('xpath=..')
  const u = await box(fld.locator('.pk-fld-unit'))
  const t = await box(fld.locator('.pk-fld-wrong'))
  near(u.x, 1166, 'unit x')
  near(u.width, 20, 'unit width')
  near(t.x, 1198, 'triangle x')
  near(t.width, 14, 'triangle width')
  near(t.x - (u.x + u.width), 12, 'unit to triangle')
})

test('M170: the off disclosure row keeps its summary --ink-2 (painted), the head --ink-3', async ({
  page,
}) => {
  await open(page, '#/components', '#card-disclosure')
  const head = page
    .locator('#card-disclosure')
    .getByRole('button', { name: /^Booklet order/ })
  await expect(head).toBeDisabled()
  expect(await css(head, ['color'])).toEqual({ color: INK_3 })
  const sum = head.locator('.pk-disc-sum')
  await expect(sum).toHaveText('For 8 to 80 pages')
  expect(await css(sum, ['font-size', 'color'])).toEqual({
    'font-size': '11.5px',
    color: INK_2,
  })
  const s = await box(sum)
  near(s.width, 94, 'summary width')

  // paint: the darkest pixel of the words is --ink-2 (91), not --ink-3 (142)
  const pts = Array.from(
    { length: Math.floor(s.width) * Math.floor(s.height) },
    (_, i) => ({
      x: i % Math.floor(s.width),
      y: Math.floor(i / Math.floor(s.width)),
    }),
  )
  const darkest = Math.min(
    ...(await pixelsAt(sum, pts)).map((c) => c[0] ?? 255),
  )
  expect(darkest).toBeLessThan(115)
})
