import { readFileSync } from 'node:fs'
import { PLACES } from '../uikit/src/frame/Tray/trayModel'
import { expect, test } from './fixtures/coverage'
import {
  ensurePhotoFixtures,
  photoFixturePaths,
} from './fixtures/ensurePhotoFixtures'
import {
  chooseFolder,
  entries,
  settledWith,
  stageBook,
  STRIP,
} from './fixtures/polkaPhotoPipeline'

// tray-derives-changed-photos: while a folder of 1,000 photos is read at 4x CPU throttle, the tray shows its first
// tile within 5 s of the choice and grows all through the read, not at its end (a prototype with sparser updates and
// a deferred list left the tray empty until the read ended). Each sample also holds the strip's drawn tiles to the
// gallery's order and its count to the gallery's.

test.use({ viewport: { width: 1440, height: 900 } })

const COUNT = 1000
/** The task's throttle (not the perf gates' `cpuThrottleRate`). */
const THROTTLE = 4
const FIRST_TILE_MS = 5000

interface Sample {
  t: number
  running: boolean
  gallery: number
  rows: number
  drawn: number
  inOrder: boolean
}

test('polka: 1000 photos read at 4x, the first tile is in the tray within 5 s and the tray grows before the read ends', async ({
  page,
}) => {
  test.setTimeout(300_000)
  ensurePhotoFixtures({ includeLargeJpeg: false })
  await stageBook(
    page,
    [readFileSync(photoFixturePaths.samplePng)],
    entries(COUNT, 'grow', 'png'),
  )
  const client = await page.context().newCDPSession(page)
  await client.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE })
  // a sample per 50 ms of the page clock from just before the choice: the read's state, the gallery and the strip
  await page.evaluate((strip) => {
    const samples: Sample[] = []
    const start = performance.now()
    ;(window as unknown as { __trayGrowth: Sample[] }).__trayGrowth = samples
    const api = window.__photobooksProject as unknown as
      | {
          getBookStoreSnapshot: () => {
            importRunning: boolean
            book: { gallery: readonly string[] }
          }
        }
      | undefined
    const id = setInterval(() => {
      const snap = api?.getBookStoreSnapshot()
      const gallery = snap?.book.gallery ?? []
      const port = document.querySelector(strip)
      const tiles = [...(port?.querySelectorAll('[data-photo]') ?? [])].map(
        (el) => gallery.indexOf(el.getAttribute('data-photo') ?? ''),
      )
      samples.push({
        t: performance.now() - start,
        running: snap?.importRunning ?? false,
        gallery: gallery.length,
        rows: Number(port?.getAttribute('aria-rowcount') ?? 0),
        drawn: tiles.length,
        // every drawn tile a gallery photo, in the gallery's (added) order
        inOrder: tiles.every(
          (at, i) => at >= 0 && (i === 0 || at > (tiles[i - 1] ?? -1)),
        ),
      })
      if (samples.length > 20 * 240) clearInterval(id)
    }, 50)
  }, STRIP)
  await chooseFolder(page)
  await settledWith(page, COUNT, 240_000)
  const samples = await page.evaluate(
    () => (window as unknown as { __trayGrowth: Sample[] }).__trayGrowth,
  )
  const first = samples.find((s) => s.drawn > 0)
  const during = samples.filter((s) => s.running && s.drawn > 0)
  const sizes = new Set(during.map((s) => s.rows))
  const readEnd = samples.findLast((s) => s.running)?.t ?? -1
  console.log(
    `tray growth at ${String(THROTTLE)}x: first tile ${String(Math.round(first?.t ?? -1))} ms, read end ${String(Math.round(readEnd))} ms, ${String(sizes.size)} tray sizes during the read: ${[...sizes].slice(0, 12).join(', ')}`,
  )
  expect(first, 'a tile is drawn').toBeDefined()
  expect(first?.t ?? Infinity, 'first tile, ms after the choice').toBeLessThan(
    FIRST_TILE_MS,
  )
  // the tray grows while the read runs: tiles drawn, and more than one size of the strip, before the read ends
  expect(sizes.size, 'tray sizes while the read runs').toBeGreaterThan(1)
  expect(
    Math.min(...sizes),
    'a part of the folder shown mid-read',
  ).toBeLessThan(COUNT)
  // order and counts right all along: the strip never counts more photos than the gallery holds, its tiles in the
  // gallery's order. While files are still to come the kit's reading strip adds up to `PLACES` empty places after
  // the photos read (`readingStrip`), so its row count may pass the gallery's by those places, never by more
  expect(samples.filter((s) => !s.inOrder)).toEqual([])
  expect(samples.filter((s) => s.rows > s.gallery + PLACES)).toEqual([])
  expect(
    samples.filter((s) => !s.running && s.gallery > 0 && s.rows > s.gallery),
    'no places once the read is over',
  ).toEqual([])
  await expect(page.locator(STRIP)).toHaveAttribute(
    'aria-rowcount',
    String(COUNT),
  )
})
