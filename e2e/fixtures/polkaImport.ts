import { expect, type Page } from '@playwright/test'

// Photo import on Polka (e2e-import-polka): books made from OPFS photo folders behind the folder dialog's
// double, as `polka-tray.spec.ts` and `polka-missing-files.spec.ts` do. An OPFS handle survives the IDB
// structured clone, so a reload restores the folder.

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'

/** The demo book's photo host is cut off for `page` (a book made here never reaches it). */
export const offSampleHost = (page: Page) =>
  page.route(`${SAMPLE_HOST}**`, (route) => route.abort())

/** A file of an OPFS folder: its path inside the folder (`trip/a.jpg` makes `trip`) and its bytes. */
export type FolderFile = readonly [path: string, bytes: readonly number[]]

/** The folder dialog's double: each call answers the next OPFS folder of `answers` (`abort`: closed). */
export async function stubPicker(page: Page, answers: string[]) {
  await page.addInitScript((given) => {
    window.__pickerCalls = 0
    window.__pickerAnswers = given
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      value: async () => {
        const answer = window.__pickerAnswers?.[window.__pickerCalls ?? 0]
        window.__pickerCalls = (window.__pickerCalls ?? 0) + 1
        if (answer === undefined || answer === 'abort') {
          throw new DOMException('closed', 'AbortError')
        }
        const root = await navigator.storage.getDirectory()
        return root.getDirectoryHandle(answer, { create: true })
      },
    })
  }, answers)
}

/** The next folder dialogs answer `answers` (a reload starts the double's list again). */
export const answerNext = (page: Page, answers: string[]) =>
  page.evaluate((given) => {
    window.__pickerCalls = 0
    window.__pickerAnswers = given
  }, answers)

/** The OPFS folder `name` holds `files` too. */
export async function folder(
  page: Page,
  name: string,
  files: readonly FolderFile[],
) {
  await page.evaluate(
    async ({ name, files }) => {
      const root = await navigator.storage.getDirectory()
      const dir = await root.getDirectoryHandle(name, { create: true })
      for (const [path, bytes] of files) {
        const parts = path.split('/')
        const file = parts.pop() ?? path
        let parent = dir
        for (const part of parts) {
          parent = await parent.getDirectoryHandle(part, { create: true })
        }
        const handle = await parent.getFileHandle(file, { create: true })
        const writable = await handle.createWritable()
        await writable.write(new Uint8Array(bytes))
        await writable.close()
      }
    },
    { name, files: files.map(([p, b]) => [p, [...b]] as const) },
  )
}

interface Api {
  getBookStoreSnapshot: () => {
    book: {
      id: string
      gallery: string[]
      assets: Record<string, { relativePath?: string }>
      spreads: { id: string; frames: { id: string; assetId?: string }[] }[]
    }
    importRunning: boolean
  }
}

/** The open book: its id, gallery, spreads, each asset's file name, and whether an import runs. */
export const bookOf = (page: Page) =>
  page.evaluate(() => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    const { book, importRunning } = a.getBookStoreSnapshot()
    const names: Record<string, string> = {}
    for (const [id, asset] of Object.entries(book.assets)) {
      names[id] = asset.relativePath?.split('/').pop() ?? id
    }
    return {
      id: book.id,
      gallery: book.gallery,
      spreads: book.spreads,
      names,
      importRunning,
    }
  })

/** The asset ids placed in a spread frame, in the book's order. */
export async function placedIds(page: Page) {
  const { spreads } = await bookOf(page)
  return spreads.flatMap((s) =>
    s.frames.flatMap((f) => (f.assetId === undefined ? [] : [f.assetId])),
  )
}

export const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')
export const tiles = (page: Page) =>
  tray(page).locator('.pk-tray-strip [data-photo]')
export const tile = (page: Page, id: string) =>
  tray(page).locator(`.pk-tray-strip [data-photo="${id}"]`)
/** The tray's `N missing` link. */
export const missingLink = (page: Page) =>
  tray(page).getByRole('button', { name: /missing$/ })
/** The tray's `N not added` link. */
export const leftOutLink = (page: Page) =>
  tray(page).getByRole('button', { name: /not added$/ })

/** The editor stands with its tray, no import runs and the making's show is over. */
export async function settled(page: Page) {
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
    { timeout: 30_000 },
  )
  await expect(tray(page)).toBeVisible({ timeout: 30_000 })
  await expect
    .poll(async () => (await bookOf(page)).importRunning, { timeout: 30_000 })
    .toBe(false)
  await expect(page.locator('.pk-making')).toHaveCount(0, { timeout: 30_000 })
  await page.evaluate(() => document.fonts.ready)
}

/** `/` (plus `query`, its `&` first), the library `Polka`, then a book made from the OPFS folder `Trip` holding `files`. `more`: the
 *  folder dialog's later answers. The editor is not awaited (`settled`): a caller may watch the import. */
export async function startBook(
  page: Page,
  files: readonly FolderFile[],
  more: string[] = [],
  query = '',
) {
  await stubPicker(page, ['Polka', 'Trip', ...more])
  await offSampleHost(page)
  await page.goto(`/${query.replace(/^&/, '?')}`)
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await folder(page, 'Trip', files)
}

/** `startBook`, then `Choose a photo folder…`, the editor settled. `query`: more of the URL (`&perf=1`). */
export async function makeBook(
  page: Page,
  files: readonly FolderFile[],
  more: string[] = [],
  query = '',
) {
  await startBook(page, files, more, query)
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await settled(page)
}

/** The book saved (nothing waits to be written), then the page loaded again on it. */
export async function saveAndReload(page: Page) {
  await page.keyboard.press('Control+s')
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const s = window.__photobooksProject?.getSnapshot() as
            { savePhase: string; dirty: boolean } | undefined
          return s?.savePhase === 'idle' && !s.dirty
        }),
      { timeout: 30_000 },
    )
    .toBe(true)
  await page.reload()
  await settled(page)
}

/** Each tile's thumb decoded (an `img` with pixels), by file name, sorted. */
export async function decodedTiles(page: Page) {
  const { names } = await bookOf(page)
  const rows = await tiles(page).evaluateAll((els) =>
    els.map((el) => {
      const img = el.querySelector('img')
      return {
        id: el.getAttribute('data-photo') ?? '',
        decoded: img !== null && img.complete && img.naturalWidth > 0,
      }
    }),
  )
  return {
    names: rows.map((r) => names[r.id] ?? r.id).sort(),
    gray: rows.filter((r) => !r.decoded).length,
  }
}
