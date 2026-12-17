import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer Spec rd-prod-w3 §10 P27b (polka-text-typing): typing in text frames in Design. Musts X1 (the kit's
// `text-frames` "Typing", "New text frame", "A click of the Text tool", "Empty, at rest", "At rest", "Under the
// pointer", "Selected": the frame's lines against its box, the caret one line high, its paint, within 0.5 px of
// `/uikit/#/full/text-frames?scenario=…&still=1`), X2 (the words painted in the book's face, a Cyrillic word in
// `Inter Variable`; the caret at the engine's glyph edge within 0.5 px at Fit and zoomed in), X3 (one stay is one
// step; Ctrl Z in the field is the browser's, outside it undoes the stay); the ways in and out of typing.

const KIT = '/uikit/'
const SIZE = { width: 1440, height: 900 }

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

interface BookFrame {
  id: string
  rect: Rect
  kind?: string
  locked?: boolean
  content?: { type: string; text?: string; template?: string }
}

interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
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

async function frames(page: Page): Promise<BookFrame[]> {
  return page.evaluate(
    () =>
      (
        window as unknown as TestWindow
      ).__photobooksProject?.getBookStoreSnapshot().book.spreads[1]?.frames ??
      [],
  )
}

async function textOf(page: Page, id: string): Promise<string | undefined> {
  const f = (await frames(page)).find((x) => x.id === id)
  return f?.content?.text ?? f?.content?.template
}

/** The frames on pages 2–3 (mm): two text frames, a locked one, a photo frame. */
const OWN = {
  T: { x: 40, y: 40, width: 90, height: 30 },
  U: { x: 40, y: 120, width: 90, height: 30 },
  L: { x: 330, y: 40, width: 90, height: 30 },
  P: { x: 330, y: 120, width: 60, height: 50 },
} as const

const modeSide = (page: Page, name: string) =>
  page.locator('.pk-mode').getByRole('radio', { name, exact: true })
const designTable = (page: Page) => page.locator('.pk-design-table')
const frameBox = (page: Page, id: string) =>
  page.locator(`.pk-design-frame[data-frame="${id}"]`)
const words = (page: Page, id: string) =>
  page.locator(`.spread-frame[data-frame-id="${id}"] .spread-frame-text`)
const caret = (page: Page) => page.locator('.pk-text-caret[data-over]')
const field = (page: Page) => page.locator('textarea.pk-typing-field')
const undo = (page: Page) => page.getByRole('button', { name: 'Undo' })
const tool = (page: Page, name: string) =>
  page.getByRole('radio', { name: new RegExp(`^${name}`) })

/** `?ui=polka&testLibrary` at 1440 × 900: the 20-page book of 280 × 210 mm, pages 2–3 holding only `OWN`, opened in
 *  Design. T says `Hello world`, U is empty, L is locked. */
async function openDesign(page: Page): Promise<string> {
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
  const spread = await page.evaluate(
    () =>
      (
        window as unknown as TestWindow
      ).__photobooksProject?.getBookStoreSnapshot().book.spreads[1],
  )
  if (spread === undefined) throw new Error('no spread')
  const spreadId = spread.id
  await dispatch(page, {
    type: 'removeFrames',
    spreadId,
    frameIds: spread.frames.map((f) => f.id),
  })
  for (const id of ['T', 'U', 'L'] as const)
    await dispatch(page, { type: 'addTextFrame', spreadId, rect: OWN[id], id })
  await dispatch(page, { type: 'addFrame', spreadId, rect: OWN.P, id: 'P' })
  await dispatch(page, {
    type: 'editText',
    spreadId,
    frameId: 'T',
    text: 'Hello world',
  })
  await dispatch(page, {
    type: 'editText',
    spreadId,
    frameId: 'L',
    text: 'Locked words',
  })
  await dispatch(page, {
    type: 'setFramesLocked',
    spreadId,
    frameIds: ['L'],
    locked: true,
  })
  await page.evaluate(() => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(1)
  })
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
  await modeSide(page, 'Design').click()
  await expect(designTable(page)).toBeVisible()
  await expect(frameBox(page, 'T')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  return spreadId
}

async function rect(locator: Locator): Promise<Rect> {
  const b = await locator.boundingBox()
  if (b === null) throw new Error(`${locator.toString()} not drawn`)
  return b
}

/** The right edge (client px) of the `n`th shown character of a frame's words, and its line's box. */
async function glyphEdge(page: Page, id: string, n: number) {
  return words(page, id).evaluate((el, i) => {
    const node = el.firstChild
    if (!(node instanceof Text)) throw new Error('no words')
    const r = document.createRange()
    r.setStart(node, i - 1)
    r.setEnd(node, i)
    const b = r.getBoundingClientRect()
    return { right: b.right, top: b.top, height: b.height }
  }, n)
}

/** The caret's middle line (client px) and height. */
async function caretAt(page: Page) {
  const b = await rect(caret(page))
  return { x: b.x + b.width / 2, top: b.y, height: b.height }
}

/** The Undo tooltip's words (RAC shows it on a mouse hover). */
async function undoWords(page: Page) {
  await page.mouse.move(5, 450)
  await undo(page).hover()
  const tip = page.getByRole('tooltip')
  await expect(tip).toBeVisible()
  const said = await tip.evaluate((el) =>
    [...el.childNodes]
      .filter((n) => !(n instanceof HTMLElement && n.tagName === 'KBD'))
      .map((n) => n.textContent ?? '')
      .join('')
      .trim(),
  )
  await page.mouse.move(5, 450)
  await expect(tip).toHaveCount(0)
  return said
}

const middle = (b: Rect) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 })

