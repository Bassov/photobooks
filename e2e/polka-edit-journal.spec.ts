import type { BrowserContext, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { dispatch, editorOpen, storedBooks } from './fixtures/polkaSaving'
import { standInPng } from './fixtures/samplePhotos'

/* edit-journal: every edit goes at once into the browser's journal (IndexedDB `photobooks-journal`), the library
   folder follows. The page's process is killed (CDP `Page.crash`: no unload, no pagehide) right after an edit the
   disk has not got (its writes held), and the book opened again in a new page has the edit, also in the middle of
   a read of 1,000 photos. A book changed on disk meanwhile is never overwritten: the kit's dialog asks, and Keep as
   a copy makes a second book, Discard drops the edit. */

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
    __pbHeldAt?: number
    __pbHoldRead?: (batch: number) => Promise<void> | undefined
    /** This spec: the app's file writes wait while set (the disk lags behind the journal). */
    __pbHoldDisk?: boolean
    /** This spec: the real `createWritable`, for the test's own writes while the app's are held. */
    __pbRealCreateWritable?: FileSystemFileHandle['createWritable']
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'

test.use({ viewport: { width: 1440, height: 900 } })

type FileSpec = readonly [name: string, bytes: number[]]

const photos = (n: number): FileSpec[] => {
  const png = [...standInPng(60, 40, '#6a8caf')]
  return Array.from(
    { length: n },
    (_, i) => [`p${String(i + 1).padStart(4, '0')}.png`, png] as const,
  )
}

/** The page's set-up before any script of the app: the folder dialog double (each call the next OPFS folder) and
 *  the disk hold (a held `createWritable` never answers). */
async function prepare(page: Page, answers: string[]) {
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.addInitScript((given) => {
    window.__pickerCalls = 0
    window.__pickerAnswers = given
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      value: async () => {
        const answer = window.__pickerAnswers?.[window.__pickerCalls ?? 0]
        window.__pickerCalls = (window.__pickerCalls ?? 0) + 1
        if (answer === undefined) throw new DOMException('closed', 'AbortError')
        const root = await navigator.storage.getDirectory()
        return root.getDirectoryHandle(answer, { create: true })
      },
    })

    const real: FileSystemFileHandle['createWritable'] = Reflect.get(
      FileSystemFileHandle.prototype,
      'createWritable',
    )
    window.__pbRealCreateWritable = real
    FileSystemFileHandle.prototype.createWritable = function (
      this: FileSystemFileHandle,
      options?: FileSystemCreateWritableOptions,
    ) {
      if (window.__pbHoldDisk === true)
        return new Promise<FileSystemWritableFileStream>(() => undefined)
      return real.call(this, options)
    }
  }, answers)
}

/** An OPFS folder `name` holding `files`, written in portions (one evaluate per 250 files). */
async function folder(page: Page, name: string, files: readonly FileSpec[]) {
  for (let at = 0; at < files.length; at += 250) {
    await page.evaluate(
      async ({ name, files }) => {
        const root = await navigator.storage.getDirectory()
        const dir = await root.getDirectoryHandle(name, { create: true })
        for (const [file, bytes] of files) {
          const handle = await dir.getFileHandle(file, { create: true })
          const writable = await handle.createWritable()
          await writable.write(new Uint8Array(bytes))
          await writable.close()
        }
      },
      { name, files: files.slice(at, at + 250) },
    )
  }
}

const bookState = (page: Page) =>
  page.evaluate(() => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => {
        importRunning: boolean
        book: { id: string; title?: string; gallery: string[] }
      }
    }
    const { book, importRunning } = api.getBookStoreSnapshot()
    return {
      id: book.id,
      title: book.title ?? '',
      photos: book.gallery.length,
      importRunning,
    }
  })

/** The titles of the library `Polka`'s books on disk (a file mid-write is skipped). */
const titlesOnDisk = async (page: Page) =>
  (await storedBooks(page, 'Polka'))
    .map((text) => {
      try {
        return (JSON.parse(text) as { title?: string }).title ?? ''
      } catch {
        return null
      }
    })
    .filter((t): t is string => t !== null)
    .sort()

