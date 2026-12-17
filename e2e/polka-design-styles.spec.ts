import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer Spec rd-prod-w3 §9 P25c (polka-frame-styles): the Frame section's Style list, Mat, Line, Corners and
// `Save as a style…` in Design at 1440 × 900. Musts I3, I4 and I6's `framestyle-arrange` behaviours with a place.
// Rects within 0.5 px of the kit's stills (`/uikit/#/full/inspector?scenario=…&still=1`); the page's mat, line and
// corners are the engine's (R2), checked at mm × zoom and by paint.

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
  frameStyleId?: string
  rect: { x: number; y: number; width: number; height: number }
}

interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __polkaPanel?: { pick: (spreadId: string, frameIds: string[]) => void }
  __photobooksProject?: {
    getSnapshot: () => unknown
    dispatchBookOpForTests?: (op: unknown) => void
    getBookStoreSnapshot: () => {
      book: {
        frameStyles: Record<string, { name?: string; matMm?: number }>
        spreads: { id: string; frames: BookFrame[] }[]
      }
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

function bookNow(page: Page) {
  return page.evaluate(() => {
    const api = (window as unknown as TestWindow).__photobooksProject
    if (api === undefined) throw new Error('no test api')
    return api.getBookStoreSnapshot().book
  })
}

/** The open spread (pages 2–3) as the book has it now. */
async function spreadNow(page: Page) {
  const s = (await bookNow(page)).spreads[1]
  if (s === undefined) throw new Error('no spread')
  return s
}

async function ready(page: Page) {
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
}

/** Pages 2–3 open in Design. */
async function enterDesign(page: Page) {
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

/** `?ui=polka&testLibrary`: a 20-page book of 280 × 210 mm, pages 2–3 bare but for `frames` (each with e2e-a),
 *  open in Design. */
async function openDesign(page: Page, frames: Record<string, Box>) {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/?ui=polka&testLibrary')
  await ready(page)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setPageCount', pages: 20 })
  await dispatch(page, { type: 'addToGallery', assetIds: ['e2e-a'] })
  const spread = await spreadNow(page)
  await dispatch(page, {
    type: 'removeFrames',
    spreadId: spread.id,
    frameIds: spread.frames.map((f) => f.id),
  })
  for (const [id, rect] of Object.entries(frames)) {
    await dispatch(page, { type: 'addFrame', spreadId: spread.id, id, rect })
    await dispatch(page, {
      type: 'place',
      spreadId: spread.id,
      frameId: id,
      assetId: 'e2e-a',
    })
  }
  await enterDesign(page)
  return spread.id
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
const frameSection = (page: Page) =>
  inspector(page).locator('section.pk-sec', {
    has: page.locator('.pk-sec-h', { hasText: /^Frame$/ }),
  })
const field = (page: Page, name: string) =>
  inspector(page).getByRole('textbox', { name, exact: true })
const styleButton = (page: Page) =>
  inspector(page).getByRole('button', { name: /Style/ })

/** A field typed in, then Enter (the field commits). */
async function typeIn(page: Page, name: string, value: string) {
  const input = field(page, name)
  await input.click()
  await input.press('Control+a')
  await input.fill(value)
  await input.press('Enter')
}

const PARTS = '.pk-sec-h, .pk-field-root, .pk-insp-r'

interface Part extends Box {
  cls: string
  text: string
}

/** The Frame section's parts against its corner, the open list against the Style button, the options' boxes. */
async function measureList(page: Page) {
  const button = await rectOf(styleButton(page))
  return frameSection(page).evaluate(
    (sec, [parts, b]) => {
      const at = (el: Element, o: Box) => {
        const r = el.getBoundingClientRect()
        return { x: r.x - o.x, y: r.y - o.y, width: r.width, height: r.height }
      }
      const list = document.querySelector('[role="listbox"]')
      if (!list) throw new Error('no list')
      const s = sec.getBoundingClientRect()
      return {
        parts: [...sec.querySelectorAll(parts)].map((el) => ({
          cls: el.classList[0] ?? '',
          text: el.textContent.trim(),
          ...at(el, s),
        })),
        list: at(list, b),
        options: [...list.querySelectorAll('[role="option"]')].map((o) => ({
          cls: 'option',
          text: o.textContent.trim(),
          ...at(o, b),
        })),
        selected:
          list
            .querySelector('[role="option"][aria-selected="true"]')
            ?.textContent.trim() ?? '',
      }
    },
    [PARTS, button] as const,
  )
}

function expectNear(got: Box, want: Box, what: string) {
  for (const k of ['x', 'y', 'width', 'height'] as const) {
    expect(
      Math.abs(got[k] - want[k]),
      `${what} ${k}: ${String(got[k])} vs kit ${String(want[k])}`,
    ).toBeLessThanOrEqual(0.5)
  }
}

function expectPartsLike(got: Part[], want: Part[], what: string) {
  expect(got.map((p) => [p.cls, p.text])).toEqual(
    want.map((p) => [p.cls, p.text]),
  )
  got.forEach((p, i) => {
    const w = want[i]
    if (w !== undefined) expectNear(p, w, `${what} ${p.cls} #${String(i)}`)
  })
}

/** A frame's styled body on the paper (the engine's, under the kit's layers). */
const body = (page: Page, id: string) =>
  page
    .locator(`.pk-design-table .spread-frame[data-frame-id="${id}"]`)
    .locator('.spread-frame-body')

/** px per mm of the paper now: the frame's drawn width over its book width. */
/** px per mm the engine lays the paper out at (the camera's zoom is a transform over it). */
async function pxPerMm(page: Page, id: string, widthMm: number) {
  const w = await body(page, id).evaluate((el) =>
    parseFloat(getComputedStyle(el).width),
  )
  return w / widthMm
}

/** Screen px per mm now: the frame's drawn width over its book width (mm × zoom). */
async function zoomOf(page: Page, id: string, widthMm: number) {
  return (await rectOf(body(page, id))).width / widthMm
}

async function lookOf(page: Page, id: string) {
  return body(page, id).evaluate((el) => {
    const cs = getComputedStyle(el)
    return { shadow: cs.boxShadow, radius: parseFloat(cs.borderTopLeftRadius) }
  })
}

/** The ring widths of a computed `box-shadow` (`rgb(…) 0px 0px 0px Npx, …`). */
const spreads = (shadow: string) =>
  [...shadow.matchAll(/0px 0px 0px (-?[\d.]+)px/g)].map((m) => Number(m[1]))

const near = (got: number, want: number) => {
  expect(Math.abs(got - want)).toBeLessThanOrEqual(0.05)
}

async function rectOf(locator: Locator): Promise<Box> {
  const b = await locator.boundingBox()
  if (b === null) throw new Error(`${locator.toString()} not drawn`)
  return b
}

const A = { x: 20, y: 30, width: 70, height: 60 }
const B = { x: 110, y: 30, width: 70, height: 60 }
const C = { x: 200, y: 30, width: 70, height: 60 }

test.describe('Design frame styles (rd-prod-w3 P25c) at 1440 × 900', () => {
  test('I3 "A frame style, the list open": the Frame section and the list as the kit draws them', async ({
    page,
  }) => {
    await openKit(page, 'A frame style, the list open')
    await expect(page.getByRole('listbox')).toBeVisible()
    const kit = await measureList(page)

    const spreadId = await openDesign(page, { a: A })
    await dispatch(page, {
      type: 'applyFrameStyle',
      spreadId,
      frameId: 'a',
      styleId: 'white-mat',
    })
    await dispatch(page, {
      type: 'editFrameStyle',
      styleId: 'white-mat',
      patch: { matMm: 6, strokeMm: 0.5 },
    })
    // the book's own style, under the kit sample's name
    await dispatch(page, {
      type: 'newFrameStyle',
      spreadId,
      frameId: 'a',
      name: 'Wide mat, thin line',
    })
    await dispatch(page, {
      type: 'applyFrameStyle',
      spreadId,
      frameId: 'a',
      styleId: 'white-mat',
    })
    await pick(page, spreadId, ['a'])
    await expect(styleButton(page)).toContainText('White mat')
    await expect(field(page, 'Mat')).toHaveValue('6')
    await expect(field(page, 'Line')).toHaveValue('0.5')
    await styleButton(page).click()
    const list = page.getByRole('listbox')
    await expect(list).toBeVisible()
    await expect(list).not.toHaveAttribute('data-entering')
    const got = await measureList(page)

    expect(got.selected).toBe('White mat')
    expect(got.selected).toBe(kit.selected)
    expectPartsLike(got.parts, kit.parts, 'Frame')
    expectNear(got.list, kit.list, 'list')
    expectPartsLike(got.options, kit.options, 'list')
    // the list is seen: the topmost element at an option's centre is that option
    const own = list.getByRole('option', { name: 'Wide mat, thin line' })
    const hit = await own.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const top = document.elementFromPoint(
        r.x + r.width / 2,
        r.y + r.height / 2,
      )
      return top !== null && el.contains(top)
    })
    expect(hit).toBe(true)
  })

  test('I3 "The built-in styles on the page": the engine paints mat, line and corners at mm × zoom', async ({
    page,
  }) => {
    const spreadId = await openDesign(page, { a: A, b: B, c: C })
    for (const [frameId, styleId] of [
      ['a', 'white-mat'],
      ['b', 'hairline'],
      ['c', 'soft-corners'],
    ] as const) {
      await dispatch(page, {
        type: 'applyFrameStyle',
        spreadId,
        frameId,
        styleId,
      })
    }
    await expect(
      page.locator('.pk-design-table [data-frame-style]'),
    ).toHaveCount(3)
    const k = await pxPerMm(page, 'a', A.width)

    const a = await lookOf(page, 'a')
    // one white ring of 3 mm; no line
    const mat = spreads(a.shadow)
    expect(mat).toHaveLength(1)
    near(mat[0] ?? 0, 3 * k)
    expect(a.shadow).toContain('rgb(255, 255, 255)')
    expect(a.radius).toBe(0)
    // the line's ring reaches 0.3 mm out, in #1c1b1a
    const b = await lookOf(page, 'b')
    near(spreads(b.shadow).at(-1) ?? 0, 0.3 * k)
    expect(b.shadow).toContain('rgb(28, 27, 26)')
    expect(b.radius).toBe(0)
    const c = await lookOf(page, 'c')
    near(c.radius, 4 * k)

    // paint against the grid-tinted page: the white mat ends 3 mm × zoom out of `a`, `b`'s line darkens its edge.
    // (`c`'s corners: the engine's frame ground is white like the test photo, so the radius is read above.)
    const table = page.locator('.pk-design-paper')
    const t = await rectOf(table)
    const ba = await rectOf(body(page, 'a'))
    const z = await zoomOf(page, 'a', A.width)
    const midY = ba.y - t.y + ba.height / 2
    const bb = await rectOf(body(page, 'b'))
    const WHITE = [255, 255, 255]
    const rgb = (p: number[] | undefined) => p?.slice(0, 3)
    // probes 1.5 px inside and outside each edge the style draws (mm × zoom from the frame's edge)
    const [matIn, matOut, lineIn, lineOut] = await pixelsAt(table, [
      { x: ba.x - t.x - 3 * z + 1.5, y: midY },
      { x: ba.x - t.x - 3 * z - 1.5, y: midY },
      { x: bb.x - t.x - (0.3 * z) / 2, y: bb.y - t.y + bb.height / 2 },
      { x: bb.x - t.x - 0.3 * z - 1.5, y: bb.y - t.y + bb.height / 2 },
    ])
    const page0 = rgb(matOut)
    expect(rgb(matIn)).toEqual(WHITE)
    expect(page0).not.toEqual(WHITE)
    // the hairline is darker than the page beside it
    // (0.3 mm is under a pixel: the darkest of a sweep across the frame's edge)
    const sweep = await pixelsAt(
      table,
      [-1.5, -1, -0.5, 0, 0.5].map((d) => ({
        x: bb.x - t.x + d,
        y: bb.y - t.y + bb.height / 2,
      })),
    )
    const darkest = Math.min(
      ...sweep.map((p) => p[0] ?? 255),
      lineIn?.[0] ?? 255,
    )
    expect(darkest).toBeLessThan((lineOut?.[0] ?? 0) - 20)
  })

  test('I3: a style picked in the list paints on the page; None takes it off; Mat is clamped on leaving and undone', async ({
    page,
  }) => {
    const spreadId = await openDesign(page, { a: A })
    await pick(page, spreadId, ['a'])
    await expect(styleButton(page)).toContainText('None')
    await expect(field(page, 'Mat')).toHaveCount(0)
    await styleButton(page).click()
    await page.getByRole('option', { name: 'White mat' }).click()
    await expect(
      page.locator('.pk-design-table [data-frame-style]'),
    ).toHaveCount(1)
    await expect(field(page, 'Mat')).toHaveValue('3')
    const k = await pxPerMm(page, 'a', A.width)

    await typeIn(page, 'Mat', '40')
    await expect(field(page, 'Mat')).toHaveValue('10')
    await expect
      .poll(async () => spreads((await lookOf(page, 'a')).shadow)[0] ?? 0)
      .toBeCloseTo(10 * k, 1)
    await page.locator('.pk-design-table').focus()
    await page.keyboard.press('Control+z')
    await expect(field(page, 'Mat')).toHaveValue('3')

    await styleButton(page).click()
    await page.getByRole('option', { name: 'None' }).click()
    await expect(
      page.locator('.pk-design-table [data-frame-style]'),
    ).toHaveCount(0)
    await expect(field(page, 'Mat')).toHaveCount(0)
  })

  test('I4 "Save as a style": the kit\'s dialog, 400 × 181; the style is in the list under its name after a reload', async ({
    page,
  }) => {
    await openKit(page, 'Save as a style')
    const kitDialog = page.locator('.pk-savestyle')
    await expect(kitDialog).toBeVisible()
    const kit = await rectOf(kitDialog)

    const spreadId = await openDesign(page, { a: A })
    await dispatch(page, {
      type: 'applyFrameStyle',
      spreadId,
      frameId: 'a',
      styleId: 'white-mat',
    })
    await pick(page, spreadId, ['a'])
    await styleButton(page).click()
    await page.getByRole('option', { name: 'Save as a style…' }).click()
    const dialog = page.getByRole('dialog', { name: 'Save as a style' })
    await expect(dialog).toBeVisible()
    await expect(page.locator('.pk-modal')).not.toHaveAttribute('data-entering')
    const got = await rectOf(page.locator('.pk-savestyle'))
    expect(Math.abs(got.width - 400)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(got.height - 181)).toBeLessThanOrEqual(0.5)
    expectNear(got, kit, 'dialog')

    const name = dialog.getByRole('textbox', { name: 'Name' })
    await expect(name).toHaveValue('White mat 2')
    const save = dialog.getByRole('button', { name: 'Save style' })
    await name.fill('  ')
    await expect(save).toBeDisabled()
    await name.fill('hairline')
    await expect(name).toHaveAttribute('aria-invalid', 'true')
    await expect(
      dialog.getByText('A style with this name exists'),
    ).toBeVisible()
    await expect(save).toBeDisabled()
    await name.fill('Gallery mat')
    await expect(dialog.getByText('A style with this name exists')).toHaveCount(
      0,
    )
    await name.press('Enter')
    await expect(dialog).toHaveCount(0)
    await expect(styleButton(page)).toContainText('Gallery mat')

    await expect
      .poll(async () => {
        await page.reload()
        await ready(page)
        const book = await bookNow(page)
        return Object.values(book.frameStyles).map((s) => s.name)
      })
      .toContain('Gallery mat')
    await enterDesign(page)
    await pick(page, spreadId, ['a'])
    await expect(styleButton(page)).toContainText('Gallery mat')
    await styleButton(page).click()
    const own = page.getByRole('group', { name: 'Your own' })
    await expect(own.getByRole('option', { name: 'Gallery mat' })).toBeVisible()
  })

  test('I6 framestyle-arrange: a style edit restyles every frame that uses it; Undo returns them', async ({
    page,
  }) => {
    const spreadId = await openDesign(page, { a: A, b: B, c: C })
    for (const frameId of ['a', 'b', 'c']) {
      await dispatch(page, {
        type: 'applyFrameStyle',
        spreadId,
        frameId,
        styleId: 'white-mat',
      })
    }
    const shadows = () =>
      page
        .locator('.pk-design-table [data-frame-style]')
        .evaluateAll((els) => els.map((el) => getComputedStyle(el).boxShadow))
    await expect.poll(async () => (await shadows()).length).toBe(3)
    const threeMm = await shadows()
    expect(new Set(threeMm).size).toBe(1)

    await pick(page, spreadId, ['b'])
    await typeIn(page, 'Mat', '5')
    await expect.poll(async () => new Set(await shadows()).size).toBe(1)
    await expect.poll(async () => (await shadows())[0]).not.toBe(threeMm[0])

    await page.locator('.pk-design-table').focus()
    await page.keyboard.press('Control+z')
    await expect.poll(shadows).toEqual(threeMm)
  })

  test('I6 framestyle-arrange: Send to back puts the top frame behind the one it overlaps', async ({
    page,
  }) => {
    const spreadId = await openDesign(page, {
      under: { x: 20, y: 30, width: 100, height: 80 },
      over: { x: 60, y: 60, width: 100, height: 80 },
    })
    const topAt = async (): Promise<string | null> => {
      const u = await rectOf(body(page, 'under'))
      return page.evaluate(
        ({ x, y }) =>
          document
            .elementsFromPoint(x, y)
            .find((el) => el.matches('.spread-frame[data-frame-id]'))
            ?.getAttribute('data-frame-id') ?? null,
        { x: u.x + u.width - 10, y: u.y + u.height - 10 },
      )
    }
    await expect.poll(topAt).toBe('over')
    await pick(page, spreadId, ['over'])
    await inspector(page).getByRole('button', { name: 'Send to back' }).click()
    await expect.poll(topAt).toBe('under')
    await expect(frameSection(page).getByText(/^layer 1 of 2$/)).toBeVisible()
  })
})
