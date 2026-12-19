import { PDFDocument } from '@cantoo/pdf-lib'
import type { Locator, Page } from '@playwright/test'
import { pageLines } from '../src/core/pdf/pdfText.test-helpers'
import { assertDocumentFitsViewport } from './fixtures/assertDocumentFitsViewport'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { gatePdfWorker, readExportBytes } from './fixtures/printJob'

// Designer Spec rd-prod-w3 §10 P27d (polka-text-panel): a text frame's Text section in Design. Must X7 (the kit's
// `text-frames` "Live part picked", "Body with live parts", "Field: a part picked", "From photo, the list open":
// the section's parts within 0.5 px of `/uikit/#/full/text-frames?scenario=…&still=1`; chips in the field, plain words
// on the page; `Spread` prints the spread's pages, in the PDF too) and the `live-captions` behaviours that have a place
// in the new tree (a part makes the text live and a new photo updates it; the anchor deleted makes it static and Ctrl Z
// brings it back; a part lands at the caret and `From photo` switches the photo; no photo frame, no live part). With
// no place: `Make static` (no kit control), the Live block's old layout, a swap across a spread, its LoAF gate.

const KIT = '/uikit/'
const SIZE = { width: 1440, height: 900 }
/** The painter fixture with its photos' metadata (date, title, camera: `&captions=1`). */
const PAINTER = '/?ui=polka&fixture=painter&spreads=13&captions=1'
const LIBRARY = 'photobooks-e2e-library'
/** A live part in the field's text (the kit's `partChar`, U+E000…). */
const PART = /[-]/

interface Box {
  x: number
  y: number
  width: number
  height: number
}

interface BookFrame {
  id: string
  kind?: string
  assetId?: string
  rect: Box
  styleId?: string
  align?: string
  anchorFrameId?: string
  content?: { type: string; text?: string; template?: string }
}

interface Api {
  getSnapshot: () => unknown
  dispatchBookOpForTests: (op: Record<string, unknown>) => void
  getBookStoreSnapshot: () => {
    book: {
      gallery: string[]
      spreads: { id: string; frames: BookFrame[] }[]
    }
  }
}

interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __polkaPanel?: { pick: (spreadId: string, frameIds: string[]) => void }
  __photobooksProject?: Api
  __polkaFinish?: {
    rows: (rows: readonly object[] | null | undefined) => void
    hosting: (summary: object | null | undefined) => void
  }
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
    const b = api.getBookStoreSnapshot().book
    return {
      gallery: b.gallery,
      spread: b.spreads[1] ?? { id: '', frames: [] },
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

const inspector = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const section = (page: Page) =>
  page.locator('section.pk-sec', {
    has: page.locator('.pk-sec-h', { hasText: /^Text$/ }),
  })
const field = (page: Page) =>
  section(page).getByRole('textbox', { name: 'Text' })
const chips = (page: Page) => field(page).locator('.pk-insp-chip')
const insertButton = (page: Page, part: string) =>
  section(page)
    .getByRole('group', { name: 'Insert' })
    .getByRole('button', { name: part, exact: true })
const fromPhoto = (page: Page) =>
  section(page).getByRole('button', { name: /From photo/ })
const words = (page: Page, id: string) =>
  page.locator(`.spread-frame[data-frame-id="${id}"] .spread-frame-text`)
const undo = (page: Page) =>
  page.locator('.pk-topbar').getByRole('button', { name: 'Undo' })
const pagePick = (page: Page) => page.locator('.pk-text-pick')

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

/** `PAINTER` at 280 × 210 mm a page, pages 2–3 cleared to: `P1` (page 2) and `P2` (page 3) with photos, `P3` (page 3)
 *  empty, the text frame `T` on page 2 saying `Hello`; in Design with `T` picked. */
async function openPainter(page: Page): Promise<string> {
  await page.setViewportSize(SIZE)
  await page.goto(PAINTER)
  await expect(page.locator('header.pk-topbar')).toBeVisible()
  await expect
    .poll(async () => (await book(page)).gallery.length)
    .toBeGreaterThan(2)
  await expect
    .poll(() => page.evaluate(() => '__polkaFrame' in window))
    .toBe(true)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  const { spread, gallery } = await book(page)
  const spreadId = spread.id
  await dispatch(page, {
    type: 'removeFrames',
    spreadId,
    frameIds: spread.frames.map((f) => f.id),
  })
  const photos = [
    ['P1', { x: 20, y: 20, width: 120, height: 90 }, gallery[0]],
    ['P2', { x: 320, y: 20, width: 120, height: 90 }, gallery[1]],
    ['P3', { x: 320, y: 130, width: 120, height: 60 }, undefined],
  ] as const
  for (const [id, box, assetId] of photos) {
    await dispatch(page, { type: 'addFrame', spreadId, id, rect: box })
    if (assetId !== undefined)
      await dispatch(page, { type: 'place', spreadId, frameId: id, assetId })
  }
  await dispatch(page, {
    type: 'addTextFrame',
    spreadId,
    id: 'T',
    rect: { x: 20, y: 130, width: 120, height: 20 },
  })
  await dispatch(page, {
    type: 'editText',
    spreadId,
    frameId: 'T',
    text: 'Hello',
  })
  await toDesign(page)
  await pick(page, spreadId, 'T')
  return spreadId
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

/** `T` live as the kit's frame: Body, the parts `Caption. Date` from `P1`, so small that a line is left out. */
async function liveBody(page: Page, spreadId: string) {
  const at = { spreadId, frameId: 'T' }
  await dispatch(page, { type: 'editText', ...at, text: '{caption}. {date}' })
  await dispatch(page, { type: 'setTextLive', ...at, live: true })
  await dispatch(page, { type: 'setTextStyle', ...at, styleId: 'body' })
  await dispatch(page, {
    type: 'resizeFrame',
    ...at,
    rect: { x: 20, y: 130, width: 12, height: 6 },
  })
}

/** The kit's still of `scenario` on the `text-frames` page. */
async function openKit(page: Page, scenario: string) {
  await page.setViewportSize(SIZE)
  await page.goto(
    `${KIT}#/full/text-frames?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(section(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** The parts the Text section draws, against the section's corner. */
const PARTS =
  '.pk-sec-h, .pk-insp-r, .pk-insp-iseg-btn, .pk-insp-area-wrap, .pk-insp-area, .pk-insp-chip, .pk-insp-token, .pk-insp-warn'

interface Measured {
  box: Box
  parts: (Box & { cls: string; text: string })[]
}

function measure(page: Page): Promise<Measured> {
  return section(page).evaluate((sec, parts) => {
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

/** The product's section as the kit draws it: the same parts in order, each box within 0.5 px. The warning's width
 *  follows its count (`1 line`, `2 lines`), the `From photo` row's its page's number. */
function expectLikeKit(got: Measured, kit: Measured, what: string) {
  const close = (a: number, b: number, part: string) => {
    expect(
      Math.abs(a - b),
      `${what} ${part}: ${String(a)} vs kit ${String(b)}`,
    ).toBeLessThanOrEqual(0.5)
  }
  close(got.box.width, kit.box.width, 'section width')
  close(got.box.height, kit.box.height, 'section height')
  close(got.box.x, kit.box.x, 'section x')
  expect(
    got.parts.map((p) => p.cls),
    `${what} parts`,
  ).toEqual(kit.parts.map((p) => p.cls))
  got.parts.forEach((p, i) => {
    const w = need(kit.parts[i], `kit part ${String(i)}`)
    const keys: (keyof Box)[] =
      p.cls === 'pk-insp-warn'
        ? ['x', 'y', 'height']
        : ['x', 'y', 'width', 'height']
    for (const k of keys) close(p[k], w[k], `${p.cls} #${String(i)} ${k}`)
  })
}

/** The open `From photo` list: its rows' boxes against the trigger's corner. */
async function listLook(page: Page) {
  const trigger = await rect(fromPhoto(page))
  const rows = page.getByRole('listbox').getByRole('option')
  await expect(rows.first()).toBeVisible()
  const boxes = await rows.evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect()
      return { x: r.x, y: r.y, width: r.width, height: r.height }
    }),
  )
  return boxes.map((b) => ({
    x: b.x - trigger.x,
    y: b.y - trigger.y,
    width: b.width,
    height: b.height,
  }))
}