/** The journal's records (`<library>/<book>` → record), straight from IndexedDB. */
const journalRecords = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<{ key: string; book: string }[]>((resolve, reject) => {
        const open = indexedDB.open('photobooks-journal', 1)
        open.onupgradeneeded = () => {
          open.result.createObjectStore('edits')
        }
        open.onerror = () => {
          reject(open.error ?? new Error('open'))
        }
        open.onsuccess = () => {
          const db = open.result
          const store = db.transaction('edits', 'readonly').objectStore('edits')
          const keys = store.getAllKeys()
          const values = store.getAll()
          values.onsuccess = () => {
            db.close()
            // Records only (the journal's folder names live in the same store).
            resolve(
              (values.result as { book?: string }[])
                .map((v, i) => ({
                  key: keys.result[i] as string,
                  book: v.book ?? '',
                }))
                .filter((r) => r.key !== 'folders'),
            )
          }
        }
      }),
  )

/** The journal holds an edit with `title`. */
async function journaled(page: Page, title: string) {
  await expect
    .poll(
      async () =>
        (await journalRecords(page)).some((r) =>
          r.book.includes(`"title":${JSON.stringify(title)}`),
        ),
      { timeout: 10_000 },
    )
    .toBe(true)
}

/** The library `Polka` chosen, the folder `Trip` of `n` photos read into a new book (held before batch `holdFrom`
 *  if given); the editor open. */
async function bookFromFolder(page: Page, n: number, holdFrom?: number) {
  await prepare(page, ['Polka', 'Trip'])
  await page.goto('/')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await folder(page, 'Trip', photos(n))
  if (holdFrom !== undefined) {
    await page.evaluate((at) => {
      window.__pbHoldRead = (batch) => {
        if (batch < at) return undefined
        window.__pbHeldAt = batch
        return new Promise<void>(() => undefined)
      }
    }, holdFrom)
  }
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await editorOpen(page)
  if (holdFrom !== undefined) {
    await expect
      .poll(() => page.evaluate(() => window.__pbHeldAt), { timeout: 60_000 })
      .toBe(holdFrom)
    return
  }
  await expect
    .poll(
      async () => {
        const b = await bookState(page)
        return b.importRunning ? -1 : b.photos
      },
      { timeout: 60_000 },
    )
    .toBe(n)
  await expect(page.locator('.pk-making')).toHaveCount(0, { timeout: 30_000 })
}

/** The page's process killed: no unload, no pagehide, no last save. A new page of the same browser profile opens
 *  the app again, and the book `bookId` is opened. */
async function killAndReopen(
  page: Page,
  context: BrowserContext,
  bookId: string,
  pids?: readonly number[],
): Promise<Page> {
  // SIGKILL of the renderer process (CDP `Page.crash` leaves this context unable to open a page)
  const crashed = page.waitForEvent('crash')
  for (const id of pids ?? (await rendererPids(context)))
    process.kill(id, 'SIGKILL')
  await crashed
  return reopen(context, bookId)
}

/** The renderer processes of the browser (looked up before an edit, so the kill follows it at once). */
async function rendererPids(context: BrowserContext): Promise<number[]> {
  const browser = context.browser()
  if (browser === null) throw new Error('no browser')
  const cdp = await browser.newBrowserCDPSession()
  const { processInfo } = (await cdp.send('SystemInfo.getProcessInfo')) as {
    processInfo: { type: string; id: number }[]
  }
  await cdp.detach()
  const renderers = processInfo.filter((p) => p.type === 'renderer')
  expect(renderers.length).toBeGreaterThan(0)
  return renderers.map((p) => p.id)
}

/** A new page of the same browser profile opens the app, and the book `bookId` is opened from the shelf. */
async function reopen(
  context: BrowserContext,
  bookId: string,
  setUp?: (page: Page) => Promise<void>,
): Promise<Page> {
  const next = await context.newPage()
  await prepare(next, [])
  await setUp?.(next)
  // a new tab opens on the library's shelf (the open book is the tab's), and the book is opened from it
  await next.goto('/')
  await expect(next.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'library',
    { timeout: 20_000 },
  )
  const opened = await next.evaluate(
    async (id) =>
      (await window.__photobooksProject?.openBookFromLibrary(id))?.ok ?? false,
    bookId,
  )
  expect(opened).toBe(true)
  await editorOpen(next)
  return next
}

