import type { Page } from '@playwright/test'
import jpeg from 'jpeg-js'
import { expect, test } from './fixtures/coverage'
import { topBar } from './fixtures/polkaSaving'
import { expectStripCount } from './fixtures/trayStrip'

// A book made from a folder (new-book-starts-empty; it was the making of rd-prod-w2 §11 P17b, Musts K1–K5): the app
// never lays it out. No making shows on the table (no sheet, no `Skip`, no closing toast); the editor stands on the
// new book's empty pages while the tray reads the folder with its own reading line; filling is the tray's `Fill
// empty frames`. The sample trip keeps the making (`polka-sample-making.spec.ts`; the kit's own in
// `kit-next-book-making*.spec.ts`). Books are made from OPFS photo folders behind the folder dialog's double.

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
    /** What the page showed since it loaded: a making sheet, a `Skip`, the tray's reading line. */
    __pbSeen?: { making: boolean; skip: boolean; reading: boolean }
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'

test.use({ viewport: { width: 1440, height: 900 } })

type FileSpec = readonly [name: string, bytes: number[]]
type Rgb = readonly [number, number, number]

/** A solid JPEG whose EXIF says when it was taken (`DateTimeOriginal`, `YYYY:MM:DD hh:mm:ss`). */
function datedJpeg(rgb: Rgb, taken: string, width = 300, height = 200) {
  const data = Buffer.alloc(width * height * 4)
  for (let i = 0; i < data.length; i += 4) {
    data[i] = rgb[0]
    data[i + 1] = rgb[1]
    data[i + 2] = rgb[2]
    data[i + 3] = 255
  }
  const plain = Buffer.from(jpeg.encode({ data, width, height }, 90).data)
  const date = Buffer.from(`${taken}\0`, 'ascii')
  // TIFF head, IFD0 with the Exif IFD's place, the Exif IFD with the date, then the date's bytes
  const tiff = Buffer.alloc(44 + date.length)
  tiff.write('II', 0, 'ascii')
  tiff.writeUInt16LE(42, 2)
  tiff.writeUInt32LE(8, 4)
  tiff.writeUInt16LE(1, 8)
  tiff.writeUInt16LE(0x8769, 10)
  tiff.writeUInt16LE(4, 12)
  tiff.writeUInt32LE(1, 14)
  tiff.writeUInt32LE(26, 18)
  tiff.writeUInt16LE(1, 26)
  tiff.writeUInt16LE(0x9003, 28)
  tiff.writeUInt16LE(2, 30)
  tiff.writeUInt32LE(date.length, 32)
  tiff.writeUInt32LE(44, 36)
  date.copy(tiff, 44)
  const payload = Buffer.concat([Buffer.from('Exif\0\0', 'ascii'), tiff])
  const app1 = Buffer.alloc(4)
  app1[0] = 0xff
  app1[1] = 0xe1
  app1.writeUInt16BE(payload.length + 2, 2)
  return [
    ...Buffer.concat([plain.subarray(0, 2), app1, payload, plain.subarray(2)]),
  ]
}

/** Each photo's day in June 2025, out of the names' order (p01 was taken on the 8th, p04 first). */
const DAYS = [8, 3, 12, 1, 6, 10, 2, 11, 4, 9, 5, 7]
const GROUNDS: readonly Rgb[] = [
  [192, 57, 43],
  [46, 134, 193],
  [40, 180, 99],
  [212, 172, 13],
  [142, 68, 173],
  [22, 160, 133],
  [211, 84, 0],
  [44, 62, 80],
  [127, 140, 141],
  [232, 67, 147],
  [0, 184, 148],
  [108, 92, 231],
]
const nameOf = (i: number) => `p${String(i + 1).padStart(2, '0')}.jpg`
const takenOf = (day: number, minute = 0) =>
  `2025:06:${String(day).padStart(2, '0')} 10:${String(minute).padStart(2, '0')}:00`
const twelve = (): FileSpec[] =>
  DAYS.map((day, i) => [
    nameOf(i),
    datedJpeg(GROUNDS[i] ?? [0, 0, 0], takenOf(day)),
  ])

