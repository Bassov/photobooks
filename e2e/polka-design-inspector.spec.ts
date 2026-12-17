import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer Spec rd-prod-w3 §9 P25b (polka-inspector-frame): Design's Frame, Caption and Several panels, Musts I1
// (frame parts; "Spread" waits P24a), I2, I5, I6 at 1440 × 900. Rects within 0.5 px of the kit's stills
// (`/uikit/#/full/inspector?scenario=…&still=1`); frames are picked through the panel's seam (the selection store),
// not by click-selection (P23a).

const KIT = '/uikit/'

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
  locked?: true
  rect: { x: number; y: number; width: number; height: number }
}

interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __polkaPanel?: { pick: (spreadId: string, frameIds: string[]) => void }
  __photobooksProject?: {
    getSnapshot: () => unknown
    dispatchBookOpForTests?: (op: unknown) => void
    getBookStoreSnapshot: () => {
      book: { spreads: { id: string; frames: BookFrame[] }[] }
    }
  }
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = (window as unknown as TestWindow).__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** The open spread (pages 2–3) as the book has it now. */
function spreadNow(page: Page) {
  return page.evaluate(() => {
    const s = (
      window as unknown as TestWindow
    ).__photobooksProject?.getBookStoreSnapshot().book.spreads[1]
    if (s === undefined) throw new Error('no spread')
    return s
  })
}

async function frameNow(page: Page, id: string): Promise<BookFrame> {
  const f = (await spreadNow(page)).frames.find((x) => x.id === id)
  if (f === undefined) throw new Error(`no frame ${id}`)
  return f
}

/** The test book's frames on pages 2–3: e2e-a placed in the template's first frame (`photo`), an empty frame on the
 *  right page (`empty`) and a small one on the left (`small`). */
interface Frames {
  spreadId: string
  photo: string
  empty: string
  small: string
}

/** `?ui=polka&testLibrary`: a 20-page book of 280 × 210 mm, pages 2–3 open in Design. */
async function openDesign(page: Page): Promise<Frames> {
  await page.setViewportSize({ width: 1440, height: 900 })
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
          w.__polkaFrame !== undefined
        )
      }),
    )
    .toBe(true)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setPageCount', pages: 20 })
  await dispatch(page, { type: 'addToGallery', assetIds: ['e2e-a'] })
  const spread = await spreadNow(page)
  const first = spread.frames.find((f) => f.kind !== 'text')
  if (first === undefined) throw new Error('no frame')
  await dispatch(page, {
    type: 'place',
    spreadId: spread.id,
    frameId: first.id,
    assetId: 'e2e-a',
  })
  await dispatch(page, {
    type: 'addFrame',
    spreadId: spread.id,
    id: 'e2e-empty',
    rect: { x: 320, y: 120, width: 90, height: 60 },
  })
  await dispatch(page, {
    type: 'addFrame',
    spreadId: spread.id,
    id: 'e2e-small',
    rect: { x: 30, y: 160, width: 40, height: 30 },
  })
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
  return {
    spreadId: spread.id,
    photo: first.id,
    empty: 'e2e-empty',
    small: 'e2e-small',
  }
}

async function pick(page: Page, spreadId: string, ids: string[]) {
  await page.evaluate(
    ([s, f]) => {
      ;(window as unknown as TestWindow).__polkaPanel?.pick(s, f)
    },
    [spreadId, ids] as const,
  )
}

