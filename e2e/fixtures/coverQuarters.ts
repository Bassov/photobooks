import { crc32, deflateSync } from 'node:zlib'
import { expect, type Locator, type Page } from '@playwright/test'
import type { Book } from '../../src/core/schema'
import { expectBookMade } from './madeBook'
import { pixelsAt } from './paintProbe'

// A cover photo of four coloured quarters, turned, zoomed and moved on Polka's Cover screen, and the screen's colour
// at a grid of spots on the front: what `polka-cover-print-crop` (the PDF) and `polka-published-cover-crop` (the
// shelf, the book's page, the Preview) compare against.

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
export const LIBRARY = 'Polka'
const TRIP = 'Trip'

type Rgb = readonly [number, number, number]
/** The quarters: top-left, top-right, bottom-left, bottom-right. */
const QUARTERS: Record<string, Rgb> = {
  red: [230, 40, 40],
  yellow: [240, 220, 40],
  green: [40, 200, 70],
  blue: [40, 80, 230],
}
const [TL, TR, BL, BR] = Object.values(QUARTERS) as [Rgb, Rgb, Rgb, Rgb]

function pngChunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(4)
  head.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([head, body, crc])
}

/** A `w` × `h` RGB PNG in four flat quarters. */
export function quartersPng(w: number, h: number): Buffer {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr.set([8, 2, 0, 0, 0], 8)
  const row = (left: Rgb, right: Rgb) =>
    Buffer.from([
      0,
      ...Array.from({ length: w }, (_, x) => [
        ...(x < w / 2 ? left : right),
      ]).flat(),
    ])
  const top = row(TL, TR)
  const bottom = row(BL, BR)
  const raw = Buffer.concat(
    Array.from({ length: h }, (_, y) => (y < h / 2 ? top : bottom)),
  )
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

/** The nearest quarter's name, or `none` past 90 per channel on average. */
export function quarterOf(px: readonly number[]): string {
  let best = 'none'
  let least = 3 * 90
  for (const [name, rgb] of Object.entries(QUARTERS)) {
    const d = rgb.reduce((sum, v, i) => sum + Math.abs(v - (px[i] ?? 0)), 0)
    if (d < least) {
      least = d
      best = name
    }
  }
  return best
}

interface Api {
  getBookStoreSnapshot: () => { book: Book; importRunning: boolean }
  dispatchBookOpForTests: (op: Record<string, unknown>) => void
}

export const snapshot = (page: Page) =>
  page.evaluate(() => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    const { book, importRunning } = a.getBookStoreSnapshot()
    return { book: JSON.parse(JSON.stringify(book)) as Book, importRunning }
  })

export async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    a.dispatchBookOpForTests(bookOp)
  }, op)
}

