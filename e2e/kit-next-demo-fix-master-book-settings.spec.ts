import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// `#/demo` of the new kit (Owner review 2026-12-10, dead controls): on a master being edited the Inspector's
// `Change in Book settings` opens Book settings (the size button's popover) with its Page numbers group in view;
// Esc closes it, the focus comes back to the link and the same master is still being edited.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

const demo = (page: Page) => page.locator('main[data-page="demo"] .pk-demo')
const part = (page: Page) => page.locator('.pk-demo-product > .pk-demo-part')
const masterEdit = (page: Page) => page.locator('.pk-master-edit')
const rowCell = (page: Page, letter: string) =>
  page.locator(`.pk-mrow .pk-mcell[data-letter="${letter}"]`)
const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const link = (page: Page) =>
  panel(page).getByRole('link', { name: 'Change in Book settings' })
const settings = (page: Page) =>
  page.getByRole('dialog', { name: 'Book settings' })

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

/** `#/demo` › Masters, master `letter` opened from the row (`still=1`: no cross-fade). */
async function openMaster(page: Page, letter: string) {
  await page.goto(`${NEXT}#/demo?scenario=Masters&still=1`)
  await expect(demo(page)).toHaveAttribute('data-place', 'Masters')
  await expect(part(page)).toHaveCount(1)
  await page.evaluate(() => document.fonts.ready)
  await rowCell(page, letter).click()
  await expect(masterEdit(page)).toBeVisible()
  await expect(panel(page)).toContainText(`Master ${letter}`)
}

/** What the window paints at the middle of `el` is Book settings (no layer covers it, it is inside the popover's
 *  visible, scrolled part). */
async function paintedInSettings(el: Locator) {
  const hit = await el.evaluate((node) => {
    const r = node.getBoundingClientRect()
    const at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return at?.closest('.pk-bs') != null && node.contains(at)
  })
  expect(hit).toBe(true)
}

test('Change in Book settings opens Book settings at Page numbers; Esc keeps the master', async ({
  page,
}) => {
  await openMaster(page, 'A')
  await expect(settings(page)).toHaveCount(0)

  await link(page).click()
  const pop = settings(page)
  await expect(pop).toBeVisible()
  await expect(page.locator('.pk-bs')).not.toHaveAttribute('data-entering')

  // Page numbers, the setting the Inspector's note talks about, is in view and painted
  const heading = pop.getByRole('heading', { name: 'Page numbers' })
  await expect(heading).toBeInViewport()
  await paintedInSettings(heading)
  // its `Show` switch (React Aria's input is hidden: the label is what is painted)
  const show = pop
    .getByRole('region', { name: 'Page numbers' })
    .locator('label:has([role="switch"])')
    .first()
  await expect(show).toBeInViewport()
  await paintedInSettings(show)

  await page.keyboard.press('Escape')
  await expect(page.locator('.pk-bs')).toHaveCount(0)
  await expect(masterEdit(page)).toBeVisible()
  await expect(panel(page)).toContainText('Master A')
  await expect(link(page)).toBeFocused()
})
