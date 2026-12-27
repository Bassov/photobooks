import { expect, type Locator, type Page } from '@playwright/test'

// The Polka host of the shared e2e helpers (e2e-hosts-polka): `/` is Polka (polka-only), its root `main.po-root`
// names the screen in `data-surface` (welcome | library | editor | unsupported). Polka draws no `data-testid`s:
// the helpers drive it by role and text, and read the session through `__photobooksProject`.

export type PolkaSurface = 'unsupported' | 'welcome' | 'library' | 'editor'

/** `/` with `query` (`&testLibrary`, `&fixture=painter`, …; its leading `&` dropped). */
export const polkaUrl = (query = '') =>
  query === '' ? '/' : `/?${query.replace(/^&/, '')}`

/** The tree's root; its `data-surface` is the screen shown. */
export const polkaRoot = (page: Page): Locator => page.locator('main.po-root')

/** The root shows `surface`. */
export async function expectPolkaSurface(
  page: Page,
  surface: PolkaSurface,
): Promise<void> {
  await expect(polkaRoot(page)).toHaveAttribute('data-surface', surface, {
    timeout: 15_000,
  })
}

/** The fields of `ProjectSessionSnapshot` (src/editor/projectSession.ts) the ready state reads. */
interface SessionRead {
  actionBusy: boolean
  surface: string
  bookId: string | null
  libraryOpen: boolean
  savePhase: string
  dirty: boolean
}

interface ReadyOptions {
  /** A library book written to the disk: nothing waits to be saved. */
  saved?: boolean
}

/**
 * The session has settled on an open book in the editor: no library action in flight (and, `saved`, the
 * library's copy up to date). Polka's ready state, the analogue of the old tree's `book-size` "· saved".
 * `restorePending` is not read: `?fixture=painter` never runs `tryRestore`, so it stays set there.
 */
export async function polkaBookReady(
  page: Page,
  options: ReadyOptions = {},
): Promise<void> {
  const saved = options.saved === true
  await expect
    .poll(
      () =>
        page.evaluate((wantSaved) => {
          const s = window.__photobooksProject?.getSnapshot() as
            SessionRead | undefined
          if (s === undefined) return 'no api'
          if (s.actionBusy) return 'busy'
          if (s.surface !== 'editor') return s.surface
          if (!wantSaved) return 'ready'
          if (s.bookId === null || !s.libraryOpen) return 'no library book'
          return s.savePhase === 'idle' && !s.dirty ? 'ready' : s.savePhase
        }, saved),
      { timeout: 15_000 },
    )
    .toBe('ready')
}

/** `__photobooksProject.attachOpfsTestLibrary(folder)` on a fresh OPFS folder: the open book adopted into it.
 *  Polka's Finish is off for a book with no library (the bare `?fixture=painter` session). */
export async function adoptIntoOpfsLibrary(
  page: Page,
  folder: string,
): Promise<void> {
  const attached = await page.evaluate(async (name) => {
    const root = await navigator.storage.getDirectory()
    await root.removeEntry(name, { recursive: true }).catch(() => undefined)
    const api = window.__photobooksProject
    if (!api) return 'missing api'
    const result = await api.attachOpfsTestLibrary(name)
    return result.ok ? 'ok' : result.code
  }, folder)
  expect(attached).toBe('ok')
}

/** The editor's top bar. */
export const polkaTopBar = (page: Page): Locator =>
  page.locator('header.pk-topbar')

/** The Finish sheet (PDF, Publish online, Save website: `.pk-out` 0, 1, 2). */
export const finishSheet = (page: Page): Locator =>
  page.getByRole('dialog', { name: 'Finish' })

export const pdfCard = (page: Page): Locator =>
  finishSheet(page).locator('.pk-out').nth(0)
export const publishCard = (page: Page): Locator =>
  finishSheet(page).locator('.pk-out').nth(1)
export const siteCard = (page: Page): Locator =>
  finishSheet(page).locator('.pk-out').nth(2)

/** Finish pressed in the top bar; the sheet up, its check ended. */
export async function openFinishSheet(page: Page): Promise<void> {
  await polkaTopBar(page).getByRole('button', { name: 'Finish' }).click()
  await expect(finishSheet(page)).toBeVisible()
  await expect(pdfCard(page).locator('[data-kind="checking"]')).toHaveCount(0)
}

/** The sheet closed by its cross. */
export async function closeFinishSheet(page: Page): Promise<void> {
  await finishSheet(page).getByRole('button', { name: 'Close' }).click()
  await expect(finishSheet(page)).toBeHidden()
}
