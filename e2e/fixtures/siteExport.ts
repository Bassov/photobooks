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
// Polka forms: `openPolkaFixture`, `polkaExportToDone`, `polkaPublishToDone`
// (the Finish sheet's cards); the rest is the old tree's, kept until `polka-only`.
export const FIXTURE = '/?fixture=painter'
export const POLKA_FIXTURE = polkaUrl('&fixture=painter')

export const pill = (page: Page) => page.getByTestId('export-site')
export const dialog = (page: Page) => page.getByTestId('export-site-dialog')

/** Old-tree form: the painter fixture in the old editor. Polka: `openPolkaFixture`. */
export async function openFixture(page: Page): Promise<void> {
  await page.goto(FIXTURE)
  await expect(page.getByTestId('spread-view').first()).toBeVisible()
}

/** Polka form: the painter fixture in Polka's editor, adopted into a fresh OPFS library `library` (Polka's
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

/** Open Options with a folder (picked when asked). */
export async function openOptions(page: Page, pick: boolean): Promise<void> {
  await pill(page).click()
  await expect(dialog(page)).toHaveAttribute('data-step', 'opts')
  if (pick) {
    await page.getByTestId('export-site-choose').click()
  }
  await expect(page.getByTestId('export-site-folder')).toBeVisible()
}

/** Options → (pick when asked) → Export. */
export async function startExport(page: Page, pick: boolean): Promise<void> {
  await openOptions(page, pick)
  await page.getByTestId('export-site-go').click()
}

/** Export and stay in the dialog until it shows Done, then close it. */
export async function exportToDone(page: Page, pick: boolean): Promise<void> {
  await startExport(page, pick)
  await expect(dialog(page)).toHaveAttribute('data-step', 'done', {
    timeout: 30_000,
  })
  await page.getByTestId('export-site-close').click()
  await expect(dialog(page)).toHaveCount(0)
}
