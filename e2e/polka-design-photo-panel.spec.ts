import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { assertDocumentFitsViewport } from './fixtures/assertDocumentFitsViewport'
import { waitForFramePhotosReady } from './fixtures/framePhotosReady'
import { pixelsAt } from './fixtures/paintProbe'
import { standInPng } from './fixtures/samplePhotos'

// Designer Spec rd-prod-w3 §11 P28b (polka-design-photo): the Photo section and crop in Design at 1440 × 900.
// P4 crop in Design (the ring on the frame, the extent's line, one decoded picture: the pale photo and the frame's
// photo edges within 0.01 px) in the kit's four `photos-in-design` states; P5 each change one named step, one
// Ctrl Z; P6 the section's states against the kit's `inspector` stills (rects within 0.5 px of the section's
// corner); P7 the `photo-rotate` behaviours through the section.

test.use({ viewport: { width: 1440, height: 900 } })

const KIT = '/uikit/'
/** The painter fixture's book: photos with pixels. */
const PAINTER = '/?ui=polka&fixture=painter&spreads=13'
/** Pages 2–3 at 280 × 210 mm a page. */
const SPREAD_MM = { width: 560, height: 210 }
/** Design's paper (the kit's `Layers`). */
const PAPER = '.pk-design-paper'

interface Box {
  x: number
  y: number
  width: number
  height: number
}

interface Crop {
  zoom: number
  center: { x: number; y: number }
  quarterTurns?: number
  straightenDeg?: number
  flipH?: boolean
  flipV?: boolean
}

interface BookFrame {
  id: string
  kind?: string
  assetId?: string
  fit?: string
  rotationDeg?: number
  rect: Box
  crop?: Crop
  adjust?: { brightness: number; contrast: number; saturation: number }
}

interface Api {
  getSnapshot: () => unknown
  dispatchBookOpForTests: (op: Record<string, unknown>) => void
  getBookStoreSnapshot: () => {
    book: {
      gallery: string[]
      assets: Record<string, { relativePath?: string }>
      spreads: { id: string; frames: BookFrame[] }[]
    }
    importRunning: boolean
  }
}

interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __polkaPanel?: { pick: (spreadId: string, frameIds: string[]) => void }
  __photobooksProject?: Api
}

