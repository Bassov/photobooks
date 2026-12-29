import type { Browser, Locator, Page } from '@playwright/test'
// @ts-expect-error -- a plain .mjs script with no types (polka-cover-pdf-back-band uses it too)
import { pdfjsDir, renderPdfPages } from '../scripts/pdf-pages.mjs'
import { expect, test } from './fixtures/coverage'
import { fillMadeBook } from './fixtures/madeBook'
import { pixelsAt } from './fixtures/paintProbe'
import { closeFinishSheet } from './fixtures/polkaHost'
import { polkaPrint, readExportBytes } from './fixtures/printJob'
import { standInPng } from './fixtures/samplePhotos'

// Change photo folder never empties the pages (folder-change-keeps-the-pages). The tester's steps: a book made
// from `Trip` (30 photos), a reload where Chrome asks again for `Trip` and the ask is refused, then `Trip` picked
// again through Change photo folder… — the photos stay in their frames, also after the next reload. Another folder
// leaves the placed photos where they are and takes only the old folder's unplaced ones out of the tray. Folders
// are OPFS directories behind the folder dialog's double; Chrome's ask for `Trip` is a double on
// `FileSystemHandle` (OPFS handles are always granted).

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
/** The folder dialog's next answers (a reload keeps them). */
const ANSWERS = 'pk-test-picker-answers'
/** Set: Chrome asks again for `Trip` and the ask is refused, until `Trip` is picked. */
const DENY = 'pk-test-trip-denied'

test.use({ viewport: { width: 1440, height: 900 } })

type FileSpec = readonly [name: string, bytes: number[]]

/** `count` photos `p01.png`…, each its own colour. */
const photos = (count: number, prefix = 'p'): FileSpec[] =>
  Array.from({ length: count }, (_, i) => {
    const level = (i * 47) % 200
    const ground = `#${[200 - level, 40 + level / 2, 30 + level]
      .map((v) => Math.round(v).toString(16).padStart(2, '0'))
      .join('')}`
    return [
      `${prefix}${String(i + 1).padStart(2, '0')}.png`,
      [...standInPng(600, 400, ground)],
    ] as const
  })

async function doubles(page: Page) {
  await page.addInitScript(
    ({ answersKey, denyKey }) => {
      Object.defineProperty(window, 'showDirectoryPicker', {
        configurable: true,
        value: async () => {
          const queue = JSON.parse(
            sessionStorage.getItem(answersKey) ?? '[]',
          ) as string[]
          const answer = queue.shift()
          sessionStorage.setItem(answersKey, JSON.stringify(queue))
          if (answer === undefined) {
            throw new DOMException('closed', 'AbortError')
          }
          if (answer === 'Trip') sessionStorage.removeItem(denyKey)
          // `Moved/Trip`: the folder Trip inside Moved
          let dir = await navigator.storage.getDirectory()
          for (const part of answer.split('/')) {
            dir = await dir.getDirectoryHandle(part, { create: true })
          }
          return dir
        },
      })
      type Ask = (d?: unknown) => Promise<PermissionState>
      const proto = FileSystemHandle.prototype as unknown as {
        queryPermission?: Ask
        requestPermission?: Ask
      }
      const query = proto.queryPermission
      const request = proto.requestPermission
      const denied = (handle: FileSystemHandle) =>
        handle.name === 'Trip' && sessionStorage.getItem(denyKey) === '1'
      proto.queryPermission = function (this: FileSystemHandle, d) {
        if (denied(this)) return Promise.resolve('prompt')
        return query ? query.call(this, d) : Promise.resolve('granted')
      }
      proto.requestPermission = function (this: FileSystemHandle, d) {
        if (denied(this)) return Promise.resolve('denied')
        return request ? request.call(this, d) : Promise.resolve('granted')
      }
    },
    { answersKey: ANSWERS, denyKey: DENY },
  )
}