test('the process killed right after an edit in the middle of a read of 1,000 photos: the edit is there after reopening, and the read goes on', async ({
  page,
  context,
}) => {
  test.setTimeout(300_000)
  const n = 1000
  // 16 photos a batch: held after four batches, most of the folder not read
  await bookFromFolder(page, n, 4)
  const { id } = await bookState(page)

  // an edit while the folder is read reaches the disk within a few seconds
  await dispatch(page, { type: 'setTitle', title: 'Reaches the disk' })
  await expect
    .poll(() => titlesOnDisk(page), { timeout: 6_000 })
    .toEqual(['Reaches the disk'])

  // the disk held: the next edit is only in the journal when the process dies
  await page.evaluate(() => {
    window.__pbHoldDisk = true
  })
  await dispatch(page, { type: 'setTitle', title: 'Edited mid-read' })
  await journaled(page, 'Edited mid-read')
  expect(await titlesOnDisk(page)).toEqual(['Reaches the disk'])

  const next = await killAndReopen(page, context, id)
  await expect
    .poll(async () => (await bookState(next)).title)
    .toBe('Edited mid-read')
  expect((await bookState(next)).id).toBe(id)
  // the read goes on to the whole folder, and the disk gets the edit
  await expect
    .poll(
      async () => {
        const b = await bookState(next)
        return b.importRunning ? -1 : b.photos
      },
      { timeout: 180_000 },
    )
    .toBe(n)
  await expect
    .poll(() => titlesOnDisk(next), { timeout: 10_000 })
    .toEqual(['Edited mid-read'])
  await expect.poll(() => journalRecords(next)).toEqual([])
})

for (const after of [0, 50]) {
  test(`the process killed ${String(after)} ms after an edit, with no wait for the journal: the edit is there after reopening`, async ({
    page,
    context,
  }) => {
    test.setTimeout(150_000)
    await bookFromFolder(page, 6)
    const { id } = await bookState(page)
    await page.evaluate(() => {
      window.__pbHoldDisk = true
    })
    // the processes looked up first: the kill follows the edit at once
    const pids = await rendererPids(context)
    await dispatch(page, {
      type: 'setTitle',
      title: `Killed after ${String(after)} ms`,
    })
    // the wait in this process, not the page's: no round trip for 0 ms
    await new Promise((resolve) => {
      setTimeout(resolve, after)
    })
    const next = await killAndReopen(page, context, id, pids)
    await expect
      .poll(async () => (await bookState(next)).title, { timeout: 20_000 })
      .toBe(`Killed after ${String(after)} ms`)
    await expect
      .poll(() => titlesOnDisk(next), { timeout: 10_000 })
      .toEqual([`Killed after ${String(after)} ms`])
  })
}

test('another tab whose journal could not be read saved the book meanwhile: the disk copy wins, the edit is asked about', async ({
  page,
  context,
}) => {
  test.setTimeout(150_000)
  await bookFromFolder(page, 6)
  const { id } = await bookState(page)
  await page.evaluate(() => {
    window.__pbHoldDisk = true
  })
  await dispatch(page, { type: 'setTitle', title: 'Edited here' })
  await journaled(page, 'Edited here')
  // the first tab dies; a second tab, its journal database refused, opens the book and saves an edit of its own
  const other = await killAndReopen(page, context, id).then(async (tab) => {
    await tab.close()
    return reopen(context, id, async (p) => {
      await p.addInitScript(() => {
        const open: IDBFactory['open'] = Reflect.get(
          IDBFactory.prototype,
          'open',
        )
        IDBFactory.prototype.open = function (
          this: IDBFactory,
          name: string,
          version?: number,
        ) {
          if (name === 'photobooks-journal')
            throw new DOMException('refused', 'UnknownError')
          return open.call(this, name, version)
        }
      })
    })
  })
  await expect(
    other.getByRole('dialog', { name: 'Newer edits found in this browser' }),
  ).toHaveCount(0)
  await dispatch(other, { type: 'setTitle', title: 'Saved by the other tab' })
  await expect
    .poll(() => titlesOnDisk(other), { timeout: 10_000 })
    .toEqual(['Saved by the other tab'])
  await other.close()
  // a third tab with the journal: the disk moved on, so the record is asked about, the file untouched
  const third = await reopen(context, id)
  const dialog = third.getByRole('dialog', {
    name: 'Newer edits found in this browser',
  })
  await expect(dialog).toBeVisible({ timeout: 20_000 })
  expect((await bookState(third)).title).toBe('Saved by the other tab')
  expect(await titlesOnDisk(third)).toEqual(['Saved by the other tab'])
})

/** A book of 6 photos with the disk held after an edit `Edited here`; then another writer (another computer, the
 *  cloud's copy) changes its `book.json` to `Changed elsewhere`, and the process dies. */