function need<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`)
  return value
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = (window as unknown as TestWindow).__photobooksProject
    if (!api) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

function book(page: Page) {
  return page.evaluate(() => {
    const api = (window as unknown as TestWindow).__photobooksProject
    if (!api) throw new Error('no test api')
    const { book: b, importRunning } = api.getBookStoreSnapshot()
    return {
      gallery: b.gallery,
      importRunning,
      spread: b.spreads[1] ?? { id: '', frames: [] },
      names: Object.fromEntries(
        Object.entries(b.assets).map(([id, a]) => [
          id,
          a.relativePath?.split('/').pop() ?? id,
        ]),
      ),
    }
  })
}

async function frameNow(page: Page, id: string): Promise<BookFrame> {
  return need(
    (await book(page)).spread.frames.find((f) => f.id === id),
    `frame ${id}`,
  )
}

async function rect(locator: Locator): Promise<Box> {
  const b = await locator.boundingBox()
  if (b === null) throw new Error(`${locator.toString()} not drawn`)
  return b
}

/** The four edges of two boxes, apart. */
function edgesApart(a: Box, b: Box): number {
  return Math.max(
    Math.abs(a.x - b.x),
    Math.abs(a.y - b.y),
    Math.abs(a.x + a.width - (b.x + b.width)),
    Math.abs(a.y + a.height - (b.y + b.height)),
  )
}

/** A frame on the screen: its box (mm of the spread) on the paper's rect (unturned). */
async function frameBox(page: Page, id: string): Promise<Box> {
  const f = await frameNow(page, id)
  const p = await rect(page.locator(PAPER))
  return {
    x: p.x + (f.rect.x / SPREAD_MM.width) * p.width,
    y: p.y + (f.rect.y / SPREAD_MM.height) * p.height,
    width: (f.rect.width / SPREAD_MM.width) * p.width,
    height: (f.rect.height / SPREAD_MM.height) * p.height,
  }
}

/** Pages 2–3 in Design, the camera at rest, the panel's seam up. */
async function toDesign(page: Page) {
  await page.evaluate(() => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(1)
  })
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
  await page
    .locator('.pk-mode')
    .getByRole('radio', { name: 'Design', exact: true })
    .click()
  await expect(page.locator('.pk-design-table')).toBeVisible()
  await expect
    .poll(() => page.evaluate(() => '__polkaPanel' in window))
    .toBe(true)
  await page.evaluate(() => document.fonts.ready)
}

/** `PAINTER` (`&px=` the recorded pixel size) with pages 2–3 cleared: its first photo in `e2e-wide` (200 × 80 mm on
 *  page 2), in Design. */
async function openPainter(page: Page, px?: number): Promise<string> {
  await page.goto(px === undefined ? PAINTER : `${PAINTER}&px=${String(px)}`)
  await expect(page.locator('header.pk-topbar')).toBeVisible()
  await expect
    .poll(async () => (await book(page)).gallery.length)
    .toBeGreaterThan(0)
  await expect
    .poll(() => page.evaluate(() => '__polkaFrame' in window))
    .toBe(true)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  const { spread, gallery } = await book(page)
  await dispatch(page, {
    type: 'removeFrames',
    spreadId: spread.id,
    frameIds: spread.frames.map((f) => f.id),
  })
  await dispatch(page, {
    type: 'addFrame',
    spreadId: spread.id,
    id: 'e2e-wide',
    rect: { x: 40, y: 60, width: 200, height: 80 },
  })
  await dispatch(page, {
    type: 'place',
    spreadId: spread.id,
    frameId: 'e2e-wide',
    assetId: need(gallery[0], 'photo'),
  })
  await toDesign(page)
  return spread.id
}

async function pick(page: Page, spreadId: string, id: string) {
  await page.evaluate(
    ([s, f]) => {
      ;(window as unknown as TestWindow).__polkaPanel?.pick(s, [f])
    },
    [spreadId, id] as const,
  )
  await expect(section(page)).toBeVisible()
}

const inspector = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const section = (page: Page) =>
  inspector(page).locator('section.pk-sec', {
    has: page.locator('.pk-sec-h', { hasText: /^Photo$/ }),
  })
const slider = (page: Page, name: string) =>
  section(page).getByRole('slider', { name })
const ring = (page: Page) => page.locator('.po-crop-ring')
const line = (page: Page) => page.locator('.po-crop-line')
const PALE_IMAGE = '.po-crop-pale .po-paper-photo-image'
const pale = (page: Page) => page.locator(PALE_IMAGE)
/** The frame's own photo on the paper (not the pale one). */
const ownImage = (id: string) =>
  `.po-paper-print [data-frame-id="${id}"] img.spread-frame-image`

/** The Undo button's tooltip words (React Aria shows it after a pointer move, nothing focused). */
async function undoWords(page: Page): Promise<string> {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur()
  })
  await page.mouse.move(2, 400)
  const undo = await rect(
    page.locator('header.pk-topbar button[aria-label="Undo"]'),
  )
  await page.mouse.move(undo.x + undo.width / 2, undo.y + undo.height / 2, {
    steps: 2,
  })
  const tip = page.getByRole('tooltip')
  await expect(tip).toBeVisible()
  const words = (await tip.textContent()) ?? ''
  await page.mouse.move(2, 400)
  await expect(tip).toHaveCount(0)
  return words
}

/** A slider's thumb dragged by `dx` screen px in steps: one press. */
async function dragSlider(page: Page, name: string, dx: number) {
  const thumb = await rect(
    section(page)
      .locator('.pk-slider', { has: page.getByRole('slider', { name }) })
      .locator('.pk-slider-thumb'),
  )
  const [x, y] = [thumb.x + thumb.width / 2, thumb.y + thumb.height / 2]
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx / 2, y, { steps: 4 })
  await page.mouse.move(x + dx, y, { steps: 4 })
  await page.mouse.up()
}

/** The pale photo and the frame's own photo: one picture (the same decoded source), edges within 0.01 px; the
 *  extent's line on them. */
async function expectOnePicture(page: Page, id: string) {
  await expect(pale(page)).toHaveCount(1)
  // the frame first paints the painter fixture's 8 px preview, then swaps in its tier: wait for the tier, then for
  // both pictures to finish loading what they were given (a swap in flight leaves `currentSrc` on the old picture)
  await waitForFramePhotosReady(
    page.locator(`.po-paper-print [data-frame-id="${id}"]`),
  )
  await expect
    .poll(() =>
      page.evaluate(
        ([paleSel, ownSel]) =>
          [paleSel, ownSel].every((sel) => {
            const img = document.querySelector<HTMLImageElement>(sel)
            return img !== null && img.complete && img.currentSrc === img.src
          }),
        [PALE_IMAGE, ownImage(id)] as const,
      ),
    )
    .toBe(true)
  // both read in one task: no swap between them
  const [a, b] = await page.evaluate(
    ([paleSel, ownSel]) =>
      [paleSel, ownSel].map((sel) => {
        const e = document.querySelector<HTMLImageElement>(sel)
        if (e === null) throw new Error(sel)
        const r = e.getBoundingClientRect()
        return {
          x: r.x,
          y: r.y,
          width: r.width,
          height: r.height,
          src: e.currentSrc,
        }
      }),
    [PALE_IMAGE, ownImage(id)] as const,
  )
  if (a === undefined || b === undefined) throw new Error('no pictures')
  expect(a.src).not.toBe('')
  expect(a.src).toBe(b.src)
  expect(edgesApart(a, b)).toBeLessThanOrEqual(0.01)
  expect(edgesApart(await rect(line(page)), a)).toBeLessThanOrEqual(0.01)
}

/** The kit's still of `scenario` on `slug`'s page. */
async function openKit(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${KIT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(page.locator('.pk-frame')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** The crop's place against its frame in the kit: the box in crop and the photo's extent, in the frame's sides. */
async function kitCrop(page: Page) {
  const frame = await rect(page.locator('.pk-design-crop'))
  const extent = await rect(page.locator('.pk-design-crop-extent'))
  return { frame, extent }
}

test.describe('P4 crop in Design: the ring, the line, one picture', () => {
  test('moved, sized by a corner, fitted: the ring on the frame, no handles; one picture; Enter, Esc, a press outside end it', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    // the kit: the photo's extent in crop covers its frame (moved, sized) or stands inside it (fitted)
    const kit: Record<string, { frame: Box; extent: Box }> = {}
    for (const s of [
      'The photo moved in its frame',
      'The photo sized by a corner',
      'A fitted photo in crop',
    ]) {
      await openKit(page, 'photos-in-design', s)
      kit[s] = await kitCrop(page)
    }

    const spreadId = await openPainter(page)
    await pick(page, spreadId, 'e2e-wide')
    await page.locator('.pk-design-table').focus()
    await page.keyboard.press('Enter')
    await expect(ring(page)).toBeVisible()
    const frame = await frameBox(page, 'e2e-wide')
    expect(edgesApart(await rect(ring(page)), frame)).toBeLessThan(0.5)
    await expect(page.locator('.pk-handle')).toHaveCount(0)
    const looks = await page.evaluate(() => {
      const css = (sel: string) => {
        const el = document.querySelector(sel)
        if (el === null) throw new Error(sel)
        return getComputedStyle(el)
      }
      /** The ink line's colour and its width in screen px (M307: the camera's zoom undone). */
      const ink = (sel: string) => {
        const { width, boxShadow } = css(sel)
        const screen = document.querySelector(sel)?.getBoundingClientRect()
        const k = (screen?.width ?? NaN) / parseFloat(width)
        const spread = parseFloat(boxShadow.split(' ').pop() ?? '')
        return `${boxShadow.slice(0, boxShadow.indexOf(')') + 1)} ${(spread * k).toFixed(2)}`
      }
      return {
        ring: ink('.po-crop-ring'),
        line: ink('.po-crop-line'),
        pale: css('.po-crop-pale .po-paper-photo').opacity,
      }
    })
    expect(looks.ring).toBe('rgb(18, 19, 17) 2.00')
    expect(looks.line).toBe('rgb(18, 19, 17) 1.00')
    expect(looks.pale).toBe('0.3')

    // moved and sized: the extent covers the frame, as the kit's does
    for (const [s, zoom, center] of [
      ['The photo moved in its frame', 1.4, { x: 0.65, y: 0.67 }],
      ['The photo sized by a corner', 1.475758, { x: 0.687879, y: 0.707879 }],
    ] as const) {
      await dispatch(page, {
        type: 'setCrop',
        spreadId,
        frameId: 'e2e-wide',
        crop: { zoom, center },
      })
      await expect
        .poll(async () => (await frameNow(page, 'e2e-wide')).crop?.zoom)
        .toBe(zoom)
      await expectOnePicture(page, 'e2e-wide')
      const e = await rect(line(page))
      const k = need(kit[s], s)
      for (const [x, f] of [
        [e, frame],
        [k.extent, k.frame],
      ] as const) {
        expect(x.x).toBeLessThanOrEqual(f.x + 0.5)
        expect(x.y).toBeLessThanOrEqual(f.y + 0.5)
        expect(x.x + x.width).toBeGreaterThanOrEqual(f.x + f.width - 0.5)
        expect(x.y + x.height).toBeGreaterThanOrEqual(f.y + f.height - 0.5)
      }
    }

    // painted: the pale photo is seen left of the frame (the photo reaches past its left side), gone once crop ends
    const table = page.locator('.pk-design-table')
    const t = await rect(table)
    const probe = [
      { x: frame.x - 4 - t.x, y: frame.y + frame.height / 2 - t.y },
    ]
    const inCrop = await pixelsAt(table, probe)
    await page.keyboard.press('Escape')
    await expect(ring(page)).toHaveCount(0)
    expect(await pixelsAt(table, probe)).not.toEqual(inCrop)
    await page.keyboard.press('Enter')
    await expect(ring(page)).toBeVisible()

    // fitted: the whole photo inside the frame, meeting two of its sides, as the kit's
    await dispatch(page, {
      type: 'setFit',
      spreadId,
      frameId: 'e2e-wide',
      fit: 'fit',
    })
    await dispatch(page, {
      type: 'resetCrop',
      spreadId,
      frameId: 'e2e-wide',
    })
    await expect
      .poll(async () => (await frameNow(page, 'e2e-wide')).fit)
      .toBe('fit')
    await expectOnePicture(page, 'e2e-wide')
    // crop's pale photo reaches past the paper: the page itself never scrolls
    await assertDocumentFitsViewport(page)
    for (const [x, f] of [
      [await rect(line(page)), frame],
      [
        need(kit['A fitted photo in crop'], 'fitted').extent,
        need(kit['A fitted photo in crop'], 'fitted').frame,
      ],
    ] as const) {
      expect(x.x).toBeGreaterThanOrEqual(f.x - 0.5)
      expect(x.y).toBeGreaterThanOrEqual(f.y - 0.5)
      expect(x.x + x.width).toBeLessThanOrEqual(f.x + f.width + 0.5)
      expect(x.y + x.height).toBeLessThanOrEqual(f.y + f.height + 0.5)
      const meets =
        Math.min(Math.abs(x.width - f.width), Math.abs(x.height - f.height)) <=
        0.5
      expect(meets).toBe(true)
    }

    // Esc ends crop, the frame still picked
    await page.keyboard.press('Escape')
    await expect(ring(page)).toHaveCount(0)
    await expect(section(page)).toBeVisible()
    // a double click on the picked frame opens it; Enter ends it
    await page.mouse.dblclick(
      frame.x + frame.width / 2,
      frame.y + frame.height / 2,
    )
    await expect(ring(page)).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(ring(page)).toHaveCount(0)
    await expect(section(page)).toBeVisible()
    // a press on the table off the frame ends it
    await page.locator('.pk-design-table').focus()
    await page.keyboard.press('Enter')
    await expect(ring(page)).toBeVisible()
    await page.mouse.click(
      frame.x + frame.width + 60,
      frame.y + frame.height + 40,
    )
    await expect(ring(page)).toHaveCount(0)
  })

  test("a turned frame in crop: the ring turned with the frame, one picture; the wheel stays the camera's", async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await openKit(page, 'photos-in-design', 'A turned frame in crop')
    const kitTurn = await page
      .locator('.pk-design-crop')
      .evaluate(
        (e) => getComputedStyle(e.closest('.pk-design-turned') ?? e).transform,
      )

    const spreadId = await openPainter(page)
    await dispatch(page, {
      type: 'rotateFrame',
      spreadId,
      frameId: 'e2e-wide',
      rotationDeg: 8,
    })
    await dispatch(page, {
      type: 'setCrop',
      spreadId,
      frameId: 'e2e-wide',
      crop: { zoom: 1.3, center: { x: 0.55, y: 0.46 } },
    })
    await pick(page, spreadId, 'e2e-wide')
    await page.locator('.pk-design-table').focus()
    await page.keyboard.press('Enter')
    await expect(ring(page)).toBeVisible()
    // the kit's frame turns by 8°, and so does the product's ring (a box turned about its middle)
    const angle = (m: string) => {
      const [a = 1, b = 0] = m
        .replace(/^matrix\(|\)$/g, '')
        .split(',')
        .map(Number)
      return Math.round((Math.atan2(b, a) * 180) / Math.PI)
    }
    expect(angle(kitTurn)).toBe(8)
    // CropHost turns its ring by the `rotate` property (wave 2)
    expect(await ring(page).evaluate((e) => getComputedStyle(e).rotate)).toBe(
      '8deg',
    )
    await expectOnePicture(page, 'e2e-wide')

    // the wheel over the pale part zooms the camera, not the photo
    const before = (await frameNow(page, 'e2e-wide')).crop
    const paper = await rect(page.locator(PAPER))
    const l = await rect(line(page))
    await page.mouse.move(l.x + l.width / 2, l.y + 6)
    await page.keyboard.down('Control')
    await page.mouse.wheel(0, -200)
    await page.keyboard.up('Control')
    await expect.poll(async () => rect(page.locator(PAPER))).not.toEqual(paper)
    expect((await frameNow(page, 'e2e-wide')).crop).toEqual(before)
  })
})

test.describe('P5 each change one named step, one Ctrl Z', () => {
  test('Fit, Zoom, Straighten, Rotate, Flip, each Adjust slider, Reset crop', async ({
    page,
  }) => {
    test.setTimeout(150_000)
    const spreadId = await openPainter(page)
    await pick(page, spreadId, 'e2e-wide')
    const at = async () => frameNow(page, 'e2e-wide')

    /** One change, its words, then one Ctrl Z takes it all back. */
    async function step(
      words: string,
      act: () => Promise<void>,
      moved: (f: BookFrame) => boolean,
    ) {
      const before = await at()
      await act()
      await expect.poll(async () => moved(await at())).toBe(true)
      expect(await undoWords(page)).toContain(words)
      await page.keyboard.press('Control+z')
      await expect.poll(at).toEqual(before)
    }

    await step(
      'Change fit',
      () => section(page).getByRole('radio', { name: 'Fit' }).click(),
      (f) => f.fit === 'fit',
    )
    await step(
      'Zoom photo',
      () => dragSlider(page, 'Zoom', 80),
      (f) => (f.crop?.zoom ?? 1) > 1.2,
    )
    await step(
      'Straighten photo',
      () => dragSlider(page, 'Straighten', 40),
      (f) => (f.crop?.straightenDeg ?? 0) > 2,
    )
    // P7: a double click on the Straighten row puts it back to 0°
    await dragSlider(page, 'Straighten', 40)
    await expect
      .poll(async () => (await at()).crop?.straightenDeg ?? 0)
      .toBeGreaterThan(2)
    await section(page)
      .locator('.pk-insp-dbl .pk-slider', {
        has: page.getByRole('slider', { name: 'Straighten' }),
      })
      // on its word, off the track (the row draws no box of its own)
      .locator('.pk-slider-label')
      .dblclick()
    await expect
      .poll(async () => (await at()).crop?.straightenDeg)
      .toBeUndefined()
    await expect(slider(page, 'Straighten')).toHaveValue('0')
    for (const [name, words, moved] of [
      [
        'Rotate right',
        'Rotate photo',
        (f: BookFrame) => f.crop?.quarterTurns === 1,
      ],
      [
        'Rotate left',
        'Rotate photo',
        (f: BookFrame) => f.crop?.quarterTurns === 3,
      ],
      [
        'Flip horizontal',
        'Flip photo',
        (f: BookFrame) => f.crop?.flipH === true,
      ],
      ['Flip vertical', 'Flip photo', (f: BookFrame) => f.crop?.flipV === true],
    ] as const) {
      await step(
        words,
        () => section(page).getByRole('button', { name }).click(),
        moved,
      )
    }
    await section(page).getByText('Adjust', { exact: true }).click()
    for (const [name, key] of [
      ['Brightness', 'brightness'],
      ['Contrast', 'contrast'],
      ['Saturation', 'saturation'],
    ] as const) {
      await step(
        'Adjust photo',
        () => dragSlider(page, name, 40),
        (f) => (f.adjust?.[key] ?? 0) > 5,
      )
    }
    // Reset crop: after a zoom (its own step), one step back to 100 %
    await dragSlider(page, 'Zoom', 80)
    await expect
      .poll(async () => (await at()).crop?.zoom ?? 1)
      .toBeGreaterThan(1.2)
    await step(
      'Reset crop',
      () => section(page).getByText('Reset crop').click(),
      (f) => f.crop?.zoom === 1,
    )
  })
})

/** The Photo section's parts, measured against its corner; the section's own box against the inspector. */
const PARTS =
  '.pk-sec-h, .pk-insp-file-row, .pk-insp-thumb, .pk-insp-file, .pk-insp-ppi, .pk-insp-wide, .pk-insp-dbl, .pk-insp-fold, .pk-insp-adj, .pk-insp-links, .pk-insp-cmd'

interface Measured {
  box: Box
  parts: (Box & { cls: string; text: string })[]
}

function measure(page: Page): Promise<Measured> {
  return page
    .locator('section.pk-sec', {
      has: page.locator('.pk-sec-h', { hasText: /^Photo$/ }),
    })
    .first()
    .evaluate((sec, parts) => {
      const b = sec.getBoundingClientRect()
      return {
        box: { x: b.x, y: b.y, width: b.width, height: b.height },
        parts: [...sec.querySelectorAll(parts)].map((el) => {
          const r = el.getBoundingClientRect()
          return {
            cls: el.classList[0] ?? '',
            text: el.textContent.trim(),
            x: r.x - b.x,
            y: r.y - b.y,
            width: r.width,
            height: r.height,
          }
        }),
      }
    }, PARTS)
}

/** The product's section as the kit draws it: the same parts in order, each box within 0.5 px (a word's width
 *  follows its words: the file names are not the kit demo's). */
function expectLikeKit(got: Measured, kit: Measured) {
  expect(Math.abs(got.box.width - kit.box.width)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(got.box.height - kit.box.height)).toBeLessThanOrEqual(0.5)
  expect(got.parts.map((p) => p.cls)).toEqual(kit.parts.map((p) => p.cls))
  got.parts.forEach((p, i) => {
    const w = need(kit.parts[i], `kit part ${String(i)}`)
    const keys: (keyof Box)[] =
      p.cls === 'pk-insp-file' || p.cls === 'pk-insp-ppi'
        ? ['x', 'y', 'height']
        : ['x', 'y', 'width', 'height']
    for (const k of keys)
      expect(
        Math.abs(p[k] - w[k]),
        `${p.cls} #${String(i)} ${k}: ${String(p[k])} vs kit ${String(w[k])}`,
      ).toBeLessThanOrEqual(0.5)
  })
}

