import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer Spec rd-prod-w3 §8 P24b (polka-design-guides): Design's guides and rulers at 1440 × 900. Musts G3 (a
// guide pulled out, moved and taken away: three steps undone in order), G4 (snap on a guide, equal gaps: lines and
// labels; a column and Snap off are `polka-design-select.spec.ts` F3's), G5 (a master's guide: the kit's cyan line,
// not movable, `Guide locked`), G8 (`guides`, `rulers`, `guides-overhang` behaviours with a place). Rects within
// 0.5 px of the kit's stills (`/uikit/#/full/layout-grids-render-snap?scenario=…&still=1`); paint by pixels.

const KIT = '/uikit/'
const SIZE = { width: 1440, height: 900 }
const SLUG = 'layout-grids-render-snap'

interface Box {
  x: number
  y: number
  width: number
  height: number
}

interface Guide {
  id: string
  orientation: 'horizontal' | 'vertical'
  offsetMm: number
  locked?: boolean
}

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

interface BookSpread {
  id: string
  frames: { id: string; rect: Rect }[]
  guides?: Guide[]
}

interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __photobooksProject?: {
    getSnapshot: () => unknown
    dispatchBookOpForTests?: (op: unknown) => void
    getBookStoreSnapshot: () => {
      book: { spreads: BookSpread[]; parents?: { id: string }[] }
    }
  }
}

/** The frames on pages 2–3 (mm): A and B on the left page's row at 80 mm, C on the right page, all 30 mm. */
const OWN: Readonly<Record<'A' | 'B' | 'C', Rect>> = {
  A: { x: 100, y: 80, width: 30, height: 30 },
  B: { x: 150, y: 80, width: 30, height: 30 },
  C: { x: 330, y: 80, width: 30, height: 30 },
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = (window as unknown as TestWindow).__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

function spread(page: Page): Promise<BookSpread> {
  return page.evaluate(() => {
    const s = (
      window as unknown as TestWindow
    ).__photobooksProject?.getBookStoreSnapshot().book.spreads[1]
    if (s === undefined) throw new Error('no spread')
    return JSON.parse(JSON.stringify(s)) as BookSpread
  })
}

const guides = async (page: Page) => (await spread(page)).guides ?? []

function need<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('missing')
  return value
}

/** `?ui=polka&testLibrary`: 280 × 210 mm, 20 pages; pages 2–3 hold A, B, C only and follow a master; open in
 *  Design. Returns the spread's id and the master's. */
async function openDesign(page: Page) {
  await page.setViewportSize(SIZE)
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
  const id = (await spread(page)).id
  let master = await page.evaluate(
    () =>
      (
        window as unknown as TestWindow
      ).__photobooksProject?.getBookStoreSnapshot().book.parents?.[0]?.id,
  )
  if (master === undefined) {
    master = 'e2e-master'
    await dispatch(page, { type: 'addParent', id: master, name: 'A' })
  }
  await dispatch(page, {
    type: 'setSpreadParent',
    spreadId: id,
    parentId: master,
  })
  await dispatch(page, {
    type: 'removeFrames',
    spreadId: id,
    frameIds: (await spread(page)).frames.map((f) => f.id),
  })
  for (const [frame, rect] of Object.entries(OWN))
    await dispatch(page, { type: 'addFrame', spreadId: id, rect, id: frame })
  await page.evaluate(() => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(1)
  })
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
  await page
    .locator('.pk-mode')
    .getByRole('radio', { name: 'Design', exact: true })
    .click()
  await expect(designTable(page)).toBeVisible()
  await expect(frameBox(page, 'C')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await page.mouse.move(2, 450)
  return { id, master }
}