const answerNext = (page: Page, answers: string[]) =>
  page.evaluate(
    ({ key, given }) => {
      sessionStorage.setItem(key, JSON.stringify(given))
    },
    { key: ANSWERS, given: answers },
  )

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
      assets: Record<string, { relativePath?: string; sourceRootId?: string }>
      spreads: { id: string; frames: { id: string; assetId?: string }[] }[]
    }
    importRunning: boolean
  }
  dispatchBookOpForTests: (op: Record<string, unknown>) => void
}

const api = (page: Page) =>
  page.evaluate(() => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    const { book, importRunning } = a.getBookStoreSnapshot()
    const names: Record<string, string> = {}
    for (const [id, asset] of Object.entries(book.assets)) {
      names[id] = asset.relativePath?.split('/').pop() ?? id
    }
    return {
      gallery: book.gallery,
      spreads: book.spreads,
      names,
      importRunning,
    }
  })

/** The placed frames, in the book's order, with their photo's file name ('' when the book has no such photo). */
async function placed(page: Page) {
  const { spreads, names } = await api(page)
  return spreads.flatMap((s) =>
    s.frames
      .filter((f) => f.assetId !== undefined)
      .map((f) => ({
        spreadId: s.id,
        frameId: f.id,
        assetId: f.assetId ?? '',
        name: names[f.assetId ?? ''] ?? '',
      })),
  )
}

const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')

/** `value`, or a failed run naming `what`. */
function need<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`no ${what}`)
  return value
}

async function settled(page: Page) {
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
    { timeout: 30_000 },
  )
  await expect(tray(page)).toBeVisible({ timeout: 30_000 })
  await expect
    .poll(async () => (await api(page)).importRunning, { timeout: 30_000 })
    .toBe(false)
  await expect(page.locator('.pk-making')).toHaveCount(0)
}

/** `/`, the library `Polka`, then a book made from the OPFS folder `Trip` holding `files`. */
async function makeBook(page: Page, files: readonly FileSpec[]) {
  await doubles(page)
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/')
  await answerNext(page, ['Polka', 'Trip'])
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await folder(page, 'Trip', files)
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await settled(page)
  // the new book starts empty: the tray's Fill empty frames lays it out
  await fillMadeBook(page, files.length)
}

/** `Change photo folder…` in the tray's folder menu, confirmed; the folder dialog answers `name`. */
async function changeFolderTo(page: Page, name: string) {
  await answerNext(page, [name])
  await tray(page).locator('.pk-tray-folder').click()
  await page.getByRole('menuitem', { name: 'Change photo folder…' }).click()
  const question = page.getByRole('dialog', {
    name: 'Change the photo folder?',
  })
  await expect(question).toContainText(
    'Photos already on the pages stay where they are',
  )
  await question.getByRole('button', { name: 'Choose a folder…' }).click()
  await expect(question).toHaveCount(0)
}

/** The book saved, then opened again. */
async function reopen(page: Page) {
  await page.keyboard.press('Control+s')
  await page.reload()
  await settled(page)
}

/** The whole book's cell `Pages 2–3` paints photos: of a 12 × 6 grid of points across it, a sixth or more in a
 *  strong colour (paper, an empty frame and the chrome are near-grey; every stand-in here is a strong colour). */
async function spreadPaintsPhotos(page: Page) {
  const cell = page.getByRole('group', { name: 'Pages 2–3', exact: true })
  await expect(cell).toBeVisible({ timeout: 30_000 })
  await expect
    .poll(
      async () => {
        const box = await cell.boundingBox()
        const [w, h] = [box?.width ?? 0, box?.height ?? 0]
        const points = Array.from({ length: 72 }, (_, i) => ({
          x: Math.round(((i % 12) + 0.5) * (w / 12)),
          y: Math.round((Math.floor(i / 12) + 0.5) * (h / 6)),
        }))
        const px = await pixelsAt(cell, points)
        return px.filter(
          ([r = 0, g = 0, b = 0]) => Math.max(r, g, b) - Math.min(r, g, b) > 40,
        ).length
      },
      { timeout: 30_000 },
    )
    .toBeGreaterThanOrEqual(12)
}

