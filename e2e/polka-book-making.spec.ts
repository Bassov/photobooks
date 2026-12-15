import type { Page } from '@playwright/test'
import jpeg from 'jpeg-js'
import { contactSheet, photoBox } from '../uikit/src/book/Making/timing'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// The product's book making on the kit's Making (Designer Spec rd-prod-w2 §11 P17b, Musts K1–K5). Books are made
// from OPFS photo folders behind the folder dialog's double, as `polka-tray.spec.ts` does; the show is held at a
// phase through the making's test seam (`window.__polkaMaking`).

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
    __polkaMaking?: {
      hold: (phase: 'read' | 'sort' | 'fly' | null) => void
    }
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
/** The twelve's names in the order they were taken. */
const BY_DATE = DAYS.map((day, i) => ({ day, name: nameOf(i) }))
  .sort((a, b) => a.day - b.day)
  .map((p) => p.name)
/** The cell each of the twelve (in name order) takes in the sort. */
const RANK = DAYS.map((day) => [...DAYS].sort((a, b) => a - b).indexOf(day))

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
    const { book } = a.getBookStoreSnapshot()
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
    return { gallery: book.gallery.map(name), placed }
  })

const hold = (page: Page, phase: 'read' | 'sort' | 'fly' | null) =>
  page.evaluate((p) => {
    if (!window.__polkaMaking) throw new Error('no making seam')
    window.__polkaMaking.hold(p)
  }, phase)

const making = (page: Page) => page.locator('.pk-table > .pk-making')
const tiles = (page: Page) => making(page).locator('.pk-mk-tile')
const status = (page: Page) => page.locator('.pk-table > .pk-table-status')
const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')

/** `?ui=polka`, the library `Polka`, the folder `Trip` holding `files` written; `before` runs on the editor's
 *  seam, then the folder is chosen. */
async function makeBook(
  page: Page,
  files: readonly FileSpec[],
  before: 'read' | 'sort' | 'fly' | null = null,
) {
  await stubPicker(page, ['Polka', 'Trip'])
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/?ui=polka')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await folder(page, 'Trip', files)
  await page.waitForFunction(() => window.__polkaMaking !== undefined)
  await hold(page, before)
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
}

/** The show is over: no sheet on the table, the closing toast standing. */
async function made(page: Page, toast: string) {
  await expect(making(page)).toHaveCount(0, { timeout: 60_000 })
  await expect(page.getByText(toast, { exact: true })).toBeVisible({
    timeout: 60_000,
  })
}

/** Every tile at rest (its landing over). */
async function landed(page: Page, n: number) {
  await expect(tiles(page)).toHaveCount(n, { timeout: 30_000 })
  await expect
    .poll(() =>
      making(page).evaluate((el) =>
        [...el.querySelectorAll('.pk-mk-tile')].every(
          (t) => t.getAnimations().length === 0,
        ),
      ),
    )
    .toBe(true)
}

/** Each tile's box from the sheet's corner, by its photo's file name. */
async function tileBoxes(page: Page) {
  const ids = await page.evaluate(() => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    const { book } = a.getBookStoreSnapshot()
    return Object.fromEntries(
      Object.entries(book.assets).map(([id, asset]) => [
        id,
        asset.relativePath?.split('/').pop() ?? id,
      ]),
    )
  })
  const boxes = await making(page).evaluate((el) => {
    const at = el.getBoundingClientRect()
    return {
      width: el.clientWidth,
      height: el.clientHeight,
      tiles: [...el.querySelectorAll<HTMLElement>('.pk-mk-tile')].map((t) => {
        const r = t.getBoundingClientRect()
        return {
          id: t.dataset.photo ?? '',
          cell: Number(t.dataset.cell),
          x: r.x - at.x,
          y: r.y - at.y,
          w: r.width,
          h: r.height,
        }
      }),
    }
  })
  return {
    ...boxes,
    tiles: boxes.tiles.map((t) => ({ ...t, file: ids[t.id] ?? t.id })),
  }
}

const near = (a: number, b: number) => Math.abs(a - b) <= 1

