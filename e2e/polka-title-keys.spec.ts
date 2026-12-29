import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// question-mark-on-the-title (T-79): the book's title button in the editor's bar takes F2 (and Enter / Space as
// a button does); every other key goes on to the editor's keys. Focus on the title, "?" opens Shortcuts (focus
// back on the title when it closes) and Ctrl Z undoes; F2 and Enter open the field, where "?" is a letter.

test.use({ viewport: { width: 1440, height: 900 } })

const bar = (page: Page) => page.locator('header.pk-topbar')
const title = (page: Page) => bar(page).locator('.pk-title')
const field = (page: Page) =>
  bar(page).getByRole('textbox', { name: 'Book title' })
const sheet = (page: Page) =>
  page.getByRole('dialog', { name: 'Shortcuts', exact: true })

async function openEditor(page: Page) {
  await page.goto('/?testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect(title(page)).toBeVisible()
}

/** Renames through the field; Enter puts focus back on the title button. */
async function rename(page: Page, to: string) {
  await title(page).click()
  await field(page).fill(to)
  await field(page).press('Enter')
  await expect(title(page)).toHaveText(to)
  await expect(title(page)).toBeFocused()
}

test('"?" on the focused title opens Shortcuts; Esc brings focus back', async ({
  page,
}) => {
  await openEditor(page)
  // the user tabs to the title (a real key path, not a script's focus)
  await expect(async () => {
    await page.keyboard.press('Tab')
    await expect(title(page)).toBeFocused({ timeout: 100 })
  }).toPass({ timeout: 15_000, intervals: [0] })
  await page.keyboard.press('?')
  await expect(sheet(page)).toBeVisible()
  await expect(field(page)).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(sheet(page)).toHaveCount(0)
  await expect(title(page)).toBeFocused()
  // the sheet's × brings focus back to the title too
  await page.keyboard.press('?')
  await sheet(page).getByRole('button', { name: 'Close', exact: true }).click()
  await expect(sheet(page)).toHaveCount(0)
  await expect(title(page)).toBeFocused()
})

test('Ctrl Z on the focused title undoes the last step', async ({ page }) => {
  await openEditor(page)
  const before = (await title(page).textContent()) ?? ''
  await rename(page, 'Title keys, renamed')
  await page.keyboard.press('Control+z')
  await expect(title(page)).toHaveText(before)
})

test('F2 and Enter still open the field, where "?" is typed', async ({
  page,
}) => {
  await openEditor(page)
  for (const key of ['F2', 'Enter']) {
    await title(page).focus()
    await page.keyboard.press(key)
    await expect(field(page), key).toBeFocused()
    await page.keyboard.press('End')
    await page.keyboard.press('?')
    await expect(field(page), key).toHaveValue(/\?$/)
    await expect(sheet(page), key).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(field(page), key).toHaveCount(0)
    await expect(title(page), key).toBeFocused()
  }
})
