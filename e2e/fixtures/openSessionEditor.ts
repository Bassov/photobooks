import { expect, type Page } from '@playwright/test'

import { expectPolkaSurface, polkaBookReady, polkaUrl } from './polkaHost'
import { startSessionEditor, waitForProjectApi } from './projectApi'

export interface OpenSessionEditorOptions {
  /**
   * Enter the session editor with no library (`startSessionEditor`), a path
   * no user takes. Only for specs that test the no-library case; say why at
   * the call site.
   */
  withoutLibrary?: boolean
}

/**
 * Polka form: `?ui=polka`'s first-run screen, then Polka's editor on a new library book (an in-memory library
 * attached, an untitled book made in it, saved). No session-only entry: Polka's Start has none.
 */
export async function openPolkaSessionEditor(page: Page): Promise<void> {
  await page.goto(polkaUrl())
  await expectPolkaSurface(page, 'welcome')
  await waitForProjectApi(page, 'createBookInLibrary')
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
  await expectPolkaSurface(page, 'editor')
  await polkaBookReady(page, { saved: true })
}

/**
 * Old-tree form, kept until `polka-only` (Polka: `openPolkaSessionEditor`).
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
    await startSessionEditor(page)
  } else {
    await waitForProjectApi(page, 'createBookInLibrary')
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
