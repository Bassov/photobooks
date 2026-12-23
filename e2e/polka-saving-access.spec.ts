import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  expectSaved,
  openTestLibraryBook,
  snapshot,
  topBar,
} from './fixtures/polkaSaving'

/* polka-saving-access: the old `permissions-locks` on Polka. An empty start has no Allow access and no lock toast;
   Chrome asking again stops on Start's "Allow access to <name>" and the grant brings the saved book back; a book
   open in another tab is not opened here: Books say the lock sentence and nothing is written. */

const LOCK = 'This book is open in another tab. Close it there and try again.'
const toasts = (page: Page) => page.locator('.pk-toast:not([data-exiting])')
const allow = (page: Page) =>
  page.getByRole('button', { name: /^Allow access to / })
const surface = (page: Page) =>
  page.locator('main.po-root').getAttribute('data-surface')

const noSidewaysScroll = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth <=
      document.documentElement.clientWidth,
  )

test.use({ viewport: { width: 1440, height: 900 } })

test('an empty start has no Allow access and no lock toast', async ({
  page,
}) => {
  await page.goto('/?ui=polka')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Choose the library folder…' }),
  ).toBeEnabled()
  await expect(allow(page)).toHaveCount(0)
  await expect(page.getByText(LOCK)).toHaveCount(0)
  expect((await snapshot(page)).accessPhase).toBe('idle')
  expect(await noSidewaysScroll(page)).toBe(true)
})

test('Allow access brings the saved book back', async ({ page }) => {
  // the session editor of the painter fixture, a memory library adopted: the book saved, then a restore that finds
  // the remembered folder needing Chrome's permission again
  await page.goto('/?ui=polka&fixture=painter')
  await expect(topBar(page)).toBeVisible()
  const bookId = await page.evaluate(async () => {
    const api = window.__photobooksProject
    if (!api) throw new Error('no test api')
    await api.attachMemoryLibraryForTests()
    const created = await api.createBookInLibrary()
    if (!created.ok || !created.value) throw new Error('create failed')
    api.saveBookNow()
    return created.value.id
  })
  await expectSaved(page)
  await page.evaluate(async () => {
    const api = window.__photobooksProject
    if (!api) throw new Error('no test api')
    api.configureProjectSession({
      session: {
        rememberLibraryHandle: () =>
          Promise.resolve({ ok: true, value: undefined }),
        clearLibraryHandle: () =>
          Promise.resolve({ ok: true, value: undefined }),
        peekLibraryHandle: () =>
          Promise.resolve({ ok: false, code: 'not-found' }),
        getLibraryLabel: () => Promise.resolve('E2E Library'),
        setActiveIds: () => Promise.resolve({ ok: true, value: undefined }),
        getActiveIds: () =>
          Promise.resolve({ libraryId: 'library', bookId: null }),
        acquireBookLock: () =>
          Promise.resolve({
            ok: true,
            value: { release: () => Promise.resolve() },
          }),
        recallLibraryHandle: () =>
          Promise.resolve({ ok: false, code: 'permission-required' }),
      },
    })
    await api.tryRestore()
  })

  // Start asks for the folder by its name; the editor is gone, the button takes the focus
  await expect(
    page.getByRole('button', { name: 'Allow access to E2E Library' }),
  ).toBeVisible()
  expect(await surface(page)).not.toBe('editor')
  await expect(topBar(page)).toHaveCount(0)
  await allow(page).focus()
  await expect(allow(page)).toBeFocused()
  expect(await noSidewaysScroll(page)).toBe(true)

  await page.evaluate(async () => {
    const result =
      await window.__photobooksProject?.regrantLibraryWithHandleForTests({
        id: 'e2e-regrant-handle',
      })
    if (!result?.ok) throw new Error('regrant failed')
  })
  await expect(allow(page)).toHaveCount(0)
  await expect
    .poll(async () => {
      const s = await snapshot(page)
      return {
        bookId: s.bookId,
        accessPhase: s.accessPhase,
        surface: s.surface,
      }
    })
    .toEqual({ bookId, accessPhase: 'idle', surface: 'editor' })
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect(topBar(page)).toBeVisible()
  expect(await noSidewaysScroll(page)).toBe(true)
})

test('a book open in another tab is not opened: Books say the lock sentence, nothing is written', async ({
  context,
  page,
}) => {
  await openTestLibraryBook(page)
  await expectSaved(page)
  const title = (await topBar(page).locator('.pk-title').textContent()) ?? ''
  expect(title).not.toBe('')
  const bookId = (await snapshot(page)).bookId

  // the second tab on the same library: the remembered book is held by the first
  const two = await context.newPage()
  await two.setViewportSize({ width: 1440, height: 900 })
  await two.goto('/?ui=polka')
  await expect(
    two.getByRole('button', { name: `Open ${title}`, exact: true }),
  ).toBeVisible({ timeout: 20_000 })
  await two.getByRole('button', { name: `Open ${title}`, exact: true }).click()
  await expect(toasts(two).filter({ hasText: LOCK })).toHaveCount(1)
  // not opened: no editor, no saving word; the books stay usable
  await expect(two.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'library',
  )
  await expect(topBar(two)).toHaveCount(0)
  await expect(two.locator('.pk-saved')).toHaveCount(0)
  const s = await snapshot(two)
  expect(s.bookId).toBeNull()
  await expect(two.getByRole('button', { name: 'New book…' })).toBeEnabled()

  // the first tab keeps its book and its lock
  expect((await snapshot(page)).bookId).toBe(bookId)
  await expect(topBar(page)).toBeVisible()
})