async function openKit(page: Page, scenario: string) {
  await page.setViewportSize(SIZE)
  await page.goto(
    `${KIT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(page.locator('.pk-frame')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function rect(locator: Locator): Promise<Box> {
  const b = await locator.boundingBox()
  if (b === null) throw new Error(`${locator.toString()} not drawn`)
  return b
}

function expectNear(got: Box, want: Box, what: string) {
  for (const k of ['x', 'y', 'width', 'height'] as const) {
    expect(
      Math.abs(got[k] - want[k]),
      `${what} ${k}: ${String(got[k])} vs ${String(want[k])}`,
    ).toBeLessThanOrEqual(0.5)
  }
}

/** `b` in `of`'s own px (its top left at 0, 0). */
const within = (b: Box, of: Box): Box => ({
  x: b.x - of.x,
  y: b.y - of.y,
  width: b.width,
  height: b.height,
})

const designTable = (page: Page) => page.locator('.pk-design-table')
const paper = (page: Page) => page.locator('.pk-design-paper')
const frameBox = (page: Page, id: string) =>
  page.locator(`.pk-design-frame[data-frame="${id}"]`)
const ruler = (page: Page, axis: 'h' | 'v') =>
  page.locator(`.pk-ruler[data-ruler="${axis}"]`)
const guideLine = (page: Page, id?: string) =>
  page.locator(id === undefined ? '.pk-guide' : `.pk-guide[data-guide="${id}"]`)
const status = (page: Page) => page.locator('.pk-table-status')
const viewSwitch = (page: Page, name: string) =>
  page.locator('.pk-spreadbar').getByRole('button', { name, exact: true })

/** Screen px a millimetre of the spread (the pair is 560 mm across). */
async function pxPerMm(page: Page) {
  return (await rect(paper(page))).width / 560
}

/** A guide's 1 px line: the middle of its 7 px strip. */
async function lineAt(page: Page, id: string) {
  const s = await rect(guideLine(page, id))
  return { x: s.x + s.width / 2, y: s.y + s.height / 2 }
}

/** The Undo tooltip's words (RAC shows it on a mouse hover). */
async function undoWords(page: Page) {
  await page.mouse.move(5, 450)
  await page.getByRole('button', { name: 'Undo' }).hover()
  const tip = page.getByRole('tooltip')
  await expect(tip).toBeVisible()
  const words = await tip.evaluate((el) =>
    [...el.childNodes]
      .filter((n) => !(n instanceof HTMLElement && n.tagName === 'KBD'))
      .map((n) => n.textContent ?? '')
      .join('')
      .trim(),
  )
  await page.mouse.move(5, 450)
  await expect(tip).toHaveCount(0)
  return words
}

/** Press at `from`, carry the pointer to `to` in steps; the button stays down. */
async function carry(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (const t of [0.25, 0.5, 0.75, 1])
    await page.mouse.move(
      from.x + (to.x - from.x) * t,
      from.y + (to.y - from.y) * t,
    )
}

/** Pull a lying guide out of the top ruler down to `mm` from the spread's top, `x` px across; the button stays down. */
async function pullAcross(page: Page, mm: number) {
  const top = await rect(ruler(page, 'h'))
  const p = await rect(paper(page))
  const x = p.x + p.width * 0.1
  await carry(
    page,
    { x, y: top.y + 11 },
    { x, y: p.y + mm * (await pxPerMm(page)) },
  )
}

/** RGBA at a page point, from a clipped screenshot of the table. */
async function pixelAt(page: Page, p: { x: number; y: number }) {
  const t = await rect(designTable(page))
  const [px] = await pixelsAt(designTable(page), [
    { x: p.x - t.x, y: p.y - t.y },
  ])
  if (px === undefined) throw new Error('no pixel')
  return px
}

/** The kit's guide cyan (`rgb(0, 163, 224)`): blue well over red. */
const cyanish = (px: number[]) => (px[2] ?? 0) - (px[0] ?? 0) > 60

/** An upright guide's line stands `mm` from the spread's left edge. */
async function expectLineAt(page: Page, id: string, mm: number) {
  const p = await rect(paper(page))
  const at = (await lineAt(page, id)).x
  expect(Math.abs(at - (p.x + (mm * p.width) / 560))).toBeLessThanOrEqual(1)
}

/** Ctrl = once: the camera zooms in past the Fit. */
async function zoomIn(page: Page) {
  const fit = (await rect(paper(page))).width
  await page.keyboard.press('Control+=')
  await expect
    .poll(async () => (await rect(paper(page))).width)
    .toBeGreaterThan(fit * 1.1)
}

/** Each ruler's first figure (millimetres from the spread's top left) stands at its millimetre on the spread: 3 px
 *  right of its tick on the top ruler, 3 px over it on the left one (turned). */
async function expectFiguresOnSpread(page: Page) {
  const p = await rect(paper(page))
  const px = p.width / 560
  const top = ruler(page, 'h').locator('text').first()
  const mmH = Number(await top.textContent())
  expect(
    Math.abs((await rect(top)).x - 3 - (p.x + mmH * px)),
  ).toBeLessThanOrEqual(2)
  const left = ruler(page, 'v').locator('text').first()
  const mmV = Number(await left.textContent())
  const l = await rect(left)
  expect(Math.abs(l.y + l.height + 3 - (p.y + mmV * px))).toBeLessThanOrEqual(2)
}

async function noPageScroll(page: Page) {
  const s = await page.evaluate(() => {
    const el = document.scrollingElement ?? document.documentElement
    return {
      x: el.scrollWidth - el.clientWidth,
      y: el.scrollHeight - el.clientHeight,
    }
  })
  expect(s).toEqual({ x: 0, y: 0 })
}

test.describe('Design guides and rulers (rd-prod-w3 P24b) at 1440 × 900', () => {
  test("G8 rulers: off at first; Shift R shows them at the kit's rects; typed into a field it shows nothing", async ({
    page,
  }) => {
    await openKit(page, 'A guide moved and taken away')
    const kitTable = await rect(page.locator('.pk-table'))
    const kit = {
      h: within(await rect(ruler(page, 'h')), kitTable),
      v: within(await rect(ruler(page, 'v')), kitTable),
      corner: within(await rect(page.locator('.pk-ruler-corner')), kitTable),
      right: kitTable.width,
      bottom: kitTable.height,
    }
    await openDesign(page)
    await expect(viewSwitch(page, 'Rulers')).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    await expect(page.locator('.pk-rulers')).toHaveCount(0)
    await designTable(page).focus()
    await page.keyboard.press('Shift+R')
    await expect(viewSwitch(page, 'Rulers')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    const table = await rect(page.locator('.pk-table'))
    const h = within(await rect(ruler(page, 'h')), table)
    const v = within(await rect(ruler(page, 'v')), table)
    // the bands: 22 px along the top and the left of the table, to its far edges, the corner's `mm`
    expectNear(
      { ...h, width: table.width - h.width },
      { ...kit.h, width: kit.right - kit.h.width },
      'top ruler',
    )
    expectNear(
      { ...v, height: table.height - v.height },
      { ...kit.v, height: kit.bottom - kit.v.height },
      'left ruler',
    )
    expectNear(
      within(await rect(page.locator('.pk-ruler-corner')), table),
      kit.corner,
      'corner',
    )
    await expect(page.locator('.pk-ruler-corner')).toHaveText('mm')
    // paint: the band's #f7f8f6 over the table's ground
    const band = await pixelAt(page, {
      x: table.x + table.width / 2,
      y: table.y + 4,
    })
    expect(band.slice(0, 3)).toEqual([247, 248, 246])
    await noPageScroll(page)
    // Shift R again hides them; typed into a field of the panel it does nothing
    await page.keyboard.press('Shift+R')
    await expect(page.locator('.pk-rulers')).toHaveCount(0)
    const field = page
      .getByRole('complementary', { name: 'Inspector' })
      .getByRole('textbox')
      .first()
    await field.focus()
    await page.keyboard.press('Shift+R')
    await expect(page.locator('.pk-rulers')).toHaveCount(0)
  })

  test('G8 rulers follow the camera: their figures stand at their millimetres of the spread at Fit and zoomed', async ({
    page,
  }) => {
    await openDesign(page)
    await designTable(page).focus()
    await page.keyboard.press('Shift+R')
    await expectFiguresOnSpread(page)
    await zoomIn(page)
    await expectFiguresOnSpread(page)
    await noPageScroll(page)
  })

  test("M333 rulers on the single first page count from the page's left edge; a pair and the last page from theirs", async ({
    page,
  }) => {
    await openDesign(page)
    await designTable(page).focus()
    await page.keyboard.press('Shift+R')
    /** The centre x of the top ruler's tick under figure `f`. */
    const tickX = async (f: string) => {
      const b = await rect(
        ruler(page, 'h')
          .locator('g')
          .filter({
            has: page.locator('text', { hasText: new RegExp(`^${f}$`) }),
          })
          .locator('line'),
      )
      return b.x + b.width / 2
    }
    const goTo = async (index: number) => {
      await page.evaluate((i) => {
        ;(window as unknown as TestWindow).__polkaFrame?.open(i)
      }, index)
      await expect(page.locator('.po-guides')).toHaveAttribute(
        'data-spread',
        await page.evaluate(
          (i) =>
            (
              window as unknown as TestWindow
            ).__photobooksProject?.getBookStoreSnapshot().book.spreads[i]?.id ??
            '',
          index,
        ),
      )
    }
    const last = await page.evaluate(
      () =>
        ((
          window as unknown as TestWindow
        ).__photobooksProject?.getBookStoreSnapshot().book.spreads.length ??
          0) - 1,
    )

    // page 1 alone: the nought's tick on the page's left edge, 50 mm 159.4 px in at 1440 × 900, the spine's mark
    // on the page's left edge too (the pair's middle)
    await goTo(0)
    await expect(ruler(page, 'h')).toBeVisible()
    const one = await rect(paper(page))
    const px = one.width / 280
    await expect
      .poll(async () => Math.abs((await tickX('0')) - one.x))
      .toBeLessThanOrEqual(0.5)
    expect(Math.abs((await tickX('50')) - one.x - 50 * px)).toBeLessThanOrEqual(
      1,
    )
    expect(
      Math.abs((await tickX('100')) - one.x - 100 * px),
    ).toBeLessThanOrEqual(1)
    const spine = await rect(page.locator('.pk-ruler-spine'))
    expect(Math.abs(spine.x + spine.width / 2 - one.x)).toBeLessThanOrEqual(1)

    // the last page alone and a pair: the nought on their own left edge, as before
    for (const index of [last, 1]) {
      await goTo(index)
      const p = await rect(paper(page))
      await expect
        .poll(async () => Math.abs((await tickX('0')) - p.x))
        .toBeLessThanOrEqual(0.5)
    }
  })

  test("M338 M339 with Rulers on the line stands 12 px under the top ruler's foot; over a ruler it says how to make a guide, gone on leave and on a press, under any other sentence", async ({
    page,
  }) => {
    await openDesign(page)
    const hint = 'Drag from a ruler to make a guide'
    const clickC = async () => {
      const c = await rect(frameBox(page, 'C'))
      await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2)
      await expect(frameBox(page, 'C')).toHaveAttribute('data-selected')
    }
    const had = (await guides(page)).length
    /** The line's top under the table's, and under the top ruler's foot (null: rulers off). */
    const tops = () =>
      status(page).evaluate((line) => {
        const top = line.getBoundingClientRect().top
        const table = line.closest('.pk-table')?.getBoundingClientRect().top
        const foot = document
          .querySelector('.pk-ruler[data-ruler="h"]')
          ?.getBoundingClientRect().bottom
        return {
          table: top - (table ?? NaN),
          ruler: foot === undefined ? null : top - foot,
        }
      })

    // Rulers off: a sentence stands 12 px under the table's top, as before
    await clickC()
    await page.keyboard.press('Control+c')
    await expect(status(page)).toHaveText('1 frame copied')
    expect(await tops()).toEqual({ table: 12, ruler: null })
    await page.mouse.click(2, 450)
    await expect(status(page)).toHaveCount(0, { timeout: 6000 })

    await designTable(page).focus()
    await page.keyboard.press('Shift+R')
    await expect(ruler(page, 'h')).toBeVisible()
    await expect(status(page)).toHaveCount(0)

    // M339: the pointer resting on the top ruler, no button down
    const top = await rect(ruler(page, 'h'))
    const left = await rect(ruler(page, 'v'))
    await page.mouse.move(top.x + top.width / 2, top.y + top.height / 2)
    await expect(status(page)).toHaveText(hint)
    // M338: 34 px under the table's top, 12 under the ruler's foot, clear of its numbers (the line's box below the
    // ruler's; the ruler on top over the line's width, its figures' row first under the pointer)
    expect(await tops()).toEqual({ table: 34, ruler: 12 })
    const line = await rect(status(page))
    expect(line.y).toBeGreaterThanOrEqual(top.y + top.height)
    const rulerOnTop = await page.evaluate(
      ({ line: l, top: t }) =>
        [l.x + 2, l.x + l.width / 2, l.x + l.width - 2].every(
          (x) =>
            document
              .elementsFromPoint(x, t.y + t.height / 2)[0]
              ?.closest('.pk-ruler[data-ruler="h"]') != null,
        ),
      { line, top },
    )
    expect(rulerOnTop).toBe(true)

    // leaving the ruler for the table: gone
    await page.mouse.move(top.x + top.width / 2, top.y + 120)
    await expect(status(page)).toHaveCount(0)
    // the left ruler says it too; a press ends it
    await page.mouse.move(left.x + left.width / 2, left.y + left.height / 2)
    await expect(status(page)).toHaveText(hint)
    await page.mouse.down()
    // the press is the guide's: its own sentence, the hint gone
    await expect(status(page)).toHaveText(/^Vertical guide at /)
    await expect(status(page)).toHaveCount(1)
    await page.mouse.up()
    expect(await guides(page)).toHaveLength(had)

    // any other sentence wins: a copy said while the pointer rests on the ruler, one line only
    await page.mouse.move(left.x + left.width / 2, left.y + left.height / 2 + 4)
    await expect(status(page)).toHaveText(hint)
    await clickC()
    await page.mouse.move(left.x + left.width / 2, left.y + left.height / 2)
    await expect(status(page)).toHaveText(hint)
    await page.keyboard.press('Control+c')
    await expect(status(page)).toHaveText('1 frame copied')
    await expect(status(page)).toHaveCount(1)
    expect(await tops()).toEqual({ table: 34, ruler: 12 })
  })

  test('G3 a guide pulled out, moved and taken away: `Add guide`, `Move guide`, `Delete guide`, undone in order', async ({
    page,
  }) => {
    await openDesign(page)
    await designTable(page).focus()
    await page.keyboard.press('Shift+R')
    const px = await pxPerMm(page)
    await pullAcross(page, 60)
    // in hand: the kit's sentence on the status line, the line drawn where the pointer is
    await expect(status(page)).toHaveText(/^Horizontal guide at 60(\.\d)? mm$/)
    await page.mouse.up()
    const made = need((await guides(page))[0])
    expect(made.orientation).toBe('horizontal')
    expect(Math.abs(made.offsetMm - 60)).toBeLessThanOrEqual(0.2)
    const p = await rect(paper(page))
    expect(
      Math.abs((await lineAt(page, made.id)).y - (p.y + made.offsetMm * px)),
    ).toBeLessThanOrEqual(1)
    expect(await undoWords(page)).toBe('Undo Add guide')

    // a drag moves it (one step), the strip's 7 px take the press
    const at = await lineAt(page, made.id)
    await carry(
      page,
      { x: p.x + 40 * px, y: at.y },
      { x: p.x + 40 * px, y: at.y + 40 * px },
    )
    await page.mouse.up()
    const moved = (await guides(page))[0]
    expect(Math.abs((moved?.offsetMm ?? 0) - 100)).toBeLessThanOrEqual(0.2)
    expect(await undoWords(page)).toBe('Undo Move guide')

    // let go over its ruler: gone
    const top = await rect(ruler(page, 'h'))
    const now = await lineAt(page, made.id)
    await carry(
      page,
      { x: p.x + 40 * px, y: now.y },
      { x: p.x + 40 * px, y: top.y + 11 },
    )
    await page.mouse.up()
    await expect(guideLine(page)).toHaveCount(0)
    expect(await guides(page)).toEqual([])
    expect(await undoWords(page)).toBe('Undo Delete guide')

    // undone in order: back, back to 60, gone
    await designTable(page).focus()
    await page.keyboard.press('Control+z')
    await expect
      .poll(async () => (await guides(page))[0]?.offsetMm)
      .toBeCloseTo(100, 0)
    await expect(guideLine(page, made.id)).toHaveCount(1)
    await page.keyboard.press('Control+z')
    await expect
      .poll(async () => (await guides(page))[0]?.offsetMm)
      .toBeCloseTo(60, 0)
    await page.keyboard.press('Control+z')
    await expect.poll(() => guides(page)).toEqual([])
    await expect(guideLine(page)).toHaveCount(0)
  })

  test('M343 a guide held under zero: the minus is inside the bold value, the line the kit’s 192 / 268 px', async ({
    page,
  }) => {
    await openDesign(page)
    await designTable(page).focus()
    await page.keyboard.press('Shift+R')
    const px = await pxPerMm(page)
    const p = await rect(paper(page))
    const line = async () => {
      const r = await rect(status(page))
      return { width: Math.round(r.width), height: Math.round(r.height) }
    }

    // lying, between the top ruler and the page
    await pullAcross(page, -41.1)
    await expect(status(page)).toHaveText('Horizontal guide at −41.1 mm')
    await expect(status(page).locator('b')).toHaveText('−41.1 mm')
    expect(Math.abs((await line()).width - 192)).toBeLessThanOrEqual(1)
    expect((await line()).height).toBe(28)
    await page.mouse.up()

    // upright, between the left ruler and the left page
    const left = await rect(ruler(page, 'v'))
    const y = p.y + p.height / 2
    await carry(page, { x: left.x + 11, y }, { x: p.x - 8.5 * px, y })
    await expect(status(page)).toHaveText(
      'Vertical guide at −8.5 mm on the left page',
    )
    await expect(status(page).locator('b')).toHaveText('−8.5 mm')
    expect(Math.abs((await line()).width - 268)).toBeLessThanOrEqual(1)
    await page.mouse.up()
  })

  test('G8 guides: an upright guide from the left ruler names its page; dropped back at once it was never there; Esc gives a moved guide back', async ({
    page,
  }) => {
    await openDesign(page)
    await designTable(page).focus()
    await page.keyboard.press('Shift+R')
    const before = await undoWords(page)
    const px = await pxPerMm(page)
    const p = await rect(paper(page))
    const left = await rect(ruler(page, 'v'))
    const y = p.y + p.height / 2
    // out to 300 mm across the pair: 20 mm into the right page
    await carry(page, { x: left.x + 11, y }, { x: p.x + 300 * px, y })
    await expect(status(page)).toHaveText(
      /^Vertical guide at 20(\.\d)? mm on the right page$/,
    )
    // back onto its ruler and let go: no guide, no step
    await page.mouse.move(left.x + 11, y)
    await page.mouse.up()
    await expect(guideLine(page)).toHaveCount(0)
    expect(await guides(page)).toEqual([])
    expect(await undoWords(page)).toBe(before)

    // a placed guide carried, then Esc: it stands where it was, no step
    await carry(page, { x: left.x + 11, y }, { x: p.x + 300 * px, y })
    await page.mouse.up()
    const g = need((await guides(page))[0])
    const at = await lineAt(page, g.id)
    await carry(page, { x: at.x, y }, { x: at.x + 30 * px, y })
    await page.keyboard.press('Escape')
    await page.mouse.up()
    expect((await guides(page))[0]?.offsetMm).toBe(g.offsetMm)
    expect(await undoWords(page)).toBe('Undo Add guide')
    await noPageScroll(page)
  })

  test('G8 guides: Ctrl ; hides and shows them without taking them away; they stay on the spread at any zoom', async ({
    page,
  }) => {
    const { id } = await openDesign(page)
    await dispatch(page, {
      type: 'addGuide',
      spreadId: id,
      orientation: 'vertical',
      offsetMm: 70,
      id: 'g1',
    })
    await expect(guideLine(page, 'g1')).toHaveCount(1)
    await designTable(page).focus()
    await page.keyboard.press('Control+;')
    await expect(viewSwitch(page, 'Guides')).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    await expect(guideLine(page)).toHaveCount(0)
    expect(await guides(page)).toHaveLength(1)
    await page.keyboard.press('Control+;')
    await expect(guideLine(page, 'g1')).toHaveCount(1)
    await expectLineAt(page, 'g1', 70)
    await zoomIn(page)
    await expectLineAt(page, 'g1', 70)
  })

  test("G8 guides-overhang: a guide's line runs past the page's edges onto the table, cyan, the paper's frames under it", async ({
    page,
  }) => {
    const { id } = await openDesign(page)
    await dispatch(page, {
      type: 'addGuide',
      spreadId: id,
      orientation: 'horizontal',
      offsetMm: 95,
      id: 'g1',
    })
    const p = await rect(paper(page))
    // the hairline's own row: the 1 px line's top (a fractional one at the kit's Fit, M285) snapped to a pixel
    const y = Math.round((await lineAt(page, 'g1')).y - 0.5)
    const t = await rect(designTable(page))
    // on the table left of the page, on the bare page, across frame A
    const off = await pixelAt(page, { x: (t.x + p.x) / 2, y })
    const bare = await pixelAt(page, { x: p.x + 20, y })
    const a = await rect(frameBox(page, 'A'))
    const overA = await pixelAt(page, { x: a.x + a.width / 2, y })
    for (const px of [off, bare, overA]) expect(cyanish(px)).toBe(true)
    // 3 px under it the table and the page are their own
    expect(cyanish(await pixelAt(page, { x: (t.x + p.x) / 2, y: y + 3 }))).toBe(
      false,
    )
    expect(cyanish(await pixelAt(page, { x: p.x + 20, y: y + 3 }))).toBe(false)
  })

  test("G5 a master's guide: the kit's line at the kit's place, not movable, `Guide locked`", async ({
    page,
  }) => {
    await openKit(page, "A master's guide")
    const kitPaper = await rect(paper(page))
    const kitStrip = within(
      await rect(guideLine(page, 'master-across')),
      kitPaper,
    )
    await openDesign(page).then(async ({ master }) => {
      await dispatch(page, {
        type: 'addGuide',
        spreadId: master,
        orientation: 'horizontal',
        offsetMm: 14,
        id: 'm1',
      })
    })
    const line = page.locator('.pk-guide[data-locked]')
    await expect(line).toHaveCount(1)
    const p = await rect(paper(page))
    const strip = within(await rect(line), p)
    // the strip's height and its place on the page (14 mm down, scaled to each paper)
    expectNear(
      {
        x: 0,
        y: (strip.y / p.height) * kitPaper.height,
        width: 0,
        height: strip.height,
      },
      { x: 0, y: kitStrip.y, width: 0, height: kitStrip.height },
      "master's guide",
    )
    const y = Math.round(p.y + strip.y + strip.height / 2)
    expect(cyanish(await pixelAt(page, { x: p.x + 20, y }))).toBe(true)
    // a drag: it stays, the status line says so, no step
    const before = await undoWords(page)
    await carry(page, { x: p.x + 20, y }, { x: p.x + 20, y: y + 60 })
    await expect(status(page)).toHaveText('Guide locked')
    await page.mouse.up()
    const at = within(await rect(line), p)
    expect(Math.abs(at.y - strip.y)).toBeLessThanOrEqual(0.5)
    expect(await undoWords(page)).toBe(before)
  })

  test('G4 snap on a guide: a moved frame’s edge catches it at 8 px, the line and `guide`; Snap off catches nothing', async ({
    page,
  }) => {
    const { id } = await openDesign(page)
    await dispatch(page, {
      type: 'addGuide',
      spreadId: id,
      orientation: 'vertical',
      offsetMm: 250,
      id: 'g1',
    })
    // the grid off, so no column comes first
    await designTable(page).focus()
    await page.keyboard.press("Control+'")
    const px = await pxPerMm(page)
    const b = await rect(frameBox(page, 'B'))
    const from = { x: b.x + b.width / 2, y: b.y + b.height / 2 }
    // B's right edge (180 mm) to 6 px short of the guide at 250 mm
    const by = (250 - 180) * px - 6
    await carry(page, from, { x: from.x + by, y: from.y })
    // the upright line's label (A and B's tops share a lying `frame edge` too)
    const label = page.locator('.pk-snap-label[data-side="end"]')
    await expect(label).toHaveText('guide')
    const line = await rect(page.locator('.pk-snap-line[data-axis="v"]'))
    // within a snapped pixel and half the hairline (the guide stands at a fractional x at the kit's Fit, M285)
    expect(
      Math.abs(line.x + line.width / 2 - (await lineAt(page, 'g1')).x),
    ).toBeLessThanOrEqual(1.5)
    await page.mouse.up()
    const placed = (await spread(page)).frames.find((f) => f.id === 'B')
    expect((placed?.rect.x ?? 0) + 30).toBeCloseTo(250, 1)
    await page.keyboard.press('Control+z')
    // Snap off: the same move lands where the pointer let go
    await page.keyboard.press('Shift+S')
    await carry(page, from, { x: from.x + by, y: from.y })
    await expect(label).toHaveCount(0)
    await page.mouse.up()
  })

  test('G4 equal gaps: a frame moved to the gap its neighbours keep shows the measures and `equal gaps, 20 mm`', async ({
    page,
  }) => {
    await openDesign(page)
    await designTable(page).focus()
    await page.keyboard.press("Control+'")
    const px = await pxPerMm(page)
    const c = await rect(frameBox(page, 'C'))
    const from = { x: c.x + c.width / 2, y: c.y + c.height / 2 }
    // C (330 mm) to 3 px right of 200 mm: B ends at 180, A and B stand 20 apart
    await carry(page, from, { x: from.x - 130 * px + 3, y: from.y })
    await expect(page.locator('.pk-snap-label[data-side="under"]')).toHaveText(
      'equal gaps, 20 mm',
    )
    await expect(page.locator('.pk-gap-mark')).toHaveCount(2)
    await page.mouse.up()
    const placed = (await spread(page)).frames.find((f) => f.id === 'C')
    expect(placed?.rect.x).toBeCloseTo(200, 1)
  })
})
