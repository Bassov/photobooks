import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { resting } from './fixtures/restingBoxes'
import { standInPng } from './fixtures/samplePhotos'

// Removing photos from the product's tray (Designer Spec rd-prod-w2 §8 P19, Musts V1, V2, V4; UI ref `tray-photos`).
// Books are made from OPFS photo folders behind the folder dialog's double, as `polka-tray.spec.ts` does. V3 (the
// folder's access notice) and the tile's cross wait for kit `TrayNotice` and `TileCross` to pass the product's
// `exactOptionalPropertyTypes` (held back from the kit door).

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
const INK = 'rgb(18, 19, 17)'

test.use({ viewport: { width: 1440, height: 900 } })

type FileSpec = readonly [name: string, bytes: number[]]

/** Eight photos, each its own colour. */
const GROUNDS = [
  '#c0392b',
  '#2e86c1',
  '#28b463',
  '#d4ac0d',
  '#8e44ad',
  '#16a085',
  '#d35400',
  '#e84393',
]
const nameOf = (i: number) => `p${String(i + 1).padStart(2, '0')}.png`
const eight = (): FileSpec[] =>
  GROUNDS.map((ground, i) => [nameOf(i), [...standInPng(3600, 2400, ground)]])

async function stubPicker(page: Page, answers: string[]) {
  await page.addInitScript((given) => {
    window.__pickerCalls = 0
    window.__pickerAnswers = given
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      value: async () => {
        const answer = window.__pickerAnswers?.[window.__pickerCalls ?? 0]
        window.__pickerCalls = (window.__pickerCalls ?? 0) + 1
        if (answer === undefined) throw new DOMException('closed', 'AbortError')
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
const dialog = (page: Page) => page.getByRole('alertdialog')
const toast = (page: Page) => page.locator('.pk-toast:not([data-exiting])')

/** `?ui=polka`, the library `Polka`, then a book made from the OPFS folder `Trip` holding eight photos. */
async function makeBook(page: Page) {
  await stubPicker(page, ['Polka', 'Trip'])
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  // the page's clock runs as the real one until a test holds it
  await page.clock.install()
  await page.goto('/?ui=polka')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await folder(page, 'Trip', eight())
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
    { timeout: 30_000 },
  )
  await expect(tiles(page)).toHaveCount(8, { timeout: 30_000 })
  await expect
    .poll(async () => (await api(page)).importRunning, { timeout: 30_000 })
    .toBe(false)
  // the making's show has ended: its closing toast stands
  await expect(toast(page)).toHaveText('8 photos from Trip', {
    timeout: 30_000,
  })
  await page.evaluate(() => document.fonts.ready)
}

/** The book's pages of spread `i` of `n`, as the kit's words name them. */
const pagesOf = (i: number, n: number) =>
  i === 0
    ? '1'
    : i === n - 1
      ? String(i * 2)
      : `${String(i * 2)}–${String(i * 2 + 1)}`

/** Each placed photo and the index of the first spread whose frame holds it. */
async function placedAt(page: Page) {
  const { spreads } = await api(page)
  const at = new Map<string, number>()
  spreads.forEach((s, i) => {
    for (const f of s.frames)
      if (f.assetId !== undefined && !at.has(f.assetId)) at.set(f.assetId, i)
  })
  return at
}

/** The photo's spread frames emptied. */
async function unplace(page: Page, assetId: string) {
  for (const s of (await api(page)).spreads)
    for (const f of s.frames)
      if (f.assetId === assetId)
        await dispatch(page, { type: 'unplace', spreadId: s.id, frameId: f.id })
}

const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const near = (a: number[] | undefined, b: number[], tol = 24) =>
  a !== undefined && b.every((v, i) => Math.abs((a[i] ?? 0) - v) <= tol)

/** Whether the whole book's page cells paint one of `grounds` anywhere on a 16 × 10 grid of points. */
async function framesShow(page: Page, grounds: readonly string[]) {
  const cells = page
    .getByRole('region', { name: 'Whole book' })
    .getByRole('group', { name: /^Pages? / })
  for (const cell of await cells.all()) {
    const b = await cell.boundingBox()
    if (b === null) continue
    const points = Array.from({ length: 160 }, (_, i) => ({
      x: (b.width * ((i % 16) + 0.5)) / 16,
      y: (b.height * (Math.floor(i / 16) + 0.5)) / 10,
    }))
    const pxs = await pixelsAt(cell, points)
    if (pxs.some((px) => grounds.some((g) => near(px, rgb(g), 12)))) return true
  }
  return false
}

const groundOf = (names: Record<string, string>, id: string) =>
  GROUNDS[Number(/p(\d+)/.exec(names[id] ?? '')?.[1]) - 1] ?? '#000000'

const leaveTiming = (t: Locator) =>
  t.evaluate((el) => {
    const a = el
      .getAnimations()
      .find(
        (x) => x instanceof CSSAnimation && x.animationName === 'pk-tray-leave',
      )
    return a?.effect?.getTiming().duration
  })

test('V1 three picked, two in frames, Del: the kit dialog, one toast without Undo, the tiles close in 240 ms, the frames empty', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await makeBook(page)
  const at = await placedAt(page)
  const placed = [...at.keys()]
  expect(placed.length).toBeGreaterThanOrEqual(3)
  const [a = '', b = '', c = ''] = placed
  // one photo out of every frame: the third picked is unplaced
  await unplace(page, c)
  await expect(tile(page, c)).not.toHaveAttribute('data-placed')
  const { names, spreads } = await api(page)
  const grounds = [a, b].map((id) => groundOf(names, id))
  await expect.poll(() => framesShow(page, grounds)).toBe(true)

  // a plain click on a placed tile goes to its spread: the unplaced one is picked first
  await tile(page, c).click()
  await tile(page, a).click({ modifiers: ['ControlOrMeta'] })
  await tile(page, b).click({ modifiers: ['ControlOrMeta'] })
  await expect(tray(page).locator('.pk-tray-picked')).toHaveText('3 selected')
  await page.keyboard.press('Delete')

  const d = dialog(page)
  await expect(d).toBeVisible()
  await expect(d.getByRole('heading')).toHaveText(
    'Remove 3 photos from the book?',
  )
  const where = [
    ...new Set([a, b].map((id) => pagesOf(at.get(id) ?? 0, spreads.length))),
  ]
  await expect(d.locator('.pk-dlg-mid')).toHaveText(
    `2 of them are in frames, on pages ${where.join(' and ')}. Those frames will be empty. The files stay in Trip.`,
  )
  // the kit's rect: 400 wide, centred on the window; its two buttons on top and the ink one painted
  const r = await resting(d)
  expect(Math.abs(r.width - 400)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(r.x + r.width / 2 - 720)).toBeLessThanOrEqual(0.5)
  const confirm = d.getByRole('button', { name: 'Remove photos' })
  const cancel = d.getByRole('button', { name: 'Cancel' })
  const cb = await resting(cancel)
  const rb = await resting(confirm)
  expect(Math.abs(cb.width - 76)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(rb.width - 130)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(rb.height - 34)).toBeLessThanOrEqual(0.5)
  const [ink] = await pixelsAt(confirm, [{ x: 6, y: rb.height / 2 }])
  expect(near(ink, rgb('#121311'), 4)).toBe(true)
  expect(
    await confirm.evaluate((el) => getComputedStyle(el).backgroundColor),
  ).toBe(INK)
  // held: the 240 ms of the closing up run on the page's clock, not the load's
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 100)
  await confirm.click()

  await expect(d).toHaveCount(0)
  await expect(toast(page)).toHaveCount(1)
  await expect(toast(page)).toHaveText('3 photos removed from the book')
  await expect(toast(page).getByRole('button')).toHaveCount(0)
  for (const id of [a, b, c])
    expect(await leaveTiming(tile(page, id))).toBe(240)
  await page.clock.runFor(239)
  await expect(tiles(page)).toHaveCount(8)
  await page.clock.runFor(2)
  await page.clock.resume()
  await expect(tiles(page)).toHaveCount(5)
  const after = await api(page)
  expect(after.gallery).toHaveLength(5)
  for (const id of [a, b, c]) expect(after.gallery).not.toContain(id)
  expect(
    after.spreads.flatMap((s) => s.frames.map((f) => f.assetId)),
  ).not.toEqual(expect.arrayContaining([a, b]))
  // painted: no frame shows the two photos any more
  await expect.poll(() => framesShow(page, grounds)).toBe(false)
})

test('V2 an unplaced photo goes without a question; V4 focus lands on the next tile', async ({
  page,
}) => {
  await makeBook(page)
  const [first = ''] = [...(await placedAt(page)).keys()]
  await unplace(page, first)
  await expect(tile(page, first)).not.toHaveAttribute('data-placed')
  const order = await tiles(page).evaluateAll((els) =>
    els.map((el) => el.getAttribute('data-photo') ?? ''),
  )
  const next = order[order.indexOf(first) + 1] ?? ''

  await tile(page, first).focus()
  await page.keyboard.press('Delete')
  await expect(dialog(page)).toHaveCount(0)
  await expect(toast(page)).toHaveText('1 photo removed from the book')
  await expect(toast(page).getByRole('button')).toHaveCount(0)
  await expect(tile(page, first)).toHaveCount(0)
  await expect(tiles(page)).toHaveCount(7)
  expect((await api(page)).gallery).not.toContain(first)

  // V4: the next tile has focus, not the page
  await expect(tile(page, next)).toBeFocused()
  expect(
    await page.evaluate(() => document.activeElement === document.body),
  ).toBe(false)
})
