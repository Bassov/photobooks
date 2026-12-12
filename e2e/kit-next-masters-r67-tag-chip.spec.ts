import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's masters, Designer parity round 67 (redesign stage rd-masters): M219 the tag menu's tick is the `✓`
// glyph (mono 11.5 / 400 --ink-2, 6.94 wide, Studio `09` / board `47`), its words set the letter off from the name
// with an em space (`A Default` 68, `B Chapter opener` 120); M222 a running head changed on this spread (`06e`)
// shows its live part as the Text field's chip `Title` (39 × 19.5, ink 9 %, radius 4), not the page's words.
// 1440 × 900, ≤ 0.5 px.

const NEXT = '/uikit/next/'
const INK_2 = 'rgb(91, 95, 89)'
const CHIP = 'rgba(18, 19, 17, 0.09)'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const box = (loc: Locator) =>
  loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { width: r.width, height: r.height }
  })

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what}: ${String(got)} vs ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, props: readonly string[]) =>
  loc.evaluate(
    (el, ps) =>
      Object.fromEntries(
        ps.map((p) => [p, getComputedStyle(el).getPropertyValue(p)]),
      ),
    props,
  )

test('M219: the tag menu’s tick is the ✓ glyph; the letter set off from the name', async ({
  page,
}) => {
  await open(page, 'master-tag', 'A spread with no master')
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  const items = menu.getByRole('menuitem')
  await expect(items.nth(0)).toHaveAccessibleName('A Default')
  await expect(items.nth(1)).toHaveAccessibleName('B Chapter opener')

  const tick = menu.locator('[data-checked]')
  await expect(tick).toHaveCount(1)
  await expect(items.nth(2).locator('[data-checked]')).toHaveText('✓')
  await expect(tick.locator('svg')).toHaveCount(0)
  expect(
    await css(tick, ['font-size', 'font-weight', 'color', 'font-family']),
  ).toMatchObject({ 'font-size': '11.5px', 'font-weight': '400', color: INK_2 })
  expect(
    (await css(tick, ['font-family']))['font-family'],
    'the mono face',
  ).toMatch(/mono/i)
  near((await box(tick)).width, 6.94, 'tick width')

  const words = menu.locator('.pk-tag-word')
  near((await box(words.nth(0))).width, 68, '`A Default`')
  near((await box(words.nth(1))).width, 120, '`B Chapter opener`')
})

test('M222: changed on this spread, the Text field holds the live part’s chip `Title`', async ({
  page,
}) => {
  await open(page, 'master-items', 'Changed on this spread')
  const field = page
    .locator('.pk-frame-insp')
    .getByRole('textbox', { name: 'Text' })
  await expect(field).toBeVisible()
  const chip = field.locator('.pk-insp-chip')
  await expect(chip).toHaveCount(1)
  await expect(chip).toHaveText('Title')
  await expect(field).not.toContainText('Thailand')
  // `Title` reads no photo: no `From photo` row (`06e`)
  await expect(
    page.locator('.pk-frame-insp').getByRole('button', { name: /From photo/ }),
  ).toHaveCount(0)
  const b = await box(chip)
  near(b.width, 39, 'chip width')
  near(b.height, 19.5, 'chip height')
  expect(
    await css(chip, ['background-color', 'border-top-left-radius']),
  ).toEqual({
    'background-color': CHIP,
    'border-top-left-radius': '4px',
  })
  // painted: the chip's ground is ink 9 % over the field, darker than the field beside it
  const at = await rel(chip, field)
  const [ground = [], beside = []] = await pixelsAt(field, [
    { x: at.x + 2, y: at.y },
    { x: at.x + b.width + 12, y: at.y },
  ])
  expect(ground[0] ?? 255, 'chip ground').toBeLessThan(beside[0] ?? 0)
  expect(ground[0] ?? 0, 'not ink').toBeGreaterThan(200)
})

/** The chip's left edge and middle line, from the field's top-left corner. */
async function rel(chip: Locator, field: Locator) {
  const rect = (el: Element) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, height: r.height }
  }
  const c = await chip.evaluate(rect)
  const f = await field.evaluate(rect)
  return { x: c.x - f.x, y: c.y - f.y + c.height / 2 }
}