test('F1 Trip picked again after a refused ask keeps all 30 photos in their frames, also after a reload', async ({
  page,
}) => {
  test.setTimeout(150_000)
  await makeBook(page, photos(30))
  const before = await placed(page)
  expect(before).toHaveLength(30)

  // a new visit: Chrome asks again for Trip, and the ask is refused
  await page.evaluate((key) => {
    sessionStorage.setItem(key, '1')
  }, DENY)
  await reopen(page)
  const allow = tray(page).getByRole('button', {
    name: /Allow access to\s*Trip/,
  })
  await expect(allow).toBeVisible({ timeout: 30_000 })
  await allow.click()
  // refused: the tray says so and keeps the button to ask again
  await expect(tray(page).locator('.pk-traynotice')).toContainText(
    'Access to Trip was refused.',
    { timeout: 15_000 },
  )
  await expect(allow).toBeVisible()

  // Trip picked again through Change photo folder…
  await changeFolderTo(page, 'Trip')
  await settled(page)
  await expect(tray(page).locator('.pk-tray-folder')).toHaveText('Trip')
  await expect
    .poll(async () => (await placed(page)).map((f) => f.name), {
      timeout: 30_000,
    })
    .toEqual(before.map((f) => f.name))
  expect(await placed(page)).toEqual(before)
  expect((await api(page)).gallery).toHaveLength(30)
  await spreadPaintsPhotos(page)

  await reopen(page)
  // the reopened book reaches the store a moment after the editor stands
  await expect
    .poll(async () => await placed(page), { timeout: 30_000 })
    .toEqual(before)
  expect((await api(page)).gallery).toHaveLength(30)
  await spreadPaintsPhotos(page)
})

test('F2 another folder keeps the placed photos and takes only the unplaced ones of Trip out of the tray', async ({
  page,
}) => {
  test.setTimeout(150_000)
  await makeBook(page, photos(6))
  const all = await placed(page)
  const [first, ...kept] = all
  const loose = need(first, 'placed photo')
  await page.evaluate(
    (op) => {
      const a = window.__photobooksProject as unknown as Api | undefined
      if (!a) throw new Error('no test api')
      a.dispatchBookOpForTests(op)
    },
    { type: 'unplace', spreadId: loose.spreadId, frameId: loose.frameId },
  )
  await expect.poll(async () => (await placed(page)).length).toBe(kept.length)

  await folder(page, 'Other', photos(3, 'o'))
  await changeFolderTo(page, 'Other')
  await expect(tray(page).locator('.pk-tray-folder')).toHaveText('Other', {
    timeout: 30_000,
  })
  await settled(page)

  expect(await placed(page)).toEqual(kept)
  const { gallery, names } = await api(page)
  expect(gallery.map((id) => names[id]).sort()).toEqual(
    [...kept.map((f) => f.name), 'o01.png', 'o02.png', 'o03.png'].sort(),
  )
  expect(gallery).not.toContain(loose.assetId)
  await spreadPaintsPhotos(page)
})

// folder-change-keeps-the-photo: a file of the new folder at a placed photo's path is that photo only when it is the
// same file (size and date); another one is a tile of its own, and the page and the PDF keep the photo picked first.

const LIBRARY = 'Polka'
/** `p01.png` of `photos()`: its ground. */
const P01 = [200, 40, 30] as const
/** The other `p01.png`: another size and another colour, which no photo of `photos()` comes near. */
const SWAP = [0, 224, 0] as const
const swapPng = (): number[] => [...standInPng(500, 500, '#00e000', '#00e000')]

type Rgb = readonly number[]
const near = (px: Rgb, rgb: Rgb) =>
  [0, 1, 2].every((i) => Math.abs((px[i] ?? NaN) - (rgb[i] ?? NaN)) <= 24)