/** `value`, or a failed run naming `what`. */
export function need<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`)
  return value
}

/** `?ui=polka`, the library `Polka`, a book from the OPFS folder `Trip` holding `files` (as polka-missing-files). */
export async function makeBook(page: Page, files: [string, Buffer][]) {
  await page.addInitScript(
    (given) => {
      window.__pickerCalls = 0
      window.__pickerAnswers = given
      Object.defineProperty(window, 'showDirectoryPicker', {
        configurable: true,
        value: async () => {
          const answer = window.__pickerAnswers?.[window.__pickerCalls ?? 0]
          window.__pickerCalls = (window.__pickerCalls ?? 0) + 1
          if (answer === undefined) {
            throw new DOMException('closed', 'AbortError')
          }
          const root = await navigator.storage.getDirectory()
          return root.getDirectoryHandle(answer, { create: true })
        },
      })
    },
    [LIBRARY, TRIP],
  )
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/?ui=polka')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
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
    {
      name: TRIP,
      files: files.map(([name, bytes]) => [name, [...bytes]] as const),
    },
  )
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
    { timeout: 30_000 },
  )
  await expect
    .poll(async () => (await snapshot(page)).importRunning, {
      timeout: 30_000,
    })
    .toBe(false)
  await expectBookMade(page, files.length)
}

/** The Cover screen's front face. */
export const coverFront = (page: Page) =>
  page.locator('.pk-coverset-face[data-face="front"]')
const bar = (page: Page) => page.getByRole('toolbar', { name: 'Photo' })
const ring = (page: Page) => page.locator('.pk-coverphoto-ring')

/**
 * A book of two quarters photos (1200 × 800), the first on the front of a *photo* cover with no front text; on the
 * Cover screen it is turned once, zoomed to 200 % and dragged off its middle, then let go (the Cover screen stays).
 */
export async function makeCroppedCover(page: Page): Promise<void> {
  await makeBook(page, [
    ['a-quarters.png', quartersPng(1200, 800)],
    ['b-quarters.png', quartersPng(1200, 800)],
  ])
  // the import's flag can read idle before the folder's photos land: wait for the photo itself
  const quarters = async () =>
    Object.entries((await snapshot(page)).book.assets).find(([, a]) =>
      a.relativePath?.endsWith('a-quarters.png'),
    )?.[0]
  await expect.poll(quarters, { timeout: 30_000 }).toBeDefined()
  const photo = need(await quarters(), 'the quarters photo')
  await dispatch(page, { type: 'setCoverStyle', patch: { design: 'photo' } })
  await dispatch(page, { type: 'setCoverText', panel: 'front', text: '' })
  await dispatch(page, { type: 'setCoverPhoto', assetId: photo })

  // the Cover screen
  await page
    .locator('.pk-fp-grid > .pk-fp-cell[data-kind="cover"] .pk-fp-paper')
    .click()
  await expect(page.locator('.pk-coverset')).toBeVisible()
  const face = need(await coverFront(page).boundingBox(), 'the front')
  await page.mouse.click(face.x + face.width * 0.5, face.y + face.height * 0.5)
  await expect(ring(page)).toBeVisible()

  // turned once (a turn lays it back at 100 % in the middle), then 200 % and moved off its middle
  await bar(page).getByRole('button', { name: 'Rotate' }).click()
  await expect
    .poll(
      async () => (await snapshot(page)).book.cover.front.crop?.quarterTurns,
    )
    .toBe(1)
  await bar(page).getByRole('slider', { name: 'Zoom' }).focus()
  for (let step = 0; step < 4; step += 1) {
    await page.keyboard.press('Shift+ArrowRight')
  }
  await expect
    .poll(async () => (await snapshot(page)).book.cover.front.crop?.zoom)
    .toBe(2)
  const from = { x: face.x + face.width * 0.4, y: face.y + face.height * 0.6 }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (const k of [0.25, 0.5, 0.75, 1]) {
    await page.mouse.move(
      from.x + face.width * 0.12 * k,
      from.y + face.height * 0.1 * k,
    )
  }
  await page.mouse.up()
  const crop = need((await snapshot(page)).book.cover.front.crop, 'the crop')
  expect(crop).toMatchObject({ zoom: 2, quarterTurns: 1 })
  expect(Math.abs(crop.center.x - 0.5)).toBeGreaterThan(0.03)
  expect(Math.abs(crop.center.y - 0.5)).toBeGreaterThan(0.03)
  await page.keyboard.press('Escape')
  await expect(ring(page)).toHaveCount(0)
  await page.mouse.move(2, 2)
}

export interface Spot {
  x: number
  y: number
}

/** Probe points on the front in fractions of the trim: a 7 × 7 grid inside it. */
const GRID = [0.08, 0.22, 0.36, 0.5, 0.64, 0.78, 0.92]
export const SPOTS: Spot[] = GRID.flatMap((y) => GRID.map((x) => ({ x, y })))
/** A spot's neighbours this far off on each axis: a spot is read only where the screen is one quarter around it. */
const NEAR = 0.03

/** The quarter each spot of `spots` shows on `face`, read in fractions of its box. */
export async function quartersAt(
  face: Locator,
  spots: readonly Spot[],
): Promise<string[]> {
  const box = need(await face.boundingBox(), 'the face')
  const points = spots.map((s) => ({
    x: Math.round(s.x * box.width),
    y: Math.round(s.y * box.height),
  }))
  return (await pixelsAt(face, points)).map(quarterOf)
}

/**
 * The spots of `SPOTS` that `face` shows inside one quarter (the spot and its four neighbours `NEAR` off the same),
 * with that quarter; a spot on a quarter's edge is left out.
 */
export async function insideQuarters(
  face: Locator,
): Promise<{ spot: Spot; quarter: string }[]> {
  const around = SPOTS.flatMap((s) =>
    [
      [0, 0],
      [-NEAR, 0],
      [NEAR, 0],
      [0, -NEAR],
      [0, NEAR],
    ].map(([dx = 0, dy = 0]) => ({ x: s.x + dx, y: s.y + dy })),
  )
  const shown = await quartersAt(face, around)
  return SPOTS.flatMap((spot, i) => {
    const five = shown.slice(i * 5, i * 5 + 5)
    const [at = 'none'] = five
    return at !== 'none' && five.every((q) => q === at)
      ? [{ spot, quarter: at }]
      : []
  })
}
