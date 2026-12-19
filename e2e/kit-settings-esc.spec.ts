import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// M342 (design-r123-kit-settings-esc): in the kit demo's Settings (`#/full/demo`, 1440 × 900) Esc with no layer
// open and no field in hand closes Settings like Back; after Back or Esc the focus is on the "…" of the screen
// Settings was opened from (the book's top bar, Start's bar), as in prod. M344 (design-r125-kit-back-pointer-ring):
// its ring follows the real input, painted after Esc or Enter on Back, not after a pointer press on Back.

const NEXT = '/uikit/'

test.use({ viewport: { width: 1440, height: 900 } })

/** The part coming in or standing (Full view has no strip and no `data-place`). */
const shown = (page: Page) =>
  page.locator('.pk-demo-product > .pk-demo-part:not([data-leaving])')
const SCREEN: Record<string, string> = {
  Spread: 'book',
  Books: 'start',
  Settings: 'settings',
}
const expectAt = (page: Page, place: string) =>
  expect(shown(page)).toHaveAttribute('data-screen', SCREEN[place] ?? place)
const part = (page: Page) => page.locator('.pk-demo-product > .pk-demo-part')
const topBar = (page: Page) => page.locator('.pk-demo-part header.pk-topbar')
const startBar = (page: Page) =>
  page.locator('.pk-demo-part header.pk-startbar')
const more = (bar: Locator) =>
  bar.getByRole('button', { name: 'More', exact: true })
const back = (page: Page, name: 'Books' | 'Back to the book') =>
  page.locator('.pk-set-bar').getByRole('button', { name })
const settingsHeading = (page: Page) => page.locator('.pk-set-bar')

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

/** The demo at `place` in Full view (`#/full/demo`), motion as it is (`still` only when asked). */
async function openFull(page: Page, place: string, still: boolean) {
  const q = `scenario=${encodeURIComponent(place)}${still ? '&still=1' : ''}`
  await page.goto(`${NEXT}#/demo?${q}`)
  await expect(part(page)).toHaveCount(1)
  await page
    .locator('header.pk-demo-strip')
    .getByRole('button', { name: 'Full view' })
    .click()
  await expect(page).toHaveURL(/#\/full\/demo$/)
  await expect(page.locator('.pk-demo-strip')).toHaveCount(0)
  await expectAt(page, place)
}

async function settingsFrom(page: Page, bar: Locator) {
  await more(bar).click()
  await page.getByRole('menuitem', { name: 'Settings' }).click()
  await expectAt(page, 'Settings')
  await expect(part(page)).toHaveCount(1)
}

/** How unlike the bar's ground (8 px left of the "…") the ring's band (3 px above its top edge; the ring is a 2 px
 *  ink outline 2 px out) paints: summed RGB distance. */
async function ringPaint(bar: Locator): Promise<number> {
  const button = more(bar)
  const [b, h] = [await button.boundingBox(), await bar.boundingBox()]
  if (b === null || h === null) throw new Error('not visible')
  const x = b.x - h.x + b.width / 2
  const [ring = [], ground = []] = await pixelsAt(bar, [
    { x, y: b.y - h.y - 3 },
    { x: b.x - h.x - 8, y: b.y - h.y + b.height / 2 },
  ])
  return ring
    .slice(0, 3)
    .reduce((sum, v, k) => sum + Math.abs(v - (ground[k] ?? 0)), 0)
}

/** The "…" holds the focus with its ring painted. */
async function expectMoreFocusRing(bar: Locator) {
  await expect(more(bar)).toBeFocused()
  await expect(more(bar)).toHaveAttribute('data-focus-visible', 'true')
  expect(await ringPaint(bar)).toBeGreaterThan(120)
}

/** M344: after a pointer Back the "…" holds the focus with no ring (prod; the kit's rule M298: a ring only after
 *  the keyboard). */
async function expectMoreFocusNoRing(bar: Locator) {
  await expect(more(bar)).toBeFocused()
  await expect(more(bar)).not.toHaveAttribute('data-focus-visible')
  expect(await ringPaint(bar)).toBeLessThan(30)
}

test.describe('M342: kit Settings, Esc closes and the focus goes back to the "…"', () => {
  test('book top bar: pointer ‹ Back to the book › the "…" focused, no ring (M344)', async ({
    page,
  }) => {
    await openFull(page, 'Spread', false)
    // control: unfocused, the band is the bar's ground
    expect(await ringPaint(topBar(page))).toBeLessThan(30)
    await settingsFrom(page, topBar(page))
    await back(page, 'Back to the book').click()
    await expectAt(page, 'Spread')
    await expect(part(page)).toHaveCount(1)
    await expectMoreFocusNoRing(topBar(page))
  })

  test('book top bar: Enter on ‹ Back to the book › the "…" focused with its ring (M344)', async ({
    page,
  }) => {
    await openFull(page, 'Spread', true)
    await settingsFrom(page, topBar(page))
    await back(page, 'Back to the book').focus()
    await page.keyboard.press('Enter')
    await expectAt(page, 'Spread')
    await expectMoreFocusRing(topBar(page))
  })

  test('book top bar: Esc (1 press) closes Settings › the "…" focused with its ring', async ({
    page,
  }) => {
    await openFull(page, 'Spread', true)
    await settingsFrom(page, topBar(page))
    await page.keyboard.press('Escape')
    await expectAt(page, 'Spread')
    await expect(settingsHeading(page)).toHaveCount(0)
    await expectMoreFocusRing(topBar(page))
  })

  test('Start: pointer ‹ Books › no ring; Esc and Enter › Start’s "…" focused with its ring (M344)', async ({
    page,
  }) => {
    await openFull(page, 'Books', true)
    await settingsFrom(page, startBar(page))
    await back(page, 'Books').click()
    await expectAt(page, 'Books')
    await expectMoreFocusNoRing(startBar(page))
    await settingsFrom(page, startBar(page))
    await page.keyboard.press('Escape')
    await expectAt(page, 'Books')
    await expectMoreFocusRing(startBar(page))
    await settingsFrom(page, startBar(page))
    await back(page, 'Books').focus()
    await page.keyboard.press('Enter')
    await expectAt(page, 'Books')
    await expectMoreFocusRing(startBar(page))
  })

  test('Esc in an open list or a field in hand keeps Settings open', async ({
    page,
  }) => {
    await openFull(page, 'Books', true)
    await settingsFrom(page, startBar(page))
    const nav = page.getByRole('navigation', { name: 'Settings' })
    await nav.getByRole('link', { name: 'Print shops' }).click()
    await page.getByRole('button', { name: /For new books/ }).click()
    await expect(page.getByRole('listbox')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('listbox')).toHaveCount(0)
    await expectAt(page, 'Settings')
    await nav.getByRole('link', { name: 'Site' }).click()
    const title = page.getByRole('textbox', { name: 'Site title', exact: true })
    await title.click()
    await expect(title).toBeFocused()
    await page.keyboard.press('Escape')
    await expectAt(page, 'Settings')
    await expect(settingsHeading(page)).toHaveCount(1)
  })
})