/** Points of `box` painted near `P01` and near `SWAP`, of a 40 × 24 grid across it. */
async function paintCounts(box: Locator) {
  await expect(box).toBeVisible({ timeout: 30_000 })
  const rect = need((await box.boundingBox()) ?? undefined, 'the box')
  const points = Array.from({ length: 960 }, (_, i) => ({
    x: Math.round(((i % 40) + 0.5) * (rect.width / 40)),
    y: Math.round((Math.floor(i / 40) + 0.5) * (rect.height / 24)),
  }))
  const px = await pixelsAt(box, points)
  return {
    p01: px.filter((p) => near(p, P01)).length,
    swap: px.filter((p) => near(p, SWAP)).length,
  }
}

/** Save PDF run to its end; of the pages PDF's pixels (each 4th px of each 4th row), those near `P01` and `SWAP`. */
async function pdfCounts(page: Page, browser: Browser) {
  const [file] = await polkaPrint(page)
  await closeFinishSheet(page)
  const bytes = await readExportBytes(page, LIBRARY, need(file, 'the PDF'))
  const rendered = (await renderPdfPages({
    browser,
    bytes: Buffer.from(bytes),
    libDir: (pdfjsDir as () => string)(),
    scale: 0.25,
  })) as { pages: { png: Buffer }[] }
  const blank = await browser.newPage()
  try {
    return await blank.evaluate(
      async ({ pngs, p01, swap }) => {
        const close = (d: Uint8ClampedArray, at: number, rgb: number[]) =>
          [0, 1, 2].every(
            (i) => Math.abs((d[at + i] ?? NaN) - (rgb[i] ?? NaN)) <= 24,
          )
        const counts = { p01: 0, swap: 0 }
        for (const b64 of pngs) {
          const blob = new Blob([
            Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)),
          ])
          const image = await createImageBitmap(blob)
          const canvas = new OffscreenCanvas(image.width, image.height)
          const ctx = canvas.getContext('2d')
          if (ctx === null) throw new Error('no 2d')
          ctx.drawImage(image, 0, 0)
          const { data, width, height } = ctx.getImageData(
            0,
            0,
            image.width,
            image.height,
          )
          for (let y = 0; y < height; y += 4) {
            for (let x = 0; x < width; x += 4) {
              const at = (y * width + x) * 4
              if (close(data, at, p01)) counts.p01 += 1
              if (close(data, at, swap)) counts.swap += 1
            }
          }
        }
        return counts
      },
      {
        pngs: rendered.pages.map((one) => one.png.toString('base64')),
        p01: [...P01],
        swap: [...SWAP],
      },
    )
  } finally {
    await blank.close()
  }
}

/** The pages of the book (the grid of cells, the tray left out). */
const bookPages = (page: Page) => page.locator('.pk-fp-grid')

/** Each placed photo's folder id. */
const placedRoots = (page: Page) =>
  page.evaluate(() => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    const { book } = a.getBookStoreSnapshot()
    return book.spreads.flatMap((s) =>
      s.frames.flatMap((f) =>
        f.assetId === undefined
          ? []
          : [book.assets[f.assetId]?.sourceRootId ?? ''],
      ),
    )
  })

