import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Round 65 of rd-cover (Designer parity 2026-12-08): M207, the Title font list's `More fonts` rows set in their own
// faces (Studio `11`, `11e`–`11h`: Lora 36, Fraunces 74, Inter 37 wide at 17 px; Fraunces's file came with
// rd-cover-r65-fraunces, its serif fallback was ≈80.27 wide); M208, Book settings' Page size measures at weight 400 (Studio `36`: `14.8 × 10.5 cm` 76, `29.7 × 21 cm` 67
// wide). Widths ±1 px.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, view: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${view}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const width = (loc: Locator) =>
  loc.evaluate((el) => el.getBoundingClientRect().width)

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const near = (got: number, want: number, what: string) => {
  expect
    .soft(
      Math.abs(got - want),
      `${what} = ${String(got)}, want ${String(want)}`,
    )
    .toBeLessThanOrEqual(1)
}

const MORE = [
  ['Lora', 36],
  ['Fraunces', 74],
  ['Inter', 37],
] as const

test('M207: Lora, Fraunces and Inter under More fonts are set in their own faces, loaded', async ({
  page,
}) => {
  await open(page, 'cover-editor', 'Title font list')
  const fonts = page.getByRole('listbox', { name: 'Fonts' })
  await expect(fonts).toBeVisible()
  for (const [name, want] of MORE) {
    const text = fonts
      .getByRole('option', { name, exact: true })
      .locator('.pk-list-text')
    await expect(text).toHaveText(name)
    expect(await css(text, 'font-size')).toBe('17px')
    const weight = await css(text, 'font-weight')
    const shorthand = `${weight} 17px "${name}"`
    // the face is there and loaded: check() is true and the row's width is not the fallback's
    expect
      .soft(
        await page.evaluate((f) => document.fonts.check(f), shorthand),
        `${name} loaded`,
      )
      .toBe(true)
    const loaded = await page.evaluate(
      (n) =>
        [...document.fonts].some(
          (f) => f.family.replace(/"/g, '') === n && f.status === 'loaded',
        ),
      name,
    )
    expect.soft(loaded, `${name} face in document.fonts, loaded`).toBe(true)
    near(await width(text), want, `${name} row width`)
  }
})

test('M208: the Page size measures are 400, `14.8 × 10.5 cm` 76 and `29.7 × 21 cm` 67 wide', async ({
  page,
}) => {
  await open(page, 'book-settings', 'Page size list')
  const list = page.locator('.pk-select-pop .pk-list')
  await expect(list).toBeVisible()
  const measure = (m: string) =>
    list.locator('.pk-sizelist-measure').filter({ hasText: m })
  for (const [m, want] of [
    ['14.8 × 10.5 cm', 76],
    ['29.7 × 21 cm', 67],
  ] as const) {
    await expect(measure(m)).toHaveCount(1)
    expect(await css(measure(m), 'font-weight')).toBe('400')
    near(await width(measure(m)), want, `${m} width`)
  }
})
