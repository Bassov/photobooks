import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { readExport } from './fixtures/printJob'
import { standInPng } from './fixtures/samplePhotos'

// missing-file-at-finish: a photo's file deleted from disk while the book is open. The session still holds the
// File it read when the book was made; its bytes are gone, so every read of it throws `NotFoundError`. Finish
// keeps every check row and names the missing photo and its page (`Show` opens the missing files' review), and
// Save PDF still writes the PDF, the missing photo an empty frame. A book made from the OPFS photo folder `Trip`
// behind the folder dialog's double (as `polka-missing-files.spec.ts`); the file goes by `removeEntry`.

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
const LIBRARY = 'Polka'

test.use({ viewport: { width: 1440, height: 900 } })

type FileSpec = readonly [name: string, bytes: number[]]

const GROUNDS = ['#c0392b', '#2e86c1', '#28b463', '#d4ac0d', '#8e44ad']
const PHOTOS: FileSpec[] = GROUNDS.map(
  (ground, i) =>
    [`p${String(i + 1)}.png`, [...standInPng(1200, 800, ground)]] as const,
)

interface Api {
  getBookStoreSnapshot: () => {
    book: {
      assets: Record<string, { relativePath?: string }>
      spreads: { frames: { assetId?: string }[] }[]
    }
    importRunning: boolean
  }
}

/** The folder dialog's double: each call answers the next OPFS folder of `answers`. */
async function stubPicker(page: Page, answers: string[]) {
  await page.addInitScript((given) => {
    window.__pickerCalls = 0
    window.__pickerAnswers = given
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      value: async () => {
        const answer = window.__pickerAnswers?.[window.__pickerCalls ?? 0]
        window.__pickerCalls = (window.__pickerCalls ?? 0) + 1
        if (answer === undefined) {
          throw new DOMException('closed', 'AbortError')
        }
        const root = await navigator.storage.getDirectory()
        return root.getDirectoryHandle(answer, { create: true })
      },
    })
  }, answers)
}

async function folder(page: Page, name: string, files: readonly FileSpec[]) {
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
    { name, files },
  )
}

/** The file `name` of OPFS folder `from` deleted, as outside the app. */
const remove = (page: Page, from: string, name: string) =>
  page.evaluate(
    async ({ from, name }) => {
      const root = await navigator.storage.getDirectory()
      const dir = await root.getDirectoryHandle(from)
      await dir.removeEntry(name)
    },
    { from, name },
  )

const importRunning = (page: Page) =>
  page.evaluate(() => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    return a.getBookStoreSnapshot().importRunning
  })

/** The page (1-based, 2 a spread) of each placed photo's file, in the book's order. */
const placedFiles = (page: Page) =>
  page.evaluate(() => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    const { book } = a.getBookStoreSnapshot()
    return book.spreads.flatMap((spread, index) =>
      spread.frames.flatMap((frame) =>
        frame.assetId === undefined
          ? []
          : [
              {
                index,
                name:
                  book.assets[frame.assetId]?.relativePath?.split('/').pop() ??
                  '',
              },
            ],
      ),
    )
  })

/** `?ui=polka`, the library `Polka`, a book from the OPFS folder `Trip` holding `PHOTOS`. */
async function makeBook(page: Page) {
  await stubPicker(page, [LIBRARY, 'Trip'])
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/?ui=polka')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: `Books are kept in ${LIBRARY}` }),
  ).toBeVisible()
  await folder(page, 'Trip', PHOTOS)
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
    { timeout: 30_000 },
  )
  await expect.poll(() => importRunning(page), { timeout: 30_000 }).toBe(false)
  // `importRunning` is false before the making's read starts too: the closing toast says the book is filled.
  await expect(page.locator('.pk-toast:not([data-exiting])')).toContainText(
    `${String(PHOTOS.length)} photos from Trip`,
    { timeout: 30_000 },
  )
}

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
const pdf = (page: Page) => sheet(page).locator('.pk-out').nth(0)
const checkRows = (page: Page) =>
  pdf(page).getByRole('list', { name: 'Check' }).locator('li')
