import type { Locator } from '@playwright/test'
import { bookPrintProfile } from '../src/core/printProfile'
import {
  pdfSheets,
  printBleedMm,
  sheetBoxes,
} from '../src/core/pdf/pdfGeometry'
import type { Book as CoreBook } from '../src/core/schema'
// @ts-expect-error -- a plain .mjs script with no types (the old sample-book-pdf-paint uses it too)
import { pdfjsDir, renderPdfPages } from '../scripts/pdf-pages.mjs'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { dispatch, need, openBook, readBook } from './fixtures/polkaAudit'
import { adoptIntoOpfsLibrary, polkaBookReady } from './fixtures/polkaHost'
import { polkaPrint, readExportBytes } from './fixtures/printJob'
import { fileSize, photoOf, sampleOf } from '../uikit/src/sample/photos'
import { SAMPLE_ORIGIN, standInPng } from './fixtures/samplePhotos'

// e2e-rest-polka: what the old specs `text-frames-core` (text painted in the Preview), `spread-frame-clip` (a photo
// clipped to its frame) and `sample-book-pdf-paint` (every frame of the sample's PDF painted) held, on Polka: the
// audit's book (`polkaAudit.ts`) and Polka's own sample trip, measured in pixels.

test.use({ viewport: { width: 1440, height: 900 } })

/** The share of `locator`'s pixels far from its most common colour (ink on the paper). */
async function inkShare(locator: Locator): Promise<number> {
  const png = (await locator.screenshot()).toString('base64')
  return locator.page().evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
    const img = await createImageBitmap(new Blob([bytes]))
    const ctx = new OffscreenCanvas(img.width, img.height).getContext('2d')
    if (ctx === null) throw new Error('no 2d context')
    ctx.drawImage(img, 0, 0)
    const { data } = ctx.getImageData(0, 0, img.width, img.height)
    const px = (i: number): [number, number, number] => [
      data[i] ?? 0,
      data[i + 1] ?? 0,
      data[i + 2] ?? 0,
    ]
    const counts = new Map<string, number>()
    for (let i = 0; i < data.length; i += 4) {
      const key = px(i).join()
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    const [top = '0,0,0'] =
      [...counts.entries()].sort((a, b) => b[1] - a[1])[0] ?? []
    const g = top.split(',').map(Number)
    let ink = 0
    for (let i = 0; i < data.length; i += 4) {
      const far = px(i).reduce(
        (sum, v, k) => sum + Math.abs(v - (g[k] ?? 0)),
        0,
      )
      if (far > 120) ink += 1
    }
    return ink / (data.length / 4)
  }, png)
}

test('text typed in a text frame is painted in the Preview, on its page, in ink', async ({
  page,
}) => {
  const WORDS = 'Lake shore at dawn'
  const spreadId = await openBook(page)
  await dispatch(page, {
    type: 'addTextFrame',
    spreadId,
    rect: { x: 300, y: 130, width: 120, height: 30 },
    id: 'T',
  })
  await dispatch(page, {
    type: 'editText',
    spreadId,
    frameId: 'T',
    text: WORDS,
  })
  await page
    .locator('header.pk-topbar')
    .getByRole('button', { name: 'Preview', exact: true })
    .click()
  const layer = page.locator('.pk-preview')
  const site = layer.locator('.pk-site.ps-pv')
  await expect(site).toHaveAttribute('data-state', 'hand')
  await layer.getByRole('button', { name: 'Open the book' }).click()
  await expect(site).toHaveAttribute('data-state', 'reading')
  // the reader opens on the first page (`1-2`): one more step is pages 2–3, where the words are
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  const all = site
    .locator('.po-preview-face .spread-frame-text')
    .filter({ hasText: WORDS })
  // the open spread's words, not the page strip's thumbnails: the copy drawn at reading size
  const big = () =>
    all.evaluateAll((els) =>
      els.findIndex((el) => el.getBoundingClientRect().height > 12),
    )
  await expect.poll(big).toBeGreaterThanOrEqual(0)
  const words = all.nth(await big())
  await page.evaluate(() => document.fonts.ready)
  // the words are ink on the page: a share of their box's pixels far from the paper (one line of small type in a
  // 120 × 30 mm box reads about 1 %; unpainted words read 0), and the box on top there
  await expect.poll(() => inkShare(words)).toBeGreaterThan(0.004)
  // the box's middle hits the words' frame once the page has turned (no leaf, layer or other frame over them)
  await expect
    .poll(() =>
      words.evaluate((el) => {
        const r = el.getBoundingClientRect()
        const hit = document.elementFromPoint(
          r.left + r.width / 2,
          r.top + r.height / 2,
        )
        // the words take no pointer: the hit is their frame's own body
        const frame = el.closest('.spread-frame')
        return frame !== null && hit !== null && frame.contains(hit)
      }),
    )
    .toBe(true)
})

