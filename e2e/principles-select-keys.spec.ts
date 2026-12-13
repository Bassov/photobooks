import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { openSessionEditor } from './fixtures/openSessionEditor'

// principles-select-keys: V / F / T / H pressed in a native inspector
// <select> stay with the select. The tool keys (installEditorToolKeys) ask
// mayRunEditorShortcut, whose typing mode is the one isTypingTarget that
// counts `select` (craft-spread-selector-typing #1087).

declare global {
  interface Window {
    __toolKeyPrevented?: boolean[]
  }
}

/** Window bubble listener added after the editor's: did a key get cancelled? */
async function watchPrevented(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.__toolKeyPrevented = []
    window.addEventListener('keydown', (e) => {
      window.__toolKeyPrevented?.push(e.defaultPrevented)
    })
  })
}

async function expectToolKeysStayInSelect(
  page: Page,
  select: Locator,
): Promise<void> {
  await expect(select).toHaveJSProperty('tagName', 'SELECT')
  await watchPrevented(page)
  await select.focus()
  for (const key of ['f', 't', 'h', 'v']) {
    await page.keyboard.press(key)
    await expect(select).toBeFocused()
    await expect(page.getByTestId('tool-select')).toBeChecked()
  }
  expect(await page.evaluate(() => window.__toolKeyPrevented)).toEqual([
    false,
    false,
    false,
    false,
  ])

  // Control: out of the select the same key does switch the tool.
  await select.evaluate((el) => {
    ;(el as HTMLSelectElement).blur()
  })
  await page.keyboard.press('h')
  await expect(page.getByTestId('tool-hand')).toBeChecked()
  await page.keyboard.press('v')
  await expect(page.getByTestId('tool-select')).toBeChecked()
}

test.describe('tool keys in an inspector drop-down', () => {
  test.beforeEach(async ({ page }) => {
    await openSessionEditor(page)
    await expect(page.getByTestId('tool-select')).toBeChecked()
  })

  test('V, F, T, H in the cover Title font select keep the Select tool', async ({
    page,
  }) => {
    await page.getByTestId('cover-list-item').click()
    const cover = page.getByTestId('insp-cover')
    await expect(cover).toBeVisible()
    await expectToolKeysStayInSelect(
      page,
      cover.getByTestId('cover-title-font'),
    )
  })

  test('V, F, T, H in the Book settings Page size select keep the Select tool', async ({
    page,
  }) => {
    await page.getByTestId('book-title').click()
    const panel = page.getByTestId('book-settings')
    await expect(panel).toBeVisible()
    await expectToolKeysStayInSelect(page, panel.getByTestId('size-preset'))
  })
})
