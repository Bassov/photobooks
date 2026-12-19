import type { Locator, Page } from '@playwright/test'
import { openDemo } from './fixtures/demoWindow'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// M311 (design-r105-kit-start-settings): the kit carries the Designer decision of M297 (rd-prod-w7 p1): while no
// library folder is chosen, Start's "…" `Settings` row is off (`StartBar`'s `off`, `aria-disabled`, --ink-3
// rgb(142, 146, 139)), with no toast; a press opens nothing and the arrows skip it. Once a folder is chosen the row
// is on, and in the demo it opens Settings. Prod's twin: e2e/polka-settings-nolib-focus.spec.ts.

const NEXT = '/uikit/'
const FIRST_RUN = `full/open-save-project?scenario=${encodeURIComponent('First run')}&still=1`
/** --ink-3, the off row's label. */
const INK_3 = [142, 146, 139] as const

test.use({ viewport: { width: 1440, height: 900 } })

const more = (page: Page) =>
  page
    .locator('header.pk-startbar')
    .getByRole('button', { name: 'More', exact: true })
const row = (page: Page, name: string) =>
  page.getByRole('menuitem', { name: new RegExp(`^${name}`) })
const chooseLibrary = (page: Page) =>
  page.getByRole('button', { name: 'Choose the library folder…' }).click()

let errors: string[] = []

test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    errors.push(...(m.type() === 'error' ? [m.text()] : []))
  })
})

test.afterEach(() => {
  expect(errors).toEqual([])
})

/** The darkest pixel of a row's label (its ink), from a clipped screenshot. */
async function ink(label: Locator): Promise<number[]> {
  const b = await label.boundingBox()
  if (b === null) throw new Error('label not visible')
  const w = Math.floor(b.width)
  const points = Array.from({ length: w * Math.floor(b.height) }, (_, i) => ({
    x: i % w,
    y: Math.floor(i / w),
  }))
  const rgba = await pixelsAt(label, points)
  const sum = ([r = 0, g = 0, bl = 0]: number[]) => r + g + bl
  return rgba.reduce((a, p) => (sum(p) < sum(a) ? p : a))
}

/** The off row, painted --ink-3, with the on `Shortcuts` beside it; a press and the arrows leave it. */
async function expectSettingsOff(page: Page) {
  await more(page).click()
  const settings = row(page, 'Settings')
  await expect(settings).toHaveAttribute('aria-disabled', 'true')
  await expect(row(page, 'Shortcuts')).not.toHaveAttribute(
    'aria-disabled',
    'true',
  )
  const [r = 0, g = 0, b = 0] = await ink(settings.locator('.pk-mi-label'))
  // the glyphs' cores reach the ink; antialiasing only lightens it
  expect(Math.abs(r - INK_3[0]), `ink ${String([r, g, b])}`).toBeLessThan(16)
  expect(Math.abs(g - INK_3[1]), `ink ${String([r, g, b])}`).toBeLessThan(16)
  expect(Math.abs(b - INK_3[2]), `ink ${String([r, g, b])}`).toBeLessThan(16)

  const hash = await page.evaluate(() => location.hash)
  await settings.click({ force: true })
  await expect(page.getByRole('menu')).toBeVisible()
  expect(await page.evaluate(() => location.hash)).toBe(hash)
  // no dialog but the menu's own popover
  await expect(
    page.getByRole('dialog').filter({ hasNot: page.getByRole('menu') }),
  ).toHaveCount(0)
  await expect(page.locator('.pk-toast')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)

  // the arrows skip it: from Shortcuts down the focus stays on Shortcuts
  await more(page).focus()
  await page.keyboard.press('Enter')
  await expect(row(page, 'Shortcuts')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(row(page, 'Shortcuts')).toBeFocused()
  await expect(settings).not.toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
}

test('M311: open-save-project First run: Settings off; on once the library folder is chosen', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/${FIRST_RUN}`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expectSettingsOff(page)

  await chooseLibrary(page)
  await more(page).click()
  await expect(row(page, 'Settings')).not.toHaveAttribute(
    'aria-disabled',
    'true',
  )
})

test('M311: the demo’s First run: Settings off; once the library folder is chosen it opens Settings', async ({
  page,
}) => {
  await openDemo(page, 'First run')
  await expectSettingsOff(page)
  await expect(page.locator('.pk-demo')).toHaveAttribute(
    'data-place',
    'First run',
  )

  await chooseLibrary(page)
  await more(page).click()
  const settings = row(page, 'Settings')
  await expect(settings).not.toHaveAttribute('aria-disabled', 'true')
  await settings.click()
  await expect(page.locator('.pk-demo')).toHaveAttribute(
    'data-place',
    'Settings',
  )
})
