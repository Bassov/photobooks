import type { Locator, Page, TestInfo } from '@playwright/test'
import { handleSet } from '../uikit/src/design/types'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { dispatch, openProduct, openSpread } from './fixtures/polkaBookSettings'
import { PERF_BUDGETS } from './perf/budgets'
import {
  browserAssertNoLoaf,
  browserBeginLoafScenarioWindow,
  browserStartLoafScripts,
  browserTakeLoafScripts,
  clearPerfScenario,
  collectFrameStatsArtifact,
  enablePerfScenario,
} from './perf/perfFixture'

/* A master's texts on its own page (Designer Spec rd-prod-w4 §7 P32b, Musts E6, E7, the text part of E9, E10; kit
   `#/full/parent-spreads` "Item selected", "Item selected at Fit", "Item selected at 260 %", "Chapter title typed
   in", "Item typed in", "Item's words picked", "A text drawn on a master"): a selected text is wave 3's on the
   master's id, with the header `Text` / `Master A, left page` over wave 3's Text and Frame sections; `Insert` offers
   `Title` and `Spread` (no `From photo`: a master has no photo frame); the live part `Spread` reads the pages of the
   first spread that takes the master, `Spread` on a master none takes. The book is the test library's, 280 × 210
   mm, 20 pages (11 spreads, all on the default master A); pages 6–7 are its fourth spread. Master A holds a Title
   text `Chapter one` (`mt`) at 40, 40 mm, 60 × 14 mm. */

test.use({ viewport: { width: 1440, height: 900 } })

const SIZE = { widthMm: 280, heightMm: 210, pages: 20 }
const SIX_SEVEN = 3
const EIGHT_NINE = 4
const MASTER_A = 'parent-1'
const TEXT = 'mt'
const PAIR_MM = 560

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
  overridesId?: string
  anchorFrameId?: string
  content?: { type: string; text?: string; template?: string }
}

interface BookView {
  title?: string
  parents?: {
    id: string
    frames: BookFrame[]
    guides?: { id: string; offsetMm: number }[]
  }[]
  spreads: {
    id: string
    frames: BookFrame[]
    guides?: unknown[]
    parentOverrides?: { frames?: BookFrame[] }
  }[]
}

const readBook = (page: Page): Promise<BookView> =>
  page.evaluate(() => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => { book: unknown }
    }
    return api.getBookStoreSnapshot().book as BookView
  })

async function masterFrames(page: Page, id = MASTER_A) {
  return (await readBook(page)).parents?.find((p) => p.id === id)?.frames ?? []
}

async function masterText(page: Page, id = TEXT, parentId = MASTER_A) {
  return (await masterFrames(page, parentId)).find((f) => f.id === id)
}

async function masterGuides(page: Page, parentId = MASTER_A) {
  return (
    (await readBook(page)).parents?.find((p) => p.id === parentId)?.guides ?? []
  )
}

const modeSide = (page: Page, name: 'Arrange' | 'Design') =>
  page.locator('.pk-mode').getByRole('radio', { name, exact: true })
const tagOf = (page: Page, pages: string) =>
  page.locator(`.pk-fp-grid .pk-mtag[aria-label^="Master of pages ${pages}:"]`)
const band = (page: Page) => page.locator('.pk-band')
const done = (page: Page) => band(page).getByRole('button', { name: 'Done' })
const bar = (page: Page) => page.locator('.pk-spreadbar')
const inspector = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const designTable = (page: Page) => page.locator('.pk-design-table')
const paper = (page: Page) => page.locator('.pk-design-paper')
/** The fold's x: a single page's paper is the page alone (M326), its inner edge; a pair's middle. */
async function foldX(page: Page): Promise<number> {
  const p = await rect(paper(page))
  const side = await page.locator('.po-design-page').getAttribute('data-side')
  if (side === 'right') return p.x
  if (side === 'left') return p.x + p.width
  return p.x + p.width / 2
}
const frameBox = (page: Page, id: string) =>
  page.locator(`.pk-design-frame[data-frame="${id}"]`)
const words = (page: Page, id: string) =>
  designTable(page).locator(
    `.spread-frame[data-frame-id="${id}"] .spread-frame-text`,
  )
const caret = (page: Page) => page.locator('.pk-text-caret[data-over]')
const field = (page: Page) => page.locator('textarea.pk-typing-field')
const handles = (page: Page) => page.locator('.pk-handles')
const guideLine = (page: Page) => page.locator('.pk-guide')
const viewSwitch = (page: Page, name: string) =>
  bar(page).getByRole('button', { name, exact: true })

function need<T>(v: T | null | undefined, what = 'missing'): T {
  if (v === null || v === undefined) throw new Error(what)
  return v
}

async function rect(locator: Locator): Promise<Rect> {
  return need(await locator.boundingBox(), 'not visible')
}

const middle = (b: Rect) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 })

/** The book in Design with master A's Title text `Chapter one` (`extra` ops first). */
async function openBook(page: Page, extra: Record<string, unknown>[] = []) {
  await openProduct(page, SIZE)
  await dispatch(page, {
    type: 'addTextFrame',
    spreadId: MASTER_A,
    rect: { x: 40, y: 40, width: 60, height: 14 },
    id: TEXT,
    styleId: 'title',
  })
  await dispatch(page, {
    type: 'editText',
    spreadId: MASTER_A,
    frameId: TEXT,
    text: 'Chapter one',
  })
  for (const op of extra) await dispatch(page, op)
  await modeSide(page, 'Design').click()
  await expect(modeSide(page, 'Design')).toBeChecked()
  await expect(page.locator('.pk-mrow')).toBeVisible()
}

