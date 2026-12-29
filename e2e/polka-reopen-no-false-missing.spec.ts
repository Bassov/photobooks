import { expect, type Page } from '@playwright/test'

import { test } from './fixtures/coverage'
import { missingLink } from './fixtures/polkaImport'
import { openShelfBook, openTestLibrary } from './fixtures/testLibrary'

/* no-missing-before-the-check: a reopened book of 5000 photos (`pnpm agent library folder`) says nothing is missing
   while its folder check has not looked; once it ends, what really is not in the folder is marked at once. The
   page is watched on every frame from the click on (not looked at once), by what is painted: a mark or the tray's
   `N missing` counts only when `elementsFromPoint` at its centre hits it. */

test.use({ viewport: { width: 1440, height: 900 } })

interface Seen {
  /** ms after the watch began */
  at: number
  /** `N missing` of the tray, or the mark's selector */
  what: string
  /** the folder check had not ended (null: the page has no such signal) */
  checking: boolean | null
}

declare global {
  interface Window {
    __missingSeen?: Seen[]
    __missingWatchStop?: () => void
  }
}

/** Every frame: each painted missing mark or `N missing` link, with the folder check's state then. */
async function watchMissing(page: Page) {
  await page.evaluate(() => {
    const seen: Seen[] = []
    window.__missingSeen = seen
    const start = performance.now()
    const marks =
      '.pk-tile-tri, .pk-slot[data-kind="missing"], [data-missing], .pk-insp-thumb[data-kind="missing"]'
    const painted = (el: Element): boolean => {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) return false
      const x = r.left + r.width / 2
      const y = r.top + r.height / 2
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return false
      return document
        .elementsFromPoint(x, y)
        .some((hit) => hit === el || el.contains(hit))
    }
    let stopped = false
    const tick = () => {
      if (stopped) return
      const relink = (
        window as { __photobooksRelink?: { folderChecking?: () => boolean } }
      ).__photobooksRelink
      const checking = relink?.folderChecking?.() ?? null
      const at = Math.round(performance.now() - start)
      for (const button of document.querySelectorAll(
        '.pk-frame-tray > .pk-tray button',
      )) {
        const text = button.textContent.trim()
        if (/\d+ missing$/.test(text) && painted(button)) {
          seen.push({ at, what: text, checking })
        }
      }
      let n = 0
      for (const mark of document.querySelectorAll(marks)) {
        if (n++ >= 8) break
        if (painted(mark)) {
          seen.push({ at, what: mark.className || mark.tagName, checking })
          break
        }
      }
      // a long run of frames that saw it is one finding: keep the list short
      if (seen.length > 400) seen.splice(200, seen.length - 400)
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    window.__missingWatchStop = () => {
      stopped = true
    }
  })
}

const seenOf = (page: Page) =>
  page.evaluate(() => {
    window.__missingWatchStop?.()
    return window.__missingSeen ?? []
  })

/** The folder check has ended: its signal says so (a page without the signal never waits). */
async function checkEnded(page: Page) {
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            (
              window as {
                __photobooksRelink?: { folderChecking?: () => boolean }
              }
            ).__photobooksRelink?.folderChecking?.() ?? false,
        ),
      { timeout: 180_000, intervals: [100] },
    )
    .toBe(false)
}

/** In the page: the photo `file` of the folder library's one book taken out of its folder. */
async function takeAway(page: Page, folder: string, dir: string, file: string) {
  await page.evaluate(
    async ({ photos, dir, file }) => {
      const root = await navigator.storage.getDirectory()
      const top = await root.getDirectoryHandle(photos)
      const at = await top.getDirectoryHandle(dir)
      await at.removeEntry(file)
    },
    { photos: `${folder} photos`, dir, file },
  )
}

test('a reopened book of 5000 photos never says one is missing from the click to the end of its folder check', async ({
  page,
}) => {
  test.setTimeout(300_000)
  await openTestLibrary(page, 'folder')
  await watchMissing(page)
  await openShelfBook(page, 'Five thousand photos')
  await checkEnded(page)
  // a few frames after the end: nothing is marked then either
  await page.evaluate(
    () =>
      new Promise((done) => {
        setTimeout(done, 500)
      }),
  )
  expect(await seenOf(page)).toEqual([])
  await expect(missingLink(page)).toHaveCount(0)
})

test('with one file really taken away the reopened book says nothing until the check ends, then exactly 1 missing', async ({
  page,
}) => {
  test.setTimeout(300_000)
  const opened = await openTestLibrary(page, 'folder')
  // the book's first photo, placed on its first spread: a placed photo stays in the tray when its file goes
  const first = Object.keys(opened.manifest.files)
    .filter((p) => p.startsWith('photos/'))
    .sort()[0]
  const [, dir, file] = (first ?? '').split('/')
  expect(dir && file).toBeTruthy()
  await takeAway(page, opened.manifest.folder, dir ?? '', file ?? '')
  await watchMissing(page)
  await openShelfBook(page, 'Five thousand photos')
  await checkEnded(page)
  // marked at once: the link stands right after the end, no other detect needed
  await expect(missingLink(page)).toHaveText('1 missing', { timeout: 2_000 })
  const seen = await seenOf(page)
  expect(seen.filter((s) => s.checking !== false)).toEqual([])
  await expect(missingLink(page)).toHaveText('1 missing')
})