/** Two pixels of one colour, within 6 levels a channel. */
function same(a: number[] | undefined, b: number[] | undefined): boolean {
  const [p, q] = [need(a, 'pixel'), need(b, 'pixel')]
  return p.slice(0, 3).every((v, i) => Math.abs(v - (q[i] ?? 0)) <= 6)
}

interface PainterWindow {
  __polkaFrame?: { open: (index?: number) => void }
}

test('a photo carried from the tray and dropped in a narrow frame is clipped to it: the paper around the frame stays bare', async ({
  page,
}) => {
  // the painter fixture: photos with pixels
  await page.goto('/?ui=polka&fixture=painter&spreads=13')
  await expect(page.locator('header.pk-topbar')).toBeVisible()
  await expect
    .poll(async () => (await readBook(page)).gallery.length)
    .toBeGreaterThan(1)
  await expect
    .poll(() => page.evaluate(() => '__polkaFrame' in window))
    .toBe(true)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  const book = await readBook(page)
  const spread = need(book.spreads[1], 'pages 2–3')
  await dispatch(page, {
    type: 'removeFrames',
    spreadId: spread.id,
    frameIds: spread.frames.map((f) => f.id),
  })
  // 12 × 60 mm: any photo of the fixture is wider than this frame and overflows it left and right
  await dispatch(page, {
    type: 'addFrame',
    spreadId: spread.id,
    id: 'e2e-narrow',
    rect: { x: 140, y: 70, width: 12, height: 60 },
  })
  // a photo in no frame: its tile has no tick and can be carried
  const photo = need(book.gallery.at(-1), 'a photo')
  for (const s of book.spreads)
    for (const f of s.frames.filter((g) => g.assetId === photo))
      await dispatch(page, { type: 'unplace', spreadId: s.id, frameId: f.id })
  await page.evaluate(() => {
    ;(window as unknown as PainterWindow).__polkaFrame?.open(1)
  })
  const sheet = page.locator('.pk-ontable .pk-spread')
  await expect(sheet).toBeVisible()
  const frame = page.locator(
    '.pk-ontable .spread-frame[data-frame-id="e2e-narrow"]',
  )
  const f = need(await frame.boundingBox(), 'frame')
  const tile = page.locator(`.pk-frame-tray > .pk-tray [data-photo="${photo}"]`)
  const t = need(await tile.boundingBox(), 'tile')
  await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2)
  await page.mouse.down()
  await page.mouse.move(f.x + f.width / 2, t.y - 20, { steps: 4 })
  await page.mouse.move(f.x + f.width / 2, f.y + f.height / 2, { steps: 6 })
  await page.mouse.up()
  await expect(page.locator('.pk-carried')).toHaveCount(0)
  await expect
    .poll(async () => {
      const s = need((await readBook(page)).spreads[1], 'pages 2–3')
      return s.frames.find((g) => g.id === 'e2e-narrow')?.assetId
    })
    .toBe(photo)
  // nothing picked: no ring around the frame
  await page.keyboard.press('Escape')
  await page.mouse.move(4, 450)

  const s = need(await sheet.boundingBox(), 'sheet')
  const at = (x: number, y: number) => ({ x: x - s.x, y: y - s.y })
  const midY = f.y + f.height / 2
  const midX = f.x + f.width / 2
  const probe = () =>
    pixelsAt(sheet, [
      at(midX, midY),
      // 4 px off the frame's sides, where the photo's sides would be if it were not clipped
      at(f.x - 4, midY),
      at(f.x + f.width + 4, midY),
      at(f.x - 4, f.y + f.height * 0.25),
      at(f.x + f.width + 4, f.y + f.height * 0.75),
      // bare paper on the same page, away from the frame
      at(f.x - 60, midY),
    ])
  // the photo is painted in its frame (it decodes after the drop)
  await expect
    .poll(async () => {
      const [inside, , , , , paper] = await probe()
      return same(inside, paper)
    })
    .toBe(false)
  const [, ...around] = await probe()
  const paper = around.at(-1)
  for (const edge of around.slice(0, -1)) expect(same(edge, paper)).toBe(true)
})

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/** `rect` clipped to `trim` and inset by `inset` mm, in mm from the PDF page's top-left media corner. */
function onPage(rect: Rect, trim: Rect, slugMm: number, inset: number) {
  const left = Math.max(rect.x, trim.x) + inset
  const top = Math.max(rect.y, trim.y) + inset
  const right = Math.min(rect.x + rect.width, trim.x + trim.width) - inset
  const bottom = Math.min(rect.y + rect.height, trim.y + trim.height) - inset
  if (right <= left || bottom <= top) return undefined
  return {
    x: left - trim.x + slugMm,
    y: top - trim.y + slugMm,
    width: right - left,
    height: bottom - top,
  }
}

