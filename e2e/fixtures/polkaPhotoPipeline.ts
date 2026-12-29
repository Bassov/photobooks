import { expect, type Page } from '@playwright/test'
import jpeg from 'jpeg-js'
import { bookOf, startBook, tray } from './polkaImport'

// The photo pipeline on Polka (e2e-photos-perf-polka): books made from OPFS folders of many generated photos, the
// tray strip (`.pk-tray-strip`, Polka's one tray scrollport) flung and probed, the thumb cache's test seams. The
// old filmstrip's twins (`thumb-*`, `filmstrip-stuck-thumbs`, `import-folder-loaf`) read the same seams.

/** One file of a generated folder: its name and the index of its bytes in the folder's `bodies`. */
export interface Entry {
  name: string
  body: number
}

/** The tray strip: the scrollport the probes fling. */
export const STRIP = '.pk-frame-tray > .pk-tray .pk-tray-strip'

/**
 * Banded RGB JPEG: camera-like decode cost, still a compact file (the old specs' `bandedJpeg` / `mediumJpeg`).
 * A lower `quality` keeps the pixels and the bands in fewer bytes (a folder of hundreds that fits a CI page's quota).
 */
export function bandedJpeg(
  width: number,
  height: number,
  seed = 0,
  quality = 80,
): Buffer {
  const data = Buffer.alloc(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4
      data[i] = (x * 7 + seed * 40) & 255
      data[i + 1] = (y * 5) & 255
      data[i + 2] = ((x + y) * 3) & 255
      data[i + 3] = 255
    }
  }
  return Buffer.from(jpeg.encode({ data, width, height }, quality).data)
}

/**
 * Smooth RGB JPEG: every pixel decoded as in `bandedJpeg`, but its gradients span the whole picture (no wrap, so no
 * hard edges): nearly every 8 × 8 block is flat, its AC terms quantise to zero, and the body is a small fraction of
 * a banded one of the same size (a folder of hundreds of camera-sized files that fits a CI page's storage).
 */
export function smoothJpeg(
  width: number,
  height: number,
  seed = 0,
  quality = 80,
): Buffer {
  const data = Buffer.alloc(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4
      data[i] = Math.round((x / width) * 200) + seed * 40
      data[i + 1] = Math.round((y / height) * 255)
      data[i + 2] = Math.round(((x + y) / (width + height)) * 255)
      data[i + 3] = 255
    }
  }
  return Buffer.from(jpeg.encode({ data, width, height }, quality).data)
}

/** `count` entries named `<prefix>-0000.<ext>` …, all of body 0. */
export const entries = (count: number, prefix: string, ext: string) =>
  Array.from({ length: count }, (_, i) => ({
    name: `${prefix}-${String(i).padStart(4, '0')}.${ext}`,
    body: 0,
  }))

/** The OPFS folder `dir` holds `list`, each file the bytes of `bodies[entry.body]` (decoded once in the page). */
export async function writeFolder(
  page: Page,
  dir: string,
  bodies: readonly Buffer[],
  list: readonly Entry[],
) {
  await page.evaluate(
    async ({ dir, bodies, list }) => {
      const decoded = bodies.map((base64) =>
        Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)),
      )
      const root = await navigator.storage.getDirectory()
      const folder = await root.getDirectoryHandle(dir, { create: true })
      for (const entry of list) {
        const body = decoded[entry.body]
        if (body === undefined) throw new Error(`no body ${String(entry.body)}`)
        const handle = await folder.getFileHandle(entry.name, { create: true })
        const writable = await handle.createWritable()
        await writable.write(body)
        await writable.close()
      }
    },
    { dir, bodies: bodies.map((b) => b.toString('base64')), list },
  )
}

/** `/<query>`, the library `Polka`, the folder `Trip` holding `list` (the import is not started). */
export async function stageBook(
  page: Page,
  bodies: readonly Buffer[],
  list: readonly Entry[],
  query = '',
) {
  await startBook(page, [], [], query)
  await writeFolder(page, 'Trip', bodies, list)
}

/** Start's `Choose a photo folder…`: the book is made from `Trip`. */
export const chooseFolder = (page: Page) =>
  page.getByRole('button', { name: 'Choose a photo folder…' }).click()

/** The editor stands with `count` photos in the gallery, no import runs, the making's show is over. */
export async function settledWith(
  page: Page,
  count: number,
  timeout = 120_000,
) {
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
    { timeout },
  )
  await expect(tray(page)).toBeVisible({ timeout })
  await expect
    .poll(
      async () => {
        const b = await bookOf(page).catch(() => null)
        return b !== null && !b.importRunning ? b.gallery.length : -1
      },
      { timeout },
    )
    .toBe(count)
  await expect(page.locator('.pk-making')).toHaveCount(0, { timeout })
  await page.evaluate(() => document.fonts.ready)
}

/** The folder's read is over (a book made from a folder shows no making and no closing toast: new-book-starts-empty):
 *  `count` photos in the book, no import runs, the tray's reading line gone; the book's photo folder is written
 *  before the read starts, so a reload finds the photos (not missing). */
export async function folderWritten(page: Page, count: number) {
  await expect
    .poll(
      async () => {
        const b = await bookOf(page).catch(() => null)
        return b !== null && !b.importRunning ? b.gallery.length : -1
      },
      { timeout: 120_000 },
    )
    .toBe(count)
  await expect(
    tray(page).locator('.pk-tray-l2', { hasText: 'Reading photos' }),
  ).toHaveCount(0, { timeout: 120_000 })
}

