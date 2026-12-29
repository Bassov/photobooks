import { expect, type Page } from '@playwright/test'

import { test } from './fixtures/coverage'
import { polkaBookReady } from './fixtures/polkaHost'
import {
  expectPhotosFound,
  openTestLibrary,
  shelf,
} from './fixtures/testLibrary'

/* reopen-before-folder-check: opening a saved book shows the editor at once; its folder (5000 photos, the
   test library "folder") is restored and re-scanned behind it. The time is the first frame the page paints
   with the editor open and the session free (not busy), from the click on the shelf / from the reload. */

test.use({ viewport: { width: 1440, height: 900 } })

const TITLE = 'Five thousand photos'
/* Locally (29 Dec 2026) 62 ms after the click and 272 ms after the reload; with the folder check awaited
   (before the fix) 1123 ms and 3230 ms. */
/** The book is usable within 1 s after the click (the item's Done when). */
const USABLE_WITHIN_MS = 1000

declare global {
  interface Window {
    __usableAfterMs?: Promise<number>
  }
}

/** In the page: from the next click (or from the navigation), the ms until the first frame ready to edit. */
async function watchUsable(page: Page, from: 'click' | 'navigation') {
  await page.evaluate((start) => {
    const ready = () => {
      const s = window.__photobooksProject?.getSnapshot() as
        { surface?: string; actionBusy?: boolean } | undefined
      return s?.surface === 'editor' && s.actionBusy === false
    }
    window.__usableAfterMs = new Promise<number>((resolve) => {
      const watch = (at: number) => {
        const frame = () => {
          if (ready()) resolve(performance.now() - at)
          else requestAnimationFrame(frame)
        }
        requestAnimationFrame(frame)
      }
      if (start === 'navigation') {
        watch(0)
        return
      }
      document.addEventListener(
        'click',
        (event) => {
          watch(event.timeStamp)
        },
        { capture: true, once: true },
      )
    })
  }, from)
}

const usableAfterMs = (page: Page) =>
  page.evaluate(() => window.__usableAfterMs ?? Promise.resolve(-1))

test('a book of 5000 photos opens from the shelf and after a reload ready to edit before its folder check ends', async ({
  page,
}) => {
  test.setTimeout(240_000)
  await openTestLibrary(page, 'folder')

  await watchUsable(page, 'click')
  await shelf(page)
    .getByRole('button', { name: `Open ${TITLE}`, exact: true })
    .click()
  const clickMs = await usableAfterMs(page)
  test.info().annotations.push({
    type: 'usable-after-click-ms',
    description: clickMs.toFixed(0),
  })
  expect(clickMs).toBeGreaterThan(0)
  expect(clickMs).toBeLessThan(USABLE_WITHIN_MS)
  await polkaBookReady(page)
  await expectPhotosFound(page, 5000)

  await page.reload()
  await page.waitForFunction(() => window.__photobooksProject !== undefined)
  await watchUsable(page, 'navigation')
  const reloadMs = await usableAfterMs(page)
  test.info().annotations.push({
    type: 'usable-after-reload-ms',
    description: reloadMs.toFixed(0),
  })
  // from the navigation: the page boot (scripts, the library read) comes on top
  expect(reloadMs).toBeLessThan(USABLE_WITHIN_MS * 2)
  await expectPhotosFound(page, 5000)
})