async function movedOnAfterKill(page: Page, context: BrowserContext) {
  await bookFromFolder(page, 6)
  const { id } = await bookState(page)
  await page.evaluate(() => {
    window.__pbHoldDisk = true
  })
  await dispatch(page, { type: 'setTitle', title: 'Edited here' })
  await journaled(page, 'Edited here')
  await page.evaluate(async (bookId) => {
    const root = await navigator.storage.getDirectory()
    const dir = await (
      await (await root.getDirectoryHandle('Polka')).getDirectoryHandle('books')
    ).getDirectoryHandle(bookId)
    const handle = await dir.getFileHandle('book.json')
    const raw = JSON.parse(await (await handle.getFile()).text()) as {
      title?: string
    }
    raw.title = 'Changed elsewhere'
    const real = window.__pbRealCreateWritable
    if (real === undefined) throw new Error('no real createWritable')
    const writable = await real.call(handle)
    await writable.write(JSON.stringify(raw))
    await writable.close()
  }, id)
  const next = await killAndReopen(page, context, id)
  const dialog = next.getByRole('dialog', {
    name: 'Newer edits found in this browser',
  })
  await expect(dialog).toBeVisible({ timeout: 20_000 })
  // the question names the book as it is open (the disk's)
  await expect(dialog).toContainText('“Changed elsewhere” was changed')
  // the disk won: the open book is the one changed elsewhere, its file untouched
  expect((await bookState(next)).title).toBe('Changed elsewhere')
  expect(await titlesOnDisk(next)).toEqual(['Changed elsewhere'])
  return { next, dialog }
}

test('a book changed on disk meanwhile: Keep as a copy makes a second book with the edit, the disk copy untouched', async ({
  page,
  context,
}) => {
  test.setTimeout(150_000)
  const { next, dialog } = await movedOnAfterKill(page, context)
  await dialog.getByRole('button', { name: 'Keep as a copy' }).click()
  await expect(dialog).toHaveCount(0)
  await expect
    .poll(async () => (await titlesOnDisk(next)).length, { timeout: 10_000 })
    .toBe(2)
  const titles = await titlesOnDisk(next)
  expect(titles).toContain('Changed elsewhere')
  expect(titles.some((t) => t.startsWith('Edited here'))).toBe(true)
  expect((await bookState(next)).title).toBe('Changed elsewhere')
  await expect.poll(() => journalRecords(next)).toEqual([])
})

test('a book changed on disk meanwhile: the focus is on Keep; Esc only closes, the edit is asked about at the next open', async ({
  page,
  context,
}) => {
  test.setTimeout(150_000)
  const { next, dialog } = await movedOnAfterKill(page, context)
  await expect(
    dialog.getByRole('button', { name: 'Keep as a copy' }),
  ).toBeFocused()
  await next.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect.poll(async () => (await journalRecords(next)).length).toBe(1)
  const { id } = await bookState(next)
  await next.close()
  const again = await reopen(context, id)
  await expect(
    again.getByRole('dialog', { name: 'Newer edits found in this browser' }),
  ).toBeVisible({ timeout: 20_000 })
  expect(await titlesOnDisk(again)).toEqual(['Changed elsewhere'])
})

test('the library folder picked again under another name after a crash: the book opens as on disk, the edit is asked about, never applied', async ({
  page,
  context,
}) => {
  test.setTimeout(150_000)
  await bookFromFolder(page, 6)
  const { id, title } = await bookState(page)
  await page.evaluate(() => {
    window.__pbHoldDisk = true
  })
  await dispatch(page, { type: 'setTitle', title: 'Edited here' })
  await journaled(page, 'Edited here')
  const crashed = page.waitForEvent('crash')
  for (const pid of await rendererPids(context)) process.kill(pid, 'SIGKILL')
  await crashed

  const next = await context.newPage()
  await prepare(next, ['Polka copy'])
  await next.goto('/')
  await expect(next.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'library',
    { timeout: 20_000 },
  )
  // the same library under another name (a new drive letter, a copy): a folder of its own for the journal
  await next.evaluate(async () => {
    const root = await navigator.storage.getDirectory()
    const copy = async (
      from: FileSystemDirectoryHandle,
      to: FileSystemDirectoryHandle,
    ): Promise<void> => {
      for await (const [name, entry] of from.entries()) {
        if (entry instanceof FileSystemDirectoryHandle) {
          await copy(entry, await to.getDirectoryHandle(name, { create: true }))
          continue
        }
        const file = await entry.getFile()
        const out = await to.getFileHandle(name, { create: true })
        const writable = await out.createWritable()
        await writable.write(await file.arrayBuffer())
        await writable.close()
      }
    }
    await copy(
      await root.getDirectoryHandle('Polka'),
      await root.getDirectoryHandle('Polka copy', { create: true }),
    )
  })
  const picked = await next.evaluate(
    async () =>
      (await window.__photobooksProject?.chooseLibraryFolder())?.ok ?? false,
  )
  expect(picked).toBe(true)
  const opened = await next.evaluate(
    async (bookId) =>
      (await window.__photobooksProject?.openBookFromLibrary(bookId))?.ok ??
      false,
    id,
  )
  expect(opened).toBe(true)
  await editorOpen(next)
  await expect(
    next.getByRole('dialog', { name: 'Newer edits found in this browser' }),
  ).toBeVisible({ timeout: 20_000 })
  expect((await bookState(next)).title).toBe(title)
  expect(await titlesOnDisk(next)).toEqual([title])
})

