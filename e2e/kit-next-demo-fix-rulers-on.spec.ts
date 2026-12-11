import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { openDemo } from './fixtures/demoWindow'
import { pixelsAt } from './fixtures/paintProbe'

// demo-rulers-on (Designer Spec demo-behaviour 3.4, B4; code-read §Other 11): in `#/demo` Design starts with Rulers
// on and both rulers are painted; a guide pulled from the top ruler with Guides off is seen while it is carried and
// leaves Guides on; `…` › `Settings` in Design and in a master being edited opens Settings on top, and its way back
// returns to the place it was opened from.

test.use({ viewport: { width: 1440, height: 900 } })

const ruler = (page: Page, axis: 'h' | 'v') =>
  page.locator(`.pk-demo-part .pk-ruler[data-ruler="${axis}"]`)
const view = (page: Page, name: 'Guides' | 'Rulers') =>
  page
    .getByRole('toolbar', { name: 'Spread' })
    .getByRole('button', { name, exact: true })
const bar = (page: Page) => page.locator('.pk-demo-part header.pk-topbar')
const place = (page: Page) => page.locator('.pk-demo')
const setBar = (page: Page) => page.locator('.pk-set-bar')

let errors: string[] = []

test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    errors.push(...(m.type() === 'error' ? [m.text()] : []))
  })
})

test.afterEach(async ({ page }) => {
  await page.waitForLoadState('networkidle')
  expect(errors).toEqual([])
})

async function box(l: Locator) {
  const b = await l.boundingBox()
  expect(b).not.toBeNull()
  return b ?? { x: 0, y: 0, width: 0, height: 0 }
}

/** Ink in a ruler's band: pixels along the band (1 px apart, 400 px long, at three depths) clearly darker than the
 *  band's own #f7f8f6, i.e. its ticks and figures are painted (a tick every 5 mm is ~9 px apart). */
async function inkIn(page: Page, axis: 'h' | 'v'): Promise<number> {
  const r = await box(ruler(page, axis))
  const long = Math.floor(
    Math.min(400, (axis === 'h' ? r.width : r.height) - 1),
  )
  const points = [6, 12, 19].flatMap((d) =>
    Array.from({ length: long }, (_, i) =>
      axis === 'h' ? { x: i, y: d } : { x: d, y: i },
    ),
  )
  const px = await pixelsAt(ruler(page, axis), points)
  return px.filter(
    ([r0 = 0, g = 0, b = 0]) => r0 + g + b < 0xf7 + 0xf8 + 0xf6 - 60,
  ).length
}

test('entering Design shows Rulers on and both rulers painted', async ({
  page,
}) => {
  await openDemo(page, 'Design')
  await expect(view(page, 'Rulers')).toHaveAttribute('aria-pressed', 'true')
  for (const axis of ['h', 'v'] as const) {
    await expect(ruler(page, axis)).toBeVisible()
    const r = await box(ruler(page, axis))
    expect(Math.min(r.width, r.height)).toBeCloseTo(22, 0)
    expect(await inkIn(page, axis), `ink in the ${axis} ruler`).toBeGreaterThan(
      20,
    )
  }
})

test('with Guides off a pull from the top ruler shows the guide while carried and leaves Guides on', async ({
  page,
}) => {
  await openDemo(page, 'Design')
  await expect(ruler(page, 'h')).toBeVisible()
  await view(page, 'Guides').click()
  await expect(view(page, 'Guides')).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.pk-guide')).toHaveCount(0)

  const r = await box(ruler(page, 'h'))
  const p = await box(page.locator('.pk-design-paper'))
  const x = p.x + p.width / 2
  await page.mouse.move(x, r.y + r.height / 2)
  await page.mouse.down()
  await page.mouse.move(x, p.y + p.height * 0.3, { steps: 6 })
  // during the move: Guides is on and the guide in hand is on the screen
  await expect(view(page, 'Guides')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.pk-guide[data-guide="new-1"]')).toBeVisible()
  await page.mouse.up()
  await expect(view(page, 'Guides')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.pk-guide[data-guide="new-1"]')).toBeVisible()
})

/** `…` › `Settings`: Settings is the place and its bar is on top; ‹ Back to the book returns to `from`. */
async function settingsAndBack(page: Page, from: string) {
  await bar(page).getByRole('button', { name: 'More', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Settings' }).click()
  await expect(place(page)).toHaveAttribute('data-place', 'Settings')
  await expect(setBar(page)).toBeVisible()
  const b = await box(setBar(page))
  const onTop = await page.evaluate(
    ({ x, y }) =>
      document.elementFromPoint(x, y)?.closest('.pk-set-bar') !== null,
    { x: b.x + b.width / 2, y: b.y + b.height / 2 },
  )
  expect(onTop, 'Settings bar drawn on top').toBe(true)
  await setBar(page).getByRole('button', { name: 'Back to the book' }).click()
  await expect(place(page)).toHaveAttribute('data-place', from)
  await expect(setBar(page)).toHaveCount(0)
}

test('… › Settings in Design opens Settings on top; its way back returns to Design', async ({
  page,
}) => {
  await openDemo(page, 'Design')
  await settingsAndBack(page, 'Design')
  await expect(bar(page)).toBeVisible()
})

test('… › Settings in a master being edited opens Settings on top; its way back returns to Masters', async ({
  page,
}) => {
  await openDemo(page, 'Masters')
  await page.locator('.pk-mrow .pk-mcell[data-letter="A"]').click()
  await expect(page.locator('.pk-band')).toBeVisible()
  await settingsAndBack(page, 'Masters')
  await expect(bar(page)).toBeVisible()
})