/** The kit's still of `scenario` on the `inspector` page. */
async function openKit(page: Page, scenario: string) {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(
    `${KIT}#/full/inspector?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(page.locator('.pk-frame')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const inspector = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const section = (page: Page, title: string) =>
  inspector(page).locator('section.pk-sec', {
    has: page.locator('.pk-sec-h', { hasText: title }),
  })
const field = (page: Page, name: string) =>
  inspector(page).getByRole('textbox', { name, exact: true })

/** The parts a section draws, measured against the section's corner (sections the product leaves to later items
 *  stand out of the comparison, so the section is the frame of reference), with the section's own box against the
 *  slot. */
const PARTS =
  '.pk-sec-h, .pk-field-root, .pk-insp-iseg, .pk-insp-iseg-btn, .pk-insp-capline, .pk-insp-switch, .pk-insp-r, .pk-insp-layers, .pk-insp-count, .pk-insp-lock'

interface Measured {
  title: string
  box: Box
  parts: (Box & { cls: string; text: string })[]
}

function measure(page: Page): Promise<Measured[]> {
  return inspector(page).evaluate((slot, parts) => {
    const s = slot.getBoundingClientRect()
    return [...slot.querySelectorAll('section.pk-sec')].map((sec) => {
      const b = sec.getBoundingClientRect()
      return {
        title: sec.querySelector('.pk-sec-h')?.textContent.trim() ?? '',
        box: { x: b.x - s.x, y: b.y - s.y, width: b.width, height: b.height },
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
    })
  }, PARTS)
}

function expectNear(got: Box, want: Box, what: string, keys: (keyof Box)[]) {
  for (const k of keys) {
    expect(
      Math.abs(got[k] - want[k]),
      `${what} ${k}: ${String(got[k])} vs kit ${String(want[k])}`,
    ).toBeLessThanOrEqual(0.5)
  }
}

/** Each product section against the kit's of the same title: its width, height and x; its parts' boxes; `atSlot`
 *  compares the sections' y too (no section of a later item stands above them). */
function expectSectionsLike(got: Measured[], kit: Measured[], atSlot: boolean) {
  for (const sec of got) {
    const want = kit.find((k) => k.title === sec.title)
    if (want === undefined) throw new Error(`kit has no ${sec.title}`)
    expectNear(
      sec.box,
      want.box,
      sec.title,
      atSlot ? ['x', 'y', 'width', 'height'] : ['x', 'width', 'height'],
    )
    expect(sec.parts.map((p) => p.cls)).toEqual(want.parts.map((p) => p.cls))
    sec.parts.forEach((p, i) => {
      const w = want.parts[i]
      if (w !== undefined)
        // a word's width follows its text (the test book's layers are not the kit demo's)
        expectNear(
          p,
          w,
          `${sec.title} ${p.cls} #${String(i)}`,
          p.text === w.text || p.cls !== 'pk-insp-layers'
            ? ['x', 'y', 'width', 'height']
            : ['x', 'y', 'height'],
        )
    })
  }
}

/** The page's left edge for a frame (the fold at 280 mm when it stands on the right page). */
const xOnPage = (f: BookFrame) => f.rect.x - (f.rect.x >= 280 ? 280 : 0)
const mm = (v: number) => String(Math.round(v * 10) / 10)

async function expectValues(page: Page, f: BookFrame) {
  await expect(field(page, 'X')).toHaveValue(mm(xOnPage(f)))
  await expect(field(page, 'Y')).toHaveValue(mm(f.rect.y))
  await expect(field(page, 'W')).toHaveValue(mm(f.rect.width))
  await expect(field(page, 'H')).toHaveValue(mm(f.rect.height))
}

/** A field typed in, then Enter (the field commits). */
async function typeIn(page: Page, name: string, value: string) {
  const input = field(page, name)
  await input.click()
  await input.press('Control+a')
  await input.fill(value)
  await input.press('Enter')
}

/** The Undo button's tooltip words. */
async function undoWords(page: Page): Promise<string> {
  const undo = page.getByRole('button', { name: 'Undo' })
  await page.mouse.move(0, 400)
  await undo.hover()
  const tip = page.getByRole('tooltip')
  await expect(tip).toBeVisible()
  const words = (await tip.textContent()) ?? ''
  await page.mouse.move(0, 400)
  await expect(tip).toHaveCount(0)
  return words
}

const titles = (got: Measured[]) => got.map((s) => s.title)

async function rect(locator: Locator): Promise<Box> {
  const b = await locator.boundingBox()
  if (b === null) throw new Error(`${locator.toString()} not drawn`)
  return b
}

