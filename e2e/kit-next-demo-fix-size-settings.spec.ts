import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { openDemo } from './fixtures/demoWindow'

// #/demo's size button opens Book settings (roadmap demo-size-settings; Designer spec rd-cover 4.7 in the product's
// window, rd-demo 4.1): on every place that shows the top bar the button opens the popover on the session's book,
// Esc closes it and the focus comes back to the button; a size picked in it is the button's size afterwards.

test.use({ viewport: { width: 1440, height: 900 } })

const PLACES = ['Whole book', 'Spread', 'Design', 'Cover', 'Masters'] as const

const sizeButton = (page: Page) =>
  page.locator('.pk-demo-part:not([data-leaving]) header.pk-topbar .pk-size')
const sizeWords = (page: Page) =>
  sizeButton(page).locator('.pk-size-parts > span').first()
const settings = (page: Page) =>
  page.getByRole('dialog', { name: 'Book settings' })

/** The popover is what the window paints at its middle and at its Page size row: no layer covers it. */
async function paintedOnTop(pop: Locator, at: Locator) {
  for (const loc of [pop, at]) {
    const top = await loc.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const hit = document.elementFromPoint(
        r.x + r.width / 2,
        r.y + r.height / 2,
      )
      return hit?.closest('.pk-bs') != null
    })
    expect(top).toBe(true)
  }
}

async function openSettings(page: Page) {
  await sizeButton(page).click()
  const pop = settings(page)
  await expect(pop).toBeVisible()
  await expect(page.locator('.pk-bs')).not.toHaveAttribute('data-entering')
  return pop
}

for (const place of PLACES) {
  test(`${place}: the size button opens Book settings, Esc closes it`, async ({
    page,
  }) => {
    await openDemo(page, place)
    await expect(sizeButton(page)).toHaveCount(1)
    await expect(sizeWords(page)).toHaveText('28 × 21 cm')

    const pop = await openSettings(page)
    await expect(sizeButton(page)).toHaveAttribute('aria-expanded', 'true')
    const pageSize = pop.getByRole('button', { name: /Page size/ })
    await expect(pageSize).toBeVisible()
    await expect(pop.getByRole('textbox', { name: 'Width' })).toHaveValue('280')
    await expect(pop.getByRole('textbox', { name: 'Height' })).toHaveValue(
      '210',
    )
    await paintedOnTop(page.locator('.pk-bs'), pageSize)

    await page.keyboard.press('Escape')
    await expect(page.locator('.pk-bs')).toHaveCount(0)
    await expect(sizeButton(page)).toBeFocused()
  })
}

test('a size picked in Book settings is the size button’s afterwards', async ({
  page,
}) => {
  await openDemo(page, 'Whole book')
  const pop = await openSettings(page)
  await pop.getByRole('button', { name: /Page size/ }).click()
  await page
    .locator('.pk-select-pop .pk-list')
    .getByRole('option')
    .filter({
      has: page.locator('.pk-list-text').getByText('A4', { exact: true }),
    })
    .click()
  await expect(pop.getByRole('textbox', { name: 'Width' })).toHaveValue('297')
  await expect(sizeWords(page)).toHaveText('29.7 × 21 cm')

  // the Select's list fades out on top of the overlay stack; an Esc during the fade is the list's, not the dialog's
  await expect(page.locator('.pk-select-pop')).toHaveCount(0)
  await expect(pop.getByRole('button', { name: /Page size/ })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.locator('.pk-bs')).toHaveCount(0)
  await expect(sizeWords(page)).toHaveText('29.7 × 21 cm')

  // the session keeps it: Design of a spread, mounted after the change, reads the same size and settings
  await page
    .locator('.pk-demo-part:not([data-leaving]) .pk-topbar')
    .getByRole('radio', { name: 'Design' })
    .click()
  await expect(sizeWords(page)).toHaveText('29.7 × 21 cm')
  const again = await openSettings(page)
  await expect(again.getByRole('button', { name: /Page size/ })).toContainText(
    'A4',
  )
})