test.describe('polka Design: typing in text frames (P27b)', () => {
  test('X1: the kit’s text-frames stills: outlines and rings, the caret in the frame typed in, the + of lines left out', async ({
    page,
  }) => {
    const kit: Record<string, Look> = {}
    for (const name of [
      'At rest',
      'Under the pointer',
      'Selected',
      'Typing',
      'A click of the Text tool',
      'Empty, at rest',
      'New text frame',
    ]) {
      await openKit(page, name)
      kit[name] = await look(page)
    }
    const spreadId = await openDesign(page)
    // H: a Title frame whose words take more lines than it holds (its `+`)
    await dispatch(page, {
      type: 'addTextFrame',
      spreadId,
      rect: { x: 150, y: 110, width: 110, height: 36 },
      id: 'H',
    })
    await dispatch(page, {
      type: 'setTextStyle',
      spreadId,
      frameId: 'H',
      styleId: 'title',
    })
    await dispatch(page, {
      type: 'editText',
      spreadId,
      frameId: 'H',
      text: 'Under the break at Waimea, 9 February 2026. Rain at night: riders come out of gold mist, a pale poncho walks away.',
    })
    await expect(page.locator('.pk-text-over')).toHaveCount(1)
    const paper = await rect(page.locator('.pk-design-paper'))
    const k = paper.width / 560
    const at = (x: number, y: number): [number, number] => [
      paper.x + x * k,
      paper.y + y * k,
    ]
    const away = () => page.mouse.move(5, 450)
    const same = async (name: string) => {
      expectLike(await look(page), need(kit[name], name), name)
    }
    await away()
    await same('At rest')
    await page.mouse.move(...xy(middle(await rect(frameBox(page, 'H')))))
    await same('Under the pointer')
    await page.mouse.down()
    await page.mouse.up()
    await away()
    await same('Selected')
    await page.keyboard.press('Enter')
    await expect(field(page)).toBeFocused()
    await page.keyboard.press('Control+Home')
    await page.keyboard.press('ArrowRight')
    await same('Typing')
    await page.keyboard.press('Escape')
    await page.keyboard.press('t')
    await page.mouse.click(...at(440, 120))
    await expect(field(page)).toBeFocused()
    await away()
    await same('A click of the Text tool')
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await expect(page.locator('.pk-design-frame[data-selected]')).toHaveCount(0)
    await same('Empty, at rest')
    await page.keyboard.press('t')
    await page.mouse.move(...at(440, 150))
    await page.mouse.down()
    await page.mouse.move(...at(480, 170), { steps: 3 })
    await page.mouse.move(...at(520, 195), { steps: 3 })
    await page.mouse.up()
    await expect(field(page)).toBeFocused()
    await away()
    await same('New text frame')
  })

  test('ways in and out: double click at the clicked gap, Enter at the end, a click moves the caret, Esc and a press elsewhere end; a locked frame takes none', async ({
    page,
  }) => {
    await openDesign(page)
    // a double click on `Hello world` after `Hello`: the caret at that gap, the frame picked, the field focused
    const edge = await glyphEdge(page, 'T', 5)
    await page.mouse.dblclick(edge.right + 0.5, edge.top + edge.height / 2)
    await expect(field(page)).toBeFocused()
    await expect(caret(page)).toBeVisible()
    await expect(frameBox(page, 'T')).toHaveAttribute('data-typing', '')
    expect(
      await field(page).evaluate((f: HTMLTextAreaElement) => f.selectionStart),
    ).toBe(5)
    // a click on the words typed in moves the caret, typing goes on
    // (after `Hel`, clear of the corner handle's hit square, which sizes instead)
    const three = await glyphEdge(page, 'T', 3)
    await page.mouse.click(three.right + 0.2, three.top + three.height * 0.8)
    await expect(field(page)).toBeFocused()
    expect(
      await field(page).evaluate((f: HTMLTextAreaElement) => f.selectionStart),
    ).toBe(3)
    // Esc ends typing; the frame stays picked
    await page.keyboard.press('Escape')
    await expect(caret(page)).toHaveCount(0)
    await expect(frameBox(page, 'T')).not.toHaveAttribute('data-typing', '')
    await expect(frameBox(page, 'T')).toHaveAttribute('data-selected', '')
    // Enter on the one picked text frame: the caret at the end of its words
    await page.keyboard.press('Enter')
    await expect(field(page)).toBeFocused()
    expect(
      await field(page).evaluate((f: HTMLTextAreaElement) => f.selectionStart),
    ).toBe('Hello world'.length)
    // a press on another frame ends typing and picks it
    await page.mouse.click(...xy(middle(await rect(frameBox(page, 'P')))))
    await expect(caret(page)).toHaveCount(0)
    await expect(frameBox(page, 'P')).toHaveAttribute('data-selected', '')
    // a locked text frame takes no caret: neither a double click nor Enter
    await page.mouse.dblclick(...xy(middle(await rect(frameBox(page, 'L')))))
    await expect(frameBox(page, 'L')).toHaveAttribute('data-selected', '')
    await page.keyboard.press('Enter')
    await expect(caret(page)).toHaveCount(0)
    await expect(field(page)).toHaveCount(0)
  })

  test('X3: a stay is one step; Ctrl Z in the field is the browser’s, outside it undoes the stay; the focus into the panel ends typing', async ({
    page,
  }) => {
    await openDesign(page)
    await page.mouse.dblclick(...xy(middle(await rect(frameBox(page, 'U')))))
    await expect(field(page)).toBeFocused()
    await page.keyboard.type('Rain at night')
    await expect.poll(() => textOf(page, 'U')).toBe('Rain at night')
    await expect(words(page, 'U')).toHaveText('Rain at night')
    // the browser's undo inside the field takes back its own typing, the book follows
    await page.keyboard.press('Control+z')
    await expect.poll(() => textOf(page, 'U')).not.toBe('Rain at night')
    await page.keyboard.press('Control+Shift+z')
    await expect.poll(() => textOf(page, 'U')).toBe('Rain at night')
    await page.keyboard.type(', gold')
    await expect.poll(() => textOf(page, 'U')).toBe('Rain at night, gold')
    // the focus into the panel ends typing
    await page.locator('.pk-insp, [data-panel], aside').first().focus()
    await page.keyboard.press('Escape')
    await expect(field(page)).toHaveCount(0)
    expect(await undoWords(page)).toBe('Undo Edit text')
    // one Ctrl Z outside takes the whole stay back; the step before it is not typing
    await designTable(page).focus()
    await page.keyboard.press('Control+z')
    await expect.poll(() => textOf(page, 'U')).toBe('')
    await expect(words(page, 'U')).not.toHaveText(/Rain/)
  })

  test('the Text tool: a click makes a 60 × 14 mm frame typed in at once, a drag one of its box; the bar back to Select; an empty new frame stays, picked', async ({
    page,
  }) => {
    const spreadId = await openDesign(page)
    const paper = await rect(page.locator('.pk-design-paper'))
    const k = paper.width / 560
    await page.keyboard.press('t')
    await expect(designTable(page)).toHaveAttribute('data-tool', 'text')
    // a click at X 150, Y 20 mm
    await page.mouse.click(paper.x + 150 * k, paper.y + 20 * k)
    await expect(field(page)).toBeFocused()
    await expect(designTable(page)).not.toHaveAttribute('data-tool', 'text')
    await expect(tool(page, 'Select')).toBeChecked()
    const first = await made(page, ['T', 'U', 'L', 'P'])
    expect(first).toHaveLength(1)
    const clicked = need(first[0], 'frame made')
    expect(clicked.rect.x).toBeCloseTo(150, 0)
    expect(clicked.rect.y).toBeCloseTo(20, 0)
    expect(clicked.rect.width).toBeCloseTo(60, 5)
    expect(clicked.rect.height).toBeCloseTo(14, 5)
    // empty and left: it stays, picked
    await page.keyboard.press('Escape')
    await expect(frameBox(page, clicked.id)).toHaveAttribute(
      'data-selected',
      '',
    )
    expect((await frames(page)).some((f) => f.id === clicked.id)).toBe(true)
    // a drag from X 160, Y 160 to X 240, Y 190 mm: that box, typed in
    await page.keyboard.press('t')
    await page.mouse.move(paper.x + 160 * k, paper.y + 160 * k)
    await page.mouse.down()
    await page.mouse.move(paper.x + 200 * k, paper.y + 175 * k, { steps: 4 })
    await page.mouse.move(paper.x + 240 * k, paper.y + 190 * k, { steps: 4 })
    await page.mouse.up()
    await expect(field(page)).toBeFocused()
    const drawn = need(
      (await made(page, ['T', 'U', 'L', 'P', clicked.id]))[0],
      'frame drawn',
    )
    expect(drawn.rect.x).toBeCloseTo(160, 0)
    expect(drawn.rect.y).toBeCloseTo(160, 0)
    expect(drawn.rect.width).toBeCloseTo(80, 0)
    expect(drawn.rect.height).toBeCloseTo(30, 0)
    await page.keyboard.type('Bangkok')
    await expect.poll(() => textOf(page, drawn.id)).toBe('Bangkok')
    expect(spreadId).not.toBe('')
  })

  test('X2: the words in the book’s face, a Cyrillic word in Inter Variable; the caret at the engine’s glyph edge at Fit and zoomed in; the frame keeps its size', async ({
    page,
  }) => {
    const spreadId = await openDesign(page)
    await dispatch(page, {
      type: 'setTextStyle',
      spreadId,
      frameId: 'U',
      styleId: 'title',
    })
    await page.mouse.dblclick(...xy(middle(await rect(frameBox(page, 'U')))))
    await expect(field(page)).toBeFocused()
    const before = (await frames(page)).find((f) => f.id === 'U')?.rect
    await page.keyboard.type('Rain дождь')
    await expect(words(page, 'U')).toHaveText('Rain дождь')
    // the faces the browser paints the words in (CDP: per run of glyphs)
    const faces = await platformFaces(page, words(page, 'U'))
    // the Title's face (`Lora Variable`) holds Cyrillic too: no glyph falls back to another face
    expect(faces).toEqual(['Lora'])
    // painted: ink inside the words' box
    const box = await rect(words(page, 'U'))
    const pxs = await pixelsAt(
      designTable(page),
      await probes(designTable(page), box),
    )
    expect(pxs.some((px) => Math.max(...px.slice(0, 3)) < 120)).toBe(true)
    // the caret stands at the last glyph's right edge, one line high (at Fit)
    await caretOnEdge(page, 'U', 'Rain дождь'.length)
    // the Cyrillic word in a caption frame: Inter Variable
    await page.keyboard.press('Escape')
    await page.mouse.dblclick(...xy(middle(await rect(frameBox(page, 'T')))))
    await page.keyboard.press('End')
    await page.keyboard.type(' дождь')
    await expect(words(page, 'T')).toHaveText('Hello world дождь')
    // set in `Inter Variable` (the caption's face): every glyph, Cyrillic too, painted by that face, no fallback
    expect(
      await words(page, 'T').evaluate((el) => getComputedStyle(el).fontFamily),
    ).toMatch(/^"?Inter Variable"?,/)
    expect(await platformFaces(page, words(page, 'T'))).toEqual(['Inter'])
    await page.keyboard.press('Escape')
    // zoomed in (two of the camera's steps, 1.5625 × Fit): the caret still at the glyph's edge
    await page.mouse.dblclick(...xy(middle(await rect(frameBox(page, 'U')))))
    await page.keyboard.press('End')
    await page.keyboard.press('Control+=')
    await page.keyboard.press('Control+=')
    await caretOnEdge(page, 'U', 'Rain дождь'.length)
    // the frame keeps the size it was given while the words grow past it
    await page.keyboard.type(' ' + 'mist '.repeat(30))
    await expect(words(page, 'U')).toContainText('mist mist')
    const after = (await frames(page)).find((f) => f.id === 'U')?.rect
    expect(after).toEqual(before)
  })
})

