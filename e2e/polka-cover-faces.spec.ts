import { readFileSync } from 'node:fs'
import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  ensurePhotoFixtures,
  photoFixturePaths,
} from './fixtures/ensurePhotoFixtures'
import { pixelsAt } from './fixtures/paintProbe'

// Designer Spec rd-prod-w5 §6 P35c (polka-cover-faces): one cover face
// everywhere. The same book's front in the whole book's Cover cell, on
// Finish's side, on the Cover screen's table and on its Books tile is the
// kit's `CoverFaceView` and differs only by size: the design, the title's
// rect in units of the face's width, its ink and face, and the paint at fixed
// points of the face (the photo, the cloth) agree. The book is 280 × 210 mm,
// the 4 : 3 of Finish's side. D8: one interface size.

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
const BLUE = '#1f5a73'

test.use({ viewport: { width: 1440, height: 900 } })

/** The session's test API (projectSession.ts) these checks call; e2e's
 *  Window type names only part of it. */
interface Api {
  makeBookFromFiles: (name: string, files: File[]) => Promise<{ ok: boolean }>
  createBookInLibrary: (
    title: string,
    options: { trim: { widthMm: number; heightMm: number } },
  ) => Promise<{ ok: boolean; code?: string }>
  getBookStoreSnapshot: () => { book: { gallery: string[] } }
  dispatchBookOpForTests: (op: Record<string, unknown>) => void
  leaveEditorForLibrary: () => Promise<void>
}

/** `?ui=polka`, the library folder `Polka` chosen behind the dialog's double. */
async function libraryChosen(page: Page) {
  await page.addInitScript(() => {
    window.__pickerCalls = 0
    window.__pickerAnswers = ['Polka']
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
  })
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/?ui=polka')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
}

const coverCell = (page: Page) =>
  page.locator('.pk-fp-grid > .pk-fp-cell[data-kind="cover"]')
const cellFace = (page: Page) => coverCell(page).locator('.pk-cover')
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
const sideFace = (page: Page) =>
  sheet(page).locator('.pk-finish-book-cover > .pk-cover')
const tableFace = (page: Page) =>
  page.locator('.pk-coverset-face[data-face="front"] .pk-cover')
const tileFace = (page: Page, title: string) =>
  page.getByRole('button', { name: `Open ${title}` }).locator('.pk-cover')

/** What a face shows, size taken out: its design and photo state, the title's
 *  rect in units of the face's width, its words, ink and face, the cloth. */
interface Look {
  width: number
  ratio: number
  design: string | null
  photo: string | null
  title: { x: number; y: number; w: number; h: number }
  words: string
  ink: string
  font: string
  cloth: string
}

function lookOf(face: Locator): Promise<Look> {
  return face.evaluate((el) => {
    const f = el.getBoundingClientRect()
    const t = el.querySelector('.pk-cover-title')
    if (t === null) throw new Error('no title')
    const r = t.getBoundingClientRect()
    const cs = getComputedStyle(t)
    const per = (v: number) => Math.round((v / f.width) * 1000) / 1000
    return {
      width: f.width,
      ratio: f.width / f.height,
      design: el.getAttribute('data-design'),
      photo: el.getAttribute('data-photo'),
      title: {
        x: per(r.x - f.x),
        y: per(r.y - f.y),
        w: per(r.width),
        h: per(r.height),
      },
      words: t.textContent.trim(),
      ink: cs.color,
      font: cs.fontFamily,
      cloth: getComputedStyle(el).getPropertyValue('--cloth').trim(),
    }
  })
}

/** The mean paint of a 5 × 5 patch, 2 % of the width apart, about the point
 *  at (fx, fy) of the face. */
async function paintAt(face: Locator, fx: number, fy: number) {
  const box = await face.boundingBox()
  if (box === null) throw new Error('no face')
  const step = box.width * 0.02
  const points = Array.from({ length: 25 }, (_, i) => ({
    x: box.width * fx + ((i % 5) - 2) * step,
    y: box.height * fy + (Math.floor(i / 5) - 2) * step,
  }))
  const rgba = await pixelsAt(face, points)
  return [0, 1, 2].map(
    (c) => rgba.reduce((sum, px) => sum + (px[c] ?? 0), 0) / rgba.length,
  )
}