/** Master A opened by the tag of pages 6–7. */
async function openMasterA(page: Page, extra: Record<string, unknown>[] = []) {
  await openBook(page, extra)
  await tagOf(page, '6–7').click()
  await page.getByRole('menuitem', { name: 'Edit master A' }).click()
  await expect(band(page)).toContainText('Editing master A')
  await expect(frameBox(page, TEXT)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** Screen px a millimetre of the pair on the table. */
async function pxPerMm(page: Page) {
  return (await rect(paper(page))).width / PAIR_MM
}

/** RGBA at page points, from a clipped screenshot of the table. */
async function pixels(page: Page, points: { x: number; y: number }[]) {
  const t = await rect(designTable(page))
  return pixelsAt(
    designTable(page),
    points.map((p) => ({ x: p.x - t.x, y: p.y - t.y })),
  )
}

/** Some point of `box` is inked (darker than `below` on every channel). */
async function inked(page: Page, box: Rect, below = 120) {
  const points: { x: number; y: number }[] = []
  for (let i = 1; i < 20; i++)
    for (let j = 1; j < 4; j++)
      points.push({
        x: box.x + (box.width * i) / 20,
        y: box.y + (box.height * j) / 4,
      })
  return (await pixels(page, points)).some((c) =>
    c.slice(0, 3).every((v) => v < below),
  )
}

/** The kit's guide cyan (`rgb(0, 163, 224)`): blue well over red. */
const cyanish = (px: readonly number[]) => (px[2] ?? 0) - (px[0] ?? 0) > 60

/** The selection outline is painted: the kit's ink line just outside the box's top edge, all along it, over the
 *  light ground inside. */
async function outlinePainted(page: Page, id: string) {
  const b = await rect(frameBox(page, id))
  const along = (dy: number) =>
    Array.from({ length: 9 }, (_, i) => ({
      x: b.x + (b.width * (i + 1)) / 10,
      y: b.y + dy,
    }))
  const dark = (c: readonly number[]) => c.slice(0, 3).every((v) => v < 90)
  const line = await pixels(page, along(-1))
  const inside = await pixels(page, along(3))
  return line.every(dark) && !inside.some(dark)
}

/** The handle set drawn for the picked frame and the one wave 3's rule (kit `handleSet`) gives its box on screen. */
async function handleSets(page: Page, id: string) {
  const b = await rect(frameBox(page, id))
  return {
    drawn: await handles(page).getAttribute('data-handles'),
    rule: handleSet(b.width, b.height).mode,
    count: await handles(page).locator('[data-handle]').count(),
    ruleCount: handleSet(b.width, b.height).at.length,
  }
}

/** The camera's readout (`160 %`) as a number. */
async function zoomPercent(page: Page) {
  const t = await bar(page).locator('.pk-zoom').innerText()
  return Number(/(\d+)\s*%/.exec(t)?.[1] ?? 'NaN')
}

/** The font families Chromium painted the element's text in (`CSS.getPlatformFontsForNode`). */
async function platformFaces(page: Page, el: Locator): Promise<string[]> {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('DOM.enable')
  await cdp.send('CSS.enable')
  const { root } = await cdp.send('DOM.getDocument', { depth: -1 })
  await el.evaluate((node) => {
    node.setAttribute('data-faces-probe', '')
  })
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

/** The caret stands one line high at the right edge of the `n`th glyph of the frame's words, within 0.5 px. */
async function caretOnEdge(page: Page, id: string, n: number) {
  await expect(caret(page)).toBeAttached()
  await expect
    .poll(async () => {
      const edge = await words(page, id).evaluate((el, i) => {
        const node = el.firstChild
        if (!(node instanceof Text)) throw new Error('no words')
        const r = document.createRange()
        r.setStart(node, i - 1)
        r.setEnd(node, i)
        const g = r.getBoundingClientRect()
        return { right: g.right, top: g.top, height: g.height }
      }, n)
      const c = await rect(caret(page))
      return Math.max(
        Math.abs(c.x + c.width / 2 - edge.right),
        Math.abs(c.y - edge.top),
        Math.abs(c.height - edge.height),
      )
    })
    .toBeLessThanOrEqual(0.5)
}

/** Press at `from`, carry the pointer to `to` in steps and let go. */
async function drag(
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
  await page.mouse.up()
}

/** A frame the open spread paints, by its words: a master's item has no frame id there (the engine's master layer). */
const paintedText = (page: Page, text: string) =>
  designTable(page).locator('.spread-frame').filter({ hasText: text })

/** The left edge (mm of the pair) of the frame `locator` paints on the open spread's paper. */
async function leftMm(page: Page, locator: Locator) {
  const p = await rect(paper(page))
  const f = await rect(locator.first())
  return ((f.x - p.x) / p.width) * PAIR_MM
}

test.describe('a master’s texts (rd-prod-w4 P32b) at 1440 × 900', () => {
  test('the Text tool on master A: a click makes a 60 × 14 mm text typed in at once; picked, its panel is Text / Master A, right page with the Text and Frame sections, Title and Spread, no From photo', async ({
    page,
  }) => {
    await openMasterA(page)
    const k = await pxPerMm(page)
    const p = await rect(paper(page))
    await page.keyboard.press('t')
    await expect(designTable(page)).toHaveAttribute('data-tool', 'text')
    // a click at X 330, Y 30 mm: the right page
    await page.mouse.click(p.x + 330 * k, p.y + 30 * k)
    await expect(field(page)).toBeFocused()
    const made = need(
      (await masterFrames(page)).find((f) => f.id !== TEXT),
      'no text made on the master',
    )
    expect(made.kind).toBe('text')
    expect(made.rect.x).toBeCloseTo(330, 0)
    expect(made.rect.y).toBeCloseTo(30, 0)
    expect(made.rect.width).toBeCloseTo(60, 5)
    expect(made.rect.height).toBeCloseTo(14, 5)
    // A text drawn on a master: typed in, its caret at the last glyph, one line high
    await page.keyboard.type('Day one')
    await expect(words(page, made.id)).toHaveText('Day one')
    await caretOnEdge(page, made.id, 'Day one'.length)
    expect(
      (await readBook(page)).spreads.every((s) =>
        s.frames.every((f) => f.id !== made.id),
      ),
    ).toBe(true)
    // left: picked, the master's text panel
    await page.keyboard.press('Escape')
    await expect(frameBox(page, made.id)).toHaveAttribute('data-selected', '')
    await expect(inspector(page).locator('.pk-insp-title')).toHaveText('Text')
    await expect(inspector(page).locator('.pk-insp-h')).toContainText(
      'Master A, right page',
    )
    await expect(inspector(page).locator('.pk-sec h3')).toHaveText([
      'Text',
      'Frame',
    ])
    await expect(inspector(page).locator('.pk-insp-tokens button')).toHaveText([
      'Title',
      'Spread',
    ])
    await expect(
      inspector(page).getByRole('button', { name: 'From photo' }),
    ).toHaveCount(0)
    await expect(inspector(page)).not.toContainText('From photo')
    // the master's own text on the left page
    await frameBox(page, TEXT).click()
    await expect(inspector(page).locator('.pk-insp-h')).toContainText(
      'Master A, left page',
    )
    // nothing picked: the master's panel again
    await page.keyboard.press('Escape')
    await expect(inspector(page).locator('.pk-insp-title')).toHaveText(
      'Master A',
    )
    await expect(band(page)).toBeVisible()
  })

  test('live parts: Spread reads the first spread that takes the master, Title the book’s title; a master no spread takes shows Spread', async ({
    page,
  }) => {
    const book = await openProduct(page, SIZE).then(() => readBook(page))
    const first = need(book.spreads[0]).id
    await page.reload()
    await openMasterA(page, [
      { type: 'setTitle', title: 'Тайланд 2025' },
      // the single first page takes no master: master A's first spread is pages 2–3
      { type: 'setSpreadParent', spreadId: first, parentId: null },
      { type: 'addParent', id: 'master-b', name: 'Chapter', letter: true },
      {
        type: 'addTextFrame',
        spreadId: 'master-b',
        rect: { x: 40, y: 80, width: 120, height: 14 },
        id: 'bt',
        styleId: 'body',
      },
    ])
    // Insert Spread then Title on master A's text: it goes live with no photo, one step each
    await frameBox(page, TEXT).click()
    await inspector(page)
      .getByRole('button', { name: 'Spread', exact: true })
      .click()
    await expect
      .poll(async () => (await masterText(page))?.content)
      .toEqual({
        type: 'template',
        template: 'Chapter one{spread}',
      })
    expect((await masterText(page))?.anchorFrameId).toBeUndefined()
    await inspector(page)
      .getByRole('button', { name: 'Title', exact: true })
      .click()
    await expect(words(page, TEXT)).toHaveText('Chapter one2–3Тайланд 2025')
    // painted on the paper
    expect(await inked(page, await rect(words(page, TEXT)))).toBe(true)
    // master B, which no spread takes: the part's name
    await done(page).click()
    await expect(page.locator('.pk-mrow')).toBeVisible()
    await dispatch(page, {
      type: 'setTextLive',
      spreadId: 'master-b',
      frameId: 'bt',
      live: true,
    })
    await dispatch(page, {
      type: 'editText',
      spreadId: 'master-b',
      frameId: 'bt',
      text: 'Pages {spread}',
    })
    await page.locator('.pk-mrow .pk-mcell[data-key="B"]').dblclick()
    await expect(band(page)).toContainText('Editing master B')
    await expect(words(page, 'bt')).toHaveText('Pages Spread')
    await done(page).click()
    // on the spread of pages 6–7 master A's text reads that spread's pages
    await openSpread(page, SIX_SEVEN)
    await expect(paintedText(page, 'Chapter one')).toHaveText(
      'Chapter one6–7Тайланд 2025',
    )
  })

  test('E6 Item selected at Fit and at 260 %: the outline painted, the handle set of its size on screen (w3 F6)', async ({
    page,
  }) => {
    await openMasterA(page)
    await frameBox(page, TEXT).click()
    await expect(frameBox(page, TEXT)).toHaveAttribute('data-selected', '')
    // at Fit: 60 × 14 mm is ~26 px high, a short side: the kit's set for that box
    const fit = await handleSets(page, TEXT)
    expect(fit.drawn).toBe(fit.rule)
    expect(fit.count).toBe(fit.ruleCount)
    expect(await outlinePainted(page, TEXT)).toBe(true)
    // zoomed in to 260 % or past it: both sides long, the whole set
    await expect(async () => {
      await page.keyboard.press('Control+=')
      expect(await zoomPercent(page)).toBeGreaterThanOrEqual(260)
    }).toPass({ timeout: 10_000 })
    await frameBox(page, TEXT).scrollIntoViewIfNeeded()
    const zoomed = await handleSets(page, TEXT)
    expect(zoomed.drawn).toBe(zoomed.rule)
    expect(zoomed.drawn).not.toBe(fit.drawn)
    expect(zoomed.count).toBe(zoomed.ruleCount)
  })

  test('E6 Chapter title typed in, Item’s words picked: caret at the glyph’s edge, the picked ground over the glyphs; a Cyrillic title in the book’s face (Lora)', async ({
    page,
  }) => {
    await openMasterA(page)
    await page.mouse.dblclick(...xy(middle(await rect(frameBox(page, TEXT)))))
    await expect(field(page)).toBeFocused()
    // a chapter title typed over the words (one line: the 14 mm box hides a second)
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type('Глава 1')
    await expect(words(page, TEXT)).toHaveText('Глава 1')
    await expect
      .poll(async () => (await masterText(page))?.content?.text)
      .toBe('Глава 1')
    await caretOnEdge(page, TEXT, 'Глава 1'.length)
    expect(await inked(page, await rect(words(page, TEXT)))).toBe(true)
    // Item's words picked: Shift Home picks the line; the ground lies over the glyphs
    await page.keyboard.press('Shift+Home')
    const ground = page.locator('.pk-text-pick')
    await expect(ground).toHaveCount(1)
    const g = await rect(ground)
    const w = await words(page, TEXT).evaluate((el) => {
      const r = document.createRange()
      r.selectNodeContents(el)
      const b = r.getBoundingClientRect()
      return { x: b.x, width: b.width }
    })
    expect(Math.abs(g.x - w.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(g.width - w.width)).toBeLessThanOrEqual(1)
    // the ground is painted: the kit's pick tint under the words
    const tint = await pixels(page, [{ x: g.x + 2, y: g.y + 1 }])
    expect(tint[0]?.slice(0, 3).some((v) => v < 250)).toBe(true)
    // left: the Title's face holds Cyrillic, every glyph painted in Lora, no fallback (D9)
    await page.keyboard.press('Escape')
    expect(await platformFaces(page, words(page, TEXT))).toEqual(['Lora'])
    // one stay is one step: one Ctrl Z outside the field takes the words back
    await page.keyboard.press('ControlOrMeta+z')
    await expect
      .poll(async () => (await masterText(page))?.content?.text)
      .toBe('Chapter one')
  })

  test('E7 a text moved on master A moves on every spread that takes it, not on one that copied it; one step', async ({
    page,
  }) => {
    const book = await openProduct(page, SIZE).then(() => readBook(page))
    const eightNine = need(book.spreads[EIGHT_NINE]).id
    await page.reload()
    await openMasterA(page, [
      { type: 'overrideParentFrame', spreadId: eightNine, parentFrameId: TEXT },
    ])
    const k = await pxPerMm(page)
    await frameBox(page, TEXT).click()
    const from = middle(await rect(frameBox(page, TEXT)))
    await drag(page, from, { x: from.x + 30 * k, y: from.y })
    // moved right (where it snaps), not by a spread's copy
    await expect
      .poll(async () => (await masterText(page))?.rect.x)
      .toBeGreaterThan(60)
    const movedX = need((await masterText(page))?.rect.x)
    // every taking spread paints it there; the copy on pages 8–9 stays at 40 mm
    await done(page).click()
    const chapter = paintedText(page, 'Chapter one')
    await openSpread(page, SIX_SEVEN)
    expect(await leftMm(page, chapter)).toBeCloseTo(movedX, 0)
    await openSpread(page, 1)
    expect(await leftMm(page, chapter)).toBeCloseTo(movedX, 0)
    const copied = await readBook(page)
    const copy = need(
      copied.spreads[EIGHT_NINE]?.parentOverrides?.frames?.find(
        (f) => f.overridesId === TEXT,
      ),
      'no copy',
    )
    expect(copy.rect.x).toBeCloseTo(40, 5)
    await openSpread(page, EIGHT_NINE)
    await expect(chapter).toHaveCount(1)
    expect(await leftMm(page, chapter)).toBeCloseTo(40, 0)
    // the move is one step
    await page.locator('body').click({ position: { x: 600, y: 30 } })
    await page.keyboard.press('ControlOrMeta+z')
    await expect
      .poll(async () => (await masterText(page))?.rect.x)
      .toBeCloseTo(40, 5)
  })

  test('E9 a guide pulled onto master A is drawn on its spreads in the master’s colour and is not the spread’s', async ({
    page,
  }) => {
    await openMasterA(page)
    await viewSwitch(page, 'Rulers').click()
    // the left ruler (a guide across from the top one: polka-master-rulers, M328)
    const left = await rect(page.locator('.pk-ruler[data-ruler="v"]'))
    const p = await rect(paper(page))
    const k = await pxPerMm(page)
    await drag(
      page,
      { x: left.x + left.width / 2, y: p.y + p.height / 2 },
      { x: p.x + 100 * k, y: p.y + p.height / 2 },
    )
    const parent = await readBook(page).then((b) =>
      b.parents?.find((x) => x.id === MASTER_A),
    )
    expect(parent?.guides).toHaveLength(1)
    expect(need(parent?.guides?.[0]).offsetMm).toBeCloseTo(100, 0)
    expect(
      (await readBook(page)).spreads.every(
        (s) => (s.guides ?? []).length === 0,
      ),
    ).toBe(true)
    // on pages 6–7: drawn locked (not the spread's), in the guide cyan
    await done(page).click()
    await openSpread(page, SIX_SEVEN)
    await expect(guideLine(page)).toHaveCount(1)
    await expect(guideLine(page)).toHaveAttribute('data-locked', '')
    const s = await rect(guideLine(page))
    const p2 = await rect(paper(page))
    const at = { x: s.x + s.width / 2, y: p2.y + p2.height * 0.3 }
    // the line is one screen pixel within its strip: some pixel across the strip is the guide cyan
    const across = Array.from({ length: Math.ceil(s.width) + 2 }, (_, i) => ({
      x: s.x - 1 + i,
      y: at.y,
    }))
    expect((await pixels(page, across)).some(cyanish)).toBe(true)
    // a plain drag on it moves nothing: it is the master's
    await drag(page, at, { x: at.x + 40, y: at.y })
    expect(
      (await readBook(page)).parents?.[0]?.guides?.[0]?.offsetMm,
    ).toBeCloseTo(100, 0)
  })
})

/* E10: the behaviours of `parent-spreads-guides`, `master-spread-both-pages`, `parent-spreads-perf` and the gate of
   `parent-spreads-inspector` on the new screen ("Master A at 5 columns", GP7 and MS2 are P32a's E5 and E1 in
   `polka-master-edit.spec.ts`; MS7, MS8 have no twin). */
const MG = 'mg'
const MASTER_GUIDE = {
  type: 'addGuide',
  spreadId: MASTER_A,
  orientation: 'vertical',
  offsetMm: 100,
  id: MG,
}

/** The guide `id`'s line: press point on it at 30 % of the paper's height. */
async function onGuide(page: Page, id: string) {
  const l = await rect(page.locator(`.pk-guide[data-guide="${id}"]`))
  const p = await rect(paper(page))
  return { x: l.x + l.width / 2, y: p.y + p.height * 0.3 }
}

test.describe('a master’s guides and grid on its spreads (rd-prod-w4 P32b E10) at 1440 × 900', () => {
  test('a master guide shows read-only on every spread that takes it and on none that takes no master', async ({
    page,
  }) => {
    const book = await openProduct(page, SIZE).then(() => readBook(page))
    const eightNine = need(book.spreads[EIGHT_NINE]).id
    await page.reload()
    await openBook(page, [
      MASTER_GUIDE,
      { type: 'setSpreadParent', spreadId: eightNine, parentId: null },
    ])
    for (const index of [1, SIX_SEVEN, 10]) {
      await openSpread(page, index)
      await expect(guideLine(page)).toHaveCount(1)
      await expect(guideLine(page)).toHaveAttribute('data-locked', '')
      await expect(guideLine(page)).toHaveAttribute('data-guide', MG)
    }
    await openSpread(page, EIGHT_NINE)
    await expect(guideLine(page)).toHaveCount(0)
  })

  test('on its master a guide moves as one step; let go on its ruler it goes', async ({
    page,
  }) => {
    await openMasterA(page, [MASTER_GUIDE])
    const k = await pxPerMm(page)
    const at = await onGuide(page, MG)
    await drag(page, at, { x: at.x + 30 * k, y: at.y })
    await expect
      .poll(async () => need((await masterGuides(page))[0]).offsetMm)
      .toBeCloseTo(130, 0)
    await designTable(page).focus()
    await page.keyboard.press('ControlOrMeta+z')
    await expect
      .poll(async () => need((await masterGuides(page))[0]).offsetMm)
      .toBeCloseTo(100, 0)
    // let go on the left ruler: the master's guide is gone, from its spreads too
    await viewSwitch(page, 'Rulers').click()
    const left = await rect(page.locator('.pk-ruler[data-ruler="v"]'))
    const back = await onGuide(page, MG)
    await drag(page, back, { x: left.x + left.width / 2, y: back.y })
    await expect.poll(async () => (await masterGuides(page)).length).toBe(0)
    await expect(guideLine(page)).toHaveCount(0)
    await done(page).click()
    await openSpread(page, SIX_SEVEN)
    await expect(guideLine(page)).toHaveCount(0)
  })

  test('a frame moved near a master guide on a spread snaps to it; with Guides off it does not', async ({
    page,
  }) => {
    const book = await openProduct(page, SIZE).then(() => readBook(page))
    const sixSeven = need(book.spreads[SIX_SEVEN]).id
    await page.reload()
    await openBook(page, [
      MASTER_GUIDE,
      {
        type: 'addTextFrame',
        spreadId: sixSeven,
        rect: { x: 120, y: 150, width: 60, height: 14 },
        id: 'own',
        styleId: 'body',
      },
      { type: 'editText', spreadId: sixSeven, frameId: 'own', text: 'Own' },
    ])
    await openSpread(page, SIX_SEVEN)
    await expect(guideLine(page)).toHaveCount(1)
    // the grid off, so no column comes first
    await designTable(page).focus()
    await page.keyboard.press("Control+'")
    const k = await pxPerMm(page)
    const ownLeft = async () =>
      (await readBook(page)).spreads[SIX_SEVEN]?.frames.find(
        (f) => f.id === 'own',
      )?.rect.x
    /** The frame's left edge (120 mm) carried to 6 px right of the guide at 100 mm. */
    const carry = async () => {
      const from = middle(await rect(frameBox(page, 'own')))
      await drag(page, from, { x: from.x - 20 * k + 6, y: from.y })
    }
    await carry()
    await expect.poll(ownLeft).toBeCloseTo(100, 1)
    await designTable(page).focus()
    await page.keyboard.press('ControlOrMeta+z')
    await expect.poll(ownLeft).toBeCloseTo(120, 1)
    // the bar's Guides off: the master's guide is not drawn and catches nothing
    await viewSwitch(page, 'Guides').click()
    await expect(guideLine(page)).toHaveCount(0)
    await carry()
    await expect.poll(ownLeft).not.toBeCloseTo(120, 1)
    expect(Math.abs(need(await ownLeft()) - 100)).toBeGreaterThan(1)
  })

  test('a master guide pulled out on its page survives a reload', async ({
    page,
  }) => {
    await openMasterA(page)
    await viewSwitch(page, 'Rulers').click()
    const left = await rect(page.locator('.pk-ruler[data-ruler="v"]'))
    const p = await rect(paper(page))
    const k = await pxPerMm(page)
    await drag(
      page,
      { x: left.x + left.width / 2, y: p.y + p.height / 2 },
      { x: p.x + 120 * k, y: p.y + p.height / 2 },
    )
    await expect.poll(async () => (await masterGuides(page)).length).toBe(1)
    const saved = need((await masterGuides(page))[0])
    await page.reload()
    await expect
      .poll(async () => (await masterGuides(page).catch(() => []))[0], {
        timeout: 20_000,
      })
      .toEqual(saved)
  })

  test('a master’s grid shows on both pages of a spread that takes it and on the single first page', async ({
    page,
  }) => {
    await openBook(page, [
      { type: 'setSpreadGrid', spreadId: MASTER_A, patch: { columns: 3 } },
    ])
    const cols = page.locator('.pk-grid-under .pk-grid-col')
    /** The grid's shown columns (a single page clips the pair's other half) left and right of the fold. */
    const sides = async () => {
      const fold = await foldX(page)
      return cols.evaluateAll(
        (els, f) =>
          els
            .filter((el) => {
              const b = el.getBoundingClientRect()
              const clip = el.closest('.po-grid-page')?.getBoundingClientRect()
              const mid = b.left + b.width / 2
              return (
                b.width > 0 &&
                (clip === undefined || (mid > clip.left && mid < clip.right))
              )
            })
            .map((el) => {
              const b = el.getBoundingClientRect()
              return b.left + b.width / 2 < f ? 'left' : 'right'
            })
            .sort(),
        fold,
      )
    }
    await openSpread(page, SIX_SEVEN)
    await expect
      .poll(sides)
      .toEqual(['left', 'left', 'left', 'right', 'right', 'right'])
    await openSpread(page, 0)
    await expect.poll(sides).toEqual(['right', 'right', 'right'])
  })
})

/* The whole book's painted copies of a master text (`?fixture=painter&parent=a`: 40 spreads on Master A). */
const PAINTER = '/?ui=polka&fixture=painter&parent=a'
const PAINTER_A = 'painter-parent-a'
const OVERRIDES = 10
const NUDGES = 10
const RIGHT_X = 330

const gridTexts = (page: Page) =>
  page.locator('.pk-fp-grid .spread-frame').filter({ hasText: 'Chapter one' })

/** Each cell's `Chapter one`: its left within the cell's layer (px). */
const gridLefts = (page: Page): Promise<number[]> =>
  gridTexts(page).evaluateAll((els) =>
    els.map(
      (el) =>
        el.getBoundingClientRect().left -
        (el.parentElement?.getBoundingClientRect().left ?? 0),
    ),
  )

const movedRight = (before: number[], after: number[]) =>
  after.filter((left, i) => left > (before[i] ?? left) + 0.5).length

/** The painter book in Design's whole book with Master A's text `Chapter one` on the right page; the first
 *  `overrides` spreads hold a copy of it. */
async function painterBook(page: Page, overrides: number) {
  await expect(modeSide(page, 'Design')).toBeVisible({ timeout: 30_000 })
  await dispatch(page, {
    type: 'addTextFrame',
    spreadId: PAINTER_A,
    rect: { x: RIGHT_X, y: 40, width: 60, height: 14 },
    id: TEXT,
    styleId: 'title',
  })
  await dispatch(page, {
    type: 'editText',
    spreadId: PAINTER_A,
    frameId: TEXT,
    text: 'Chapter one',
  })
  const { spreads } = await readBook(page)
  for (const s of spreads.slice(0, overrides))
    await dispatch(page, {
      type: 'overrideParentFrame',
      spreadId: s.id,
      parentFrameId: TEXT,
    })
  await modeSide(page, 'Design').click()
  await expect(page.locator('.pk-mrow')).toBeVisible()
  await expect(gridTexts(page).first()).toBeVisible()
}

/** Master A's page by the first cell's tag. */
async function painterMaster(page: Page) {
  await page.locator('.pk-fp-grid .pk-mtag').first().click()
  await page.getByRole('menuitem', { name: 'Edit master A' }).click()
  await expect(band(page)).toContainText('Editing master A')
}

const twoFrames = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve()
          })
        })
      }),
  )