test('F3 another folder with another p01.png keeps the placed p01 on the page and in the PDF, the other a tile of its own, also after a reload', async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000)
  await makeBook(page, photos(6))
  const before = await placed(page)
  expect(before.map((f) => f.name)).toContain('p01.png')
  const original = need(
    before.find((f) => f.name === 'p01.png'),
    'placed p01',
  )

  await folder(page, 'Other', [['p01.png', swapPng()], ...photos(1, 'o')])
  await changeFolderTo(page, 'Other')
  await expect(tray(page).locator('.pk-tray-folder')).toHaveText('Other', {
    timeout: 30_000,
  })
  await settled(page)

  // the placed p01 is the one picked first; the other p01 has its own id
  expect(await placed(page)).toEqual(before)
  const { gallery, names } = await api(page)
  expect(gallery.filter((id) => names[id] === 'p01.png')).toHaveLength(2)
  expect(gallery).toHaveLength(8)
  const other = need(
    gallery.find((id) => names[id] === 'p01.png' && id !== original.assetId),
    'the other p01',
  )
  expect(other).not.toBe(original.assetId)

  // the page paints the first p01, the tray the other one too
  await expect
    .poll(async () => (await paintCounts(bookPages(page))).p01, {
      timeout: 30_000,
    })
    .toBeGreaterThan(0)
  expect((await paintCounts(bookPages(page))).swap).toBe(0)
  await expect
    .poll(async () => (await paintCounts(tray(page))).swap, {
      timeout: 30_000,
    })
    .toBeGreaterThan(0)

  // the PDF prints the first p01, never the other
  const printed = await pdfCounts(page, browser)
  expect(printed.swap).toBe(0)
  expect(printed.p01).toBeGreaterThan(0)

  await reopen(page)
  await expect
    .poll(async () => await placed(page), { timeout: 30_000 })
    .toEqual(before)
  const reopened = await api(page)
  expect(
    reopened.gallery.filter((id) => reopened.names[id] === 'p01.png'),
  ).toHaveLength(2)
  // the new visit holds no access to Trip: its placed photos read "missing" (the other p01 is not put in its frame),
  // the tray still paints the other p01
  await expect(
    tray(page).getByRole('button', { name: '6 missing' }),
  ).toBeVisible({ timeout: 30_000 })
  await expect
    .poll(async () => (await paintCounts(tray(page))).swap, {
      timeout: 30_000,
    })
    .toBeGreaterThan(0)
  expect((await paintCounts(bookPages(page))).swap).toBe(0)
  // the PDF prints the missing photo as an empty frame, never as the other p01
  expect(await pdfCounts(page, browser)).toEqual({ p01: 0, swap: 0 })
})

test('F4 the same folder at another place reattaches every placed photo, in the PDF too, also after a reload', async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000)
  await makeBook(page, photos(6))
  const before = await placed(page)
  expect(before).toHaveLength(6)
  const [oldRoot] = await placedRoots(page)

  // Trip moved to Moved/Trip: the same files (size and date), Trip left empty
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory()
    const trip = await root.getDirectoryHandle('Trip')
    const moved = await (
      await root.getDirectoryHandle('Moved', { create: true })
    ).getDirectoryHandle('Trip', { create: true })
    const files: FileSystemFileHandle[] = []
    for await (const handle of trip.values()) {
      if (handle.kind === 'file') files.push(handle)
    }
    for (const file of files) {
      await (
        file as FileSystemFileHandle & {
          move: (to: FileSystemDirectoryHandle) => Promise<void>
        }
      ).move(moved)
    }
  })
  await changeFolderTo(page, 'Moved/Trip')
  await settled(page)
  await expect
    .poll(async () => (await placed(page)).map((f) => f.name), {
      timeout: 30_000,
    })
    .toEqual(before.map((f) => f.name))
  // every placed photo is the one it was, now read from the moved folder; no tile twice
  expect(await placed(page)).toEqual(before)
  expect((await api(page)).gallery).toHaveLength(6)
  const roots = new Set(await placedRoots(page))
  expect(roots.size).toBe(1)
  expect(roots.has(need(oldRoot, 'the old folder id'))).toBe(false)
  await spreadPaintsPhotos(page)
  expect((await pdfCounts(page, browser)).p01).toBeGreaterThan(0)

  await reopen(page)
  await expect
    .poll(async () => await placed(page), { timeout: 30_000 })
    .toEqual(before)
  expect((await api(page)).gallery).toHaveLength(6)
  await spreadPaintsPhotos(page)
  // the new visit reads every placed photo from the moved folder: none is missing
  await expect(tray(page).locator('.pk-tray-folder')).toHaveText('Trip')
  await expect(tray(page).getByRole('button', { name: /missing/ })).toHaveCount(
    0,
  )
  expect((await pdfCounts(page, browser)).p01).toBeGreaterThan(0)
})