/** One pixel's RGBA in a locator, at its own px. */
const pixel = async (box: Locator, x: number, y: number) =>
  need((await pixelsAt(box, [{ x, y }]))[0], 'pixel')

const unlike = (a: number[], b: number[]) =>
  Math.max(...a.slice(0, 3).map((v, i) => Math.abs(v - (b[i] ?? 0))))

/** The page's words of a frame, as painted (the engine's element). */
const pageWords = (page: Page, id: string) => words(page, id).innerText()

test.describe('X7 the Text section against the kit', () => {
  test('"Body with live parts": the parts as chips in the field, plain words on the page; the warning, From photo', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await openKit(page, 'Body with live parts')
    const kit = await measure(page)

    const spreadId = await openPainter(page)
    await liveBody(page, spreadId)
    await expect(chips(page)).toHaveText(['Caption', 'Date'])
    await expect(section(page).getByRole('status')).toContainText(
      /Text overflows the frame, \d+ lines? hidden/,
    )
    await expect(fromPhoto(page)).toContainText('Photo on page 2')
    await expect(
      section(page).getByRole('radio', { name: 'Body' }),
    ).toBeChecked()
    expectLikeKit(await measure(page), kit, 'Body with live parts')

    // the page says the words, no chip, no tag
    const said = await pageWords(page, 'T')
    expect(said).not.toMatch(PART)
    expect(said).not.toContain('{')
    expect(said).toMatch(/2025/)
    // painted: a chip's ground is not the field's
    const chip = chips(page).first()
    const area = field(page)
    const c = await rect(chip)
    const a = await rect(area)
    const ground = await pixel(chip, 2, c.height / 2)
    const plain = await pixel(area, a.width - 4, a.height - 4)
    expect(unlike(ground, plain)).toBeGreaterThan(4)
    await assertDocumentFitsViewport(page)
  })

  test('"From photo, the list open": the spread’s photos in reading order; a row re-points the words, one step', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await openKit(page, 'From photo, the list open')
    const kitRows = await listLook(page)

    const spreadId = await openPainter(page)
    await liveBody(page, spreadId)
    const before = await pageWords(page, 'T')
    await fromPhoto(page).click()
    const rows = page.getByRole('listbox').getByRole('option')
    await expect(rows).toHaveText([
      'Photo on page 2',
      'Photo on page 3',
      'Photo 2 on page 3',
    ])
    const got = await listLook(page)
    const [first, kitFirst] = [need(got[0], 'row'), need(kitRows[0], 'kit row')]
    for (const k of ['x', 'y', 'width', 'height'] as const)
      expect(
        Math.abs(first[k] - kitFirst[k]),
        `first row ${k}: ${String(first[k])} vs kit ${String(kitFirst[k])}`,
      ).toBeLessThanOrEqual(0.5)
    // painted: the list stands over the page (the row is the topmost thing at its middle)
    const row = rows.nth(1)
    const r = await rect(row)
    expect(
      await page.evaluate(
        ([x, y]) =>
          document.elementFromPoint(x, y)?.closest('[role="option"]')
            ?.textContent,
        [r.x + r.width / 2, r.y + r.height / 2] as const,
      ),
    ).toBe('Photo on page 3')

    await row.click()
    await expect
      .poll(async () => (await frameNow(page, 'T')).anchorFrameId)
      .toBe('P2')
    await expect.poll(() => pageWords(page, 'T')).not.toBe(before)
    await undo(page).click()
    await expect
      .poll(async () => (await frameNow(page, 'T')).anchorFrameId)
      .toBe('P1')
    await expect.poll(() => pageWords(page, 'T')).toBe(before)
  })

  test('"Field: a part picked": the chip’s ground in the field, none on the page', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await openKit(page, 'Field: a part picked')
    const kitChip = page.locator('.pk-insp-chip[data-picked]')
    await expect(kitChip).toHaveCount(1)
    const kit = await measure(page)
    const kitGround = await pixel(kitChip, 2, (await rect(kitChip)).height / 2)

    const spreadId = await openPainter(page)
    await liveBody(page, spreadId)
    // the field focused, its first part picked (as the kit's `fieldPick` [0, 1] does)
    await field(page).evaluate((el) => {
      ;(el as HTMLElement).focus()
      const chip = el.querySelector('.pk-insp-chip')
      if (chip === null) throw new Error('no chip')
      const r = document.createRange()
      r.setStartBefore(chip)
      r.setEndAfter(chip)
      const sel = window.getSelection()
      sel?.removeAllRanges()
      sel?.addRange(r)
    })
    const picked = field(page).locator('.pk-insp-chip[data-picked]')
    await expect(picked).toHaveCount(1)
    await expect(picked).toHaveText('Caption')
    const got = await measure(page)
    const at = (m: Measured) =>
      need(
        m.parts.find((p) => p.cls === 'pk-insp-chip'),
        'chip',
      )
    for (const k of ['x', 'y', 'width', 'height'] as const)
      expect(
        Math.abs(at(got)[k] - at(kit)[k]),
        `chip ${k}`,
      ).toBeLessThanOrEqual(0.5)
    const ground = await pixel(picked, 2, (await rect(picked)).height / 2)
    expect(unlike(ground, kitGround)).toBeLessThanOrEqual(3)
    await expect(pagePick(page)).toHaveCount(0)
  })

  test('"Live part picked": typed in on the page with a part picked; the field shows chips, the page its words', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await openKit(page, 'Live part picked')
    await expect(pagePick(page)).not.toHaveCount(0)
    const kitChips = await chips(page).count()

    // the painter's photos have no caption: the part picked is the date, which has words
    const spreadId = await openPainter(page)
    const at = { spreadId, frameId: 'T' }
    await dispatch(page, {
      type: 'editText',
      ...at,
      text: '{date}. {bookTitle}',
    })
    await dispatch(page, { type: 'setTextLive', ...at, live: true })
    await page.locator('.pk-design-frame[data-frame="T"]').dblclick()
    await expect(page.locator('textarea.pk-typing-field')).toBeFocused()
    await page.keyboard.press('Control+Home')
    await page.keyboard.press('Shift+ArrowRight')
    await expect(pagePick(page)).not.toHaveCount(0)
    await expect(chips(page)).toHaveCount(kitChips)
    await expect(chips(page)).toHaveText(['Date', 'Title'])
    const said = await pageWords(page, 'T')
    expect(said).not.toMatch(PART)
    expect(said).toMatch(/2025/)
  })
})