test.describe("P6 the section's states against the kit", () => {
  test('"A small file": the low ppi chip by the tray\'s rule; "Adjust opened" with its three sliders', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await openKit(page, 'inspector', 'A small file')
    const small = await measure(page)
    await openKit(page, 'inspector', 'Adjust opened')
    const adjust = await measure(page)

    // 400 px across 200 mm: 51 ppi, low at this size
    const spreadId = await openPainter(page, 400)
    await pick(page, spreadId, 'e2e-wide')
    const ppi = section(page).locator('.pk-insp-ppi')
    await expect(ppi).toHaveAttribute('data-low', '')
    await expect(ppi).toContainText('low at this size')
    expectLikeKit(await measure(page), small)
    // painted: the chip's warning is drawn
    const chip = await rect(ppi)
    expect(chip.width).toBeGreaterThan(20)

    await dispatch(page, {
      type: 'setFrameAdjust',
      spreadId,
      frameId: 'e2e-wide',
      patch: { brightness: 12, contrast: 0, saturation: -8 },
    })
    await section(page).getByText('Adjust', { exact: true }).click()
    await expect(slider(page, 'Brightness')).toHaveValue('12')
    await expect(slider(page, 'Saturation')).toHaveValue('-8')
    expectLikeKit(await measure(page), adjust)
    await assertDocumentFitsViewport(page)

    // a short window: the panel slot scrolls the opened section, the page does not
    await page.setViewportSize({ width: 1440, height: 600 })
    await expect
      .poll(() => panelScroll(page))
      .toMatchObject({ overflows: true, moved: true })
    await assertDocumentFitsViewport(page)
  })

  test('"Empty frame": No photo; Place photo… then a tray tile puts that photo in the frame', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    const spreadId = await openPainter(page)
    const { gallery } = await book(page)
    const next = need(gallery[1], 'a second photo')
    await dispatch(page, {
      type: 'addFrame',
      spreadId,
      id: 'e2e-empty',
      rect: { x: 320, y: 60, width: 120, height: 80 },
    })
    await pick(page, spreadId, 'e2e-empty')
    await expect(section(page).getByText('No photo')).toBeVisible()
    await expect(slider(page, 'Zoom')).toHaveCount(0)
    await assertDocumentFitsViewport(page)
    // the tray shows itself for the choosing (M308)
    await section(page).getByRole('button', { name: 'Place photo…' }).click()
    await page
      .locator(
        `.pk-frame-tray > .pk-tray .pk-tray-strip [data-photo="${next}"]`,
      )
      .click()
    await expect
      .poll(async () => (await frameNow(page, 'e2e-empty')).assetId)
      .toBe(next)
  })
})

