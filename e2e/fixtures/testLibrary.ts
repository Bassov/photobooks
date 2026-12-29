import { expect, type Page } from '@playwright/test'

import {
  openTestLibrary,
  type OpenedTestLibrary,
  type TestLibraryName,
} from '../../scripts/test-library-open.mjs'
import { polkaBookReady } from './polkaHost'
import { bookOf, missingLink, settled, tiles } from './polkaImport'

/* A test library (`pnpm agent library <name>`, scripts/test-library.mjs) for a spec: one call writes it into the
   page's own storage and opens Polka's shelf on it. The library is made once per checkout and cached in
   `.cache/test-library/`. */

export { openTestLibrary, type OpenedTestLibrary, type TestLibraryName }

/** The shelf of the open library: its list of books. */
export const shelf = (page: Page) =>
  page.getByRole('list', { name: 'Your books' })

/** The shelf lists every book of the library, each by its title. */
export async function expectShelf(page: Page, opened: OpenedTestLibrary) {
  const { books } = opened.manifest
  await expect(page.locator('.pk-bookgrid .pk-book-title')).toHaveCount(
    books.length,
  )
  const titled = books.filter((b) => b.title !== '')
  for (const title of [titled[0]?.title, titled.at(-1)?.title]) {
    if (title === undefined) continue
    await expect(
      shelf(page).getByRole('button', { name: `Open ${title}`, exact: true }),
    ).toHaveCount(titled.filter((b) => b.title === title).length)
  }
}

/** Opens the book `title` from the shelf; the editor stands, no import runs. */
export async function openShelfBook(page: Page, title: string) {
  await shelf(page)
    .getByRole('button', { name: `Open ${title}`, exact: true })
    .click()
  await settled(page)
  await polkaBookReady(page)
}

/** The open book has `photos` photos in its tray, every one found in its folder (no `N missing`). */
export async function expectPhotosFound(page: Page, photos: number) {
  expect((await bookOf(page)).gallery).toHaveLength(photos)
  await expect(tiles(page).first()).toBeVisible()
  await expect(missingLink(page)).toHaveCount(0)
}
