import { expect, type Page } from '@playwright/test'

import {
  adoptIntoOpfsLibrary,
  closeFinishSheet,
  expectPolkaSurface,
  openFinishSheet,
  polkaBookReady,
  polkaUrl,
  publishCard,
  siteCard,
} from './polkaHost'

// Designer spec static-export Tests: the `?fixture=painter` editor exports
// into an OPFS folder that stands in for the `showDirectoryPicker` folder.
// Its photos have no `contentHash`, like a folder import: Export hashes them.
// Polka: `openPolkaFixture`, `polkaExportToDone`, `polkaPublishToDone` (the
// Finish sheet's cards).
const POLKA_FIXTURE = polkaUrl('&fixture=painter')

/** The painter fixture in Polka's editor, adopted into a fresh OPFS library `library` (Polka's
 *  Finish is off for a book with no library). */
export async function openPolkaFixture(
  page: Page,
  library = 'site-export-library',
): Promise<void> {
  await page.goto(POLKA_FIXTURE)
  await expectPolkaSurface(page, 'editor')
  await polkaBookReady(page)
  await adoptIntoOpfsLibrary(page, library)
  await polkaBookReady(page, { saved: true })
}

/** Polka form of `exportToDone`: Finish → Save website (`Choose folder…` first when `pick`), run until the card
 *  says what it wrote, then the sheet closed. */
export async function polkaExportToDone(
  page: Page,
  pick: boolean,
): Promise<void> {
  await openFinishSheet(page)
  const card = siteCard(page)
  if (pick) {
    await card.getByRole('button', { name: 'Choose folder…' }).click()
  }
  await card.getByRole('button', { name: 'Save website' }).click()
  await expect(card).toContainText(
    /\d+ books?, \d+ files, [\d.]+ [KMG]?B in /,
    {
      timeout: 60_000,
    },
  )
  await closeFinishSheet(page)
}

/** Polka form of a publish: Finish → Publish online's `Publish` (hosting connected), run to `Published.`, then
 *  the sheet closed. */
export async function polkaPublishToDone(page: Page): Promise<void> {
  await openFinishSheet(page)
  const card = publishCard(page)
  await card.getByRole('button', { name: 'Publish' }).click()
  await expect(card).toContainText(
    'Published. Anyone with the link can open the book.',
    { timeout: 60_000 },
  )
  await closeFinishSheet(page)
}

/** `showDirectoryPicker` double → a fresh OPFS folder (`dist/notes.txt` when foreign). */
export async function useOpfsFolder(
  page: Page,
  name: string,
  foreign = false,
): Promise<void> {
  await page.evaluate(
    async ({ name, foreign }) => {
      const root = await navigator.storage.getDirectory()
      await root.removeEntry(name, { recursive: true }).catch(() => undefined)
      const folder = await root.getDirectoryHandle(name, { create: true })
      if (foreign) {
        const dist = await folder.getDirectoryHandle('dist', { create: true })
        const file = await dist.getFileHandle('notes.txt', { create: true })
        const writable = await file.createWritable()
        await writable.write('mine')
        await writable.close()
      }
      Object.defineProperty(window, 'showDirectoryPicker', {
        configurable: true,
        writable: true,
        value: () => Promise.resolve(folder),
      })
    },
    { name, foreign },
  )
}
