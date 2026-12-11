import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// `#/demo` of the new kit (Owner 2026-12-10, dead-control backlog): the top bar's mode switch on the Cover and the
// Endpaper screens works. `Design` opens the spread next to the screen in Design, with the Inspector; that view's
// `Arrange` returns to Arrange.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

const demo = (page: Page) => page.locator('main[data-page="demo"] .pk-demo')
const part = (page: Page) => page.locator('.pk-demo-product > .pk-demo-part')
const bar = (page: Page) => page.locator('.pk-demo-part header.pk-topbar')
const coverBar = (page: Page) =>
  page.getByRole('toolbar', { name: 'Cover', exact: true })
const endpaperBar = (page: Page) =>
  page.getByRole('toolbar', { name: 'Endpaper', exact: true })
const inspector = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const mode = (page: Page, name: 'Arrange' | 'Design') =>
  bar(page)
    .getByRole('radiogroup', { name: 'Mode' })
    .getByRole('radio', { name, exact: true })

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

async function expectAt(page: Page, place: string) {
  await expect(demo(page)).toHaveAttribute('data-place', place)
  await expect(part(page)).toHaveCount(1)
}

/** `#/demo` at a place of the select, `still=1` (no cross-fade, the making lands at once). */
async function open(page: Page, place: string) {
  await page.goto(`${NEXT}#/demo?scenario=${encodeURIComponent(place)}&still=1`)
  await expectAt(page, place)
  await page.evaluate(() => document.fonts.ready)
}

/** What is painted at the middle of `el` belongs to it: it is shown on top, not only in the DOM. */
async function expectOnTop(el: Locator) {
  await expect(el).toBeVisible()
  await expect
    .poll(() =>
      el.evaluate((node) => {
        const r = node.getBoundingClientRect()
        const hit = document.elementFromPoint(
          r.x + r.width / 2,
          r.y + r.height / 2,
        )
        return hit !== null && node.contains(hit)
      }),
    )
    .toBe(true)
}

/** The screens the switch is checked on, each reached by the product's own controls. */
const SCREENS: Record<'Cover' | 'Endpaper', (page: Page) => Promise<void>> = {
  Cover: async (page) => {
    await open(page, 'Cover')
    await expect(coverBar(page)).toBeVisible()
  },
  Endpaper: async (page) => {
    await open(page, 'Cover')
    await coverBar(page).getByRole('button', { name: 'Next spread' }).click()
    await expect(endpaperBar(page)).toBeVisible()
  },
}

for (const [name, reach] of Object.entries(SCREENS)) {
  test(`${name}: the bar's Design opens a spread in Design with the Inspector; Arrange returns`, async ({
    page,
  }) => {
    await reach(page)
    await expect(mode(page, 'Arrange')).toBeChecked()
    await expect(inspector(page)).toHaveCount(0)

    await mode(page, 'Design').click()
    await expectAt(page, 'Design')
    await expect(mode(page, 'Design')).toBeChecked()
    await expect(page.locator('.pk-demo-part .pk-design-paper')).toBeVisible()
    await expectOnTop(inspector(page))

    await mode(page, 'Arrange').click()
    await expectAt(page, 'Spread')
    await expect(mode(page, 'Arrange')).toBeChecked()
    await expect(inspector(page)).toHaveCount(0)
    await expect(
      page.locator('.pk-demo-part .pk-ontable-paper .pk-spread'),
    ).toBeVisible()
  })
}