async function stubPicker(page: Page, answers: string[]) {
  await page.addInitScript((given) => {
    window.__pickerCalls = 0
    window.__pickerAnswers = given
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      value: async () => {
        const answer = window.__pickerAnswers?.[window.__pickerCalls ?? 0]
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

/** From the page's load on, notes whether a making sheet, a bar `Skip` or the tray's `Reading photos` line ever
 *  stood, however briefly. */
async function watchTable(page: Page) {
  await page.addInitScript(() => {
    window.__pbSeen = { making: false, skip: false, reading: false }
    new MutationObserver(() => {
      const seen = window.__pbSeen
      if (seen === undefined) return
      if (document.querySelector('.pk-making') !== null) seen.making = true
      for (const b of document.querySelectorAll('header.pk-topbar button'))
        if (b.textContent.trim() === 'Skip') seen.skip = true
      for (const row of document.querySelectorAll('.pk-tray-l2'))
        if (row.textContent.startsWith('Reading photos')) seen.reading = true
    }).observe(document, {
      subtree: true,
      childList: true,
      characterData: true,
    })
  })
}

async function folder(page: Page, name: string, files: readonly FileSpec[]) {
  await page.evaluate(
    async ({ name, files }) => {
      const root = await navigator.storage.getDirectory()
      const dir = await root.getDirectoryHandle(name, { create: true })
      for (const [file, bytes] of files) {
        const handle = await dir.getFileHandle(file, { create: true })
        const writable = await handle.createWritable()
        await writable.write(new Uint8Array(bytes))
        await writable.close()
      }
    },
    { name, files },
  )
}

interface Api {
  getBookStoreSnapshot: () => {
    importRunning: boolean
    book: {
      gallery: string[]
      assets: Record<string, { relativePath?: string }>
      spreads: { frames: { assetId?: string }[] }[]
    }
  }
}

/** The book's photos: the gallery's names and the names in the spreads' frames, in the book's order. */
const bookPhotos = (page: Page) =>
  page.evaluate(() => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    const { book, importRunning } = a.getBookStoreSnapshot()
    const name = (id: string) =>
      book.assets[id]?.relativePath?.split('/').pop() ?? id
    const placed: string[] = []
    for (const spread of book.spreads) {
      for (const frame of spread.frames) {
        if (
          frame.assetId !== undefined &&
          !placed.includes(name(frame.assetId))
        )
          placed.push(name(frame.assetId))
      }
    }
    return { gallery: book.gallery.map(name), placed, importRunning }
  })

/** The book's pages (a single first and last page, two on every spread between), its empty photo frames and its
 *  frames holding a photo. */
const bookFrames = (page: Page) =>
  page.evaluate(() => {
    const a = window.__photobooksProject as unknown as
      | {
          getBookStoreSnapshot: () => {
            book: {
              spreads: {
                frames: { assetId?: string; kind?: string; locked?: boolean }[]
              }[]
            }
          }
        }
      | undefined
    if (!a) throw new Error('no test api')
    const { spreads } = a.getBookStoreSnapshot().book
    const frames = spreads
      .flatMap((s) => s.frames)
      .filter((f) => f.kind !== 'text' && f.locked !== true)
    return {
      pages: Math.max(1, 2 * spreads.length - 2),
      empty: frames.filter((f) => f.assetId === undefined).length,
      placed: frames.filter((f) => f.assetId !== undefined).length,
    }
  })

const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')
const toast = (page: Page) => page.locator('.pk-toast:not([data-exiting])')

/** `/`, the library `Polka`, the folder `Trip` holding `files` written and chosen; resolves once the editor stands on
 *  the new book and every photo is read into the tray. */
async function makeBook(page: Page, files: readonly FileSpec[]) {
  await stubPicker(page, ['Polka', 'Trip'])
  await watchTable(page)
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await folder(page, 'Trip', files)
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
    { timeout: 30_000 },
  )
  await expect
    .poll(
      async () => {
        const b = await bookPhotos(page)
        return b.importRunning ? -1 : b.gallery.length
      },
      { timeout: 120_000 },
    )
    .toBe(files.length)
  // the strip draws only the tiles in view: its row count is every photo it holds
  await expectStripCount(
    tray(page).locator('.pk-tray-strip'),
    files.length,
    30_000,
  )
}

test.describe('a book made from a folder starts empty (new-book-starts-empty)', () => {
  test('twelve dated JPEGs: no making, no Skip, no closing toast; the tray reads them all and no page holds one', async ({
    page,
  }) => {
    await makeBook(page, twelve())
    const { gallery, placed } = await bookPhotos(page)
    expect(gallery).toHaveLength(12)
    expect(placed).toEqual([])
    const seen = await page.evaluate(() => window.__pbSeen)
    // the tray's own reading line stood; the making's sheet and its Skip never did
    expect(seen?.making, 'a making sheet stood').toBe(false)
    expect(seen?.skip, 'a Skip stood').toBe(false)
    expect(seen?.reading, 'the tray’s reading line stood').toBe(true)
    await expect(page.locator('.pk-making')).toHaveCount(0)
    await expect(
      topBar(page).getByRole('button', { name: 'Skip', exact: true }),
    ).toHaveCount(0)
    await expect(
      toast(page).filter({ hasText: 'photos from Trip' }),
    ).toHaveCount(0)
    await expect(
      topBar(page).getByRole('button', { name: 'Undo' }),
    ).toHaveAttribute('aria-disabled', 'true')
  })

  test("the tray's Fill empty frames lays the book out; photos past the book's last page stay in the tray", async ({
    page,
  }) => {
    test.setTimeout(180_000)
    // 130 small photos: more than the new book's pages hold (the fill adds none) and the largest book (120 pages)
    const files: FileSpec[] = Array.from({ length: 130 }, (_, i) => [
      `q${String(i + 1).padStart(3, '0')}.jpg`,
      datedJpeg(
        GROUNDS[i % GROUNDS.length] ?? [0, 0, 0],
        `2025:06:${String(1 + Math.floor(i / 60)).padStart(2, '0')} 10:${String(i % 60).padStart(2, '0')}:00`,
        60,
        40,
      ),
    ])
    await makeBook(page, files)
    expect((await bookPhotos(page)).placed).toEqual([])

    await tray(page).locator('.pk-tray-fill').click()
    await expect
      .poll(async () => (await bookPhotos(page)).placed.length, {
        timeout: 30_000,
      })
      .toBeGreaterThan(0)
    const { gallery, placed } = await bookPhotos(page)
    expect(gallery).toHaveLength(130)
    expect(placed.length).toBeLessThan(130)
    expect(new Set(placed).size).toBe(placed.length)
    await expect(tray(page)).toContainText(`${String(placed.length)} of 130`)
    // the fill is the person's step: Undo takes it back
    await expect(
      topBar(page).getByRole('button', { name: 'Undo' }),
    ).not.toHaveAttribute('aria-disabled', 'true')
  })

  test('a book of 60 pages and 200 photos: Fill empty frames fills its pages and adds none; Undo empties them', async ({
    page,
  }) => {
    test.setTimeout(240_000)
    const files: FileSpec[] = Array.from({ length: 200 }, (_, i) => [
      `f${String(i + 1).padStart(3, '0')}.jpg`,
      datedJpeg(
        GROUNDS[i % GROUNDS.length] ?? [0, 0, 0],
        `2025:06:${String(1 + Math.floor(i / 60)).padStart(2, '0')} 10:${String(i % 60).padStart(2, '0')}:00`,
        60,
        40,
      ),
    ])
    await makeBook(page, files)
    await page.evaluate(() => {
      const api = window.__photobooksProject
      if (!api?.dispatchBookOpForTests) throw new Error('no test api')
      api.dispatchBookOpForTests({ type: 'setPageCount', pages: 60 })
    })
    await expect.poll(() => bookFrames(page)).toMatchObject({ pages: 60 })
    const before = await bookFrames(page)
    expect(before.placed).toBe(0)
    // fewer frames than photos: a fill up to the page limit would add spreads
    expect(before.empty).toBeGreaterThan(0)
    expect(before.empty).toBeLessThan(200)

    await tray(page).locator('.pk-tray-fill').click()
    await expect
      .poll(async () => (await bookFrames(page)).placed, { timeout: 30_000 })
      .toBe(before.empty)
    const after = await bookFrames(page)
    // the book keeps its 60 pages; every frame holds a photo; the rest stay in the tray
    expect(after).toEqual({ pages: 60, empty: 0, placed: before.empty })
    await expect(tray(page)).toContainText(`${String(before.empty)} of 200`)
    // no frame is left: the button is off with its reason
    await expect(tray(page).locator('.pk-tray-fill')).toHaveAttribute(
      'aria-disabled',
      'true',
    )

    // one Undo empties the frames again; the pages stay
    await topBar(page).getByRole('button', { name: 'Undo' }).click()
    await expect.poll(() => bookFrames(page)).toEqual(before)
  })
})
