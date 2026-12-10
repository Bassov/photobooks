import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// `#/demo` of the new kit (Owner review 2026-12-10, code-read "Other controls" 9, 10, 12): the top bar on the Cover
// screen, the Endpaper screen and an open master works as Arrange's does. Finish opens the demo's Finish sheet,
// Preview the session's book in the Preview layer; on a master the mode switch leaves it for that mode of the book.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

const demo = (page: Page) => page.locator('main[data-page="demo"] .pk-demo')
const part = (page: Page) => page.locator('.pk-demo-product > .pk-demo-part')
const bar = (page: Page) => page.locator('.pk-demo-part header.pk-topbar')
const finishButton = (page: Page) =>
  bar(page).getByRole('button', { name: /^Finish/ })
const previewButton = (page: Page) =>
  bar(page).getByRole('button', { name: 'Preview', exact: true })
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
const layer = (page: Page) => page.getByRole('dialog', { name: 'Preview' })
const previewBook = (page: Page) =>
  layer(page).locator('.pk-site.ps-pv .ps-b3d-stage .ps-b3d')
const coverBar = (page: Page) =>
  page.getByRole('toolbar', { name: 'Cover', exact: true })
const endpaperBar = (page: Page) =>
  page.getByRole('toolbar', { name: 'Endpaper', exact: true })
const mode = (page: Page, name: 'Arrange' | 'Design') =>
  bar(page)
    .getByRole('radiogroup', { name: 'Mode' })
    .getByRole('radio', { name, exact: true })
const rowCell = (page: Page, letter: string) =>
  page.locator(`.pk-mrow .pk-mcell[data-letter="${letter}"]`)
const masterEdit = (page: Page) => page.locator('.pk-master-edit')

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

/** `#/demo` at a place of the select, `still=1` (no cross-fade, the making lands at once). */
async function open(page: Page, place: string) {
  await page.goto(`${NEXT}#/demo?scenario=${encodeURIComponent(place)}&still=1`)
  await expect(demo(page)).toHaveAttribute('data-place', place)
  await expect(part(page)).toHaveCount(1)
  await page.evaluate(() => document.fonts.ready)
}

async function expectAt(page: Page, place: string) {
  await expect(demo(page)).toHaveAttribute('data-place', place)
  await expect(part(page)).toHaveCount(1)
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

/** The screens the bar is checked on, each reached by the product's own controls. */
const SCREENS: Record<
  'Cover' | 'Endpaper' | 'master',
  (page: Page) => Promise<void>
> = {
  Cover: async (page) => {
    await open(page, 'Cover')
    await expect(coverBar(page)).toBeVisible()
  },
  Endpaper: async (page) => {
    await open(page, 'Cover')
    await coverBar(page).getByRole('button', { name: 'Next spread' }).click()
    await expect(endpaperBar(page)).toBeVisible()
  },
  master: async (page) => {
    await open(page, 'Masters')
    await rowCell(page, 'A').click()
    await expect(masterEdit(page)).toBeVisible()
    await expect(mode(page, 'Design')).toBeChecked()
  },
}

for (const [name, reach] of Object.entries(SCREENS)) {
  test(`${name}: the bar's Finish opens the Finish sheet; Close leaves it`, async ({
    page,
  }) => {
    await reach(page)
    await expect(sheet(page)).toHaveCount(0)
    await finishButton(page).click()
    await expectOnTop(sheet(page))
    await expectAt(page, 'Finish')
    await sheet(page)
      .getByRole('button', { name: 'Close', exact: true })
      .click()
    await expect(sheet(page)).toHaveCount(0)
  })

  test(`${name}: the bar's Preview opens the session's book in the Preview layer`, async ({
    page,
  }) => {
    await reach(page)
    await expect(layer(page)).toHaveCount(0)
    await previewButton(page).click()
    // one press is one Preview, though a walk's host sits inside the place's
    await expect(layer(page)).toHaveCount(1)
    await expectOnTop(layer(page))
    // the session's book in the hand, as Preview from Arrange shows it
    await expect(layer(page).locator('.pk-preview-top')).toBeVisible()
    await expect(previewBook(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(layer(page)).toHaveCount(0)
  })
}

test('master: the mode switch`s Arrange leaves the master for its spread in Arrange', async ({
  page,
}) => {
  await SCREENS.master(page)
  await mode(page, 'Arrange').click()
  await expectAt(page, 'Spread')
  await expect(masterEdit(page)).toHaveCount(0)
  await expect(mode(page, 'Arrange')).toBeChecked()
  await expect(
    page.locator('.pk-demo-part .pk-ontable-paper .pk-spread'),
  ).toBeVisible()
})

test('master: the mode switch`s Design leaves the master for its spread in Design', async ({
  page,
}) => {
  await SCREENS.master(page)
  await mode(page, 'Design').click()
  await expectAt(page, 'Design')
  await expect(masterEdit(page)).toHaveCount(0)
  await expect(mode(page, 'Design')).toBeChecked()
  await expect(page.locator('.pk-demo-part .pk-design-paper')).toBeVisible()
})