test.describe('polka book making (rd-prod-w2 P17b)', () => {
  test('K1: twelve JPEGs with dates out of name order make a book in date order', async ({
    page,
  }) => {
    await makeBook(page, twelve())
    await made(page, '12 photos from Trip')
    const { gallery, placed } = await bookPhotos(page)
    expect(gallery).toHaveLength(12)
    expect(placed).toEqual(BY_DATE)
  })

  test("K2: the three phases in order with the kit's parts, held", async ({
    page,
  }) => {
    await makeBook(page, twelve(), 'read')
    // reading: each photo lands in its cell of the contact sheet, as read
    await expect(making(page)).toHaveAttribute('data-phase', 'read')
    await landed(page, 12)
    await expect(status(page)).toHaveCount(0)
    const read = await tileBoxes(page)
    const sheet = contactSheet(12, read.width, read.height)
    for (const [i, t] of read.tiles.entries()) {
      const b = photoBox(sheet, i, 1.5)
      expect([t.x, t.y, t.w, t.h].map(Math.round)).toEqual(
        [b.x, b.y, b.w, b.h].map(Math.round),
      )
    }
    // the photos paint, each in its own colour
    for (const [i, t] of read.tiles.entries()) {
      const ground = GROUNDS[Number(/p(\d+)/.exec(t.file)?.[1]) - 1] ?? [
        0, 0, 0,
      ]
      const box = tiles(page).nth(i)
      await expect
        .poll(async () => {
          const [[r, g, b] = []] = await pixelsAt(box, [
            { x: t.w / 2, y: t.h / 2 },
          ])
          return [r, g, b].every(
            (v, k) => Math.abs((v ?? 0) - (ground[k] ?? 0)) <= 16,
          )
        })
        .toBe(true)
    }
    // the whole book does not show under the sheet while it reads
    await expect(page.locator('.pk-table > .pk-table-view')).toHaveCSS(
      'visibility',
      'hidden',
    )

    // sorting: each photo half-way to its cell in date order, the kit's status line
    await hold(page, 'sort')
    await expect(making(page)).toHaveAttribute('data-phase', 'sort')
    await expect(status(page)).toHaveText('Sorted by date taken')
    const sorting = await tileBoxes(page)
    for (const [i, t] of sorting.tiles.entries()) {
      const n = Number(/p(\d+)/.exec(t.file)?.[1]) - 1
      expect(t.cell).toBe(RANK[n])
      const from = photoBox(sheet, i, 1.5)
      const to = photoBox(sheet, t.cell, 1.5)
      expect(near(t.x, (from.x + to.x) / 2)).toBe(true)
      expect(near(t.y, (from.y + to.y) / 2)).toBe(true)
    }

    // into the book: the whole book under the sheet, the plan's line, the tray counting the photos in
    await hold(page, 'fly')
    await expect(making(page)).toHaveAttribute('data-phase', 'fly')
    await expect(status(page)).toContainText('Sorted by date taken. Laying out')
    await expect(page.locator('.pk-flatplan')).toHaveCount(1)
    await expect(tray(page)).toHaveAttribute('data-placing', '')

    await hold(page, null)
    await made(page, '12 photos from Trip')
    await expect(tray(page)).not.toHaveAttribute('data-placing', '')
  })

  test('K3: Skip while it reads shows the whole book at once; the reading goes on', async ({
    page,
  }) => {
    await makeBook(page, twelve(), 'read')
    await expect(tiles(page).first()).toBeVisible({ timeout: 30_000 })
    await page.keyboard.press('Escape')
    await expect(making(page)).toHaveCount(0)
    const plan = page.locator('.pk-flatplan')
    await expect(plan).toBeVisible()
    // the whole book paints: the table's view is shown and its middle is the book's
    await expect(page.locator('.pk-table > .pk-table-view')).toHaveCSS(
      'visibility',
      'visible',
    )
    expect(
      await plan.evaluate((el) => {
        const r = el.getBoundingClientRect()
        const hit = document.elementFromPoint(
          r.x + r.width / 2,
          r.y + r.height / 2,
        )
        return hit !== null && el.contains(hit)
      }),
    ).toBe(true)
    // the tray counts up to the folder, and the book is filled once the reading ends
    await expect(tray(page)).toContainText('of 12', { timeout: 30_000 })
    await expect(
      page.getByText('12 photos from Trip', { exact: true }),
    ).toBeVisible({
      timeout: 30_000,
    })
    await expect
      .poll(async () => (await bookPhotos(page)).placed)
      .toEqual(BY_DATE)
  })

  test('K4: reduced motion is the kit\'s still form (scenario "04")', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await makeBook(page, twelve(), 'fly')
    await expect(making(page)).toHaveAttribute('data-phase', 'fly', {
      timeout: 30_000,
    })
    // nothing flies: the sorted sheet stands over the whole book, which fades in as the sheet fades out
    await expect(page.locator('.pk-mk-air .pk-mk-fly')).toHaveCount(0)
    await expect(page.locator('.pk-flatplan')).toHaveCSS('opacity', '0')
    await expect(making(page)).toHaveCSS('opacity', '1')
    const sheet = await tileBoxes(page)
    for (const t of sheet.tiles) {
      const n = Number(/p(\d+)/.exec(t.file)?.[1]) - 1
      expect(t.cell).toBe(RANK[n])
    }
    await hold(page, null)
    await made(page, '12 photos from Trip')
    await expect(page.locator('.pk-flatplan')).toHaveCSS('opacity', '1')
  })

  test("K5: the photos past the book's last page stay unplaced; the toast is the kit's", async ({
    page,
  }) => {
    test.setTimeout(180_000)
    // 130 small photos, taken one a minute: more than the largest book holds (two a spread, 120 pages at most)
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
    await made(page, '130 photos from Trip')
    const { gallery, placed } = await bookPhotos(page)
    expect(gallery).toHaveLength(130)
    expect(placed.length).toBeLessThan(130)
    // the tail of the date order is what is left over
    expect(placed).toEqual(files.slice(0, placed.length).map(([name]) => name))
    await expect(tray(page)).toContainText(`${String(placed.length)} of 130`)
  })
})