/** Ctrl S, then nothing left to write. */
export async function saveAll(page: Page) {
  await page.keyboard.press('Control+s')
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const s = window.__photobooksProject?.getSnapshot() as
            { savePhase: string; dirty: boolean } | undefined
          return s?.savePhase === 'idle' && !s.dirty
        }),
      { timeout: 60_000 },
    )
    .toBe(true)
}

/** `saveAll`, then `url` (else a reload) on the same storage, `count` photos back. */
export async function saveAndOpen(page: Page, count: number, url?: string) {
  await saveAll(page)
  if (url === undefined) await page.reload()
  else await page.goto(url)
  await settledWith(page, count)
}

/** The thumb cache's counts and its bulk read-back's state (`window.__photobooksThumbs`, test builds). */
export const thumbStats = (page: Page) =>
  page.evaluate(() => {
    const api = window.__photobooksThumbs
    if (!api) throw new Error('window.__photobooksThumbs is not available')
    const { entries: cached, pending } = api.getThumbCacheStatsForTests()
    const { state, missed } = api.getThumbBulkHydrateStatsForTests()
    return { entries: cached, pending, state, missed }
  })

/** thumb320 rows stored in the OPFS DerivedCache (`<identityHash>_thumb`). */
export const derivedThumbCount = (page: Page) =>
  page.evaluate(async () => {
    const root = await navigator.storage.getDirectory()
    const dir = await root.getDirectoryHandle('photobooks-derived', {
      create: true,
    })
    let count = 0
    for await (const [name] of dir as unknown as AsyncIterable<
      [string, unknown]
    >) {
      if (name.endsWith('_thumb')) count += 1
    }
    return count
  })

/** Each tray tile: its file name, whether its picture is painted (an `img` there with pixels) and its size. */
export async function trayTiles(page: Page) {
  const { names } = await bookOf(page)
  const rows = await page.locator(`${STRIP} [data-photo]`).evaluateAll((els) =>
    els.map((el) => {
      const img = el.querySelector<HTMLImageElement>(
        'img.pk-pic:not(.pk-pic-under)',
      )
      const painted =
        img !== null &&
        img.dataset.pic === 'there' &&
        img.complete &&
        img.naturalWidth > 0
      return {
        id: el.getAttribute('data-photo') ?? '',
        painted,
        width: painted ? img.naturalWidth : 0,
        height: painted ? img.naturalHeight : 0,
      }
    }),
  )
  return rows.map((r) => ({ ...r, name: names[r.id] ?? r.id }))
}

/**
 * Fling the tray strip 0 → end → 0 → end, one `step` of scrollLeft per frame (the old `browserFlingAndProbe`).
 * Each rAF first samples what the previous frame painted: tiles in the strip's view whose picture is not there.
 * Self-contained for `page.evaluate`.
 */
export async function browserTrayFling(args: {
  strip: string
  step: number
  /** Stop after this many frames (the legs left unfinished). */
  maxFrames?: number
}): Promise<{
  frames: number
  placeholderFrames: number
  maxPlaceholders: number
}> {
  const port = document.querySelector<HTMLElement>(args.strip)
  if (!port) throw new Error('tray strip missing')
  const nextFrame = () =>
    new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        resolve()
      })
    })
  let frames = 0
  let placeholderFrames = 0
  let maxPlaceholders = 0
  const sample = () => {
    const view = port.getBoundingClientRect()
    let visible = 0
    for (const tile of port.querySelectorAll('[data-photo]')) {
      const box = tile.getBoundingClientRect()
      if (
        box.right <= view.left ||
        box.left >= view.right ||
        box.bottom <= view.top ||
        box.top >= view.bottom
      )
        continue
      const img = tile.querySelector<HTMLImageElement>(
        'img.pk-pic:not(.pk-pic-under)',
      )
      if (img?.dataset.pic !== 'there' || img.naturalWidth === 0) visible += 1
    }
    frames += 1
    if (visible > 0) placeholderFrames += 1
    maxPlaceholders = Math.max(maxPlaceholders, visible)
  }
  const end = port.scrollWidth - port.clientWidth
  const cap = args.maxFrames ?? Number.POSITIVE_INFINITY
  for (const target of [end, 0, end]) {
    for (;;) {
      await nextFrame()
      sample()
      const left = port.scrollLeft
      if (Math.abs(left - target) <= 1 || frames >= cap) break
      port.scrollLeft =
        target > left
          ? Math.min(target, left + args.step)
          : Math.max(0, left - args.step)
    }
  }
  // settle: the last scroll's paint is sampled too
  for (let i = 0; i < 4; i += 1) {
    await nextFrame()
    sample()
  }
  return { frames, placeholderFrames, maxPlaceholders }
}

/** The strip is the scrollport (it overflows), the page never scrolled. */
export async function stripIsTheScrollport(page: Page) {
  const port = await page.locator(STRIP).evaluate((el) => ({
    overflows: el.scrollWidth > el.clientWidth,
    page: [window.scrollX, window.scrollY],
  }))
  expect(port).toEqual({ overflows: true, page: [0, 0] })
}
