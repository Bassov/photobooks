import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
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
          const root = await navigator.storage.getDirectory()
          return root.getDirectoryHandle(answer, { create: true })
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

/** `?ui=polka`, the library `Polka`, then a book made from the OPFS folder `Trip` holding `files`. */
async function makeBook(page: Page, files: readonly FileSpec[]) {
  await doubles(page)
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/?ui=polka')
  await answerNext(page, ['Polka', 'Trip'])
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await folder(page, 'Trip', files)
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await settled(page)
  await expect(page.locator('.pk-toast:not([data-exiting])')).toContainText(
    `${String(files.length)} photos from Trip`,
    { timeout: 30_000 },
  )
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