/** The places of the paint read on every face: the photo above an A title,
 *  the cloth under a C title. */
const PROBES = {
  A: [0.5, 0.3],
  C: [0.5, 0.88],
} as const

/** Paint levels a patch may differ by between sizes: the photo is the cached
 *  picture scaled to each face; the cloth's weave and the bare place's
 *  pattern are drawn in screen px, so a patch averages them differently at
 *  each size (measured: 9–11 levels apart on #1f5a73). */
const TOLERANCE = { A: 24, C: 14 } as const

interface Drawn {
  look: Look
  paint: number[]
}

async function drawn(face: Locator, design: 'A' | 'C'): Promise<Drawn> {
  await expect(face).toBeVisible()
  if (design === 'A') {
    await expect(face.locator('img')).toHaveAttribute('data-pic', 'there', {
      timeout: 30_000,
    })
  }
  // every fade over the face (the editor's, the sheet's, the picture's) has
  // ended; a ring that turns for ever is not waited on
  await face.evaluate(async () => {
    await document.fonts.ready
    const finite = document
      .getAnimations()
      .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
    await Promise.all(finite.map((a) => a.finished.catch(() => undefined)))
  })
  const [fx, fy] = PROBES[design]
  return { look: await lookOf(face), paint: await paintAt(face, fx, fy) }
}

/** Pictures of the book's cover photo in the derived cache (OPFS
 *  `photobooks-derived`, `<key>_<preset>`). */
const cachedCover = (page: Page, title: string) =>
  page.evaluate(async (title) => {
    const api = window.__photobooksProject as unknown as
      | {
          listLibraryBooks: () => Promise<
            | { ok: true; value: { title: string; coverCacheKey?: string }[] }
            | { ok: false }
          >
        }
      | undefined
    const listed = await api?.listLibraryBooks()
    if (!listed?.ok) return 0
    const key = listed.value.find((b) => b.title === title)?.coverCacheKey
    if (key === undefined) return 0
    const root = await navigator.storage.getDirectory()
    const dir = await root.getDirectoryHandle('photobooks-derived', {
      create: true,
    })
    let n = 0
    for await (const name of dir.keys()) if (name.startsWith(`${key}_`)) n += 1
    return n
  }, title)

/** The book's face on its tile; then the book opened again (every face
 *  mounts with its picture cached), its face in the cell, on Finish's side
 *  and on the Cover screen's table. */
async function everyFace(page: Page, title: string, design: 'A' | 'C') {
  if (design === 'A') {
    await expect
      .poll(() => cachedCover(page, title), { timeout: 60_000 })
      .toBeGreaterThan(0)
  }
  await page.evaluate(async () => {
    const api = window.__photobooksProject as unknown as Api | undefined
    if (!api) throw new Error('no test api')
    await api.leaveEditorForLibrary()
  })
  await expect(page.getByRole('heading', { name: 'Your books' })).toBeVisible()
  const tile = await drawn(tileFace(page, title), design)

  await page.getByRole('button', { name: `Open ${title}` }).click()
  await expect(coverCell(page)).toBeVisible({ timeout: 30_000 })
  const cell = await drawn(cellFace(page), design)

  await page
    .locator('.pk-topbar')
    .getByRole('button', { name: 'Finish' })
    .click()
  await expect(sheet(page)).toBeVisible()
  const side = await drawn(sideFace(page), design)
  await sheet(page).getByRole('button', { name: 'Close' }).click()
  await expect(sheet(page)).toHaveCount(0)

  await coverCell(page).locator('.pk-fp-paper').click()
  await expect(page.locator('.pk-coverset')).toBeVisible()
  await page.mouse.move(2, 2)
  const table = await drawn(tableFace(page), design)
  return { cell, side, table, tile }
}

