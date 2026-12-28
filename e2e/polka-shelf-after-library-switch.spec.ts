import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { openShelfBook, openTestLibrary } from './fixtures/testLibrary'

// Bug shelf-after-library-switch: the library folder changed away (Settings → Library → Change folder…) and
// back to the first one, Books shows that library's shelf at once, not the first-run page. The library is the
// test library `one` (scripts/test-library.mjs): one finished book.

declare global {
  interface Window {
    __pickerCalls?: number
    __polkaSettings?: {
      open: (section: string | undefined, back: 'book' | 'books') => void
      holdReads: () => () => void
    }
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'

test.use({ viewport: { width: 1440, height: 900 } })

/** The folder dialog double from now on: each call takes the next OPFS folder by name. */
async function stubPicker(page: Page, answers: string[]) {
  await page.evaluate((given) => {
    window.__pickerCalls = 0
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      writable: true,
      value: async () => {
        const answer = given[window.__pickerCalls ?? 0]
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

const settings = (page: Page) => page.locator('.po-settings')

async function changeFolder(page: Page, to: string) {
  await settings(page).getByRole('button', { name: 'Change folder…' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Choose a folder…' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(settings(page).locator('.pk-set-folder-word')).toHaveText(to)
}

test('the library changed away and back, Books shows its shelf at once', async ({
  page,
}) => {
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  const { manifest } = await openTestLibrary(page, 'one')
  const title = manifest.books[0]?.title ?? ''
  await openShelfBook(page, title)
  await expect(page.locator('header.pk-topbar')).toBeVisible()
  await stubPicker(page, ['Other library', manifest.folder])

  await page.evaluate(() => {
    window.__polkaSettings?.open(undefined, 'book')
  })
  await expect(settings(page)).toBeVisible()
  await changeFolder(page, 'Other library')
  await changeFolder(page, manifest.folder)
  await expect(settings(page).locator('.pk-set-value').first()).toHaveText('1')

  const back = settings(page).locator('.pk-set-bar .pk-back')
  await expect(back).toHaveText('Books')
  await back.click()
  await expect(settings(page)).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Your books' })).toBeVisible()
  const open = page.getByRole('button', { name: `Open ${title}`, exact: true })
  await expect(open).toBeVisible()
  await expect(page.getByText('Give it a folder of photos')).toHaveCount(0)
  // painted on top: the topmost element at the tile's centre is its own
  await expect
    .poll(() =>
      open.evaluate((el) => {
        const r = el.getBoundingClientRect()
        const top = document.elementFromPoint(
          r.left + r.width / 2,
          r.top + r.height / 2,
        )
        return top !== null && (el === top || el.contains(top))
      }),
    )
    .toBe(true)
})