const files = (page: Page) =>
  pdf(page).getByRole('list', { name: 'Files' }).locator('li')

/** What stands at the centre of `el`'s box is inside it (the row is painted, not covered). */
const onTop = (page: Page, text: string) =>
  checkRows(page)
    .filter({ hasText: text })
    .evaluate((el) => {
      const r = el.getBoundingClientRect()
      const hit = document.elementFromPoint(
        r.x + r.width / 2,
        r.y + r.height / 2,
      )
      return r.width > 0 && r.height > 0 && hit !== null && el.contains(hit)
    })

/** Each check row's words, without its `A print shop may refuse:` / `Note:` lead, its pages and `Show`. */
const rowTexts = (page: Page) =>
  checkRows(page).locator('.pk-finish-check-t').allTextContents()

/** A row's page words for spread `index` > 0: either of its two pages. */
const spreadPage = (index: number) =>
  new RegExp(`^page (${String(index * 2)}|${String(index * 2 + 1)})$`)

/** `value`, or a failed run naming `what`. */
function need<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`)
  return value
}

/** The PDF card's check rows once the check has ended. */
async function openFinish(page: Page) {
  await page
    .locator('.pk-topbar')
    .getByRole('button', { name: 'Finish' })
    .click()
  await expect(sheet(page)).toBeVisible()
  await expect(pdf(page).locator('[data-kind="checking"]')).toHaveCount(0, {
    timeout: 30_000,
  })
}

test('a photo file deleted from disk: Finish names it and its page, Show opens the review, Save PDF writes the PDF', async ({
  page,
}) => {
  await makeBook(page)
  await openFinish(page)
  const before = await rowTexts(page)
  expect(before).toContainEqual(
    expect.stringMatching(/^Generic prints 20 pages or more\./),
  )
  expect(before.join('\n')).not.toMatch(/missing/)
  await page.keyboard.press('Escape')
  await expect(sheet(page)).toBeHidden()

  // the last placed photo: on a page past the first spread
  const gone = need((await placedFiles(page)).at(-1), 'placed photo')
  expect(gone.index).toBeGreaterThan(0)
  await remove(page, 'Trip', gone.name)

  await openFinish(page)
  const missing = checkRows(page).filter({
    hasText: '1 photo is missing and prints as an empty frame',
  })
  await expect(missing).toHaveCount(1)
  await expect(missing.locator('.pk-finish-check-pages')).toHaveText(
    spreadPage(gone.index),
  )
  // every row the check gave before still stands (the page count, the cover note), the missing photo's added
  const after = await rowTexts(page)
  expect(after).toEqual(
    expect.arrayContaining([
      ...before,
      '1 photo is missing and prints as an empty frame',
    ]),
  )
  expect(after).toHaveLength(before.length + 1)
  expect(await onTop(page, '1 photo is missing')).toBe(true)

  // `Show` on the row opens the missing files' review: the file is named there, with Find / Replace
  await missing.getByRole('link', { name: /^Show/ }).click()
  const review = page.getByRole('dialog', { name: 'Missing files' })
  await expect(review).toBeVisible()
  await expect(review).toContainText(gone.name)
  await page.keyboard.press('Escape')
  await expect(review).toBeHidden()

  // Save PDF still writes the PDF, the missing photo's frame empty
  await openFinish(page)
  await pdf(page).getByRole('button', { name: 'Save PDF' }).click()
  await expect(pdf(page).getByRole('status')).toHaveText('The PDF is ready', {
    timeout: 60_000,
  })
  const [name] = await files(page).locator('code').allTextContents()
  expect((await readExport(page, LIBRARY, need(name, 'file')))?.head).toBe(
    '%PDF-',
  )
})