test.describe('X7 the section’s controls write the book', () => {
  test('Style and Align: one step each, the page follows', async ({ page }) => {
    test.setTimeout(120_000)
    await openPainter(page)
    const size = () =>
      words(page, 'T').evaluate((el) => getComputedStyle(el).fontSize)
    const caption = await size()
    const align = (await frameNow(page, 'T')).align
    await section(page).getByRole('radio', { name: 'Title' }).click()
    await expect
      .poll(async () => (await frameNow(page, 'T')).styleId)
      .toBe('title')
    await expect.poll(size).not.toBe(caption)
    await section(page).getByRole('radio', { name: 'Align right' }).click()
    await expect
      .poll(async () => (await frameNow(page, 'T')).align)
      .toBe('right')
    await expect
      .poll(() =>
        words(page, 'T').evaluate((el) => getComputedStyle(el).textAlign),
      )
      .toBe('right')
    await undo(page).click()
    await expect.poll(async () => (await frameNow(page, 'T')).align).toBe(align)
    await expect
      .poll(async () => (await frameNow(page, 'T')).styleId)
      .toBe('title')
    await undo(page).click()
    await expect.poll(size).toBe(caption)
  })

  test('a part lands at the page’s caret; `Spread` prints the pages; one step with the typing', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await openPainter(page)
    await page.locator('.pk-design-frame[data-frame="T"]').dblclick()
    await expect(page.locator('textarea.pk-typing-field')).toBeFocused()
    await page.keyboard.press('Control+Home')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await insertButton(page, 'Spread').click()
    await expect
      .poll(async () => (await frameNow(page, 'T')).content)
      .toEqual({ type: 'template', template: 'He{spread}llo' })
    await expect.poll(() => pageWords(page, 'T')).toBe('He2–3llo')
    // typing goes on after the part, in the same stay
    await page.keyboard.type('!')
    await expect.poll(() => pageWords(page, 'T')).toBe('He2–3!llo')
    await expect(chips(page)).toHaveText(['Spread'])
    await page.keyboard.press('Escape')
    await undo(page).click()
    await expect
      .poll(async () => (await frameNow(page, 'T')).content)
      .toEqual({ type: 'static', text: 'Hello' })
  })
})