interface Key {
  key: string
  code: string
  keyCode: number
  text?: string
  /** CDP bits: 2 Ctrl, 8 Shift. */
  modifiers?: number
  commands?: string[]
}

const ENTER: Key = { key: 'Enter', code: 'Enter', keyCode: 13, text: '\r' }
const SHIFT_RIGHT: Key = {
  key: 'ArrowRight',
  code: 'ArrowRight',
  keyCode: 39,
  modifiers: 8,
}
const SELECT_ALL: Key = {
  key: 'a',
  code: 'KeyA',
  keyCode: 65,
  modifiers: 2,
  commands: ['selectAll'],
}

/** Trusted input straight over CDP. A Playwright action (`fill`, `press`, `mouse.move`, a locator) runs its
 *  locator query and, with tracing on (`retain-on-failure`: every CI run), a DOM snapshot of the whole page on
 *  the page's main thread, between the input and its paint. That work is LoAF-blind (an evaluate task) and grows
 *  with the DOM (the 40-spread plan): it was the INP the master gates measured on a slow runner, not the edit. */
async function cdpInput(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  const send = async (type: 'keyDown' | 'rawKeyDown' | 'keyUp', k: Key) => {
    await cdp.send('Input.dispatchKeyEvent', {
      type,
      key: k.key,
      code: k.code,
      windowsVirtualKeyCode: k.keyCode,
      modifiers: k.modifiers ?? 0,
      ...(type === 'keyDown' && k.text !== undefined ? { text: k.text } : {}),
      ...(type !== 'keyUp' && k.commands ? { commands: k.commands } : {}),
    })
  }
  const mouse = async (
    type: 'mouseMoved' | 'mousePressed' | 'mouseReleased',
    x: number,
    y: number,
  ) => {
    await cdp.send('Input.dispatchMouseEvent', {
      type,
      x,
      y,
      button: type === 'mouseMoved' ? 'none' : 'left',
      buttons: type === 'mouseReleased' ? 0 : pressed ? 1 : 0,
      clickCount: type === 'mouseMoved' ? 0 : 1,
    })
  }
  let pressed = false
  return {
    /** `n` animation frames, waited over CDP (a `page.evaluate` is a traced action too). A user's next key or
     *  move comes frames later; back-to-back CDP input would fold several commits into one frame. */
    frames: async (n: number) => {
      await cdp.send('Runtime.evaluate', {
        expression: `new Promise((done) => { let n = ${String(n)}; const step = () => { n -= 1; if (n > 0) requestAnimationFrame(step); else done(); }; requestAnimationFrame(step) })`,
        awaitPromise: true,
      })
    },
    press: async (k: Key) => {
      await send(k.text === undefined ? 'rawKeyDown' : 'keyDown', k)
      await send('keyUp', k)
    },
    type: async (text: string) => {
      await cdp.send('Input.insertText', { text })
    },
    move: async (x: number, y: number) => {
      await mouse('mouseMoved', x, y)
    },
    down: async (x: number, y: number) => {
      pressed = true
      await mouse('mousePressed', x, y)
    },
    up: async (x: number, y: number) => {
      pressed = false
      await mouse('mouseReleased', x, y)
    },
    click: async (x: number, y: number) => {
      pressed = true
      await mouse('mousePressed', x, y)
      pressed = false
      await mouse('mouseReleased', x, y)
    },
  }
}