/** The inspector's scrolling box around the Photo section: does it overflow, and does it move when asked. */
function panelScroll(page: Page) {
  return section(page).evaluate((sec) => {
    let box: HTMLElement | null = sec.parentElement
    while (
      box !== null &&
      !/(auto|scroll)/.test(getComputedStyle(box).overflowY)
    )
      box = box.parentElement
    if (box === null) return { overflows: false, moved: false }
    const before = box.scrollTop
    box.scrollTop = before + 200
    const moved = box.scrollTop > before
    box.scrollTop = before
    return { overflows: box.scrollHeight > box.clientHeight, moved }
  })
}

test.describe('P6 a missing file, P7 the turn and the angle kept through a reload', () => {
  const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
  const FILES = ['#c0392b', '#2e86c1'].map(
    (ground, i) =>
      [`p0${String(i + 1)}.png`, [...standInPng(1200, 800, ground)]] as const,
  )

  test('"A missing file": Not in the folder, Review opens P18\'s review; the turned and straightened photo comes back', async ({
    page,
  }) => {
    test.setTimeout(180_000)
    await openKit(page, 'inspector', 'A missing file')
    const kit = await measure(page)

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
      await expect(page.locator('.pk-frame-tray > .pk-tray')).toBeVisible({
        timeout: 30_000,
      })
      // `importRunning` is false before the import starts too: first the folder's photos in the book, then its end
      await expect
        .poll(async () => (await book(page)).gallery.length, {
          timeout: 30_000,
        })
        .toBe(FILES.length)
      await expect
        .poll(async () => (await book(page)).importRunning, {
          timeout: 30_000,
        })
        .toBe(false)
    }
    await settled()
    const b = await book(page)
    const [kept, gone] = [
      need(b.gallery[0], 'photo'),
      need(b.gallery[1], 'photo'),
    ]
    const spreadId = b.spread.id
    await dispatch(page, {
      type: 'removeFrames',
      spreadId,
      frameIds: b.spread.frames.map((f) => f.id),
    })
    for (const [id, x, assetId] of [
      ['e2e-kept', 40, kept],
      ['e2e-gone', 320, gone],
    ] as const) {
      await dispatch(page, {
        type: 'addFrame',
        spreadId,
        id,
        rect: { x, y: 60, width: 200, height: 120 },
      })
      await dispatch(page, { type: 'place', spreadId, frameId: id, assetId })
    }
    await toDesign(page)

    // P7: Rotate right, then Straighten by keys, half a degree a step
    await pick(page, spreadId, 'e2e-kept')
    await section(page).getByRole('button', { name: 'Rotate right' }).click()
    await slider(page, 'Straighten').focus()
    for (let i = 0; i < 6; i += 1) await page.keyboard.press('ArrowRight')
    await expect(slider(page, 'Straighten')).toHaveValue('3')
    await expect
      .poll(async () => (await frameNow(page, 'e2e-kept')).crop)
      .toMatchObject({ quarterTurns: 1, straightenDeg: 3 })

    // the second file leaves the folder; the book is opened again
    const name = need(b.names[gone], 'name')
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
    await toDesign(page)

    // P7: the turn and the angle came back
    await pick(page, spreadId, 'e2e-kept')
    await expect(slider(page, 'Straighten')).toHaveValue('3')
    expect((await frameNow(page, 'e2e-kept')).crop).toMatchObject({
      quarterTurns: 1,
      straightenDeg: 3,
    })

    // P6: the missing file — Not in the folder, the kit's parts; Review opens P18's review with its row
    await pick(page, spreadId, 'e2e-gone')
    await expect(section(page).getByText(/^Not in/)).toBeVisible()
    await expect(slider(page, 'Zoom')).toHaveCount(0)
    expectLikeKit(await measure(page), kit)
    await section(page).getByText('Review missing files').click()
    const review = page.getByRole('dialog', { name: 'Missing files' })
    await expect(review).toBeVisible()
    const rows = review
      .getByRole('list', { name: 'Files' })
      .getByRole('listitem')
    await expect(rows).toHaveCount(1)
    await expect(rows.first()).toContainText(name)
    await page.keyboard.press('Escape')
    await expect(review).toHaveCount(0)
  })
})
