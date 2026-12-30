import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { fillMadeBook } from './fixtures/madeBook'
import {
  bookOf,
  decodedTiles,
  makeBook,
  saveAndReload,
  tile,
  tiles,
} from './fixtures/polkaImport'
import { bandedJpeg } from './fixtures/polkaPhotoPipeline'

// tray-shows-file-names: after a reload the tray names every photo by its file name on disk (IMG_1001.jpg), as
// before the reload, never by its asset id (`asset-1-IMG_1001.jpg`). The fault needs a cached thumb or display
// tile to land before the folder's rescan names the photos (a large folder on a slow disk); the spec holds the
// rescan's worker back after the reload so that order is certain.

test.use({ viewport: { width: 1440, height: 900 } })

const NAMES = Array.from(
  { length: 12 },
  (_, i) => `IMG_${String(1001 + i)}.jpg`,
)

/** Each tile's label, by its photo id. */
const labels = (page: Page) =>
  tiles(page).evaluateAll((els) =>
    Object.fromEntries(
      els.map((el) => [
        el.getAttribute('data-photo') ?? '',
        el.getAttribute('aria-label') ?? '',
      ]),
    ),
  )

/** The folder manifest emptied: no photo's size is saved, as when the reload comes before its debounced write
 *  (the tester's first photos). Each reloaded photo then takes its size from its cached thumb. */
const forgetManifest = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('photobooks-session')
        open.onerror = () => {
          reject(new Error('no session db'))
        }
        open.onsuccess = () => {
          const tx = open.result.transaction(
            'source-root-entry-index',
            'readwrite',
          )
          tx.objectStore('source-root-entry-index').clear()
          tx.oncomplete = () => {
            open.result.close()
            resolve()
          }
          tx.onerror = () => {
            reject(new Error('manifest not cleared'))
          }
        }
      }),
  )

/** The words of the tooltip over the gallery's first photo, the pointer come onto its tile. */
async function firstTip(page: Page) {
  const { gallery } = await bookOf(page)
  const loc = tile(page, gallery[0] ?? '')
  await page.mouse.move(2, 2)
  await expect(page.getByRole('tooltip')).toHaveCount(0)
  await loc.scrollIntoViewIfNeeded()
  const box = await loc.boundingBox()
  if (box === null) throw new Error('no first tile')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
    steps: 4,
  })
  const tip = page.getByRole('tooltip')
  await expect(tip).toBeVisible()
  return (await tip.innerText()).trim()
}

test('the tray names each photo by its file name, before and after a reload', async ({
  page,
}) => {
  await makeBook(
    page,
    NAMES.map((name, i) => [name, [...bandedJpeg(1200, 800, i, 50)]] as const),
  )
  // the new book starts empty: its photos placed by the tray's fill, so the reload restores placed photos
  await fillMadeBook(page, NAMES.length)
  const before = await labels(page)
  expect(Object.values(before).sort()).toEqual(NAMES)
  expect(await firstTip(page)).toBe('IMG_1001.jpg')

  await forgetManifest(page)
  // the reload's folder rescan comes late (a large folder on a slow disk): the cached thumbs land first
  let rescanned = false
  await page.route('**/*scan.worker*', async (route) => {
    await new Promise((done) => setTimeout(done, 4000))
    await route.continue()
    rescanned = true
  })
  await saveAndReload(page)
  await expect.poll(() => rescanned, { timeout: 30_000 }).toBe(true)
  await expect
    .poll(async () => (await decodedTiles(page)).gray, { timeout: 30_000 })
    .toBe(0)

  expect(await labels(page)).toEqual(before)
  // the names the session keeps (the Photo panel's, the making's) are file names too, never an asset id.
  // The rescan (its worker only fetched above; the cached thumbs already decoded) writes them into the
  // store in chunks after it walks the folder, so the read waits for that write instead of catching it halfway.
  const kept = () =>
    page.evaluate(() => {
      const a = window.__photobooksProject as unknown as {
        getBookStoreSnapshot: () => {
          sessionMeta: Map<string, { name: string }>
        }
      }
      return [...a.getBookStoreSnapshot().sessionMeta.values()]
        .map((m) => m.name)
        .sort()
    })
  await expect.poll(kept).toEqual(NAMES)
  expect(await firstTip(page)).toBe('IMG_1001.jpg')
})