/** Every face equals the cell's but for its size. */
function expectOneFace(faces: Record<string, Drawn>, design: 'A' | 'C') {
  const { cell } = faces
  if (cell === undefined) throw new Error('no cell')
  expect(cell.look.design).toBe(design)
  const widths = Object.values(faces).map((f) => f.look.width)
  // the faces are drawn at four sizes
  expect(new Set(widths.map(Math.round)).size).toBe(4)
  for (const [name, { look, paint }] of Object.entries(faces)) {
    const at = `${name} vs cell`
    expect(Math.abs(look.ratio - cell.look.ratio), `${at}: ratio`).toBeLessThan(
      0.01,
    )
    expect(look.design, `${at}: design`).toBe(cell.look.design)
    expect(look.photo, `${at}: photo`).toBe(cell.look.photo)
    expect(look.words, `${at}: words`).toBe(cell.look.words)
    expect(look.ink, `${at}: ink`).toBe(cell.look.ink)
    expect(look.font, `${at}: font`).toBe(cell.look.font)
    expect(look.cloth, `${at}: cloth`).toBe(cell.look.cloth)
    // the title's place within 1 % of the face's width (whole-px rounding
    // at the tile's 213 px)
    for (const k of ['x', 'y', 'w', 'h'] as const) {
      expect(
        Math.abs(look.title[k] - cell.look.title[k]),
        `${at}: title.${k} ${String(look.title[k])} vs ${String(cell.look.title[k])}`,
      ).toBeLessThanOrEqual(0.01)
    }
    paint.forEach((v, c) => {
      expect(
        Math.abs(v - (cell.paint[c] ?? 0)),
        `${at}: paint[${String(c)}] ${String(v)} vs ${String(cell.paint[c])}`,
      ).toBeLessThanOrEqual(TOLERANCE[design])
    })
  }
}

test('F1 a photo book: Photo all over is one face in the cell, on Finish’s side, on the Cover and on its tile', async ({
  page,
}) => {
  test.setTimeout(180_000)
  ensurePhotoFixtures()
  await libraryChosen(page)
  const bytes = [...readFileSync(photoFixturePaths.metaLake)]
  await page.evaluate(async (bytes) => {
    const api = window.__photobooksProject as unknown as Api | undefined
    if (!api) throw new Error('no test api')
    const file = new File([new Uint8Array(bytes)], 'Lake.jpg', {
      type: 'image/jpeg',
    })
    const made = await api.makeBookFromFiles('Lake', [file])
    if (!made.ok) throw new Error(JSON.stringify(made))
    const [assetId] = api.getBookStoreSnapshot().book.gallery
    if (assetId === undefined) throw new Error('no photo')
    api.dispatchBookOpForTests({ type: 'setTrim', widthMm: 280, heightMm: 210 })
    api.dispatchBookOpForTests({ type: 'setCoverPhoto', assetId })
  }, bytes)

  const faces = await everyFace(page, 'Lake', 'A')
  expect(faces.cell.look.words).toBe('Lake')
  expectOneFace(faces, 'A')
})

test('F2 a book with no photo: Type only on its cloth is one face in the cell, on Finish’s side, on the Cover and on its tile', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await libraryChosen(page)
  await page.evaluate(async (colour) => {
    const api = window.__photobooksProject as unknown as Api | undefined
    if (!api) throw new Error('no test api')
    const made = await api.createBookInLibrary('Cloth', {
      trim: { widthMm: 280, heightMm: 210 },
    })
    if (!made.ok) throw new Error(made.code)
    api.dispatchBookOpForTests({
      type: 'setCoverStyle',
      patch: { backFill: colour, titleFont: 'sans' },
    })
  }, BLUE)

  const faces = await everyFace(page, 'Cloth', 'C')
  expect(faces.cell.look).toMatchObject({
    words: 'Cloth',
    cloth: BLUE,
    photo: 'none',
  })
  expect(faces.cell.look.font.startsWith('"Inter Variable"')).toBe(true)
  expectOneFace(faces, 'C')
})