test.describe('Design inspector (rd-prod-w3 P25b) at 1440 × 900', () => {
  test('I1 "Frame": Frame and Caption as the kit draws them, the test book\'s values', async ({
    page,
  }) => {
    await openKit(page, 'Frame')
    const kit = await measure(page)
    expect(titles(kit)).toEqual(['Photo', 'Frame', 'Caption'])

    const f = await openDesign(page)
    await pick(page, f.spreadId, [f.photo])
    await expect(inspector(page).locator('h2')).toHaveText('Photo')
    await expect(section(page, 'Caption')).toBeVisible()
    const got = await measure(page)
    // Photo (P28b) above, the rest in the kit's order
    expect(titles(got)).toEqual(['Photo', 'Frame', 'Caption'])
    expectSectionsLike(got, kit, false)
    await expectValues(page, await frameNow(page, f.photo))
    await expect(field(page, 'Angle')).toHaveValue('0°')
    await expect(inspector(page).locator('.pk-insp-capline')).toHaveText(
      /^layer \d+ of \d+$/,
    )
    await expect(field(page, 'Caption')).toHaveAttribute(
      'placeholder',
      'Add a caption under the photo',
    )
    // I5: no Delete frame anywhere on the page
    await expect(
      page.getByRole('button', { name: 'Delete frame' }),
    ).toHaveCount(0)
    await expect(page.getByText('Delete frame')).toHaveCount(0)
  })

  test('I1 "Empty frame": the Frame section, no Caption', async ({ page }) => {
    await openKit(page, 'Empty frame')
    const kit = await measure(page)
    expect(titles(kit)).toEqual(['Photo', 'Frame'])

    const f = await openDesign(page)
    await pick(page, f.spreadId, [f.empty])
    await expect(inspector(page).locator('h2')).toHaveText('Empty frame')
    await expect(section(page, 'Frame')).toBeVisible()
    const got = await measure(page)
    expect(titles(got)).toEqual(['Photo', 'Frame'])
    expectSectionsLike(got, kit, false)
    const empty = await frameNow(page, f.empty)
    await expectValues(page, empty)
    // on the right page: X from the fold
    await expect(field(page, 'X')).toHaveValue('40')
  })

  test('I1 "Locked": the five fields off, Lock on', async ({ page }) => {
    await openKit(page, 'Locked')
    const kit = await measure(page)

    const f = await openDesign(page)
    await dispatch(page, {
      type: 'setFrameLocked',
      spreadId: f.spreadId,
      frameId: f.photo,
      locked: true,
    })
    await pick(page, f.spreadId, [f.photo])
    await expect(inspector(page).locator('.pk-insp-sub')).toContainText(
      'locked',
    )
    await expect(section(page, 'Frame')).toBeVisible()
    expectSectionsLike(
      (await measure(page)).filter((s) => s.title === 'Frame'),
      kit,
      false,
    )
    for (const name of ['X', 'Y', 'W', 'H', 'Angle'])
      await expect(field(page, name)).toBeDisabled()
    await expect(
      inspector(page).getByRole('switch', { name: 'Lock' }),
    ).toBeChecked()
    // Lock off: the fields come back
    await inspector(page).locator('.pk-insp-switch').click()
    await expect(field(page, 'X')).toBeEnabled()
    expect((await frameNow(page, f.photo)).locked).toBeUndefined()
  })

  test('I1 "Several, one locked": Align, Distribute, Order where the kit has them; the off rules of 2 and 3 unlocked', async ({
    page,
  }) => {
    await openKit(page, 'Several, one locked')
    const kit = await measure(page)
    expect(titles(kit)).toEqual(['Align', 'Distribute', 'Order'])

    const f = await openDesign(page)
    await dispatch(page, {
      type: 'setFrameLocked',
      spreadId: f.spreadId,
      frameId: f.empty,
      locked: true,
    })
    await pick(page, f.spreadId, [f.photo, f.small, f.empty])
    await expect(inspector(page).locator('h2')).toHaveText('3 frames')
    await expect(section(page, 'Order')).toBeVisible()
    const got = await measure(page)
    expect(titles(got)).toEqual(['Align', 'Distribute', 'Order'])
    expectSectionsLike(got, kit, true)
    await expect(inspector(page).locator('.pk-insp-count')).toHaveText(
      '1 of 3 locked',
    )
    await expect(
      inspector(page).getByRole('switch', { name: 'Lock' }),
    ).not.toBeChecked()
    // two unlocked: Align on, Distribute off (the Spec's rule)
    await expect(
      inspector(page).getByRole('button', { name: 'Align left' }),
    ).toBeEnabled()
    await expect(
      inspector(page).getByRole('button', { name: 'Distribute horizontally' }),
    ).toBeDisabled()
    // Align top moves the two unlocked frames, the locked one stays
    const before = await frameNow(page, f.empty)
    await inspector(page).getByRole('button', { name: 'Align top' }).click()
    await expect
      .poll(async () => (await frameNow(page, f.small)).rect.y)
      .toBe((await frameNow(page, f.photo)).rect.y)
    expect((await frameNow(page, f.empty)).rect).toEqual(before.rect)
    expect(await undoWords(page)).toContain('Undo Align frames')
    await expect(
      page.getByRole('button', { name: 'Delete frame' }),
    ).toHaveCount(0)
  })

  test('I2 a typed X moves the frame on the paper, Ctrl Z returns it, the step named; out of the room clamped', async ({
    page,
  }) => {
    const f = await openDesign(page)
    await pick(page, f.spreadId, [f.photo])
    const start = await frameNow(page, f.photo)
    const frameOnTable = page.locator(
      `.pk-design-frame[data-frame="${f.photo}"]`,
    )
    const was = await rect(frameOnTable)
    const paper = await rect(page.locator('.pk-design-paper'))
    const px = paper.width / 560
    // a point just past the frame's right edge, where the moved photo lands
    const probe = {
      x: was.x + was.width + 10 * px - paper.x,
      y: was.y + was.height / 2 - paper.y,
    }
    const [ground] = await pixelsAt(page.locator('.pk-design-paper'), [probe])

    await typeIn(page, 'X', mm(xOnPage(start) + 20))
    await expect
      .poll(async () => (await frameNow(page, f.photo)).rect.x)
      .toBeCloseTo(start.rect.x + 20, 5)
    await expect
      .poll(async () => (await frameOnTable.boundingBox())?.x ?? 0)
      .toBeCloseTo(was.x + 20 * px, 0)
    const [photo] = await pixelsAt(page.locator('.pk-design-paper'), [probe])
    expect(photo).not.toEqual(ground)
    expect(await undoWords(page)).toContain('Undo Edit frame')

    await page.locator('.pk-design-table').focus()
    await page.keyboard.press('Control+z')
    await expect
      .poll(async () => (await frameNow(page, f.photo)).rect.x)
      .toBe(start.rect.x)
    await expect(field(page, 'X')).toHaveValue(mm(xOnPage(start)))

    // out of the room: X keeps 5 mm on the spread (555 of 560), then read from the right page's fold; W at least
    // 5 mm
    await typeIn(page, 'X', '9999')
    await expect(field(page, 'X')).toHaveValue('275')
    expect((await frameNow(page, f.photo)).rect.x).toBe(555)
    await typeIn(page, 'W', '1')
    await expect(field(page, 'W')).toHaveValue('5')
  })

  test('I6 typing W sizes the frame; Bring to front updates the layer label', async ({
    page,
  }) => {
    const f = await openDesign(page)
    await pick(page, f.spreadId, [f.photo])
    const start = await frameNow(page, f.photo)
    await typeIn(page, 'W', mm(start.rect.width - 10))
    await expect
      .poll(async () => (await frameNow(page, f.photo)).rect.width)
      .toBeCloseTo(start.rect.width - 10, 5)
    await typeIn(page, 'Angle', '12')
    await expect(field(page, 'Angle')).toHaveValue('12°')

    const count = (await spreadNow(page)).frames.length
    const line = inspector(page).locator('.pk-insp-capline')
    await expect(line).not.toHaveText(
      `layer ${String(count)} of ${String(count)}`,
    )
    await inspector(page)
      .getByRole('button', { name: 'Bring to front' })
      .click()
    await expect(line).toHaveText(`layer ${String(count)} of ${String(count)}`)
    await expect(
      inspector(page).getByRole('button', { name: 'Bring to front' }),
    ).toBeDisabled()
    expect(await undoWords(page)).toContain('Undo Reorder frames')
    await expectNoPageScroll(page)
  })
})

/** No sideways or downward scroll of the page. */
async function expectNoPageScroll(page: Page) {
  const over = await page.evaluate(() => {
    const el = document.scrollingElement ?? document.documentElement
    return {
      x: el.scrollWidth - el.clientWidth,
      y: el.scrollHeight - el.clientHeight,
    }
  })
  expect(over.x).toBeLessThanOrEqual(0)
  expect(over.y).toBeLessThanOrEqual(0)
}
