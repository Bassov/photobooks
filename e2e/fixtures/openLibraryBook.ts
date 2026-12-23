import { expect, type Page } from '@playwright/test'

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

/** Polka form: `?ui=polka`'s first run → in-memory library → new book with `trim` open in Polka's editor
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

/** Old-tree form, kept until `polka-only` (Polka: `openPolkaLibraryBook`). Cold start → in-memory library →
 *  new book with `trim` open in the editor (saved). */
export async function openLibraryBook(
  page: Page,
  title = 'Lake trip',
  trim: TrimMm = LAKE_TRIP_TRIM,
): Promise<void> {
  await page.goto('/')
  await expect(page.getByTestId('welcome-screen')).toBeVisible({
    timeout: 15_000,
  })
  await makeMemoryLibraryBook(page, title, trim)
  await expect(page.getByTestId('editor-shell')).toBeVisible({
    timeout: 15_000,
  })
  await expect(page.getByTestId('book-size')).toContainText(/· saved$/, {
    timeout: 15_000,
  })
}