const PAPER = '#ff00ff'

/** Long side of the PDF test's stand-ins, px. */
const SMALL_STAND_IN = 640

const smallStandIns = new Map<string, Buffer>()

/** The sample picture at `url` as a stand-in of its own shape, at most 640 px a long side (null for any other
 *  address). The sample's real files are WebP, which the painter decodes and re-encodes natively
 *  (`rasterizePhoto`); a PNG stand-in goes in through pdf-lib's PNG reader, in script instead: 90 of them at the
 *  files' 3840 px made the save crawl past a minute under the burn-in's load. A frame's paint does not depend on
 *  the file's pixel count. */
function smallStandIn(url: string): Buffer | null {
  const at = sampleOf(url)
  if (at === null) return null
  const hit = smallStandIns.get(url)
  if (hit !== undefined) return hit
  const { w, h } = fileSize(at.id, at.width)
  const k = Math.min(1, SMALL_STAND_IN / Math.max(w, h))
  const png = standInPng(
    Math.max(1, Math.round(w * k)),
    Math.max(1, Math.round(h * k)),
    photoOf(at.id).dominant,
  )
  smallStandIns.set(url, png)
  return png
}

const rgbOf = (hex: string): [number, number, number] => {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

test('the sample trip’s PDF: every photo frame painted over 90 % of its box, no page with frames blank', async ({
  page,
  browser,
}) => {
  test.setTimeout(480_000)
  await page.route(`${SAMPLE_ORIGIN}/**`, async (route) => {
    const png = smallStandIn(route.request().url())
    await route.fulfill({
      status: png === null ? 404 : 200,
      contentType: 'image/png',
      headers: { 'access-control-allow-origin': '*' },
      body: png ?? '',
    })
  })
  await page.goto('/?ui=polka')
  await page.getByRole('link', { name: 'Try the sample trip' }).click()
  await expect(page.locator('.pk-table > .pk-making')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.pk-table > .pk-making')).toHaveCount(0)
  await expect
    .poll(
      async () =>
        (await readBook(page)).spreads.flatMap((s) =>
          s.frames.filter((f) => f.assetId !== undefined),
        ).length,
      { timeout: 60_000 },
    )
    .toBeGreaterThanOrEqual(80)
  await polkaBookReady(page)
  // a stand-in is its picture's dominant colour, which the sample also gives the spread's paper: on that paper a
  // painted frame reads as blank, so every spread is set to a magenta no stand-in has
  for (const { id } of (await readBook(page)).spreads)
    await dispatch(page, {
      type: 'setSpreadBackground',
      spreadId: id,
      color: PAPER,
    })
  // the sample has no library (nothing is saved, Finish is off): one is given to it, as a test library
  const LIBRARY = 'polka-rest-sample'
  await adoptIntoOpfsLibrary(page, LIBRARY)
  await polkaBookReady(page, { saved: true })
  const book = (await readBook(page)) as unknown as CoreBook
  const [file] = await polkaPrint(page)
  const bytes = await readExportBytes(page, LIBRARY, need(file, 'the PDF'))

  const profile = bookPrintProfile(book)
  const bleedMm = printBleedMm(book.settings.bleedMm, profile)
  const { slugMm } = sheetBoxes(1, 1, bleedMm, true)
  const sheets = pdfSheets(
    book.spreads.length,
    book.settings.trim,
    profile.output,
  )
  const wants = sheets.map((sheet) => {
    const spread = need(book.spreads[sheet.spreadIndex], 'spread')
    const placed = spread.frames.filter(
      (f) => onPage(f.rect, sheet.trim, slugMm, 0) !== undefined,
    )
    const photos = placed
      .filter((f) => f.assetId !== undefined)
      .flatMap((f) => {
        const r = onPage(f.rect, sheet.trim, slugMm, 1)
        return r === undefined ? [] : [{ id: f.id, rect: r }]
      })
    return {
      // a page with a placed photo prints something; an empty or a text frame may print nothing
      hasPhotos: placed.some((f) => f.assetId !== undefined),
      trim: need(onPage(sheet.trim, sheet.trim, slugMm, 0), 'trim'),
      photos,
      background: rgbOf(spread.backgroundColor ?? PAPER),
    }
  })
  const probes = Object.fromEntries(
    wants.map((w, k) => [
      k + 1,
      {
        background: w.background,
        rects: [w.trim, ...w.photos.map((p) => p.rect)],
      },
    ]),
  )
  interface Rendered {
    count: number
    pages: { coverage: number[] }[]
  }
  const rendered: Rendered = { count: 0, pages: [] }
  // a few pages a render: one long evaluate of every page stalls under the suite's load
  const CHUNK = 12
  for (let from = 1; from <= wants.length; from += CHUNK) {
    const part = (await renderPdfPages({
      browser,
      // a Buffer: the route's body (a bare Uint8Array is not sent as the file's bytes)
      bytes: Buffer.from(bytes),
      libDir: (pdfjsDir as () => string)(),
      scale: 0.5,
      range: [from, from + CHUNK - 1],
      probes,
    })) as Rendered
    rendered.count = part.count
    rendered.pages.push(...part.pages)
  }

  expect(rendered.count).toBeGreaterThanOrEqual(sheets.length)
  expect(wants.some((w) => w.photos.length > 0)).toBe(true)
  const failures = wants.flatMap((want, k) => {
    const [whole = 0, ...frames] = rendered.pages[k]?.coverage ?? []
    const at = `page ${String(k + 1)}`
    const blank = want.hasPhotos && whole < 0.0005 ? [`${at}: blank`] : []
    return [
      ...blank,
      ...want.photos.flatMap((p, j) =>
        (frames[j] ?? 0) < 0.9
          ? [`${at}: frame ${p.id} ${((frames[j] ?? 0) * 100).toFixed(1)} %`]
          : [],
      ),
    ]
  })
  expect(failures).toEqual([])
})
