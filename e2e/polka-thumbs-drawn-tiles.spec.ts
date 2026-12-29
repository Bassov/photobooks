import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { bookOf, leftOutLink } from './fixtures/polkaImport'
import {
  chooseFolder,
  derivedThumbCount,
  entries,
  folderWritten,
  saveAndOpen,
  settledWith,
  smoothJpeg,
  stageBook,
  STRIP,
  thumbStats,
  trayTiles,
  type Entry,
} from './fixtures/polkaPhotoPipeline'
import { pixelsAt } from './fixtures/paintProbe'

// thumbs-for-drawn-tiles: only the tray's drawn tiles ask for their thumbs (the strip draws its view and near it);
// the folder's other photos are made by the idle warm lane. A HEIC Chrome cannot open is named "not added" at import
// wherever its tile stands, a fling's end paints its own pictures first, and after idle every thumb is stored.

test.use({ viewport: { width: 1440, height: 900 } })

const COUNT = 1000

/** A 32-byte HEIC stub (`ftyp heic`, `mif1`): a HEIC by its head, no decoder can open it (the pilot's folder). */
function heicStub(): Buffer {
  const bytes = Buffer.alloc(32)
  bytes.writeUInt32BE(32, 0)
  bytes.write('ftyp', 4)
  bytes.write('heic', 8)
  bytes.write('mif1', 16)
  bytes.write('heic', 20)
  return bytes
}

/** The ids of the tiles in the strip's view now. */
const inView = (page: Page) =>
  page.locator(STRIP).evaluate((port) => {
    const view = port.getBoundingClientRect()
    return [...port.querySelectorAll('[data-photo]')]
      .filter((el) => {
        const b = el.getBoundingClientRect()
        return b.right > view.left && b.left < view.right
      })
      .map((el) => el.getAttribute('data-photo') ?? '')
  })

/** The strip flung to its end, one big step a frame (the fling a hand gives a long tray). */
const flingToEnd = (page: Page) =>
  page.locator(STRIP).evaluate(
    (strip) =>
      new Promise<void>((done) => {
        const step = () => {
          const end = strip.scrollWidth - strip.clientWidth
          strip.scrollLeft = Math.min(end, strip.scrollLeft + 4000)
          if (strip.scrollLeft >= end - 1) done()
          else requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
      }),
  )

/** `COUNT` JPEGs of camera-like decode work (small bodies) and `extra`, read in from the folder `Trip`. */
async function folderOf(page: Page, extra: readonly Entry[] = []) {
  const list = [...entries(COUNT, 'photo', 'jpg'), ...extra]
  await stageBook(page, [smoothJpeg(2400, 1600), heicStub()], list)
  await chooseFolder(page)
  await settledWith(page, list.length, 240_000)
  await folderWritten(page, list.length)
}

test('a damaged HEIC far outside the view of 1,000 photos is named not added, and its tile is not a photo', async ({
  page,
}) => {
  test.setTimeout(300_000)
  const heic: Entry = { name: 'zz-phone.heic', body: 1 }
  await folderOf(page, [heic])
  const { names } = await bookOf(page)
  const heicId = Object.keys(names).find((id) => names[id] === heic.name) ?? ''
  // the strip never scrolled: the HEIC's tile is a thousand tiles away, not drawn
  expect(await page.locator(STRIP).evaluate((el) => el.scrollLeft)).toBe(0)
  expect(await inView(page)).not.toContain(heicId)
  await expect(page.locator(`${STRIP} [data-photo="${heicId}"]`)).toHaveCount(0)
  const link = leftOutLink(page)
  await expect(link).toHaveAccessibleName('1 not added', { timeout: 30_000 })
  await link.click()
  const named = page.getByRole('dialog')
  await expect(named).toContainText(heic.name)
  await expect(named).toContainText('HEIC, which Chrome cannot open')
  await page.keyboard.press('Escape')
  // its tile, once drawn, stays without a picture; every JPEG keeps its own
  await flingToEnd(page)
  await expect
    .poll(
      async () =>
        (await trayTiles(page))
          .filter((t) => t.id === heicId || !t.painted)
          .map((t) => ({ name: t.name, painted: t.painted })),
      { timeout: 60_000 },
    )
    .toEqual([{ name: heic.name, painted: false }])
})

test('a fling to the end of 1,000 photos: the pictures there come first; after idle every thumb is stored, a reload shows them at once', async ({
  page,
}) => {
  test.setTimeout(420_000)
  await folderOf(page)
  await flingToEnd(page)
  const tail = await inView(page)
  expect(tail.length).toBeGreaterThan(3)
  const { gallery } = await bookOf(page)
  // the view is the folder's end
  expect(gallery.slice(-tail.length * 3)).toEqual(expect.arrayContaining(tail))
  // the tail paints while the idle lane, which works from the folder's head, has not made the folder
  await expect
    .poll(
      async () => {
        const shown = new Set(await inView(page))
        return (await trayTiles(page)).filter(
          (t) => shown.has(t.id) && !t.painted,
        ).length
      },
      { timeout: 60_000 },
    )
    .toBe(0)
  expect(await derivedThumbCount(page)).toBeLessThan(COUNT)
  // paint, not only the DOM: the last tile shows the picture's left-to-right gradient, not a flat tone
  const last = page.locator(`${STRIP} [data-photo="${tail.at(-1) ?? ''}"]`)
  const { width, height } = (await last.boundingBox()) ?? {
    width: 0,
    height: 0,
  }
  expect(width).toBeGreaterThan(0)
  const [left, right] = await pixelsAt(last, [
    { x: width * 0.2, y: height / 2 },
    { x: width * 0.8, y: height / 2 },
  ])
  expect(Math.abs((right?.[0] ?? 0) - (left?.[0] ?? 0))).toBeGreaterThan(40)
  // idle time: every thumb is encoded and stored with nobody scrolling back
  await expect
    .poll(() => derivedThumbCount(page), { timeout: 240_000 })
    .toBe(COUNT)
  await saveAndOpen(page, COUNT)
  // a reload reads them back in bulk: no decode, every tile of the view painted at once
  await expect
    .poll(() => thumbStats(page), { timeout: 60_000 })
    .toMatchObject({ state: 'done', missed: 0 })
  await expect
    .poll(
      async () => (await trayTiles(page)).filter((t) => !t.painted).length,
      { timeout: 10_000 },
    )
    .toBe(0)
})
