import { expect, test } from './fixtures/coverage'
import {
  bookOf,
  missingLink,
  settled,
  startBook,
  type FolderFile,
} from './fixtures/polkaImport'
import { standInPng } from './fixtures/samplePhotos'

// import-relink-stall on Polka (e2e-import-polka): a book made from a folder whose binding cannot be saved (the
// photo-root IDB writes throw, as Chrome does for a handle it cannot clone, or full storage) still lands every
// photo; the table's status line says the folder must be added again after a reload; nothing reads as missing.

declare global {
  interface Window {
    __pbFailRootPersist?: boolean
    __pbMissingSeen?: boolean
    __pbStatusesSeen?: string[]
  }
}

test.use({ viewport: { width: 1440, height: 900 } })

const COUNT = 21
const NOT_KEPT =
  'Photos added; the folder will need to be added again after reload'

test('a folder import lands every photo when the folder binding cannot be saved', async ({
  page,
}) => {
  test.setTimeout(120_000)
  const png = [...standInPng(600, 400, '#2e86c1')]
  const files: FolderFile[] = Array.from(
    { length: COUNT },
    (_, i) => [`photo-${String(i + 1).padStart(2, '0')}.png`, png] as const,
  )
  const pageErrors: string[] = []
  page.on('pageerror', (error) => {
    pageErrors.push(error.message)
  })
  await page.addInitScript(() => {
    const realPut = Reflect.get(IDBObjectStore.prototype, 'put') as (
      this: IDBObjectStore,
      ...args: Parameters<IDBObjectStore['put']>
    ) => IDBRequest<IDBValidKey>
    IDBObjectStore.prototype.put = function put(
      this: IDBObjectStore,
      ...args: Parameters<IDBObjectStore['put']>
    ): IDBRequest<IDBValidKey> {
      const rootStore =
        this.name === 'book-photo-roots' || this.name === 'source-root-handles'
      if (window.__pbFailRootPersist === true && rootStore) {
        throw new DOMException('could not be cloned', 'DataCloneError')
      }
      return realPut.apply(this, args)
    }
  })
  await startBook(page, files)
  await page.evaluate(() => {
    window.__pbFailRootPersist = true
    window.__pbMissingSeen = false
    window.__pbStatusesSeen = []
    const seen = (): void => {
      if (
        document.querySelector(
          '[role="dialog"][aria-label="Missing files"]',
        ) !== null ||
        document.querySelector('.pk-missrev') !== null
      ) {
        window.__pbMissingSeen = true
      }
      // the line fades when autosave replaces it: keep every sentence it said
      const status = document
        .querySelector('.pk-table-status')
        ?.textContent.trim()
      if (status && window.__pbStatusesSeen?.at(-1) !== status) {
        window.__pbStatusesSeen?.push(status)
      }
    }
    new MutationObserver(seen).observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    })
  })

  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await settled(page)
  await expect
    .poll(async () => (await bookOf(page)).gallery.length, { timeout: 30_000 })
    .toBe(COUNT)
  await expect
    .poll(() => page.evaluate(() => window.__pbStatusesSeen ?? []))
    .toContain(NOT_KEPT)
  expect((await bookOf(page)).gallery).toHaveLength(COUNT)
  // every photo has its session file: none stands as a placeholder
  const missing = await page.evaluate(() => {
    const api = (
      window as unknown as {
        __photobooksRelink?: {
          detectMissingAssets: (o: { openDialog: boolean }) => {
            missing: number
          }
        }
      }
    ).__photobooksRelink
    return api?.detectMissingAssets({ openDialog: false }).missing
  })
  expect(missing).toBe(0)
  await expect(missingLink(page)).toHaveCount(0)
  expect(await page.evaluate(() => window.__pbMissingSeen)).toBe(false)
  expect(pageErrors).toEqual([])
})
