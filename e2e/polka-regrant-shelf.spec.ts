import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { snapshot, topBar } from './fixtures/polkaSaving'

/* access-again-opens-the-shelf: "Allow access" after Chrome asks again brings the library back on the shelf, or the
   book this tab was in; never the library's first book, never a new book in an empty library (spec editor-shell
   "Permission-required re-grant"). A memory library of three books, then a restore that finds the folder needing
   permission; every book lock taken from then on is recorded, so a book opened on the way shows. */

const TITLES = ['Alpha', 'Beta', 'Gamma'] as const
const LOCK = 'This book is open in another tab. Close it there and try again.'

const allow = (page: Page) =>
  page.getByRole('button', { name: /^Allow access to / })
const openButton = (page: Page, title: string) =>
  page.getByRole('button', { name: `Open ${title}`, exact: true })

test.use({ viewport: { width: 1440, height: 900 } })

function need<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('missing value')
  return value
}

/** A memory library holding the given books (none when empty); ids by title. */
async function libraryOf(
  page: Page,
  titles: readonly string[],
): Promise<Record<string, string>> {
  await page.goto('/?fixture=painter')
  await expect(topBar(page)).toBeVisible()
  return page.evaluate(async (names) => {
    const api = window.__photobooksProject
    if (!api) throw new Error('no test api')
    const attached = await api.attachMemoryLibraryForTests()
    if (!attached.ok) throw new Error('attach failed')
    const adopted = await api.listLibraryBooks()
    const ids: Record<string, string> = {}
    for (const name of names) {
      const created = await api.createBookInLibrary(name)
      if (!created.ok || !created.value) throw new Error('create failed')
      ids[name] = created.value.id
    }
    // Only the named books: the painter book the attach adopted goes.
    const remove = (
      api as unknown as {
        deleteBookInLibrary: (id: string) => Promise<{ ok: boolean }>
      }
    ).deleteBookInLibrary
    for (const book of adopted.value ?? []) {
      if (!(await remove(book.id)).ok) throw new Error('delete failed')
    }
    return ids
  }, titles)
}

/**
 * Chrome asks again: a restore whose folder needs permission, "Allow access"
 * on Start. Book locks taken from here on land in `window.__regrantLocks`;
 * `lockedElsewhere` is held by another tab.
 */
async function accessAskedAgain(
  page: Page,
  lockedElsewhere: string | null = null,
): Promise<void> {
  await page.evaluate(async (heldId) => {
    const api = window.__photobooksProject
    if (!api) throw new Error('no test api')
    const taken: string[] = []
    ;(window as unknown as { __regrantLocks: string[] }).__regrantLocks = taken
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
        acquireBookLock: (id: string) => {
          if (id === heldId) {
            return Promise.resolve({ ok: false, code: 'locked-elsewhere' })
          }
          taken.push(id)
          return Promise.resolve({
            ok: true,
            value: { release: () => Promise.resolve() },
          })
        },
        recallLibraryHandle: () =>
          Promise.resolve({ ok: false, code: 'permission-required' }),
      },
    })
    await api.tryRestore()
  }, lockedElsewhere)
  await expect(
    page.getByRole('button', { name: 'Allow access to E2E Library' }),
  ).toBeVisible()
}

async function allowAccess(page: Page): Promise<{ ok: boolean }> {
  const result = await page.evaluate(() =>
    window.__photobooksProject?.regrantLibraryWithHandleForTests({
      id: 'e2e-regrant-handle',
    }),
  )
  await expect(allow(page)).toHaveCount(0)
  return { ok: result?.ok === true }
}

const locksTaken = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { __regrantLocks: string[] }).__regrantLocks,
  )

/** The shelf painted: the main surface, no editor bar, nothing in flight. */
async function onTheShelf(page: Page): Promise<void> {
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'library',
  )
  await expect(topBar(page)).toHaveCount(0)
  await expect
    .poll(async () => {
      const s = await snapshot(page)
      return { bookId: s.bookId, accessPhase: s.accessPhase }
    })
    .toEqual({ bookId: null, accessPhase: 'idle' })
}

/** The button paints on top at its centre: shown, not covered. */
const paintedOnTop = (button: Locator) =>
  button.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return top !== null && el.contains(top)
  })

test('three books, no remembered book: Allow access ends on the shelf with all three', async ({
  page,
}) => {
  await libraryOf(page, TITLES)
  // Leave for the shelf: this tab no longer knows a book.
  await page.evaluate(() => window.__photobooksProject?.leaveEditorForLibrary())
  await accessAskedAgain(page)

  expect((await allowAccess(page)).ok).toBe(true)

  await onTheShelf(page)
  expect(await locksTaken(page)).toEqual([])
  for (const title of TITLES) {
    await expect(openButton(page, title)).toBeVisible()
    expect(await paintedOnTop(openButton(page, title))).toBe(true)
  }
})

test('a remembered book: Allow access opens that book and no other on the way', async ({
  page,
}) => {
  const beta = need((await libraryOf(page, TITLES)).Beta)
  const opened = await page.evaluate(
    (id) => window.__photobooksProject?.openBookFromLibrary(id),
    beta,
  )
  expect(opened?.ok).toBe(true)
  await accessAskedAgain(page)

  expect((await allowAccess(page)).ok).toBe(true)

  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect(topBar(page)).toBeVisible()
  await expect(topBar(page).locator('.pk-title')).toHaveText('Beta')
  expect((await snapshot(page)).bookId).toBe(beta)
  expect(await locksTaken(page)).toEqual([beta])
})

test('the remembered book was removed meanwhile: the shelf with its message', async ({
  page,
}) => {
  await libraryOf(page, TITLES)
  await page.evaluate(() => window.__photobooksProject?.leaveEditorForLibrary())
  // The tab still knows a book that is no longer in the folder.
  await page.evaluate(() => {
    sessionStorage.setItem('photobooks.activeBookId', 'removed-book')
  })
  await accessAskedAgain(page)

  expect((await allowAccess(page)).ok).toBe(false)

  await onTheShelf(page)
  expect(await locksTaken(page)).toEqual([])
  await expect(
    page.getByText('Could not open the book after grant.'),
  ).toBeVisible()
  for (const title of TITLES) {
    await expect(openButton(page, title)).toBeVisible()
  }
})

test('the remembered book is open in another tab: the shelf says so, nothing opens', async ({
  page,
}) => {
  const alpha = need((await libraryOf(page, TITLES)).Alpha)
  const opened = await page.evaluate(
    (id) => window.__photobooksProject?.openBookFromLibrary(id),
    alpha,
  )
  expect(opened?.ok).toBe(true)
  await accessAskedAgain(page, alpha)

  expect((await allowAccess(page)).ok).toBe(false)

  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'library',
  )
  await expect(topBar(page)).toHaveCount(0)
  await expect(page.getByText(LOCK).first()).toBeVisible()
  expect(await locksTaken(page)).toEqual([])
  for (const title of TITLES) {
    await expect(openButton(page, title)).toBeVisible()
  }
})

test('an empty library stays empty after Allow access', async ({ page }) => {
  await libraryOf(page, [])
  await accessAskedAgain(page)

  expect((await allowAccess(page)).ok).toBe(true)

  await onTheShelf(page)
  expect(await locksTaken(page)).toEqual([])
  const listed = await page.evaluate(() =>
    window.__photobooksProject?.listLibraryBooks(),
  )
  expect(listed?.value ?? null).toEqual([])
  await expect(page.getByRole('button', { name: /^Open / })).toHaveCount(0)
})
