import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { SAMPLE_ORIGIN, standInFor } from './fixtures/samplePhotos'

// M341 (item design-r122-settings-toasts, Designer parity rd-prod-w7 p3): Settings opened while a toast of the screen
// under it stands closes that toast at once (the kit: gone within 250 ms), so neither its words nor its `Undo` are
// drawn or reachable over Settings, and it does not come back after the return. The two the Designer found: the
// whole book's `Spread deleted. …` + `Undo`, and the making's closing `91 photos from Thailand, summer 2026`.

test.use({ viewport: { width: 1440, height: 900 } })

interface Api {
  getSnapshot: () => {
    restorePending: boolean
    actionBusy: boolean
    bookId: string | null
  }
}
interface TestWindow {
  __polkaFrame?: unknown
  __polkaSettings?: {
    open: (section: string | undefined, back: 'book' | 'books') => void
    close: () => void
  }
}

/** The test library's pages 2–3 hold no photos: the toast's words stop there (then `Undo`). */
const DELETED = 'Spread deleted.'
const MADE = '91 photos from Thailand, summer 2026'

const settings = (page: Page) => page.locator('.po-settings')
const back = (page: Page) => settings(page).locator('.pk-set-bar .pk-back')
const editorMore = (page: Page) =>
  page.locator('header.pk-topbar').getByRole('button', { name: 'More' })
const toasts = (page: Page) => page.locator('.pk-toast')
const spreadCells = (page: Page) =>
  page.locator('.pk-fp-grid > .pk-fp-cell[data-kind="spread"]')

interface Box {
  x: number
  y: number
  width: number
  height: number
}

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox()
  if (box === null) throw new Error('no box')
  return box
}

/** What paints at the box's middle and its four inner corners: per point, is a toast in the hit stack (pointer-events
 *  forced on, so a leaving toast counts too), and is the topmost hit Settings'. */
const paintAt = (page: Page, box: Box) =>
  page.evaluate((b) => {
    const css = document.head.appendChild(document.createElement('style'))
    css.textContent = '* { pointer-events: auto !important }'
    const points = [
      [b.x + b.width / 2, b.y + b.height / 2],
      [b.x + 2, b.y + 2],
      [b.x + b.width - 2, b.y + 2],
      [b.x + 2, b.y + b.height - 2],
      [b.x + b.width - 2, b.y + b.height - 2],
    ] as const
    const seen = points.map(([x, y]) => {
      const hits = document.elementsFromPoint(x, y)
      return {
        toast: hits.some((h) => h.closest('.pk-toast') !== null),
        settings: hits[0]?.closest('.po-settings') != null,
      }
    })
    css.remove()
    return seen
  }, box)

/** Over the box the window paints Settings and no toast. Read once, as soon as Settings stands: stricter than the
 *  kit's 250 ms (a poll's first page round trip can take longer than that under load). */
async function settingsOnlyAt(page: Page, box: Box) {
  expect(await paintAt(page, box)).toEqual(
    Array(5).fill({ toast: false, settings: true }),
  )
}

/** The book's "…" › `Settings`. */
async function openSettings(page: Page) {
  await editorMore(page).click()
  await page.getByRole('menuitem', { name: /^Settings/ }).click()
  await expect(settings(page)).toBeVisible()
}

/** Once a toast saying `words` stands, Settings opens through the seam in the same task; returns the toast's box. The
 *  toast stands 4 s: a box read in a later round trip races its clock under load. */
async function openSettingsOnToast(page: Page, words: string): Promise<Box> {
  const seen = await page.waitForFunction(
    (text) => {
      const toast = [...document.querySelectorAll('.pk-toast')].find(
        (t) => t.textContent.includes(text) && !t.hasAttribute('data-exiting'),
      )
      if (toast === undefined) return null
      const r = toast.getBoundingClientRect()
      ;(window as unknown as TestWindow).__polkaSettings?.open(
        undefined,
        'book',
      )
      return { x: r.x, y: r.y, width: r.width, height: r.height }
    },
    words,
    { timeout: 60_000, polling: 'raf' },
  )
  const box = await seen.jsonValue()
  if (box === null) throw new Error('no toast')
  return box
}

/** Back: the book again, its "…" focused, no toast of before. */
async function backToBook(page: Page) {
  await back(page).click()
  await expect(settings(page)).toHaveCount(0)
  await expect(editorMore(page)).toBeFocused()
  await expect(toasts(page)).toHaveCount(0)
}

test('M341: the whole book’s Delete toast leaves when Settings opens; its Undo is not reachable, it does not come back', async ({
  page,
}) => {
  await page.goto('/?ui=polka&testLibrary')
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = (
          window.__photobooksProject as unknown as Api | undefined
        )?.getSnapshot()
        return (
          s !== undefined &&
          !s.restorePending &&
          !s.actionBusy &&
          s.bookId !== null &&
          (window as unknown as TestWindow).__polkaFrame !== undefined
        )
      }),
    )
    .toBe(true)
  const cells = await spreadCells(page).count()
  const cell = spreadCells(page).nth(1)
  await cell.locator('.pk-fp-paper').hover()
  await cell.getByRole('button', { name: /^Pages 2–3: / }).click()
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  await expect(spreadCells(page)).toHaveCount(cells - 1)
  const toast = toasts(page).filter({ hasText: DELETED })
  await expect(toast).toHaveText(/^Spread deleted\..*Undo$/)
  const toastBox = await boxOf(toast)
  const undoBox = await boxOf(toast.locator('.pk-toast-act'))

  await openSettings(page)
  await settingsOnlyAt(page, toastBox)
  await settingsOnlyAt(page, undoBox)
  await expect(toasts(page)).toHaveCount(0)

  await backToBook(page)
  // the spread stays deleted: no Undo was pressed under Settings
  await expect(spreadCells(page)).toHaveCount(cells - 1)
})

test('M341: the making’s closing toast leaves when Settings opens and does not come back', async ({
  page,
}) => {
  await page.route(`${SAMPLE_ORIGIN}/**`, async (route) => {
    const png = standInFor(route.request().url())
    await route.fulfill({
      status: png === null ? 404 : 200,
      contentType: 'image/png',
      headers: { 'access-control-allow-origin': '*' },
      body: png ?? '',
    })
  })
  await page.goto('/?ui=polka')
  await page.getByRole('link', { name: 'Try the sample trip' }).click()
  await expect(page.locator('.pk-table > .pk-making')).toBeVisible()
  // a key skips the show: the book is made and the closing toast comes
  await page.keyboard.press('Escape')
  // the sample's book has no library folder, so its "…" › Settings is off (M297): any other opener, here the seam
  const toastBox = await openSettingsOnToast(page, MADE)
  await expect(settings(page)).toBeVisible()
  await settingsOnlyAt(page, toastBox)
  await expect(toasts(page)).toHaveCount(0)

  await page.evaluate(() => {
    ;(window as unknown as TestWindow).__polkaSettings?.close()
  })
  await expect(settings(page)).toHaveCount(0)
  await expect(toasts(page)).toHaveCount(0)
})
