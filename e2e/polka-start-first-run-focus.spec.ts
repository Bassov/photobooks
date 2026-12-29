import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Start's first run by keyboard alone (tester T-80, Designer Spec rd-prod-w1
// §5, the kit's `moved` rule): a choice that replaces a step hands the focus
// to the next yellow button once it can be pressed; a plain load focuses
// nothing; a folder dialog closed without a choice leaves the focus put.

declare global {
  interface Window {
    __pickerCalls?: number
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'

test.use({ viewport: { width: 1440, height: 900 } })

/** The folder dialog double: each call takes the next answer, an OPFS folder
 *  by name or `abort` (closed without a choice). */
async function stubPicker(page: Page, answers: string[]) {
  await page.addInitScript((given) => {
    window.__pickerCalls = 0
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      value: async () => {
        const answer = given[window.__pickerCalls ?? 0]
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

async function openProduct(page: Page) {
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

/** The focused element's words, `body` when nothing has the focus. */
const focused = (page: Page) =>
  page.evaluate(() => {
    const active = document.activeElement
    return active === null || active === document.body
      ? 'body'
      : active.textContent.replace(/\s+/g, ' ').trim()
  })

/** Tab from the top of the page until `target` has the focus. */
async function tabTo(page: Page, target: Locator) {
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab')
    if (await target.evaluate((el) => el === document.activeElement)) {
      return
    }
  }
  throw new Error('Tab never reached the button')
}

const libraryButton = (page: Page) =>
  page.getByRole('button', { name: 'Choose the library folder…' })
const photoButton = (page: Page) =>
  page.getByRole('button', { name: 'Choose a photo folder…' })

test.describe('Start: the first run by keyboard (T-80)', () => {
  test('a plain load focuses no button', async ({ page }) => {
    await openProduct(page)
    await expect(libraryButton(page)).toBeVisible()

    expect(await focused(page)).toBe('body')
  })

  test('the library chosen by Enter: the focus is on "Choose a photo folder…" with its ring', async ({
    page,
  }) => {
    await stubPicker(page, ['Polka'])
    await openProduct(page)

    await tabTo(page, libraryButton(page))
    await page.keyboard.press('Enter')
    await expect(
      page.getByRole('heading', { name: 'Books are kept in Polka' }),
    ).toBeVisible()
    await expect(photoButton(page)).toBeEnabled()

    await expect.poll(() => focused(page)).toBe('Choose a photo folder…')
    await expect(photoButton(page)).toBeFocused()
    // the keyboard's ring is drawn on the second step's button
    expect(
      await photoButton(page).evaluate((el) => el.matches(':focus-visible')),
    ).toBe(true)

    // Enter again asks for the photos: the folder dialog opens a second time
    await page.keyboard.press('Enter')
    await expect.poll(() => page.evaluate(() => window.__pickerCalls)).toBe(2)
  })

  test('a library that already has books opens on its shelf with no focus taken', async ({
    page,
  }) => {
    await stubPicker(page, ['Polka'])
    await openProduct(page)
    await libraryButton(page).click()
    await expect(photoButton(page)).toBeVisible()
    await page.evaluate(async () => {
      const api = window.__photobooksProject
      if (!api) throw new Error('no test api')
      const made = await api.createBookInLibrary('Trip', {
        trim: { widthMm: 200, heightMm: 200 },
      })
      if (!made.ok) throw new Error(made.code)
      await api.leaveEditorForLibrary()
    })
    await expect(
      page.getByRole('heading', { name: 'Your books' }),
    ).toBeVisible()

    await page.reload()
    await expect(
      page.getByRole('heading', { name: 'Your books' }),
    ).toBeVisible()
    await expect(page.getByRole('list', { name: 'Your books' })).toBeVisible()

    expect(await focused(page)).toBe('body')
  })

  test('the folder dialog closed without a choice leaves the focus on the first button', async ({
    page,
  }) => {
    await stubPicker(page, ['abort'])
    await openProduct(page)

    await tabTo(page, libraryButton(page))
    await page.keyboard.press('Enter')
    await expect.poll(() => page.evaluate(() => window.__pickerCalls)).toBe(1)
    await expect(libraryButton(page)).toBeEnabled()

    await expect(libraryButton(page)).toBeFocused()
  })
})