test('a book changed on disk meanwhile: Discard drops the edit, the disk copy untouched', async ({
  page,
  context,
}) => {
  test.setTimeout(150_000)
  const { next, dialog } = await movedOnAfterKill(page, context)
  await dialog.getByRole('button', { name: 'Discard' }).click()
  await expect(dialog).toHaveCount(0)
  await expect.poll(() => journalRecords(next)).toEqual([])
  expect(await titlesOnDisk(next)).toEqual(['Changed elsewhere'])
  expect((await bookState(next)).title).toBe('Changed elsewhere')
})

/** The journal's folder names (ids), straight from IndexedDB. */
const folderNames = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string[]>((resolve, reject) => {
        const open = indexedDB.open('photobooks-journal', 1)
        open.onerror = () => {
          reject(open.error ?? new Error('open'))
        }
        open.onsuccess = () => {
          const db = open.result
          const read = db
            .transaction('edits', 'readonly')
            .objectStore('edits')
            .get('folders')
          read.onsuccess = () => {
            db.close()
            const list = (read.result ?? []) as { id: string }[]
            resolve(list.map((f) => f.id))
          }
        }
      }),
  )

test('a book removed in one tab, a second tab open on a book of another library folder: that folder keeps its name, its crash edit comes back with no question', async ({
  page,
  context,
}) => {
  test.setTimeout(150_000)
  await prepare(page, ['Polka'])
  await page.goto('/')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  const create = (tab: Page, title: string) =>
    tab.evaluate(async (t) => {
      const made = (await window.__photobooksProject?.createBookInLibrary(
        t,
      )) as { ok: boolean; value?: { id: string } } | undefined
      return made?.value?.id ?? null
    }, title)
  const gone = await create(page, 'To remove')
  expect(gone).not.toBeNull()

  // the second tab: another library folder, a book of its own open, no record yet
  const other = await context.newPage()
  await prepare(other, ['Polka two'])
  await other.goto('/')
  await expect(other.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'library',
    { timeout: 20_000 },
  )
  expect(
    await other.evaluate(async () => {
      const chosen = await window.__photobooksProject?.chooseLibraryFolder()
      return chosen?.ok === true ? 'ok' : JSON.stringify(chosen)
    }),
  ).toBe('ok')
  const id = await create(other, 'Second tab')
  expect(id).not.toBeNull()
  expect(
    await other.evaluate(
      async (bookId) =>
        (await window.__photobooksProject?.openBookFromLibrary(bookId))?.ok ??
        false,
      id ?? '',
    ),
  ).toBe(true)
  await editorOpen(other)
  await expect.poll(() => folderNames(other)).toHaveLength(2)

  // the first tab removes its book: the folder open in the second tab keeps its name
  expect(
    await page.evaluate(async (bookId) => {
      // Exposed by the app (`projectSession.ts`), not in the spec's window type.
      const api = window.__photobooksProject as unknown as {
        deleteBookInLibrary: (id: string) => Promise<{ ok: boolean }>
      }
      return (await api.deleteBookInLibrary(bookId)).ok
    }, gone ?? ''),
  ).toBe(true)
  expect(await folderNames(page)).toHaveLength(2)

  // the second tab edits, the disk lags, the browser dies: the edit comes back, nothing asked
  await other.evaluate(() => {
    window.__pbHoldDisk = true
  })
  await dispatch(other, { type: 'setTitle', title: 'Edited in tab two' })
  await journaled(other, 'Edited in tab two')
  const next = await killAndReopen(other, context, id ?? '')
  await expect
    .poll(async () => (await bookState(next)).title, { timeout: 20_000 })
    .toBe('Edited in tab two')
  await expect(
    next.getByRole('dialog', { name: 'Newer edits found in this browser' }),
  ).toHaveCount(0)
})
