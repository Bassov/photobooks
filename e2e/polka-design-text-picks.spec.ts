import type { Locator, Page } from '@playwright/test'
import { handleSet } from '../uikit/src/design/types'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer Spec rd-prod-w3 §10 P27c (polka-text-picks): picks and sizing while typing in Design. Musts X4 (the kit's
// `text-frames` "Picked by a drag", "Word picked", "Picked with Shift and the arrows", "Pick into the hidden line",
// "Body: a picked Enter", "Small frame, a word picked": the ground's rows against the glyphs they lie under, within
// 0.5 px of `/uikit/#/full/text-frames?scenario=…&still=1`, and painted under the type), X5 (copy in the frame, paste
// in another field through the real clipboard; a live part as its `{tag}`), X6 ("Sized while typing", "Small frame,
// typing", "Small frame at 160 %": the handles, the outline, the caret as the kit; the size one undo step, the words
// kept; Esc with a handle held restores the size and typing goes on; keys print nothing while it is held).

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

async function frameOf(page: Page, id: string): Promise<BookFrame> {
  const f = await page.evaluate(
    (fid) =>
      (window as unknown as TestWindow).__photobooksProject
        ?.getBookStoreSnapshot()
        .book.spreads[1]?.frames.find((x) => x.id === fid),
    id,
  )
  if (f === undefined) throw new Error(`no frame ${id}`)
  return f
}

async function textOf(page: Page, id: string): Promise<string | undefined> {
  const f = await frameOf(page, id)
  return f.content?.text ?? f.content?.template
}

/** The lines of the kit's plain title (`TEXT_LINES`) and its Body note (`text-frames` TX14–TX18). */
const TITLE = 'Rain at night,\nBangkok, June\n2026'
const BODY =
  'Rain at night: riders come out of gold mist,\na pale poncho walks away. Same glow, opposite directions.'
const SMALL = 'Bangkok, June'

const modeSide = (page: Page, name: string) =>
  page.locator('.pk-mode').getByRole('radio', { name, exact: true })
const designTable = (page: Page) => page.locator('.pk-design-table')
const frameBox = (page: Page, id: string) =>
  page.locator(`.pk-design-frame[data-frame="${id}"]`)
const words = (page: Page, id: string) =>
  page.locator(`.spread-frame[data-frame-id="${id}"] .spread-frame-text`)
const caret = (page: Page) => page.locator('.pk-text-caret[data-over]')
const field = (page: Page) => page.locator('textarea.pk-typing-field')
const tool = (page: Page, name: string) =>
  page.getByRole('radio', { name: new RegExp(`^${name}`) })
const handle = (page: Page, id: string) =>
  page.locator(`.pk-handle-hit[data-hit="${id}"]`)

/** `?ui=polka&testLibrary` at 1440 × 900: the 20-page book of 280 × 210 mm, pages 2–3 cleared, opened in Design. */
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
  await dispatch(page, {
    type: 'removeFrames',
    spreadId: spread.id,
    frameIds: spread.frames.map((f) => f.id),
  })
  await page.evaluate(() => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(1)
  })
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
  await modeSide(page, 'Design').click()
  await expect(designTable(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  return spread.id
}

/** A text frame `id` of `rect` (mm) in `style` saying `text`. */
async function textFrame(
  page: Page,
  spreadId: string,
  id: string,
  rect: Rect,
  style: string,
  text: string,
) {
  await dispatch(page, { type: 'addTextFrame', spreadId, rect, id })
  await dispatch(page, {
    type: 'setTextStyle',
    spreadId,
    frameId: id,
    styleId: style,
  })
  await dispatch(page, { type: 'editText', spreadId, frameId: id, text })
  await expect(frameBox(page, id)).toBeVisible()
}

/** The value, or a thrown error naming what is missing. */
function must<T>(v: T | null | undefined, what: string): T {
  if (v === undefined || v === null) throw new Error(`no ${what}`)
  return v
}

async function rect(locator: Locator): Promise<Rect> {
  const b = await locator.boundingBox()
  if (b === null) throw new Error(`${locator.toString()} not drawn`)
  return b
}

/** The box (client px) of the `i`th character of a frame's words (the engine's one text node). */
async function glyph(page: Page, id: string, i: number): Promise<Rect> {
  return words(page, id).evaluate((el, n) => {
    const node = el.firstChild
    if (!(node instanceof Text)) throw new Error('no words')
    const r = document.createRange()
    r.setStart(node, n)
    r.setEnd(node, n + 1)
    const b = [...r.getClientRects()].find((x) => x.width > 0)
    if (b === undefined) throw new Error(`no glyph ${String(n)}`)
    return { x: b.x, y: b.y, width: b.width, height: b.height }
  }, i)
}

/** The gap before (`side` left) or after (right) the `i`th character, in its line's middle. */
async function gapAt(
  page: Page,
  id: string,
  i: number,
  side: 'left' | 'right',
): Promise<[number, number]> {
  const g = await glyph(page, id, i)
  return [side === 'left' ? g.x + 0.5 : g.x + g.width - 0.5, g.y + g.height / 2]
}

/** The middle of the `i`th character. */
async function on(
  page: Page,
  id: string,
  i: number,
): Promise<[number, number]> {
  const g = await glyph(page, id, i)
  return [g.x + g.width / 2, g.y + g.height / 2]
}

async function openKit(page: Page, scenario: string) {
  await page.setViewportSize(SIZE)
  await page.goto(
    `${KIT}#/full/text-frames?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(page.locator('.pk-design-frame').first()).toBeAttached()
  await page.evaluate(() => document.fonts.ready)
}

/** The ground of the pick, each row against the glyphs it lies under (in the type's em and line, so the kit's
 *  still and the product compare at any zoom and face): its left and right ends past the first and last glyph, its
 *  middle against theirs, its height against the line; with the px the em and the line take on this screen. */
async function ground(page: Page) {
  return page.evaluate(() => {
    const picks = [...document.querySelectorAll('.pk-text-pick')]
    const top = picks[0]
    const box = top?.parentElement
    const inner = box?.firstElementChild
    if (!top || !(box instanceof HTMLElement) || !inner)
      return { rows: [], em: 0, line: 0, colour: null, behind: false }
    // a turned frame is read upright (its own px), as the kit measures it
    const turned = box.closest<HTMLElement>('.spread-frame')
    const was = turned?.style.transform ?? ''
    if (turned) turned.style.transform = 'none'
    const k = box.getBoundingClientRect().width / box.offsetWidth
    const cs = getComputedStyle(inner)
    const em = parseFloat(cs.fontSize) * k
    const line = parseFloat(cs.lineHeight) * k
    const glyphs: DOMRect[] = []
    const walk = document.createTreeWalker(inner, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n !== null; n = walk.nextNode()) {
      const t = n as Text
      for (let i = 0; i < t.data.length; i++) {
        if (/\s/.test(t.data.charAt(i))) continue
        const r = document.createRange()
        r.setStart(t, i)
        r.setEnd(t, i + 1)
        const b = [...r.getClientRects()].find((x) => x.width > 0)
        if (b) glyphs.push(b)
      }
    }
    const boxes = picks
      .map((p) => p.getBoundingClientRect())
      .sort((a, b) => a.top - b.top)
    const rows = boxes.map((row, n) => {
      const under = glyphs.filter(
        (g) =>
          g.top + g.height / 2 > row.top &&
          g.top + g.height / 2 < row.bottom &&
          g.right > row.left + 0.5 &&
          g.left < row.right - 0.5,
      )
      const left = Math.min(...under.map((g) => g.left))
      const right = Math.max(...under.map((g) => g.right))
      const first = under.find((g) => g.left === left)
      const mid = first ? first.top + first.height / 2 : NaN
      return {
        glyphs: under.length,
        left: (row.left - left) / em,
        right: (row.right - right) / em,
        // its top a half line above its glyphs' middle; its height the line, or the pitch to the row under it (the
        // rows close up there): the face's own line pitch, not the kit's
        top: (row.top - (mid - line / 2)) / line,
        height: row.height / ((boxes[n + 1]?.top ?? row.top + line) - row.top),
        box: { x: row.x, y: row.y, width: row.width, height: row.height },
      }
    })
    if (turned) turned.style.transform = was
    return {
      rows,
      em,
      line,
      colour: getComputedStyle(top).backgroundColor,
      behind: box.hasAttribute('data-pick'),
    }
  })
}

type Ground = Awaited<ReturnType<typeof ground>>

function groundLike(got: Ground, kit: Ground, what: string) {
  expect(got.rows.length, `${what} rows`).toBe(kit.rows.length)
  expect(got.rows.length, `${what} rows drawn`).toBeGreaterThan(0)
  expect(got.colour, `${what} colour`).toBe(kit.colour)
  expect(got.behind, `${what} behind the type`).toBe(true)
  got.rows.forEach((r, i) => {
    const k = kit.rows[i]
    if (k === undefined) return
    expect(r.glyphs, `${what} row ${String(i)} over glyphs`).toBeGreaterThan(0)
    const px = (a: number, b: number, unit: number, part: string) => {
      expect(
        Math.abs(a - b) * unit,
        `${what} row ${String(i)} ${part}: ${a.toFixed(3)} vs ${b.toFixed(3)}`,
      ).toBeLessThanOrEqual(0.5)
    }
    px(r.left, k.left, got.em, 'left')
    px(r.right, k.right, got.em, 'right')
    px(r.top, k.top, got.line, 'top')
    px(r.height, k.height, got.line, 'height')
  })
}

/** The ground is painted under the type: a point of each row clear of the glyphs is darker than the paper there
 *  once the pick is gone. */
async function groundPainted(page: Page, rows: Ground['rows']) {
  const t = await rect(designTable(page))
  return pixelsAt(
    designTable(page),
    rows.flatMap((r) =>
      PROBES.map((f) => ({
        x: r.box.x - t.x + r.box.width * f,
        y: r.box.y - t.y + 1.5,
      })),
    ),
  )
}

/** Where along a row's top the paint is probed (shares of its width). */
const PROBES = [0.2, 0.4, 0.6, 0.8] as const

/** What sizing while typing shows: the handles (their ids, the kit's set for the frame's size on the screen), the
 *  outline's state, the caret in the frame typed in, the snap lines. */
async function sizing(page: Page) {
  return page.evaluate(() => {
    const typed = document.querySelector('.pk-design-frame[data-typing]')
    const b = typed?.getBoundingClientRect()
    const c = document.querySelector('.pk-text-caret')?.getBoundingClientRect()
    return {
      typed: b ? { w: b.width, h: b.height } : null,
      handles: [...document.querySelectorAll('.pk-handle-hit')].map((h) =>
        h.getAttribute('data-hit'),
      ),
      outlines: [...document.querySelectorAll('.pk-frame-outline')].map((o) =>
        o.getAttribute('data-state'),
      ),
      caretIn:
        b !== undefined &&
        c !== undefined &&
        c.left + c.width / 2 >= b.left - 0.5 &&
        c.left + c.width / 2 <= b.right + 0.5 &&
        c.top + c.height / 2 >= b.top &&
        c.top + c.height / 2 <= b.bottom,
      snaps: document.querySelectorAll('.pk-snap-line').length,
    }
  })
}

type Sizing = Awaited<ReturnType<typeof sizing>>

/** The kit's handle set for the frame typed in, as big as it is on this screen. */
function handlesFor(s: Sizing): string[] {
  if (s.typed === null) throw new Error('nothing typed in')
  return handleSet(s.typed.w, s.typed.h).at.map((h) => h.id)
}

function sizingLike(got: Sizing, kit: Sizing, what: string) {
  expect(kit.handles, `${what}: the kit's still holds its own set`).toEqual(
    handlesFor(kit),
  )
  expect(got.handles, `${what} handles`).toEqual(handlesFor(got))
  expect(got.outlines, `${what} outlines`).toEqual(kit.outlines)
  expect(got.caretIn, `${what} caret in the frame`).toBe(kit.caretIn)
  expect(got.snaps > 0, `${what} snap line`).toBe(kit.snaps > 0)
}

const PICKS = [
  'Picked by a drag',
  'Word picked',
  'Picked with Shift and the arrows',
  'Pick into the hidden line',
  'Body: a picked Enter',
  'Small frame, a word picked',
] as const

/** Places for the frames on pages 2–3 (mm). */
const H_RECT = { x: 160, y: 30, width: 100, height: 60 }
// B is wide enough that its first line holds the first sentence, and `gold` lies clear of its top handle
const B_RECT = { x: 20, y: 125, width: 160, height: 40 }

/** The Title frame H with the kit's plain title lines, sized to show two of them (the third left out, its `+`). */
async function titleFrame(page: Page, spreadId: string) {
  await textFrame(page, spreadId, 'H', H_RECT, 'title', TITLE)
  const paper = await rect(page.locator('.pk-design-paper'))
  const line = await words(page, 'H').evaluate((el) => {
    const k = el.getBoundingClientRect().width / (el as HTMLElement).offsetWidth
    return parseFloat(getComputedStyle(el).lineHeight) * k
  })
  const mm = (line / paper.width) * 560
  await dispatch(page, {
    type: 'resizeFrame',
    spreadId,
    frameId: 'H',
    rect: { ...H_RECT, height: Math.round(mm * 2.5 * 100) / 100 },
  })
  await expect(page.locator('.pk-text-over')).toHaveCount(1)
}

/** Typing in H with the caret after its `i`th character (a click on the words, typed in by a double click). */
async function typeInH(page: Page, i: number) {
  await page.mouse.dblclick(...(await gapAt(page, 'H', i, 'right')))
  await expect(field(page)).toBeFocused()
  await page.mouse.click(...(await gapAt(page, 'H', i, 'right')))
  await expect(page.locator('.pk-design-frame[data-typing]')).toHaveCount(1)
}

const selection = (page: Page) =>
  field(page).evaluate((f: HTMLTextAreaElement) => [
    f.selectionStart,
    f.selectionEnd,
    f.selectionDirection,
  ])

test.describe('polka Design: picks and sizing while typing (P27c)', () => {
  test('X4: the kit’s pick stills: the ground’s rows against their glyphs, painted under the type', async ({
    page,
  }) => {
    const kit: Record<string, Ground> = {}
    for (const name of PICKS) {
      await openKit(page, name)
      await expect(page.locator('.pk-text-pick').first()).toBeAttached()
      kit[name] = await ground(page)
    }
    const need = (name: (typeof PICKS)[number]) => must(kit[name], name)
    const spreadId = await openDesign(page)
    await titleFrame(page, spreadId)
    await textFrame(page, spreadId, 'B', B_RECT, 'body', BODY)
    const same = async (name: (typeof PICKS)[number]) => {
      await expect(page.locator('.pk-text-pick').first()).toBeAttached()
      const got = await ground(page)
      groundLike(got, need(name), name)
      return got
    }

    // Picked by a drag: from `night,` over the line's end to `Bangkok`
    await typeInH(page, 0)
    await page.mouse.move(...(await gapAt(page, 'H', 8, 'left')))
    await page.mouse.down()
    await page.mouse.move(...(await gapAt(page, 'H', 18, 'left')), {
      steps: 4,
    })
    await page.mouse.move(...(await gapAt(page, 'H', 21, 'right')), {
      steps: 4,
    })
    await page.mouse.up()
    expect(await selection(page)).toEqual([8, 22, 'forward'])
    const dragged = await same('Picked by a drag')
    // painted: the ground darker than the paper it lies on, which shows again once the pick goes
    const picked = await groundPainted(page, dragged.rows)
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('.pk-text-pick')).toHaveCount(0)
    const bare = await groundPainted(page, dragged.rows)
    dragged.rows.forEach((_, row) => {
      // the darkening along the row's top, where no glyph inks (a handle's square may cover one end)
      const darker = PROBES.map(
        (_, j) =>
          (bare[row * PROBES.length + j]?.[0] ?? 0) -
          (picked[row * PROBES.length + j]?.[0] ?? 0),
      )
      expect(
        Math.max(...darker),
        `ground painted along row ${String(row)} (${darker.join()})`,
      ).toBeGreaterThan(15)
    })

    // Word picked: a double click on `June`
    await page.mouse.dblclick(...(await on(page, 'H', 25)))
    expect(await selection(page)).toEqual([24, 28, 'forward'])
    await same('Word picked')

    // Picked with Shift and the arrows: `Bangkok, June` backwards from its end
    await page.mouse.click(...(await gapAt(page, 'H', 27, 'right')))
    for (const key of Array.from(SMALL, () => 'Shift+ArrowLeft'))
      await page.keyboard.press(key)
    expect(await selection(page)).toEqual([15, 28, 'backward'])
    await same('Picked with Shift and the arrows')

    // Pick into the hidden line: `June` and the line left out under it
    await page.mouse.dblclick(...(await on(page, 'H', 25)))
    await page.keyboard.press('Shift+Control+End')
    expect(await selection(page)).toEqual([24, TITLE.length, 'forward'])
    await same('Pick into the hidden line')

    // Body: a picked Enter: from `a pale poncho` back to `gold mist,` by a Shift click, the Enter between them
    await page.keyboard.press('Escape')
    await page.mouse.dblclick(...(await gapAt(page, 'B', 57, 'right')))
    await expect(field(page)).toBeFocused()
    await page.mouse.click(...(await gapAt(page, 'B', 57, 'right')))
    await page.keyboard.down('Shift')
    await page.mouse.click(...(await gapAt(page, 'B', 34, 'left')))
    await page.keyboard.up('Shift')
    expect(await selection(page)).toEqual([34, 58, 'backward'])
    await same('Body: a picked Enter')

    // Small frame, a word picked: the Text tool's click, a line typed, `June` picked by a double click
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await tool(page, 'Text').click()
    const paper = await rect(page.locator('.pk-design-paper'))
    const k = paper.width / 560
    await page.mouse.click(paper.x + 18 * k, paper.y + 120 * k)
    await expect(field(page)).toBeFocused()
    await page.keyboard.type(SMALL)
    const id = must(
      await page
        .locator('.pk-design-frame[data-typing]')
        .getAttribute('data-frame'),
      'frame typed in',
    )
    await page.mouse.dblclick(...(await on(page, id, 10)))
    expect(await selection(page)).toEqual([9, 13, 'forward'])
    await same('Small frame, a word picked')
  })

  test('picks by the mouse: a triple click picks the paragraph (a Title all of it), a turned frame picks upright', async ({
    page,
  }) => {
    const spreadId = await openDesign(page)
    await textFrame(page, spreadId, 'B', B_RECT, 'body', BODY)
    await page.mouse.dblclick(...(await on(page, 'B', 50)))
    await expect(field(page)).toBeFocused()
    await page.mouse.click(...(await on(page, 'B', 50)), { clickCount: 3 })
    expect(await selection(page)).toEqual([45, BODY.length, 'forward'])
    await expect(page.locator('.pk-text-pick').first()).toBeAttached()
    // the Title: all of its text
    await page.keyboard.press('Escape')
    await textFrame(
      page,
      spreadId,
      'H',
      { ...H_RECT, height: 90 },
      'title',
      TITLE,
    )
    await page.mouse.dblclick(...(await on(page, 'H', 17)))
    await expect(field(page)).toBeFocused()
    await page.mouse.click(...(await on(page, 'H', 17)), { clickCount: 3 })
    expect(await selection(page)).toEqual([0, TITLE.length, 'forward'])
    // a turned frame: the double click picks the word under the pointer, its ground over that word
    await page.keyboard.press('Escape')
    await dispatch(page, {
      type: 'rotateFrame',
      spreadId,
      frameId: 'H',
      rotationDeg: 12,
    })
    await expect(
      page.locator('.spread-frame[data-frame-id="H"]'),
    ).toHaveAttribute('style', /rotate\(12deg\)/)
    await page.mouse.dblclick(...(await on(page, 'H', 16)))
    await expect(field(page)).toBeFocused()
    await page.mouse.dblclick(...(await on(page, 'H', 16)))
    expect(await selection(page)).toEqual([15, 22, 'forward'])
    const got = await ground(page)
    expect(got.rows).toHaveLength(1)
    // measured upright: the row lies over `Bangkok`'s glyphs (read with the turn off) at no tilt
    expect(Math.abs(got.rows[0]?.left ?? 9) * got.em).toBeLessThanOrEqual(0.5)
  })

  test('X5: copy in the frame goes to the system clipboard, a live part as its tag; it pastes in another field and back in as the part', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    const spreadId = await openDesign(page)
    // T and U are live (anchored to the photo frame P): their tags are parts
    await dispatch(page, {
      type: 'addFrame',
      spreadId,
      rect: { x: 330, y: 40, width: 60, height: 50 },
      id: 'P',
    })
    await textFrame(page, spreadId, 'T', B_RECT, 'caption', 'x')
    await textFrame(
      page,
      spreadId,
      'U',
      { ...B_RECT, y: 170 },
      'caption',
      'Seen',
    )
    for (const frameId of ['T', 'U'])
      await dispatch(page, {
        type: 'setTextLive',
        spreadId,
        frameId,
        live: true,
      })
    await dispatch(page, {
      type: 'editText',
      spreadId,
      frameId: 'T',
      text: '{date} at sea',
    })
    await expect.poll(() => textOf(page, 'T')).toBe('{date} at sea')
    expect((await frameOf(page, 'T')).content?.type).toBe('template')
    // T: all of it picked (Ctrl A, the field's own) and copied
    await frameBox(page, 'T').click()
    await page.keyboard.press('Enter')
    await expect(field(page)).toBeFocused()
    expect(await field(page).inputValue()).toHaveLength('x at sea'.length)
    await page.keyboard.press('Control+a')
    expect(await selection(page)).toEqual([0, 8, 'forward'])
    await page.keyboard.press('Control+c')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      '{date} at sea',
    )
    // another field (outside the editor): the words with the tag
    await page.keyboard.press('Escape')
    await page.evaluate(() => {
      const input = document.createElement('input')
      input.id = 'elsewhere'
      input.style.cssText = 'position:fixed;left:0;top:0;z-index:99999'
      document.body.append(input)
    })
    await page.locator('#elsewhere').focus()
    await page.keyboard.press('Control+v')
    await expect(page.locator('#elsewhere')).toHaveValue('{date} at sea')
    await page.evaluate(() => document.getElementById('elsewhere')?.remove())
    // back in a frame: the tag lands as the live part (one character in the field)
    await frameBox(page, 'U').click()
    await page.keyboard.press('Enter')
    await expect(field(page)).toBeFocused()
    await page.keyboard.press('Control+v')
    await expect.poll(() => textOf(page, 'U')).toBe('Seen{date} at sea')
    expect(await field(page).inputValue()).toHaveLength(
      'Seen'.length + 'x at sea'.length,
    )
    // Cut: out of the frame, onto the clipboard as the tag
    await page.keyboard.press('Shift+Home')
    await page.keyboard.press('Control+x')
    await expect.poll(() => textOf(page, 'U')).toBe('')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'Seen{date} at sea',
    )
  })

  test('X6: the kit’s sizing stills: the handles stay while typing, the outline, the caret, the caught line', async ({
    page,
  }) => {
    const kit: Record<string, Sizing> = {}
    for (const name of [
      'Sized while typing',
      'Small frame, typing',
      'Small frame at 160 %',
    ]) {
      await openKit(page, name)
      await expect(page.locator('.pk-text-caret').first()).toBeAttached()
      kit[name] = await sizing(page)
    }
    const need = (name: string) => must(kit[name], name)
    const spreadId = await openDesign(page)
    // P: a frame whose bottom edge the sized frame catches
    await dispatch(page, {
      type: 'addFrame',
      spreadId,
      rect: { x: 330, y: 40, width: 60, height: 117 },
      id: 'P',
    })
    await titleFrame(page, spreadId)
    // Sized while typing: the S handle held near P's bottom edge, caught
    await typeInH(page, 13)
    const s = await rect(handle(page, 's'))
    const paper = await rect(page.locator('.pk-design-paper'))
    const k = paper.width / 560
    await page.mouse.move(s.x + s.width / 2, s.y + s.height / 2)
    await page.mouse.down()
    await page.mouse.move(s.x + s.width / 2, paper.y + 156 * k, { steps: 6 })
    await expect(page.locator('.pk-snap-line').first()).toBeAttached()
    sizingLike(
      await sizing(page),
      need('Sized while typing'),
      'Sized while typing',
    )
    await page.mouse.up()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')

    // Small frame, typing: the Text tool's click, a line typed, at Fit
    await tool(page, 'Text').click()
    await page.mouse.click(paper.x + 18 * k, paper.y + 120 * k)
    await expect(field(page)).toBeFocused()
    await page.keyboard.type(SMALL)
    await page.mouse.move(5, 450)
    sizingLike(
      await sizing(page),
      need('Small frame, typing'),
      'Small frame, typing',
    )
    // Small frame at 160 %: zoomed in two of the camera's steps
    // zoomed in until the frame is as big on the screen as the kit's at 160 % (the kit's camera is not the product's)
    const kitSize = must(need('Small frame at 160 %').typed, 'kit frame')
    await expect(async () => {
      await page.keyboard.press('Control+=')
      const typed = must((await sizing(page)).typed, 'frame typed in')
      expect(typed.h).toBeGreaterThanOrEqual(kitSize.h)
    }).toPass()
    sizingLike(
      await sizing(page),
      need('Small frame at 160 %'),
      'Small frame at 160 %',
    )
  })

  test('X6: sizing while typing is its own one step, the words kept; Esc with a handle held restores the size and typing goes on; keys print nothing while held', async ({
    page,
  }) => {
    const spreadId = await openDesign(page)
    await textFrame(page, spreadId, 'B', B_RECT, 'body', 'Rain')
    await page.mouse.dblclick(...(await gapAt(page, 'B', 3, 'right')))
    await expect(field(page)).toBeFocused()
    await page.keyboard.press('End')
    await page.keyboard.type('!')
    await expect.poll(() => textOf(page, 'B')).toBe('Rain!')
    const before = (await frameOf(page, 'B')).rect
    const pull = async () => {
      const s = await rect(handle(page, 's'))
      await page.mouse.move(s.x + s.width / 2, s.y + s.height / 2)
      await page.mouse.down()
      await page.mouse.move(s.x + s.width / 2 + 3, s.y + 60, { steps: 5 })
      await expect
        .poll(async () => (await frameOf(page, 'B')).rect.height)
        .toBeGreaterThan(before.height + 10)
    }
    // held: a key prints nothing; Esc gives the size back, typing goes on
    await pull()
    await page.keyboard.type('x')
    await page.keyboard.press('Escape')
    await expect
      .poll(async () => (await frameOf(page, 'B')).rect)
      .toEqual(before)
    await page.mouse.up()
    expect(await textOf(page, 'B')).toBe('Rain!')
    await expect(field(page)).toBeFocused()
    await expect(page.locator('.pk-design-frame[data-typing]')).toHaveCount(1)
    await expect(caret(page)).toBeAttached()
    // typing goes on after it
    await page.keyboard.type('?')
    await expect.poll(() => textOf(page, 'B')).toBe('Rain!?')
    // a size let go: its own step, the words kept; the field still typed in
    await pull()
    await page.mouse.up()
    const sized = (await frameOf(page, 'B')).rect
    expect(sized.height).toBeGreaterThan(before.height + 10)
    expect(await textOf(page, 'B')).toBe('Rain!?')
    await expect(field(page)).toBeFocused()
    // out of the frame, Ctrl Z takes the size back and keeps the words; again, the typing
    await page.keyboard.press('Escape')
    await expect(field(page)).toHaveCount(0)
    await page.keyboard.press('Control+z')
    await expect
      .poll(async () => (await frameOf(page, 'B')).rect)
      .toEqual(before)
    expect(await textOf(page, 'B')).toBe('Rain!?')
    await page.keyboard.press('Control+z')
    await expect.poll(() => textOf(page, 'B')).not.toBe('Rain!?')
    expect((await frameOf(page, 'B')).rect).toEqual(before)
  })
})
