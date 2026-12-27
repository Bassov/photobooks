import { type Page } from '@playwright/test'

import { expectPolkaSurface, polkaBookReady, polkaUrl } from './polkaHost'
import { waitForProjectApi } from './projectApi'

export interface TrimMm {
  widthMm: number
  heightMm: number
}

/** Kit #/demo reference book: "Lake trip", 19 × 23 cm pages. */
export const LAKE_TRIP_TRIM: TrimMm = { widthMm: 190, heightMm: 230 }

/** In-memory library attached, a book `title` of `trim` made in it (the session opens it). */
async function makeMemoryLibraryBook(
  page: Page,
  title: string,
  trim: TrimMm,
): Promise<void> {
  await waitForProjectApi(page, 'createBookInLibrary')
  await page.evaluate(
    async ({ title, trim }) => {
      const api = window.__photobooksProject
      if (!api) {
        throw new Error('missing api')
      }
      const attached = await api.attachMemoryLibraryForTests()
      if (!attached.ok) {
        throw new Error(attached.code ?? 'attach')
      }
      const created = await api.createBookInLibrary(title, { trim })
      if (!created.ok) {
        throw new Error(created.code ?? 'create')
      }
    },
    { title, trim },
  )
}

/** Polka's first run at `/` → in-memory library → new book with `trim` open in Polka's editor
 *  (saved). */
export async function openPolkaLibraryBook(
  page: Page,
  title = 'Lake trip',
  trim: TrimMm = LAKE_TRIP_TRIM,
): Promise<void> {
  await page.goto(polkaUrl())
  await expectPolkaSurface(page, 'welcome')
  await makeMemoryLibraryBook(page, title, trim)
  await expectPolkaSurface(page, 'editor')
  await polkaBookReady(page, { saved: true })
}