test.describe('live-captions behaviours with a place', () => {
  test('Date makes the text live from the nearest photo; a new photo there updates it', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    const spreadId = await openPainter(page)
    await expect(fromPhoto(page)).toHaveCount(0)
    await insertButton(page, 'Date').click()
    await expect
      .poll(async () => (await frameNow(page, 'T')).anchorFrameId)
      .toBe('P1')
    await expect(fromPhoto(page)).toContainText('Photo on page 2')
    const first = await pageWords(page, 'T')
    expect(first).toMatch(/^Hello.*2025$/)
    const { gallery } = await book(page)
    await dispatch(page, {
      type: 'replace',
      spreadId,
      frameId: 'P1',
      assetId: need(gallery[2], 'a third photo'),
    })
    await expect
      .poll(async () => (await frameNow(page, 'P1')).assetId)
      .toBe(gallery[2])
    await expect.poll(() => pageWords(page, 'T')).not.toBe(first)
  })

  test('the anchor deleted makes the text static; Ctrl Z brings it back live', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    const spreadId = await openPainter(page)
    await insertButton(page, 'Caption').click()
    await insertButton(page, 'Date').click()
    await expect(chips(page)).toHaveCount(2)
    await dispatch(page, {
      type: 'removeFrames',
      spreadId,
      frameIds: ['P1'],
    })
    await pick(page, spreadId, 'T')
    await expect
      .poll(async () => (await frameNow(page, 'T')).content?.type)
      .toBe('static')
    await expect(chips(page)).toHaveCount(0)
    await expect(fromPhoto(page)).toHaveCount(0)
    await undo(page).click()
    await pick(page, spreadId, 'T')
    await expect
      .poll(async () => (await frameNow(page, 'T')).content?.type)
      .toBe('template')
    await expect(chips(page)).toHaveCount(2)
    await expect(fromPhoto(page)).toContainText('Photo on page 2')
  })

  test('an empty anchor prints — for its parts', async ({ page }) => {
    test.setTimeout(120_000)
    await openPainter(page)
    await insertButton(page, 'Camera').click()
    await fromPhoto(page).click()
    await page.getByRole('option', { name: 'Photo 2 on page 3' }).click()
    await expect
      .poll(async () => (await frameNow(page, 'T')).anchorFrameId)
      .toBe('P3')
    await expect.poll(() => pageWords(page, 'T')).toBe('Hello—')
  })

  test('Title prints the book’s title, not the named photo’s own (M347)', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await openPainter(page)
    await dispatch(page, { type: 'setTitle', title: 'Thailand, summer 2026' })
    // precondition: the photo `From photo` will name has a title of its own
    const photoTitle = await page.evaluate(() => {
      const api = (window as unknown as TestWindow).__photobooksProject
      if (!api) throw new Error('no test api')
      const b = api.getBookStoreSnapshot().book as unknown as {
        gallery: string[]
        assets: Record<string, { meta?: { title?: string } }>
      }
      return b.assets[b.gallery[0] ?? '']?.meta?.title ?? ''
    })
    expect(photoTitle).not.toBe('')
    await insertButton(page, 'Title').click()
    await expect
      .poll(async () => (await frameNow(page, 'T')).anchorFrameId)
      .toBe('P1')
    await expect(fromPhoto(page)).toContainText('Photo on page 2')
    await expect
      .poll(async () => (await frameNow(page, 'T')).content)
      .toEqual({ type: 'template', template: 'Hello{bookTitle}' })
    await expect(chips(page)).toHaveText(['Title'])
    await expect
      .poll(() => pageWords(page, 'T'))
      .toBe('HelloThailand, summer 2026')
    expect(await pageWords(page, 'T')).not.toContain(photoTitle)
  })

  test('the old editor’s {title} is a Title chip that keeps its token as typed after (M349)', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    const spreadId = await openPainter(page)
    const at = { spreadId, frameId: 'T' }
    await dispatch(page, { type: 'setTitle', title: 'Thailand, summer 2026' })
    await dispatch(page, { type: 'editText', ...at, text: 'Sea {title}' })
    await dispatch(page, { type: 'setTextLive', ...at, live: true })
    expect((await frameNow(page, 'T')).anchorFrameId).toBe('P1')
    // precondition: the photo `{title}` reads has a title of its own, not the book's
    const photoTitle = await page.evaluate(() => {
      const api = (window as unknown as TestWindow).__photobooksProject
      if (!api) throw new Error('no test api')
      const b = api.getBookStoreSnapshot().book as unknown as {
        gallery: string[]
        assets: Record<string, { meta?: { title?: string } }>
      }
      return b.assets[b.gallery[0] ?? '']?.meta?.title ?? ''
    })
    expect(photoTitle).not.toBe('')
    expect(photoTitle).not.toBe('Thailand, summer 2026')
    // the field: `Sea` and the chip, no token as words; the chip is what paints at its middle
    await expect(chips(page)).toHaveText(['Title'])
    await expect(field(page)).toHaveText('Sea Title')
    const chip = await rect(chips(page))
    const top = await page.evaluate(
      ([x, y]) =>
        document.elementFromPoint(x ?? 0, y ?? 0)?.closest('.pk-insp-chip')
          ?.textContent ?? null,
      [chip.x + chip.width / 2, chip.y + chip.height / 2],
    )
    expect(top).toBe('Title')
    await expect.poll(() => pageWords(page, 'T')).toBe(`Sea ${photoTitle}`)
    // a letter typed after the chip: the token stays `{title}`, the page still prints the photo's title
    await field(page).click()
    await page.keyboard.press('End')
    await page.keyboard.type('!')
    await expect
      .poll(async () => (await frameNow(page, 'T')).content)
      .toEqual({ type: 'template', template: 'Sea {title}!' })
    await expect(chips(page)).toHaveText(['Title'])
    await expect.poll(() => pageWords(page, 'T')).toBe(`Sea ${photoTitle}!`)
    // M353: Backspace over the chip, then the field's own Ctrl Z: the chip comes back as `{title}`, not the book's
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('Backspace')
    await expect
      .poll(async () => (await frameNow(page, 'T')).content)
      .toEqual({ type: 'template', template: 'Sea !' })
    await expect(chips(page)).toHaveCount(0)
    await page.keyboard.press('ControlOrMeta+z')
    await expect
      .poll(async () => (await frameNow(page, 'T')).content)
      .toEqual({ type: 'template', template: 'Sea {title}!' })
    await expect(chips(page)).toHaveText(['Title'])
    await expect.poll(() => pageWords(page, 'T')).toBe(`Sea ${photoTitle}!`)
    // M355: both kinds taken out in one edit (Ctrl A + Delete), then the field's own Ctrl Z: each tag in its place
    await field(page).blur()
    const both = 'Sea {title}{spread}{bookTitle}'
    await dispatch(page, { type: 'editText', ...at, text: both })
    await expect(chips(page)).toHaveText(['Title', 'Spread', 'Title'])
    await expect
      .poll(() => pageWords(page, 'T'))
      .toMatch(/^Sea .+Thailand, summer 2026$/)
    const printed = await pageWords(page, 'T')
    expect(printed.startsWith(`Sea ${photoTitle}`)).toBe(true)
    await field(page).click()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.press('Delete')
    await expect(chips(page)).toHaveCount(0)
    await expect
      .poll(async () => (await frameNow(page, 'T')).content)
      .not.toEqual({ type: 'template', template: both })
    await page.keyboard.press('ControlOrMeta+z')
    await expect
      .poll(async () => (await frameNow(page, 'T')).content)
      .toEqual({ type: 'template', template: both })
    await expect.poll(() => pageWords(page, 'T')).toBe(printed)
  })

  test('a cut on the page comes back by the field’s Ctrl Z, its chip with its own tag; the typing before stays undoable (M357)', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    const spreadId = await openPainter(page)
    const at = { spreadId, frameId: 'T' }
    await dispatch(page, { type: 'editText', ...at, text: 'Sea {title}' })
    await dispatch(page, { type: 'setTextLive', ...at, live: true })
    const said = async () => (await frameNow(page, 'T')).content
    const live = (template: string) => ({ type: 'template', template })
    await page.locator('.pk-design-frame[data-frame="T"]').dblclick()
    const typed = page.locator('textarea.pk-typing-field')
    await expect(typed).toBeFocused()
    await page.keyboard.press('Control+End')
    await page.keyboard.type(' abc def')
    await expect.poll(said).toEqual(live('Sea {title} abc def'))
    // `def` picked and cut, then Ctrl Z: the words are back; again: the typing before is undone (the browser's steps)
    for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowLeft')
    await page.keyboard.press('ControlOrMeta+x')
    await expect.poll(said).toEqual(live('Sea {title} abc '))
    await page.keyboard.press('ControlOrMeta+z')
    await expect.poll(said).toEqual(live('Sea {title} abc def'))
    await page.keyboard.press('ControlOrMeta+z')
    await expect
      .poll(async () => JSON.stringify(await said()))
      .toMatch(/"Sea \{title\}[ a-e]*"/)
    const before = await said()
    // Ctrl A + Ctrl X, Ctrl Z, Esc: the words stay, the chip as `{title}`
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.press('ControlOrMeta+x')
    await expect.poll(said).toEqual(live(''))
    await page.keyboard.press('ControlOrMeta+z')
    await expect.poll(said).toEqual(before)
    await page.keyboard.press('Escape')
    await expect(typed).toHaveCount(0)
    expect(await said()).toEqual(before)
    await expect(chips(page)).toHaveText(['Title'])
  })

  test('a paste of parts on the page goes by the field’s Ctrl Z, then the cut comes back with its tag; never doubled (M358)', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    const spreadId = await openPainter(page)
    const at = { spreadId, frameId: 'T' }
    const start = 'Sea {spread} abc'
    await dispatch(page, { type: 'editText', ...at, text: start })
    await dispatch(page, { type: 'setTextLive', ...at, live: true })
    const said = async () => (await frameNow(page, 'T')).content
    const live = (template: string) => ({ type: 'template', template })
    await page.locator('.pk-design-frame[data-frame="T"]').dblclick()
    const typed = page.locator('textarea.pk-typing-field')
    await expect(typed).toBeFocused()
    // Ctrl A, Ctrl X, Ctrl V: the words with their chip are back by the paste
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.press('ControlOrMeta+x')
    await expect.poll(said).toEqual(live(''))
    await page.keyboard.press('ControlOrMeta+v')
    await expect.poll(said).toEqual(live(start))
    // Ctrl Z takes the paste out, the next brings the cut back; never a doubled text
    await page.keyboard.press('ControlOrMeta+z')
    await expect.poll(said).toEqual(live(''))
    await page.keyboard.press('ControlOrMeta+z')
    await expect.poll(said).toEqual(live(start))
    // two pastes: each Ctrl Z takes one out
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.press('ControlOrMeta+x')
    await page.keyboard.press('ControlOrMeta+v')
    await page.keyboard.press('ControlOrMeta+v')
    await expect.poll(said).toEqual(live(start + start))
    await page.keyboard.press('ControlOrMeta+z')
    await expect.poll(said).toEqual(live(start))
    await page.keyboard.press('ControlOrMeta+z')
    await expect.poll(said).toEqual(live(''))
    await page.keyboard.press('ControlOrMeta+z')
    await expect.poll(said).toEqual(live(start))
    await page.keyboard.press('Escape')
    await expect(typed).toHaveCount(0)
    expect(await said()).toEqual(live(start))
    await expect(chips(page)).toHaveText(['Spread'])
  })

  test('no photo frame on the spread: a part puts nothing in, no From photo', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    const spreadId = await openPainter(page)
    await dispatch(page, {
      type: 'removeFrames',
      spreadId,
      frameIds: ['P1', 'P2', 'P3'],
    })
    await pick(page, spreadId, 'T')
    await insertButton(page, 'Date').click()
    await expect(fromPhoto(page)).toHaveCount(0)
    await expect(chips(page)).toHaveCount(0)
    expect((await frameNow(page, 'T')).content).toEqual({
      type: 'static',
      text: 'Hello',
    })
    await expect(inspector(page)).toBeVisible()
  })
})

