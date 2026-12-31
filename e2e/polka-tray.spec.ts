// old-code-guard: T3 only adds the spreads its fill no longer adds (fill-adds-no-pages); its checks are kept
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { fillMadeBook } from './fixtures/madeBook'
import { pixelsAt } from './fixtures/paintProbe'
import { standInPng } from './fixtures/samplePhotos'

// The product's tray on the kit's Tray (Designer Spec rd-prod-w2 §8 P10, Musts T1–T8). Books are made from OPFS
// photo folders behind the folder dialog's double, as `polka-book-from-folder.spec.ts` does. T9 (saved interface
// size) has no place: the new tree has one size (D8).

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
    __trayWords?: string[]
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'

test.use({ viewport: { width: 1440, height: 900 } })

type FileSpec = readonly [name: string, bytes: number[]]

/** Twelve photos: ten 3600 × 2400 and two 120 × 80 (low-res on any page), each its own colour. */
const GROUNDS = [
  '#c0392b',
  '#2e86c1',
  '#28b463',
  '#d4ac0d',
  '#8e44ad',
  '#16a085',
  '#d35400',
  '#2c3e50',
  '#7f8c8d',
  '#e84393',
  '#00b894',
  '#6c5ce7',
]
const nameOf = (i: number) => `p${String(i + 1).padStart(2, '0')}.png`
const twelve = (): FileSpec[] =>
  GROUNDS.map((ground, i) => {
    const small = i >= 10
    return [
      nameOf(i),
      [...standInPng(small ? 120 : 3600, small ? 80 : 2400, ground)],
    ] as const
  })

/** Bytes that open as HEIC (`ftypheic`) and nothing else. */
const heic = (): number[] => {
  const b = Buffer.alloc(32)
  b.writeUInt32BE(32, 0)
  b.write('ftypheic', 4, 'ascii')
  return [...b]
}
/** A JPEG head and nothing after it (the old filmstrip's corrupt JPEG). */
const brokenJpeg = (): number[] => [
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]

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
      spreads: {
        id: string
        frames: { id: string; assetId?: string }[]
      }[]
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

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    a.dispatchBookOpForTests(bookOp)
  }, op)
}

const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')
const tiles = (page: Page) => tray(page).locator('.pk-tray-strip [data-photo]')
const tile = (page: Page, id: string) =>
  tray(page).locator(`.pk-tray-strip [data-photo="${id}"]`)
const counts = (page: Page) =>
  tray(page).locator('.pk-tray-l1 .pk-tray-mono').first()

/** `/`, the library `Polka`, then a book made from the OPFS folder `Trip` holding `files`. */
async function makeBook(
  page: Page,
  files: readonly FileSpec[],
  more: string[] = [],
) {
  await stubPicker(page, ['Polka', 'Trip', ...more])
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await folder(page, 'Trip', files)
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await settled(page)
}

/** The editor stands with its tray, no import runs and the making's show is over. The show outlives the import
 *  (its sort and flight play their kit time): while it reads or sorts the tray's row is a run, so `Check for new
 *  photos` waits (the kit's `busy`), and its flight ends on the whole book. */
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
  // the tray's second row is its filter again, not a run
  await expect(
    tray(page).getByRole('switch', { name: 'Unplaced' }),
  ).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** The spread frames holding a photo, in the book's order. */
async function placedFrames(page: Page) {
  const { spreads } = await api(page)
  return spreads.flatMap((s) =>
    s.frames
      .filter((f) => f.assetId !== undefined)
      .map((f) => ({
        spreadId: s.id,
        frameId: f.id,
        assetId: f.assetId ?? '',
      })),
  )
}

/** Every photo off the spreads. */
async function unplaceAll(page: Page) {
  for (const f of await placedFrames(page)) {
    await dispatch(page, {
      type: 'unplace',
      spreadId: f.spreadId,
      frameId: f.frameId,
    })
  }
}

/** The file names of the strip's tiles, in order. */
async function stripNames(page: Page) {
  const { names } = await api(page)
  const ids = await tiles(page).evaluateAll((els) =>
    els.map((el) => el.getAttribute('data-photo') ?? ''),
  )
  return ids.map((id) => names[id] ?? id)
}

const box = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const r = el.getBoundingClientRect()
      return { x: r.x, y: r.y, width: r.width, height: r.height }
    })

