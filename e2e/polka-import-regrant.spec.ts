import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  decodedTiles,
  makeBook,
  saveAndReload,
  tiles,
  tray,
  type FolderFile,
} from './fixtures/polkaImport'
import { standInPng } from './fixtures/samplePhotos'

// photo-folder-regrant on Polka (e2e-import-polka): Chrome asks again for the book's photo folder after a reload;
// the tray stands as the kit's TrayNotice (rd-book hand-off 4.10) and `Allow access to Trip` reads the folder again
// without a folder dialog. The folder check that runs as the book opens is the tray's `Checking photos` row.

declare global {
  interface Window {
    __pbAskCalls?: number
  }
}

test.use({ viewport: { width: 1440, height: 900 } })

const ASK = 'pb-e2e-ask-trip'

const photos = (): FolderFile[] =>
  ['#c0392b', '#2e86c1', '#28b463'].map(
    (ground, i) =>
      [`p${String(i + 1)}.png`, [...standInPng(1200, 800, ground)]] as const,
  )

/** While `localStorage[ASK]` is set, Chrome answers `prompt` for the folder `Trip` (the library's folder stays
 *  granted); `requestPermission` grants it and counts the asks. */
async function askForTrip(page: Page) {
  await page.addInitScript((key) => {
    window.__pbAskCalls = 0
    const proto = FileSystemHandle.prototype as FileSystemHandle & {
      queryPermission: (d?: unknown) => Promise<PermissionState>
      requestPermission: (d?: unknown) => Promise<PermissionState>
    }
    const query = proto.queryPermission
    const request = proto.requestPermission
    proto.queryPermission = function (this: FileSystemHandle, d?: unknown) {
      if (this.name === 'Trip' && localStorage.getItem(key) === '1') {
        return Promise.resolve('prompt')
      }
      return query.call(this, d)
    }
    proto.requestPermission = function (this: FileSystemHandle, d?: unknown) {
      if (this.name === 'Trip' && localStorage.getItem(key) === '1') {
        window.__pbAskCalls = (window.__pbAskCalls ?? 0) + 1
        localStorage.removeItem(key)
        return Promise.resolve('granted')
      }
      return request.call(this, d)
    }
  }, ASK)
}

const allow = (page: Page) =>
  tray(page).getByRole('button', { name: 'Allow access to Trip' })

test('Allow access re-grants the photo folder without a folder dialog', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await askForTrip(page)
  await makeBook(page, photos())
  await expect.poll(() => decodedTiles(page)).toMatchObject({ gray: 0 })

  await page.evaluate((key) => {
    localStorage.setItem(key, '1')
  }, ASK)
  await saveAndReload(page)

  await expect(allow(page)).toBeVisible({ timeout: 15_000 })
  await expect(tray(page).locator('.pk-traynotice')).toHaveText(
    /^Chrome asks again before Polka can read Trip\./,
  )
  // the notice stands in the strip's place
  await expect(tiles(page)).toHaveCount(0)
  const dialogs = await page.evaluate(() => window.__pickerCalls)

  await allow(page).click()
  await expect(allow(page)).toHaveCount(0, { timeout: 15_000 })
  await expect(tray(page).locator('.pk-traynotice')).toHaveCount(0)
  await expect
    .poll(() => decodedTiles(page), { timeout: 30_000 })
    .toEqual({ names: ['p1.png', 'p2.png', 'p3.png'], gray: 0 })
  expect(await page.evaluate(() => window.__pbAskCalls)).toBe(1)
  // no folder dialog: Chrome's own question only
  expect(await page.evaluate(() => window.__pickerCalls)).toBe(dialogs)
})

test('the folder check runs as the tray row `Checking photos 2 of 8`', async ({
  page,
}) => {
  await makeBook(page, photos())
  const row = tray(page).locator('.pk-tray-l2')
  const set = (state: unknown) =>
    page.evaluate((s) => {
      const api = window.__photobooksProject as unknown as
        { setFolderRescanProgressForTests: (s: unknown) => void } | undefined
      if (!api) throw new Error('no test api')
      api.setFolderRescanProgressForTests(s)
    }, state)

  await set({ total: 8, completed: 2, running: true, phase: 'priority' })
  await expect(row).toContainText('Checking photos')
  await expect(row).toContainText('2 of 8')
  await expect(
    tray(page).getByRole('switch', { name: 'Unplaced' }),
  ).toHaveCount(0)

  await set(null)
  await expect(row).not.toContainText('Checking photos')
  await expect(
    tray(page).getByRole('switch', { name: 'Unplaced' }),
  ).toBeVisible()
})