type CdpInput = Awaited<ReturnType<typeof cdpInput>>

const centre = async (loc: Locator) => {
  const box = await loc.boundingBox()
  if (!box) throw new Error('no box')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** No LoAF over the budget in the window `input` makes (attribution logged as `label`), and the INP budget.
 *  `input` sends only CDP input (`cdpInput`); `settled` waits for its result once its frames are painted. */
async function withinBudget(
  page: Page,
  testInfo: TestInfo,
  label: string,
  input: (cdp: CdpInput) => Promise<void>,
  settled: () => Promise<void>,
) {
  const cdp = await cdpInput(page)
  // The last click leaves the pointer over the canvas; each edit then redraws
  // the elements under it, and Chromium's synthetic pointerover/out (no
  // interaction, no handler work) would carry a late frame's presentation into
  // the INP proxy. Park it on the band's static label first.
  const park = await band(page).boundingBox()
  if (!park) throw new Error('no band')
  await cdp.move(park.x + 4, park.y + 4)
  await twoFrames(page)
  await clearPerfScenario(page)
  await page.evaluate(browserStartLoafScripts)
  await page.evaluate(browserBeginLoafScenarioWindow)
  await input(cdp)
  await cdp.frames(2)
  await settled()
  const rows = await page.evaluate(browserTakeLoafScripts)
  const longest = Math.max(0, ...rows.map((row) => row.blocking))
  console.log(
    `${label}: ${String(rows.length)} LoAF, longest blocking ${String(longest)} ms ${JSON.stringify(rows)}`,
  )
  await page.evaluate(browserAssertNoLoaf, PERF_BUDGETS.loafEntriesMax)
  const events = await page.evaluate(() => {
    const perf = window.__photobooksPerf
    perf?.flushEventTimingEntries()
    const all = (perf?.getEventTimingEntries() ?? []) as readonly {
      name: string
      startTime: number
      duration: number
      processingStart: number
      processingEnd: number
    }[]
    return [...all]
      .sort((a, b) => b.duration - a.duration)
      .slice(0, 3)
      .map((e) => ({
        name: e.name,
        start: Math.round(e.startTime),
        duration: e.duration,
        delay: Math.round(e.processingStart - e.startTime),
        processing: Math.round(e.processingEnd - e.processingStart),
        present: Math.round(e.startTime + e.duration - e.processingEnd),
      }))
  })
  console.log(`${label}: worst events ${JSON.stringify(events)}`)
  await page.evaluate((budgetMs) => {
    const perf = window.__photobooksPerf
    perf?.flushEventTimingEntries()
    perf?.assertInpWithinBudget(budgetMs)
  }, PERF_BUDGETS.inpMs * PERF_BUDGETS.cpuThrottleRate)
  await collectFrameStatsArtifact(page, testInfo)
}

test.describe('a master text nudged on its page (rd-prod-w4 P32b E10)', () => {
  for (const overrides of [0, OVERRIDES])
    test(`repaints the text on every spread that takes it, ${String(overrides)} copies left alone; one step`, async ({
      page,
    }) => {
      await page.goto(PAINTER)
      await painterBook(page, overrides)
      const painted = await gridTexts(page).count()
      expect(painted).toBeGreaterThan(OVERRIDES)
      const before = await gridLefts(page)
      await painterMaster(page)
      await frameBox(page, TEXT).click()
      await page.keyboard.press('Shift+ArrowRight')
      await expect
        .poll(async () => (await masterText(page, TEXT, PAINTER_A))?.rect.x)
        .toBeCloseTo(RIGHT_X + 10, 5)
      await done(page).click()
      await expect
        .poll(async () => movedRight(before, await gridLefts(page)))
        .toBe(painted - overrides)
      const after = await gridLefts(page)
      expect(after.slice(0, overrides)).toEqual(before.slice(0, overrides))
    })
})

test.describe('frame-budget gates', () => {
  for (const overrides of [0, OVERRIDES])
    test(`polka: nudging a master text used by 40 spreads, ${String(overrides)} overriding it, stays within budget`, async ({
      page,
    }, testInfo) => {
      test.setTimeout(120_000)
      await enablePerfScenario(page, `${PAINTER}&perf=1`)
      await painterBook(page, overrides)
      const before = await gridLefts(page)
      await painterMaster(page)
      await frameBox(page, TEXT).click()
      await withinBudget(
        page,
        testInfo,
        'polka master nudge',
        async (cdp) => {
          for (let i = 0; i < NUDGES; i += 1) {
            await cdp.press(SHIFT_RIGHT)
            await cdp.frames(2)
          }
        },
        async () => {
          await expect
            .poll(async () => (await masterText(page, TEXT, PAINTER_A))?.rect.x)
            .toBeCloseTo(RIGHT_X + 10 * NUDGES, 5)
        },
      )
      await done(page).click()
      await expect
        .poll(async () => movedRight(before, await gridLefts(page)))
        .toBeGreaterThan(0)
    })

  test('polka: dragging a guide on a master used by 40 spreads stays within budget', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    await enablePerfScenario(page, `${PAINTER}&guides=a&perf=1`)
    await painterBook(page, 0)
    await painterMaster(page)
    const k = await pxPerMm(page)
    const from = await onGuide(page, 'painter-parent-guide-v')
    await withinBudget(
      page,
      testInfo,
      'polka master guide drag',
      async (cdp) => {
        await cdp.move(from.x, from.y)
        await cdp.down(from.x, from.y)
        for (let i = 1; i <= 20; i += 1) {
          await cdp.move(from.x - i * 2 * k, from.y)
          await cdp.frames(1)
        }
        await cdp.up(from.x - 40 * k, from.y)
      },
      async () => {
        await expect
          .poll(
            async () =>
              (await masterGuides(page, PAINTER_A)).find(
                (g) => g.id === 'painter-parent-guide-v',
              )?.offsetMm,
          )
          .toBeLessThan(390)
      },
    )
  })

  test('polka: editing the grid of a master used by 40 spreads stays within budget', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000)
    await enablePerfScenario(page, `${PAINTER}&perf=1`)
    await painterBook(page, 0)
    await painterMaster(page)
    const gridField = (name: string) =>
      inspector(page).getByRole('textbox', { name, exact: true })
    const columns = await centre(gridField('Columns'))
    const gutter = await centre(gridField('Gutter'))
    const commit = async (cdp: CdpInput, value: string) => {
      await cdp.press(SELECT_ALL)
      await cdp.type(value)
      await cdp.press(ENTER)
      await cdp.frames(2)
    }
    await withinBudget(
      page,
      testInfo,
      'polka master grid',
      async (cdp) => {
        await cdp.click(columns.x, columns.y)
        for (const value of ['3', '4', '5', '6', '5']) await commit(cdp, value)
        await cdp.click(gutter.x, gutter.y)
        for (const value of ['12', '24']) await commit(cdp, value)
      },
      async () => {
        await expect(page.locator('.pk-grid-under .pk-grid-col')).toHaveCount(
          10,
        )
        await expect(gridField('Gutter')).toHaveValue('24')
      },
    )
    await done(page).click()
    await openSpread(page, SIX_SEVEN)
    await expect(page.locator('.pk-grid-under .pk-grid-col')).toHaveCount(10)
  })
})

const xy = (p: { x: number; y: number }): [number, number] => [p.x, p.y]