/** `value`, or a failed run naming `what`. */
function need<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`)
  return value
}

const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const near = (a: number[] | undefined, b: number[], tol = 24) =>
  a !== undefined && b.every((v, i) => Math.abs((a[i] ?? 0) - v) <= tol)

/** What stands at the centre of the locator's box is inside it (no layer over it). */
const onTop = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const r = el.getBoundingClientRect()
      const hit = document.elementFromPoint(
        r.x + r.width / 2,
        r.y + r.height / 2,
      )
      return hit !== null && el.contains(hit)
    })

test('T1 a 12-photo folder: the tray at the foot, its counts, tiles painted', async ({
  page,
}) => {
  await makeBook(page, twelve())
  await expect(tiles(page)).toHaveCount(12)
  const inBook = new Set((await placedFrames(page)).map((f) => f.assetId))
  await expect(counts(page)).toHaveText(`${String(inBook.size)} of 12 placed`)
  await expect(tray(page).locator('.pk-tray-folder')).toHaveText('Trip')

  // full width at the window's foot; the default tile is 7.1 % of 900 (63.9 px), the tray 33 px more
  // (the footer: 16 px in at the sides, a 1 px line on top)
  const foot = await box(page, '.pk-frame-tray')
  expect(foot).toEqual({ x: 0, y: 802, width: 1440, height: 98 })
  const t = await box(page, '.pk-frame-tray > .pk-tray')
  expect(t).toEqual({ x: 16, y: 803, width: 1408, height: 97 })
  const first = await box(page, '.pk-tray-strip [data-photo]')
  expect(first.height).toBeCloseTo(63.9, 0)
  expect(first.width).toBeCloseTo(63.9 * 1.5, 0)

  // painted: with every photo off the pages, each of the first tiles shows its own picture
  await unplaceAll(page)
  await expect(counts(page)).toHaveText('0 of 12 placed')
  expect(await onTop(page, '.pk-tray-strip [data-photo]')).toBe(true)
  const { names } = await api(page)
  for (const el of (await tiles(page).all()).slice(0, 3)) {
    const id = (await el.getAttribute('data-photo')) ?? ''
    const ground = GROUNDS[Number(/p(\d+)/.exec(names[id] ?? '')?.[1]) - 1]
    await expect
      .poll(async () => {
        const [px] = await pixelsAt(el, [{ x: 50, y: 40 }])
        return near(px, rgb(ground ?? '#000000'))
      })
      .toBe(true)
  }
})

test('T2 a folder change reads the photos, three files not added with their reasons', async ({
  page,
}) => {
  await makeBook(page, twelve().slice(0, 3), ['Mixed'])
  // Trip's 3 on the pages, so they stay in the tray after the change
  await fillMadeBook(page, 3)
  await folder(page, 'Mixed', [
    ...twelve().slice(3),
    ['scan.tiff', [0x49, 0x49, 0x2a, 0, 1, 2, 3, 4]],
    ['phone.heic', heic()],
    ['broken.jpg', brokenJpeg()],
  ])
  // every word the tray's progress row says while it runs
  await page.evaluate(() => {
    window.__trayWords = []
    new MutationObserver(() => {
      const row = document.querySelector('.pk-tray-l2')?.textContent ?? ''
      if (row.length > 0) window.__trayWords?.push(row)
    }).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
    })
  })
  await tray(page).locator('.pk-tray-folder').click()
  await page.getByRole('menuitem', { name: 'Change photo folder…' }).click()
  const question = page.getByRole('dialog', {
    name: 'Change the photo folder?',
  })
  await expect(question).toContainText(
    'The tray shows the photos of Trip. Photos already on the pages stay where they are',
  )
  await question.getByRole('button', { name: 'Choose a folder…' }).click()
  await expect(tray(page).locator('.pk-tray-folder')).toHaveText('Mixed', {
    timeout: 30_000,
  })
  await settled(page)
  expect(
    await page.evaluate(() =>
      window.__trayWords?.some((w) => w.startsWith('Reading photos')),
    ),
  ).toBe(true)

  // all three are named: the TIFF is a format Polka does not read (no tile); the HEIC, by its head at import
  // (thumbs-for-drawn-tiles), and the broken JPEG, by a tile's thumb ask running its deferred decode (#1452). Neither
  // stays in the strip: the HEIC is never offered as a photo; the broken JPEG, on no page and with no making under
  // way, leaves it. Neither is
  // counted among the photos read: the other 9 of Mixed, and Trip's 3 stay in the tray as they are on the pages
  // (folder-change-keeps-the-pages): the other 12.
  const link = tray(page).getByRole('button', { name: '3 not added' })
  await expect(link).toBeVisible({ timeout: 30_000 })
  await link.click()
  const list = page.getByRole('dialog')
  await expect(list).toContainText('3 files in Mixed were not added')
  for (const words of [
    'scan.tiff',
    'Not a photo format Polka reads',
    'phone.heic',
    'HEIC, which Chrome cannot open',
    'broken.jpg',
    'Could not be read',
    'The other 12 are in the tray.',
  ]) {
    await expect(list).toContainText(words)
  }
  await page.keyboard.press('Escape')
  expect((await stripNames(page)).sort()).toEqual(
    twelve()
      .map(([n]) => n)
      .sort(),
  )
  expect(await page.evaluate(() => window.__pickerCalls)).toBe(3)
})

test('T2 a folder dialog closed without a choice changes nothing', async ({
  page,
}) => {
  await makeBook(page, twelve().slice(0, 3), ['abort'])
  await tray(page).locator('.pk-tray-folder').click()
  await page.getByRole('menuitem', { name: 'Change photo folder…' }).click()
  await page.getByRole('button', { name: 'Choose a folder…' }).click()
  await expect.poll(() => page.evaluate(() => window.__pickerCalls)).toBe(3)
  await expect(tray(page).locator('.pk-tray-folder')).toHaveText('Trip')
  await expect(tiles(page)).toHaveCount(3)
})

test('T3 Unplaced, every photo placed, and the sort menu', async ({ page }) => {
  await makeBook(page, twelve())
  await unplaceAll(page)
  const sw = tray(page).getByRole('switch', { name: 'Unplaced' })
  await sw.click({ force: true })
  await expect(tiles(page)).toHaveCount(12)

  // the sort: File name, Date taken, back to Added order (the folder's)
  const added = await stripNames(page)
  await tray(page)
    .getByRole('button', { name: /^Sort: / })
    .click()
  await page.getByRole('menuitemradio', { name: 'File name' }).click()
  await expect(
    tray(page).getByRole('button', { name: 'Sort: File name' }),
  ).toBeVisible()
  expect(await stripNames(page)).toEqual(
    [...added].sort((a, b) => a.localeCompare(b)),
  )
  await tray(page)
    .getByRole('button', { name: /^Sort: / })
    .click()
  await page.getByRole('menuitemradio', { name: 'Added order' }).click()
  expect(await stripNames(page)).toEqual(added)

  // fill: every photo goes into the book, the strip under Unplaced empties to its line. The fill adds no pages
  // (fill-adds-no-pages): the new book's 4 frames take 4, so four spreads come first, frames for the other 8
  for (let k = 0; k < 4; k += 1)
    await dispatch(page, { type: 'addSpread', index: 1 })
  await tray(page).getByRole('button', { name: 'Fill empty frames' }).click()
  await expect(counts(page)).toHaveText('12 of 12 placed')
  const none = tray(page).locator('.pk-tray-none')
  await expect(none).toContainText('Every photo is in the book.')
  await expect(none).toContainText('Switch Unplaced off to see all 12.')
  expect(await onTop(page, '.pk-tray-none b')).toBe(true)
  await expect(
    tray(page).getByRole('button', { name: 'Fill empty frames' }),
  ).toHaveAttribute('aria-disabled', 'true')

  // Unplaced off: the placed photos are back, each with its tick
  await sw.click({ force: true })
  await expect(tiles(page)).toHaveCount(12)
  await expect(tray(page).locator('.pk-tile-mark')).toHaveCount(12)
})

test('T4 the low-res counter counts the two small photos; no tile badge', async ({
  page,
}) => {
  await makeBook(page, twelve())
  const lowRes = tray(page).locator('.pk-tray-qlink')
  await expect(lowRes).toHaveText('2 low-res')
  await lowRes.click()
  expect((await stripNames(page)).sort()).toEqual([nameOf(10), nameOf(11)])
  // the one counter: nothing on the tiles says low-res
  await expect(tray(page).locator('.pk-tray-strip')).not.toContainText(
    /low-res/i,
  )
})

test('T5 a photo only on the cover: no tick, counted unplaced', async ({
  page,
}) => {
  await makeBook(page, twelve())
  await fillMadeBook(page, 12)
  const f = need((await placedFrames(page))[0], 'a placed photo')
  const others = (await placedFrames(page)).filter(
    (p) => p.assetId === f.assetId,
  )
  for (const p of others) {
    await dispatch(page, {
      type: 'unplace',
      spreadId: p.spreadId,
      frameId: p.frameId,
    })
  }
  await dispatch(page, { type: 'setCoverPhoto', assetId: f.assetId })
  const inBook = new Set((await placedFrames(page)).map((p) => p.assetId))
  await expect(counts(page)).toHaveText(`${String(inBook.size)} of 12 placed`)
  const t = tile(page, f.assetId)
  await expect(t).not.toHaveAttribute('data-placed', '')
  await expect(t.locator('.pk-tile-mark')).toHaveCount(0)
  // paint: where a tick stands (4 px in from the lower right), the cover photo's tile shows its picture
  const b = need(await t.boundingBox(), 'the tile box')
  const mark = await page.evaluate(
    ([x, y]) =>
      document
        .elementsFromPoint(x, y)
        .some((el) => el.classList.contains('pk-tile-mark')),
    [b.x + b.width - 11, b.y + b.height - 11] as const,
  )
  expect(mark).toBe(false)
  // the strip with Unplaced on keeps it
  await tray(page)
    .getByRole('switch', { name: 'Unplaced' })
    .click({ force: true })
  await expect(t).toBeVisible()
})

test('T6 a tick click opens the spread with the photo picked', async ({
  page,
}) => {
  await makeBook(page, twelve())
  await fillMadeBook(page, 12)
  const frames = await placedFrames(page)
  const f = need(frames[frames.length - 1], 'a placed photo')
  await expect(page.locator('.po-spread')).toHaveCount(0)
  await tile(page, f.assetId).click()
  const spread = page.locator('.po-spread')
  const first = frames.find((p) => p.assetId === f.assetId)
  await expect(spread).toHaveAttribute('data-picked', first?.frameId ?? '')
  // an unplaced photo's click only picks it
  await unplaceAll(page)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await tile(page, f.assetId).click()
  await expect(tile(page, f.assetId)).toHaveAttribute('aria-selected', 'true')
})

test('T7 the tray handle resizes it and the height holds after a reload', async ({
  page,
}) => {
  await makeBook(page, twelve().slice(0, 3))
  const handle = tray(page).locator('.pk-tray-handle')
  const h = need(await handle.boundingBox(), 'the handle box')
  await page.mouse.move(h.x + 200, h.y + h.height / 2)
  await page.mouse.down()
  await page.mouse.move(h.x + 200, h.y + h.height / 2 - 12, { steps: 4 })
  await page.mouse.move(h.x + 200, h.y + h.height / 2 - 24, { steps: 4 })
  await page.mouse.up()
  const grown = await box(page, '.pk-frame-tray > .pk-tray')
  expect(grown.height).toBe(121)
  expect(grown.y + grown.height).toBe(900)
  await expect(handle).toHaveAttribute('aria-valuenow', '88')
  expect(
    await page.evaluate(() => localStorage.getItem('photobooks.polka.tray.v1')),
  ).not.toBeNull()

  await page.reload()
  await settled(page)
  const kept = await box(page, '.pk-frame-tray > .pk-tray')
  expect(kept.height).toBe(121)
  expect(kept.y + kept.height).toBe(900)
  await expect(tray(page).locator('.pk-tray-handle')).toHaveAttribute(
    'aria-valuenow',
    '88',
  )

  // a double click returns to the default and forgets the height
  await tray(page).locator('.pk-tray-handle').dblclick()
  await expect
    .poll(async () => (await box(page, '.pk-frame-tray > .pk-tray')).height)
    .toBe(97)
  expect(
    await page.evaluate(() => localStorage.getItem('photobooks.polka.tray.v1')),
  ).toBeNull()
})

test('T8 import, order and jump of the old filmstrip on the new tray', async ({
  page,
}) => {
  // import: one folder adds every photo, in the folder's order (filmstrip "one folder import adds multiple photos")
  await makeBook(page, twelve())
  const { gallery, names } = await api(page)
  expect(gallery).toHaveLength(12)
  await unplaceAll(page)
  expect(await stripNames(page)).toEqual(gallery.map((id) => names[id]))
  // Check for new photos: two more in the folder, the note says so
  await folder(page, 'Trip', [
    ['p13.png', [...standInPng(2400, 1600, '#123456')]],
    ['p14.png', [...standInPng(2400, 1600, '#654321')]],
  ])
  await tray(page).locator('.pk-tray-folder').click()
  await page.getByRole('menuitem', { name: 'Check for new photos' }).click()
  await expect(page.locator('.pk-toast:not([data-exiting])')).toContainText(
    '2 new photos',
    { timeout: 30_000 },
  )
  await expect(tiles(page)).toHaveCount(14)
  // jump (placed-badge "clicks cycle the places"): a photo in two frames goes to the next on each click
  const { spreads } = await api(page)
  const empty = spreads.flatMap((s) =>
    s.frames.map((f) => ({ spreadId: s.id, frameId: f.id })),
  )
  const a = need(empty[0], 'a first frame')
  const b = need(empty[1], 'a second frame')
  const id = gallery[0] ?? ''
  for (const at of [a, b]) {
    await dispatch(page, { type: 'place', ...at, assetId: id })
  }
  await tile(page, id).click()
  await expect(page.locator('.po-spread')).toHaveAttribute(
    'data-picked',
    a.frameId,
  )
  await tile(page, id).click()
  await expect(page.locator('.po-spread')).toHaveAttribute(
    'data-picked',
    b.frameId,
  )
})
