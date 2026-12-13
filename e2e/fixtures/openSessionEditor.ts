import { expect, type Page } from '@playwright/test'

export interface OpenSessionEditorOptions {
  /**
   * Enter the session editor with no library (`startSessionEditor`), a path
   * no user takes. Only for specs that test the no-library case; say why at
   * the call site.
   */
  withoutLibrary?: boolean
}

/**
 * Cold-start welcome, then the editor on a new library book: an in-memory
 * library is attached and an untitled book created in it, the end state of
 * Welcome → Create Library → New book. `withoutLibrary` keeps the old
 * session-only entry.
 */
export async function openSessionEditor(
  page: Page,
  options: OpenSessionEditorOptions = {},
): Promise<void> {
  await page.goto('/')
  await expect(page.getByTestId('welcome-screen')).toBeVisible({
    timeout: 15_000,
  })
  if (options.withoutLibrary === true) {
    await page.evaluate(() => {
      const api = window.__photobooksProject
      if (!api?.startSessionEditor) {
        throw new Error('startSessionEditor missing')
      }
      api.startSessionEditor()
    })
  } else {
    await page.evaluate(async () => {
      const api = window.__photobooksProject
      if (!api) {
        throw new Error('missing api')
      }
      const attached = await api.attachMemoryLibraryForTests()
      if (!attached.ok) {
        throw new Error(attached.code ?? 'attach')
      }
      const created = await api.createBookInLibrary()
      if (!created.ok) {
        throw new Error(created.code ?? 'create')
      }
    })
  }
  await expect(page.getByTestId('editor-shell')).toBeVisible({
    timeout: 15_000,
  })
  if (options.withoutLibrary !== true) {
    await expect(page.getByTestId('book-size')).toContainText(/· saved$/, {
      timeout: 15_000,
    })
  }
  // Cold start leaves restorePending briefly; wait until chrome is interactive
  // so axe does not sample opacity-disabled buttons (~4.24:1).
  await expect(page.getByTestId('go-library')).toBeEnabled({ timeout: 15_000 })
}
