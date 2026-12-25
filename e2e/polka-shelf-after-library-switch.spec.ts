import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Bug shelf-after-library-switch: the library folder changed away (Settings → Library → Change folder…) and
// back to the first one, Books shows that library's shelf at once, not the first-run page.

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

/** The folder dialog double: each call takes the next OPFS folder by name. */
async function stubPicker(page: Page, answers: string[]) {
  await page.addInitScript((given) => {
    window.__pickerCalls = 0
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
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
  await stubPicker(page, ['My books', 'Other library', 'My books'])
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/?ui=polka')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in My books' }),
  ).toBeVisible()
  await page.evaluate(async () => {
    const api = window.__photobooksProject
    if (!api) throw new Error('no test api')
    const made = await api.createBookInLibrary('Trip')
    if (!made.ok) throw new Error(made.code)
  })
  await expect(page.locator('header.pk-topbar')).toBeVisible()

  await page.evaluate(() => {
    window.__polkaSettings?.open(undefined, 'book')
  })
  await expect(settings(page)).toBeVisible()
  await changeFolder(page, 'Other library')
  await changeFolder(page, 'My books')
  await expect(settings(page).locator('.pk-set-value').first()).toHaveText('1')

  const back = settings(page).locator('.pk-set-bar .pk-back')
  await expect(back).toHaveText('Books')
  await back.click()
  await expect(settings(page)).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Your books' })).toBeVisible()
  const open = page.getByRole('button', { name: 'Open Trip', exact: true })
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
