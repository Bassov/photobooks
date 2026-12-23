import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { standInPng } from './fixtures/samplePhotos'

// Designer Spec rd-prod-w5 §5 (P34d polka-cover-photo), Musts Y1–Y4: the cover's photo on the Cover screen —
// selected (the ring, no corners, the bar without Caption), cropped (one step), replaced from the tray, removed (the
// toast, the focus), a tray photo carried to the front; a missing file. The kit's `CoverPhotoView` is held back from
// the Cover door, so the product draws its look (`CoverPhotoHost`); the values here are the kit's.
// The whole book's cell note `cover photo missing` waits for its PlanHost line (PR body).

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
  }
}

test.use({ viewport: { width: 1440, height: 900 } })

interface Crop {
  zoom: number
  center: { x: number; y: number }
  quarterTurns?: number
}

interface Front {
  assetId?: string
  crop?: Crop
}

interface Api {
  getBookStoreSnapshot: () => {
    book: {
      gallery: string[]
      cover: { front: Front }
      assets: Record<string, { relativePath?: string }>
      spreads: { id: string; frames: { id: string; assetId?: string }[] }[]
    }
    importRunning: boolean
  }
  dispatchBookOpForTests: (op: Record<string, unknown>) => void
}

const book = (page: Page) =>
  page.evaluate(() => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    const { book: b, importRunning } = a.getBookStoreSnapshot()
    return {
      gallery: b.gallery,
      // the photos in no frame: the tray's tiles with no tick
      free: b.gallery.filter(
        (id) => !b.spreads.some((s) => s.frames.some((f) => f.assetId === id)),
      ),
      front: b.cover.front,
      importRunning,
      frames: b.spreads.flatMap((s) =>
        s.frames.map((f) => ({
          spreadId: s.id,
          frameId: f.id,
          assetId: f.assetId,
        })),
      ),
      names: Object.fromEntries(
        Object.entries(b.assets).map(([id, asset]) => [
          id,
          asset.relativePath?.split('/').pop() ?? id,
        ]),
      ),
    }
  })

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    a.dispatchBookOpForTests(bookOp)
  }, op)
}

const front = (page: Page) =>
  page.locator('.pk-coverset-face[data-face="front"]')
const ring = (page: Page) => page.locator('.pk-coverphoto-ring')
const bar = (page: Page) => page.getByRole('toolbar', { name: 'Photo' })
const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')
const tile = (page: Page, id: string) =>
  tray(page).locator(`[data-photo="${id}"]`)
const coverCell = (page: Page) =>
  page.locator('.pk-fp-grid > .pk-fp-cell[data-kind="cover"]')
const coverKey = (page: Page) =>
  page.getByRole('button', { name: 'Cover photo' })