/** Each PDF page's lines of words (the fonts' ToUnicode maps read back). */
async function pdfWords(bytes: Uint8Array): Promise<string[][]> {
  const doc = await PDFDocument.load(bytes)
  return doc.getPages().map((p) => pageLines(doc, p))
}

test('`Spread` prints the spread’s pages in the PDF too', async ({ page }) => {
  test.setTimeout(240_000)
  await page.setViewportSize(SIZE)
  await gatePdfWorker(page)
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect
    .poll(() =>
      page.evaluate(() => {
        const w = window as unknown as TestWindow
        const s = w.__photobooksProject?.getSnapshot() as
          | { restorePending: boolean; actionBusy: boolean; bookId: unknown }
          | undefined
        return (
          s !== undefined &&
          !s.restorePending &&
          !s.actionBusy &&
          s.bookId !== null &&
          w.__polkaFrame !== undefined &&
          w.__polkaFinish !== undefined
        )
      }),
    )
    .toBe(true)
  const { spread } = await book(page)
  const spreadId = spread.id
  await dispatch(page, {
    type: 'addFrame',
    spreadId,
    id: 'P',
    rect: { x: 300, y: 20, width: 60, height: 50 },
  })
  await dispatch(page, {
    type: 'addTextFrame',
    spreadId,
    id: 'T',
    rect: { x: 20, y: 20, width: 120, height: 20 },
  })
  await dispatch(page, {
    type: 'editText',
    spreadId,
    frameId: 'T',
    text: 'Pages ',
  })
  await toDesign(page)
  await pick(page, spreadId, 'T')
  await insertButton(page, 'Spread').click()
  await expect.poll(() => pageWords(page, 'T')).toBe('Pages 2–3')

  await page.evaluate(() => {
    const api = (window as unknown as TestWindow).__polkaFinish
    if (!api) throw new Error('no finish seam')
    api.rows(undefined)
    api.hosting(null)
  })
  await page
    .locator('.pk-topbar')
    .getByRole('button', { name: 'Finish' })
    .click()
  const sheet = page.getByRole('dialog', { name: 'Finish' })
  await expect(sheet).toBeVisible()
  const pdf = sheet.locator('.pk-out').nth(0)
  await pdf.getByRole('button', { name: 'Save PDF' }).click()
  const files = pdf.getByRole('list', { name: 'Files' }).locator('li')
  await expect(files).toHaveCount(2, { timeout: 120_000 })
  const [file] = await files.locator('code').allTextContents()
  const said = await pdfWords(
    await readExportBytes(page, LIBRARY, need(file, 'the pages file')),
  )
  expect(said.flat()).toContain('Pages 2–3')
  expect(said.flat().join(' ')).not.toContain('{spread}')
})