const xy = (p: { x: number; y: number }): [number, number] => [p.x, p.y]

async function openKit(page: Page, scenario: string) {
  await page.setViewportSize(SIZE)
  await page.goto(
    `${KIT}#/full/text-frames?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(page.locator('.pk-design-frame').first()).toBeAttached()
  await page.evaluate(() => document.fonts.ready)
}

/** What typing and the selection draw over the text frames, each part against its own frame's box (screen px), and
 *  the paint rules: the same numbers on the kit's still and on the product whatever the frames' places and zoom. */
async function look(page: Page) {
  return page.evaluate(() => {
    const r = (el: Element) => el.getBoundingClientRect()
    const frames = [...document.querySelectorAll('.pk-design-frame')]
    const typed = document.querySelector('.pk-design-frame[data-typing]')
    const nearest = (el: Element) => {
      const at = r(el)
      const d = (b: DOMRect) =>
        Math.abs(b.right - at.right) + Math.abs(b.bottom - at.bottom)
      return frames.reduce((best, f) => (d(r(f)) < d(r(best)) ? f : best))
    }
    const off = (a: DOMRect, b: DOMRect) =>
      [a.x - b.x, a.y - b.y, a.width - b.width, a.height - b.height].map(
        (v) => Math.round(v * 10) / 10,
      )
    const paper = document.querySelector<HTMLElement>('.pk-design-paper')
    const k =
      paper === null || paper.offsetWidth === 0
        ? 1
        : r(paper).width / paper.offsetWidth
    const scaled = (v: string) =>
      v.replace(
        /(-?\d*\.?\d+)px/g,
        (_, n: string) => `${(Number(n) * k).toFixed(1)}px`,
      )
    const outlines = [...document.querySelectorAll('.pk-frame-outline')].map(
      (o) => ({
        state: o.getAttribute('data-state'),
        off: off(r(o), r(nearest(o))),
        ring: scaled(getComputedStyle(o).boxShadow),
      }),
    )
    const c = document.querySelector('.pk-text-caret')
    // the caret's line: the glyph box of the type it stands on (the lines' element holding it or under it)
    const caret =
      c === null
        ? null
        : (() => {
            const b = r(c)
            const s = getComputedStyle(c)
            return {
              colour: s.backgroundColor,
              width: Math.round(b.width * 10) / 10,
              // its middle (the gap it stands at, its line's middle) inside the frame typed in: a Title's glyph box
              // may stand above the frame's top by its type's ascent
              inFrame:
                typed !== null &&
                b.left + b.width / 2 >= r(typed).left - 0.5 &&
                b.left + b.width / 2 <= r(typed).right + 0.5 &&
                b.top + b.height / 2 >= r(typed).top &&
                b.top + b.height / 2 <= r(typed).bottom,
              at: [
                b.x,
                b.y,
                b.width,
                b.height,
                ...(typed === null
                  ? []
                  : [r(typed).x, r(typed).y, r(typed).width, r(typed).height]),
              ]
                .map((v) => Math.round(v))
                .join(' '),
            }
          })()
    const overs = [...document.querySelectorAll('.pk-text-over')].map((o) => {
      const b = r(o)
      const f = r(nearest(o))
      return {
        mark: o.getAttribute('data-mark'),
        right: Math.round((b.right - f.right) * 10) / 10,
        bottom: Math.round((b.bottom - f.bottom) * 10) / 10,
        w: b.width,
        h: b.height,
      }
    })
    return {
      typing: typed === null ? null : typed.hasAttribute('data-selected'),
      outlines,
      caret,
      overs,
    }
  })
}

type Look = Awaited<ReturnType<typeof look>>

function expectLike(got: Look, kit: Look, what: string) {
  const close = (a: number, b: number, part: string) => {
    expect(
      Math.abs(a - b),
      `${what} ${part}: ${String(a)} vs ${String(b)}`,
    ).toBeLessThanOrEqual(0.5)
  }
  expect(got.typing, `${what} typed in`).toBe(kit.typing)
  expect(
    got.outlines.map((o) => [o.state, o.ring]),
    `${what} outlines`,
  ).toEqual(kit.outlines.map((o) => [o.state, o.ring]))
  for (const o of got.outlines)
    o.off.forEach((v, i) => {
      close(v, 0, `outline ${String(i)}`)
    })
  expect(got.caret === null, `${what} caret`).toBe(kit.caret === null)
  if (got.caret !== null && kit.caret !== null) {
    expect(got.caret.colour, `${what} caret colour`).toBe(kit.caret.colour)
    expect(
      got.caret.inFrame,
      `${what} caret in the frame (${got.caret.at})`,
    ).toBe(true)
  }
  expect(
    got.overs.map((o) => o.mark),
    `${what} +`,
  ).toEqual(kit.overs.map((o) => o.mark))
  got.overs.forEach((o, i) => {
    const k = kit.overs[i]
    if (k === undefined) return
    close(o.right, k.right, '+ right')
    close(o.bottom, k.bottom, '+ bottom')
    close(o.w, k.w, '+ w')
    close(o.h, k.h, '+ h')
  })
}

/** The spread's frames whose ids are not in `known`. */
async function made(page: Page, known: readonly string[]) {
  return (await frames(page)).filter((f) => !known.includes(f.id))
}

/** The value, or a thrown error naming what is missing. */
function need<T>(v: T | undefined, what: string): T {
  if (v === undefined) throw new Error(`no ${what}`)
  return v
}

/** The caret stands at the right edge of the frame's `n`th glyph, as high as its line (within 0.5 px). */
async function caretOnEdge(page: Page, id: string, n: number) {
  await expect(caret(page)).toBeAttached()
  await expect
    .poll(async () => {
      const edge = await glyphEdge(page, id, n)
      const c = await caretAt(page)
      return Math.max(
        Math.abs(c.x - edge.right),
        Math.abs(c.top - edge.top),
        Math.abs(c.height - edge.height),
      )
    })
    .toBeLessThanOrEqual(0.5)
}

/** Points inside `box` (client px) as the probe's offsets in `table`. */
async function probes(table: Locator, box: Rect) {
  const t = await rect(table)
  const out: { x: number; y: number }[] = []
  for (let i = 1; i < 20; i++)
    for (let j = 1; j < 4; j++)
      out.push({
        x: box.x - t.x + (box.width * i) / 20,
        y: box.y - t.y + (box.height * j) / 8,
      })
  return out
}

/** The font families Chromium painted the element's text in (`CSS.getPlatformFontsForNode`). */
async function platformFaces(page: Page, el: Locator): Promise<string[]> {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('DOM.enable')
  await cdp.send('CSS.enable')
  const { root } = await cdp.send('DOM.getDocument', { depth: -1 })
  const marker = await el.evaluate((node) => {
    node.setAttribute('data-faces-probe', '')
    return true
  })
  expect(marker).toBe(true)
  const { nodeId } = await cdp.send('DOM.querySelector', {
    nodeId: root.nodeId,
    selector: '[data-faces-probe]',
  })
  const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId })
  await el.evaluate((node) => {
    node.removeAttribute('data-faces-probe')
  })
  await cdp.detach()
  return fonts.map((f) => f.familyName)
}