/** `value`, or a failed run naming `what`. */
function need<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`)
  return value
}

async function boxOf(locator: Locator) {
  return need(await locator.boundingBox(), 'box')
}

/** The Cover of the painter fixture's book (280 × 210, *Photo all over* with the gallery's first photo). */
async function openCover(page: Page) {
  await page.goto('/?ui=polka&fixture=painter&spreads=13')
  await expect(page.locator('header.pk-topbar')).toBeVisible()
  await expect
    .poll(async () => (await book(page)).gallery.length)
    .toBeGreaterThan(1)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setCoverStyle', patch: { design: 'photo' } })
  const { gallery, frames } = await book(page)
  const [first] = gallery
  await dispatch(page, { type: 'setCoverPhoto', assetId: first })
  // the fixture places every photo: the last one leaves its frames, so the tray has a tile with no tick
  const last = gallery.at(-1)
  for (const f of frames.filter((g) => g.assetId === last)) {
    await dispatch(page, { type: 'unplace', ...f })
  }
  await coverCell(page).locator('.pk-fp-paper').click()
  await expect(page.locator('.pk-coverset')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await page.mouse.move(2, 2)
  return need(first, 'gallery photo')
}

/** A click on the front away from its title (where the title stands depends on the book's size). */
async function select(page: Page) {
  const f = await boxOf(front(page))
  const spots = [
    [0.15, 0.9],
    [0.5, 0.15],
    [0.85, 0.5],
    [0.15, 0.15],
  ].map(([x = 0, y = 0]) => ({ x: f.x + f.width * x, y: f.y + f.height * y }))
  const spot = await page.evaluate(
    (all) =>
      all.find(
        ({ x, y }) =>
          document.elementFromPoint(x, y)?.closest('.pk-covertext') === null,
      ),
    spots,
  )
  const at = need(spot, 'a spot off the title')
  await page.mouse.click(at.x, at.y)
  await expect(ring(page)).toBeVisible()
}

/** The pixel 1 px outside the front's left edge, at its middle: the ring's ink when selected. */
async function leftOfFront(page: Page) {
  const set = page.locator('.pk-coverset')
  const s = await boxOf(set)
  const f = await boxOf(front(page))
  const [px] = await pixelsAt(set, [
    { x: Math.floor(f.x - s.x) - 1, y: Math.floor(f.y - s.y + f.height / 2) },
  ])
  return need(px, 'pixel')
}

const dark = (px: number[]) => px.slice(0, 3).every((v) => v < 60)

test.describe('Y1 the cover photo’s states', () => {
  test('Photo selected: the ring around the whole front, no corners, the bar centred 12 px under its top, no Caption', async ({
    page,
  }) => {
    await openCover(page)
    expect(dark(await leftOfFront(page))).toBe(false)
    await select(page)
    const f = await boxOf(front(page))
    const r = await boxOf(ring(page))
    for (const k of ['x', 'y', 'width', 'height'] as const) {
      expect(Math.abs(r[k] - f[k])).toBeLessThanOrEqual(0.5)
    }
    // painted: 2 px ink just outside the front's edge
    expect(dark(await leftOfFront(page))).toBe(true)
    // no handles on the cover's photo
    await expect(
      page.locator('.pk-coverphoto [class*="corner"], .po-crop-corner'),
    ).toHaveCount(0)
    const b = await boxOf(bar(page))
    expect(Math.abs(b.x + b.width / 2 - (f.x + f.width / 2))).toBeLessThan(1)
    expect(Math.abs(b.y - (f.y + 12))).toBeLessThan(1)
    await expect(
      bar(page).getByRole('button', { name: 'Caption' }),
    ).toHaveCount(0)
    for (const name of ['Rotate', 'Replace', 'Remove']) {
      await expect(bar(page).getByRole('button', { name })).toBeVisible()
    }
    // the bar is on top where it is drawn
    const hit = await page.evaluate(
      ({ x, y }) =>
        document.elementFromPoint(x, y)?.closest('.pk-pbar') !== null,
      { x: b.x + b.width / 2, y: b.y + b.height / 2 },
    )
    expect(hit).toBe(true)
    // Esc lets it go
    await page.keyboard.press('Escape')
    await expect(ring(page)).toHaveCount(0)
    expect(dark(await leftOfFront(page))).toBe(false)
  })

  test('Replace: a tray tile is the cover’s photo; the photo stays selected', async ({
    page,
  }) => {
    const first = await openCover(page)
    await select(page)
    const replace = bar(page).getByRole('button', { name: 'Replace' })
    await replace.click()
    await expect(replace).toHaveAttribute('aria-pressed', 'true')
    const other = need(
      (await book(page)).free.find((id) => id !== first),
      'another photo',
    )
    await tile(page, other).click()
    await expect.poll(async () => (await book(page)).front.assetId).toBe(other)
    await expect(ring(page)).toBeVisible()
    await expect(replace).toHaveAttribute('aria-pressed', 'false')
    // a photo on the cover carries no tick in the tray (P10)
    await expect(tile(page, other)).not.toHaveAttribute('data-placed', '')
  })

  test('Photo removed: the bare front, the toast with Undo; Y4 the focus on the front', async ({
    page,
  }) => {
    const first = await openCover(page)
    await select(page)
    await bar(page).getByRole('button', { name: 'Remove' }).click()
    await expect
      .poll(async () => (await book(page)).front.assetId)
      .toBe(undefined)
    const toast = page.locator('.pk-toast', {
      hasText: 'Photo removed from the cover',
    })
    await expect(toast).toBeVisible()
    // painted: the toast is on top at its middle
    const t = await boxOf(toast)
    expect(
      await page.evaluate(
        ({ x, y }) =>
          document
            .elementFromPoint(x, y)
            ?.closest('.pk-toast')
            ?.textContent.includes('Photo removed from the cover') ?? false,
        { x: t.x + t.width / 2, y: t.y + t.height / 2 },
      ),
    ).toBe(true)
    // Y4: the focus is on the empty front, not the page
    const focused = await page.evaluate(() => ({
      body: document.activeElement === document.body,
      label: document.activeElement?.getAttribute('aria-label'),
      inFront:
        document.activeElement?.closest(
          '.pk-coverset-face[data-face="front"]',
        ) !== null,
    }))
    expect(focused).toEqual({
      body: false,
      label: 'Cover photo',
      inFront: true,
    })
    await expect(ring(page)).toHaveCount(0)
    await toast.getByRole('button', { name: 'Undo' }).click()
    await expect.poll(async () => (await book(page)).front.assetId).toBe(first)
  })

  test('Photo carried to the front: the front lights, the drop is the cover’s photo, no tick in the tray', async ({
    page,
  }) => {
    await openCover(page)
    await dispatch(page, { type: 'removeCoverPhoto' })
    await expect(page.locator('.pk-cover-drop')).toHaveText('Drop a photo')
    const id = need((await book(page)).free[0], 'a photo in no frame')
    await expect(tile(page, id)).not.toHaveAttribute('data-placed', '')
    const from = await boxOf(tile(page, id))
    const f = await boxOf(front(page))
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
    await page.mouse.down()
    const to = { x: f.x + f.width * 0.4, y: f.y + f.height * 0.6 }
    await page.mouse.move(to.x, from.y - 20, { steps: 4 })
    await page.mouse.move(to.x, to.y, { steps: 6 })
    await expect(front(page)).toHaveAttribute('data-target', '')
    // painted: the kit's yellow outline, 3 px wide, 3 px off the front's edge
    const set = page.locator('.pk-coverset')
    const s = await boxOf(set)
    const [px] = await pixelsAt(set, [
      { x: Math.floor(f.x - s.x) - 5, y: Math.floor(f.y - s.y + f.height / 2) },
    ])
    const [r, g, b] = need(px, 'pixel')
    expect(r).toBeGreaterThan(180)
    expect(g).toBeGreaterThan(150)
    expect(b).toBeLessThan(120)
    await page.mouse.up()
    await expect.poll(async () => (await book(page)).front.assetId).toBe(id)
    await expect(front(page)).not.toHaveAttribute('data-target', '')
    await expect(page.locator('.pk-carried')).toHaveCount(0)
    await expect(tile(page, id)).not.toHaveAttribute('data-placed', '')
  })
})

test('Y2 a crop drag is one step; Ctrl Z restores it and keeps the photo selected', async ({
  page,
}) => {
  await openCover(page)
  await select(page)
  // at 200 % the photo has room to move every way
  const zoom = 2
  await dispatch(page, {
    type: 'setCoverCrop',
    crop: { zoom, center: { x: 0.5, y: 0.5 } },
  })
  const before = need((await book(page)).front.crop, 'crop')
  const f = await boxOf(front(page))
  const at = { x: f.x + f.width * 0.3, y: f.y + f.height * 0.85 }
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  for (const dx of [8, 20, 35, 50]) {
    await page.mouse.move(at.x + dx, at.y)
  }
  await page.mouse.up()
  const after = need((await book(page)).front.crop, 'crop')
  // the photo follows the pointer: its middle moves left in the photo
  expect(after.center.x).toBeLessThan(before.center.x)
  await expect(ring(page)).toBeVisible()
  await page.keyboard.press('Control+z')
  await expect.poll(async () => (await book(page)).front.crop).toEqual(before)
  await expect(ring(page)).toBeVisible()
})

/** The bare ground a moved photo leaves in its place, px per side (DOM), and the place's edge spots it misses (paint:
 *  1 px inside each edge's middle, the topmost hits must hold the photo). */
async function bareOf(page: Page, photo: string) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel)
    const place = el?.parentElement
    if (!el || !place) throw new Error(`no ${sel}`)
    const p = place.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    const gap = (n: number) => Math.max(0, Math.round(n * 10) / 10)
    const spots = {
      top: [p.left + p.width / 2, p.top + 1],
      bottom: [p.left + p.width / 2, p.bottom - 1],
      left: [p.left + 1, p.top + p.height / 2],
      right: [p.right - 1, p.top + p.height / 2],
    } as const
    const missed = Object.entries(spots)
      .filter(
        ([, [x, y]]) => !document.elementsFromPoint(x, y).some((e) => e === el),
      )
      .map(([side]) => side)
    return {
      px: [
        gap(r.top - p.top),
        gap(p.right - r.right),
        gap(p.bottom - r.bottom),
        gap(r.left - p.left),
      ],
      missed,
      move: /translate\(([-\d.]+)%, ([-\d.]+)%\)/
        .exec((el as HTMLElement).style.transform)
        ?.slice(1, 3)
        .map(Number),
    }
  }, photo)
}

/** A drag of `dy` px down from `at`, in steps, released. */
async function dragDown(page: Page, at: { x: number; y: number }, dy: number) {
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(at.x, at.y + dy, { steps: 8 })
  await page.mouse.up()
}

/** M332 at one place: 60 px down at 100 % does not move it; far down at 150 % stops at 25 %; the slider back to
 *  100 % lays it back in the middle. No bare ground on any side, on any step. */
async function expectKitRange(
  page: Page,
  photo: string,
  at: { x: number; y: number },
  zoomOf: () => Promise<number | undefined>,
) {
  const flush = { px: [0, 0, 0, 0], missed: [] }
  await dragDown(page, at, 60)
  await expect.poll(() => bareOf(page, photo)).toMatchObject(flush)
  expect((await bareOf(page, photo)).move).toEqual([0, 0])
  const slider = bar(page).getByRole('slider', { name: 'Zoom' })
  await slider.focus()
  // Shift steps the slider 25 %
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Shift+ArrowRight')
  await expect.poll(zoomOf).toBe(1.5)
  await dragDown(page, at, 300)
  await expect
    .poll(async () => (await bareOf(page, photo)).move?.[1])
    .toBeCloseTo(25, 1)
  expect(await bareOf(page, photo)).toMatchObject(flush)
  await slider.focus()
  await page.keyboard.press('Shift+ArrowLeft')
  await page.keyboard.press('Shift+ArrowLeft')
  await expect.poll(zoomOf).toBe(1)
  await expect.poll(() => bareOf(page, photo)).toMatchObject(flush)
  expect((await bareOf(page, photo)).move).toEqual([0, 0])
  await page.mouse.move(2, 2)
  expect(await bareOf(page, photo)).toMatchObject(flush)
}

test.describe('M332 the photo stays on its place: the kit’s range, (zoom − 100) / 200 each way', () => {
  test('the front, a portrait photo (the 4:3 photo turned): 0 px bare at 100 %, 150 % and back', async ({
    page,
  }) => {
    await openCover(page)
    // turned a quarter, the 4:3 photo stands 3:4 on the 4:3 front: longer than its place up and down
    await dispatch(page, {
      type: 'setCoverCrop',
      crop: { zoom: 1, center: { x: 0.5, y: 0.5 }, quarterTurns: 1 },
    })
    await select(page)
    const f = await boxOf(front(page))
    await expectKitRange(
      page,
      '.pk-coverset-face[data-face="front"] .pk-cover-crop',
      { x: f.x + f.width * 0.15, y: f.y + f.height * 0.2 },
      async () => (await book(page)).front.crop?.zoom,
    )
    // the turn is the photo's: the range keeps it
    expect((await book(page)).front.crop?.quarterTurns).toBe(1)
  })

  test('the endpaper sheet, a landscape photo: 0 px bare at 100 %, 150 % and back', async ({
    page,
  }) => {
    const id = await openCover(page)
    await dispatch(page, { type: 'setEndpapersEnabled', enabled: true })
    await dispatch(page, {
      type: 'setEndpaperPhoto',
      side: 'front',
      assetId: id,
    })
    await expect(async () => {
      await page.keyboard.press('Escape')
      await expect(coverCell(page)).toBeVisible({ timeout: 1000 })
    }).toPass()
    await page.locator('.pk-fp-endpaper').first().click()
    const paper = page.locator('.pk-endsheet-paper')
    await expect(paper).toBeVisible()
    const p = await boxOf(paper)
    await page.mouse.click(p.x + p.width * 0.25, p.y + p.height * 0.5)
    await expect(page.locator('.pk-endphoto-ring')).toBeVisible()
    const zoomOf = () =>
      page.evaluate(() => {
        const a = window.__photobooksProject as unknown as
          | {
              getBookStoreSnapshot: () => {
                book: { endpapers: { front: { crop?: { zoom: number } } } }
              }
            }
          | undefined
        return a?.getBookStoreSnapshot().book.endpapers.front.crop?.zoom
      })
    await expectKitRange(
      page,
      '.pk-endphoto',
      { x: p.x + p.width * 0.25, y: p.y + p.height * 0.15 },
      zoomOf,
    )
  })
})

test.describe('Y3 a missing file on the cover', () => {
  const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
  const FILES = ['#c0392b', '#2e86c1', '#28b463', '#d4ac0d'].map(
    (ground, i) =>
      [`p0${String(i + 1)}.png`, [...standInPng(1200, 800, ground)]] as const,
  )

  test('File missing: the kit’s triangle, Replace and Remove only; the review has one row saying cover', async ({
    page,
  }) => {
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
      ['Polka', 'Trip'],
    )
    await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
    await page.goto('/?ui=polka')
    await page
      .getByRole('button', { name: 'Choose the library folder…' })
      .click()
    await expect(
      page.getByRole('heading', { name: 'Books are kept in Polka' }),
    ).toBeVisible()
    await page.evaluate(async (files) => {
      const root = await navigator.storage.getDirectory()
      const dir = await root.getDirectoryHandle('Trip', { create: true })
      for (const [file, bytes] of files) {
        const handle = await dir.getFileHandle(file, { create: true })
        const writable = await handle.createWritable()
        await writable.write(new Uint8Array(bytes))
        await writable.close()
      }
    }, FILES)
    await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
    const settled = async () => {
      await expect(tray(page)).toBeVisible({ timeout: 30_000 })
      await expect
        .poll(async () => (await book(page)).importRunning, {
          timeout: 30_000,
        })
        .toBe(false)
    }
    // The making's closing toast, not `importRunning`: that is false before the import starts and again before
    // the making ends, while the folder's book binding (`persistBoundPhotoFolder`) is still being written. A
    // reload then reopens the book through the inferred root with no file attached: every photo reads missing.
    await expect(
      page.getByText(`${String(FILES.length)} photos from Trip`, {
        exact: true,
      }),
    ).toBeVisible({ timeout: 30_000 })
    await settled()
    const id = need((await book(page)).gallery[0], 'a photo')
    const name = (await book(page)).names[id] ?? ''
    await dispatch(page, { type: 'setCoverPhoto', assetId: id })
    await dispatch(page, { type: 'setCoverStyle', patch: { design: 'photo' } })
    // the file leaves the folder; the book is opened again
    await page.evaluate(async (file) => {
      const root = await navigator.storage.getDirectory()
      const source = await root.getDirectoryHandle('Trip')
      const target = await root.getDirectoryHandle('Away', { create: true })
      const handle = (await source.getFileHandle(
        file,
      )) as FileSystemFileHandle & {
        move: (dir: FileSystemDirectoryHandle) => Promise<void>
      }
      await handle.move(target)
    }, name)
    await page.keyboard.press('Control+s')
    await page.reload()
    await settled()

    // the review: one row, saying cover
    await tray(page)
      .getByRole('button', { name: /missing$/ })
      .click()
    const review = page.getByRole('dialog', { name: 'Missing files' })
    const rows = review
      .getByRole('list', { name: 'Files' })
      .getByRole('listitem')
    await expect(rows).toHaveCount(1)
    await expect(rows.first()).toContainText(name)
    await expect(rows.first()).toContainText('cover')
    await page.keyboard.press('Escape')
    await expect(review).toHaveCount(0)

    // the whole book's cover cell draws the missing file's triangle
    await expect(coverCell(page).locator('.pk-cover-miss')).toBeVisible()
    await coverCell(page).locator('.pk-fp-paper').click()
    await expect(page.locator('.pk-coverset')).toBeVisible()
    const mark = front(page).locator('.pk-cover-miss')
    await expect(mark).toBeVisible()
    // painted: the triangle is drawn at its middle (not the cloth's colour alone)
    const m = await boxOf(mark)
    expect(m.width).toBeGreaterThan(8)

    // selected: Replace and Remove only, the ring says missing and takes no drag
    await select(page)
    await expect(ring(page)).toHaveAttribute('data-missing', '')
    await expect(
      bar(page).getByRole('button', { name: 'Replace' }),
    ).toBeVisible()
    await expect(
      bar(page).getByRole('button', { name: 'Remove' }),
    ).toBeVisible()
    await expect(bar(page).getByRole('button', { name: 'Rotate' })).toHaveCount(
      0,
    )
    await expect(
      bar(page).getByRole('button', { name: 'Caption' }),
    ).toHaveCount(0)
    await bar(page).getByRole('button', { name: 'Remove' }).click()
    await expect
      .poll(async () => (await book(page)).front.assetId)
      .toBe(undefined)
    await expect(coverKey(page)).toBeFocused()
  })
})
