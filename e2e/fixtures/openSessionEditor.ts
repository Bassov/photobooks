import { type Page } from '@playwright/test'

import { expectPolkaSurface, polkaBookReady, polkaUrl } from './polkaHost'
import { waitForProjectApi } from './projectApi'

/**
 * Polka's first-run screen at `/`, then Polka's editor on a new library book (an in-memory library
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
