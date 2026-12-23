import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { openProduct, openSpread } from './fixtures/polkaBookSettings'

/* kit-a11y-findings: letters typed in a Select (its trigger, or its open list) are the Select's type-ahead, never a
   tool's key. The shared `isTypingTarget` counts a React Aria Select's trigger and list as typing, so every key
   handler that asks it stands down. The Select here is Design's Master select in the Spread inspector. */

test.use({ viewport: { width: 1440, height: 900 } })

const bar = (page: Page) => page.locator('.pk-spreadbar')
const tool = (page: Page, name: 'Select' | 'Frame' | 'Text') =>
  bar(page).getByRole('radio', { name, exact: true })
const inspector = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const masterSelect = (page: Page) =>
  inspector(page).locator('.pk-insp-master .pk-select-btn')

async function expectToolStays(page: Page) {
  await expect(tool(page, 'Select')).toBeChecked()
  await expect(tool(page, 'Frame')).not.toBeChecked()
  await expect(tool(page, 'Text')).not.toBeChecked()
}

test('letters typed in a Select pick no tool, on its trigger or in its open list', async ({
  page,
}) => {
  await openProduct(page, { widthMm: 280, heightMm: 210, pages: 20 })
  await openSpread(page, 3)
  const design = page
    .locator('.pk-mode')
    .getByRole('radio', { name: 'Design', exact: true })
  await design.click()
  await expect(design).toBeChecked()
  await expect(inspector(page).locator('h2')).toHaveText('Spread')
  await expectToolStays(page)

  // the open list: letters are its type-ahead
  await masterSelect(page).click()
  await expect(page.getByRole('listbox')).toBeVisible()
  for (const key of ['f', 't', 'F', 'T']) await page.keyboard.press(key)
  await expect(page.getByRole('listbox')).toBeVisible()
  await expectToolStays(page)

  // the closed trigger, focused: still the Select's keys
  await page.keyboard.press('Escape')
  await expect(page.getByRole('listbox')).toHaveCount(0)
  await expect(masterSelect(page)).toBeFocused()
  const before = await masterSelect(page).textContent()
  for (const key of ['f', 't']) await page.keyboard.press(key)
  await expectToolStays(page)
  await expect(masterSelect(page)).toHaveText(before ?? '')

  // the same letter off the Select does pick the tool (the keys are live)
  await page.mouse.click(2, 450)
  await page.keyboard.press('f')
  await expect(tool(page, 'Frame')).toBeChecked()
})
