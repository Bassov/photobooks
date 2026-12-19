import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { openDemo } from './fixtures/demoWindow'

// Start's "…" in the new kit's #/demo (item demo-start-shortcuts): on First run and on Books the bar's
// `Shortcuts` row opens the Shortcuts sheet over Start, as a book's bar does; Esc or its × close it and the focus
// goes back to the "…". Every other row of that menu (only `Settings` on Start) changes the page.

test.use({ viewport: { width: 1440, height: 900 } })

const PLACES = ['First run', 'Books'] as const

const more = (page: Page) =>
  page
    .locator('.pk-demo-part .pk-startbar')
    .getByRole('button', { name: 'More', exact: true })
const sheet = (page: Page) =>
  page.getByRole('dialog', { name: 'Shortcuts', exact: true })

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

/** M311: Start's `Settings` is off until a library folder is chosen (e2e/kit-next-start-settings-off.spec.ts), so
 *  the first run chooses one; Books has its folder. */
async function chooseLibrary(page: Page, place: (typeof PLACES)[number]) {
  if (place !== 'First run') return
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
}

/** The "…" menu's `Shortcuts` row; the sheet's heading is painted on top at its centre. */
async function openShortcuts(page: Page) {
  await more(page).click()
  await page.getByRole('menuitem', { name: /^Shortcuts/ }).click()
  await expect(sheet(page)).toBeVisible()
  const heading = sheet(page).getByRole('heading', {
    name: 'Shortcuts',
    level: 2,
  })
  await expect(heading).toBeVisible()
  await expect(page.getByRole('menu')).toHaveCount(0)
  expect(await topAt(heading, '.pk-keysheet-title')).toBe(true)
  // the scrim covers the Start screen, the bar's "…" included
  expect(await topAt(more(page), '.pk-keyscrim')).toBe(true)
}

/** What is painted at the centre of `at` lies inside an element matching `inside`. */
function topAt(at: Locator, inside: string): Promise<boolean> {
  return at.evaluate((el, sel) => {
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return (hit?.closest(sel) ?? null) !== null
  }, inside)
}

for (const place of PLACES) {
  test(`${place}: "…" › Shortcuts opens the sheet, Esc closes it, the focus back on "…"`, async ({
    page,
  }) => {
    await openDemo(page, place)
    await openShortcuts(page)
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toHaveCount(0)
    await expect(more(page)).toBeFocused()
    await expect(page.locator('.pk-demo')).toHaveAttribute('data-place', place)
  })

  test(`${place}: the sheet's × closes it too, and it opens again`, async ({
    page,
  }) => {
    await openDemo(page, place)
    await openShortcuts(page)
    await sheet(page).getByRole('button', { name: 'Close' }).click()
    await expect(sheet(page)).toHaveCount(0)
    await expect(more(page)).toBeFocused()
    await openShortcuts(page)
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toHaveCount(0)
  })

  test(`${place}: every other row of the "…" changes the page`, async ({
    page,
  }) => {
    await openDemo(page, place)
    await chooseLibrary(page, place)
    await more(page).click()
    const rows = page.getByRole('menuitem')
    await expect(rows).toHaveCount(2)
    const labels = await page
      .locator('[role="menu"] .pk-mi-label')
      .allTextContents()
    expect(labels).toEqual(['Shortcuts', 'Settings'])
    await page.getByRole('menuitem', { name: 'Settings' }).click()
    await expect(page.locator('.pk-demo')).toHaveAttribute(
      'data-place',
      'Settings',
    )
  })
}
