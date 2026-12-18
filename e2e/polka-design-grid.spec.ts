import type { Locator, Page } from '@playwright/test'
import { resolveLayoutGrid } from '../src/core/grid/layoutGrid'
import type { Book } from '../src/core/schema'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer Spec rd-prod-w3 §8 P24a (polka-design-grid): Design's grid under the photos and the Spread panel at
// 1440 × 900. Musts G1, G2, G6, G7, I1 "Spread" and the `layout-grids-*` behaviours with a place (render toggle,
// source switch and reset, a spread's own gutter under its master, the Custom fields' rects, both pages drawn).
// Rects within 0.5 px of the kit's stills (`/uikit/#/full/<slug>?scenario=…&still=1`) or of the engine's grid at the
// camera's scale; paint by pixels and `elementsFromPoint`.

const KIT = '/uikit/'
const SIZE = { width: 1440, height: 900 }
/** The kit's master A and pages 7–8 (`design/demo/spreadPanel.ts`): 6 × 4, gutters 5, margins 18; inside 21 own. */
const MASTER_A = {
  columns: 6,
  rows: 4,
  columnGutterMm: 5,
  rowGutterMm: 5,
  top: 18,
  bottom: 18,
  inside: 18,
  outside: 18,
}

interface Box {
  x: number
  y: number
  width: number
  height: number
}

interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __photobooksProject?: {
    getSnapshot: () => unknown
    dispatchBookOpForTests?: (op: unknown) => void
    getBookStoreSnapshot: () => { book: Book }
  }
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = (window as unknown as TestWindow).__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

function readBook(page: Page): Promise<Book> {
  return page.evaluate(() => {
    const api = (window as unknown as TestWindow).__photobooksProject
    if (!api) throw new Error('no test api')
    return JSON.parse(JSON.stringify(api.getBookStoreSnapshot().book)) as Book
  })
}

/** The spread of pages 2–3. */
async function spreadId(page: Page): Promise<string> {
  const id = (await readBook(page)).spreads[1]?.id
  if (id === undefined) throw new Error('no spread')
  return id
}

/** `?ui=polka&testLibrary`: a 20-page book of 280 × 210 mm whose spreads follow master A (the kit's numbers),
 *  e2e-a over the whole left page of pages 2–3, that spread open in `mode`. */
async function openBook(page: Page, mode: 'Arrange' | 'Design' = 'Design') {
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
          | {
              restorePending: boolean
              actionBusy: boolean
              bookId: string | null
            }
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
  const book = await readBook(page)
  let master = book.parents?.[0]?.id
  if (master === undefined) {
    master = 'e2e-master'
    await dispatch(page, { type: 'addParent', id: master, name: 'A' })
  }
  await dispatch(page, { type: 'setDefaultParent', parentId: master })
  const id = await spreadId(page)
  await dispatch(page, {
    type: 'setSpreadParent',
    spreadId: id,
    parentId: master,
  })
  await dispatch(page, {
    type: 'setSpreadGrid',
    spreadId: master,
    patch: MASTER_A,
  })
  await dispatch(page, { type: 'resetSpreadGrid', spreadId: id })
  const frame = (await readBook(page)).spreads[1]?.frames.find(
    (f) => f.kind !== 'text',
  )
  if (frame === undefined) throw new Error('no frame')
  await dispatch(page, {
    type: 'place',
    spreadId: id,
    frameId: frame.id,
    assetId: 'e2e-a',
  })
  await dispatch(page, {
    type: 'setFrameRect',
    spreadId: id,
    frameId: frame.id,
    rect: { x: 0, y: 0, width: 280, height: 210 },
  })
  // the other frames into the right page's top inside corner, clear of every column: the grid shows there
  for (const other of (await readBook(page)).spreads[1]?.frames ?? []) {
    if (other.id === frame.id) continue
    await dispatch(page, {
      type: 'setFrameRect',
      spreadId: id,
      frameId: other.id,
      rect: { x: 282, y: 2, width: 6, height: 6 },
    })
  }
  await page.evaluate(() => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(1)
  })
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
  if (mode === 'Design') await toDesign(page)
  await page.evaluate(() => document.fonts.ready)
  await page.mouse.move(2, 450)
}

async function toDesign(page: Page) {
  await modeSide(page, 'Design').click()
  await expect(page.locator('.pk-design-table')).toBeVisible()
  await expect(inspector(page).locator('h2')).toHaveText('Spread')
}

/** The kit's still of `scenario` on `slug`'s page. */
async function openKit(page: Page, slug: string, scenario: string) {
  await page.setViewportSize(SIZE)
  await page.goto(
    `${KIT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}&still=1`,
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

const modeSide = (page: Page, name: 'Arrange' | 'Design') =>
  page.locator('.pk-mode').getByRole('radio', { name, exact: true })
const inspector = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const viewSwitch = (page: Page, name: string) =>
  page.locator('.pk-spreadbar').getByRole('button', { name, exact: true })
const under = (page: Page) => page.locator('.spread-view-under')
const section = (page: Page, title: string) =>
  inspector(page)
    .locator('.pk-sec')
    .filter({ has: page.locator('h3', { hasText: new RegExp(`^${title}$`) }) })
const field = (page: Page, name: string | RegExp) =>
  section(page, 'Grid').getByRole('textbox', { name })
const source = (page: Page, name: string) =>
  section(page, 'Grid')
    .getByRole('radiogroup', { name: 'Grid from' })
    .getByRole('radio', { name })

/** A section's parts against its own corner: the word, the switch, the fields, `Margins`, the link, the swatches. */
function sectionLook(page: Page, title: string) {
  return section(page, title).evaluate((sec) => {
    // the type each part is drawn in (the kit's faces, D9: the same here)
    const type = (s: CSSStyleDeclaration) =>
      `${s.fontFamily} ${s.fontWeight} ${s.fontSize} ${s.color}`
    const o = sec.getBoundingClientRect()
    const parts = sec.querySelectorAll(
      'h3, .pk-seg, .pk-numberfield, .pk-insp-subhead, .pk-insp-switch, .pk-insp-links, .pk-insp-swatch',
    )
    return {
      box: { x: 0, y: 0, width: o.width, height: o.height },
      parts: [...parts].map((el) => {
        const r = el.getBoundingClientRect()
        const word = el.textContent.trim().replace(/\d+/g, '#')
        return {
          what: `${el.classList.item(0) ?? ''} ${word} ${type(getComputedStyle(el))}`,
          box: { x: r.x - o.x, y: r.y - o.y, width: r.width, height: r.height },
        }
      }),
    }
  })
}

type Look = Awaited<ReturnType<typeof sectionLook>>

function expectLook(got: Look, kit: Look, what: string) {
  expectNear(got.box, kit.box, `${what} section`)
  expect(got.parts.map((p) => p.what)).toEqual(kit.parts.map((p) => p.what))
  got.parts.forEach((p, i) => {
    const want = kit.parts[i]
    if (want !== undefined) expectNear(p.box, want.box, `${what} ${p.what}`)
  })
}

/** The fields' words in order (`Columns` … `Outside`), the dots' words left out. */
function fieldNames(page: Page) {
  return section(page, 'Grid')
    .locator('.pk-numberfield .pk-label')
    .evaluateAll((labels) =>
      labels.map((l) => (l.firstChild?.textContent ?? '').trim()),
    )
}

/** Types `value` into the field and leaves it with Tab. */
async function typeIn(locator: Locator, value: string) {
  await locator.click()
  await locator.press('Control+a')
  await locator.pressSequentially(value)
  await locator.press('Tab')
}

/** The page's pixel at a point (the whole editor frame's screenshot). */
async function pixelAt(page: Page, p: { x: number; y: number }) {
  const f = await rect(page.locator('.pk-frame'))
  const [px] = await pixelsAt(page.locator('.pk-frame'), [
    { x: p.x - f.x, y: p.y - f.y },
  ])
  return px?.slice(0, 3) ?? []
}

const apart = (a: readonly number[], b: readonly number[]) =>
  Math.max(...[0, 1, 2].map((i) => Math.abs((a[i] ?? 0) - (b[i] ?? 0))))

/** No frame of the paper lies at a point: its topmost element there is the paper's own ground (the grid takes no
 *  pointer, the Design layers over the paper are left out). */
function paperBare(page: Page, p: { x: number; y: number }) {
  return page.evaluate(
    ([x, y]) => {
      const top = document
        .elementsFromPoint(x, y)
        .find((el) => el.closest('.po-paper') !== null)
      return (
        top?.matches('.spread-view, .po-paper-print, .pk-spread, .po-paper') ??
        false
      )
    },
    [p.x, p.y] as const,
  )
}

/** The engine's grid of pages 2–3 in screen px: the under layer's corner and its px per mm (the camera's scale). */
async function engineGrid(page: Page) {
  const book = await readBook(page)
  const grid = resolveLayoutGrid(book, 1)
  const box = await rect(under(page))
  const s = box.width / (book.settings.trim.widthMm * 2)
  const at = (r: { x: number; y: number; width: number; height: number }) => ({
    x: box.x + r.x * s,
    y: box.y + r.y * s,
    width: r.width * s,
    height: r.height * s,
  })
  return {
    columns: grid.pages.flatMap((p) => p.columns.map(at)),
    // each row gap's two lines, page by page: the end of a row, the start of the next
    lines: grid.pages.flatMap((p) =>
      p.rows
        .slice(1)
        .flatMap((next, r) => [
          at(need(p.rows[r])).y + at(need(p.rows[r])).height,
          at(next).y,
        ]),
    ),
    content: grid.pages.map((p) => at(p.content)),
  }
}

function need<T>(v: T | undefined): T {
  if (v === undefined) throw new Error('missing')
  return v
}

/** The master pages 2–3 follow. */
async function masterOf(page: Page): Promise<string> {
  const book = await readBook(page)
  const id = book.spreads[1]?.parentId ?? book.defaultParentId
  if (typeof id !== 'string') throw new Error('no master')
  return id
}

/** A column's middle on the right page that no frame covers (the grid is the paper's top there). */
async function bareColumnPoint(page: Page) {
  const { columns } = await engineGrid(page)
  for (const c of columns.slice(columns.length / 2)) {
    for (const f of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      const p = { x: c.x + c.width / 2, y: c.y + c.height * f }
      if (await paperBare(page, p)) return p
    }
  }
  throw new Error('every column of the right page is under a frame')
}

test.describe('Design grid (rd-prod-w3 P24a) at 1440 × 900', () => {
  test("G1 Grid on: the bands lie under the full-bleed photo at the engine's rects, on both pages", async ({
    page,
  }) => {
    await openBook(page)
    await expect(viewSwitch(page, 'Grid')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    const grid = under(page).locator('.pk-grid-under')
    await expect(grid).toHaveCount(1)
    const want = await engineGrid(page)
    // both pages, six columns each, at the engine's rects × the camera's scale
    const cols = under(page).locator('.pk-grid-col')
    await expect(cols).toHaveCount(12)
    for (const [i, c] of want.columns.entries())
      expectNear(await rect(cols.nth(i)), c, `column ${String(i)}`)
    const margins = under(page).locator('.pk-grid-margin')
    for (const [i, c] of want.content.entries())
      expectNear(await rect(margins.nth(i)), c, `margin box ${String(i)}`)
    // the row gaps' two lines: the end of a row, the start of the next
    const lines = under(page).locator('.pk-grid-row')
    await expect(lines).toHaveCount(want.lines.length)
    expect(want.lines).toHaveLength(2 * 2 * 3)
    for (const [i, y] of want.lines.entries())
      expect(
        Math.abs((await rect(lines.nth(i))).y - y),
        `row line ${String(i)}`,
      ).toBeLessThanOrEqual(0.5)
    // paint: under the photo's middle the photo; on a bare column the grid's cyan
    const left = need(want.content[0])
    const middle = { x: left.x + left.width / 2, y: left.y + left.height / 2 }
    expect(await paperBare(page, middle)).toBe(false)
    const bare = await bareColumnPoint(page)
    const photoOn = await pixelAt(page, middle)
    const bareOn = await pixelAt(page, bare)
    await viewSwitch(page, 'Grid').click()
    await expect(grid).toHaveCount(0)
    await page.mouse.move(2, 450)
    expect(apart(await pixelAt(page, middle), photoOn)).toBeLessThanOrEqual(2)
    const bareOff = await pixelAt(page, bare)
    expect(apart(bareOn, bareOff)).toBeGreaterThanOrEqual(6)
    // the cyan tints: blue over red
    expect((bareOn[2] ?? 0) - (bareOn[0] ?? 0)).toBeGreaterThan(
      (bareOff[2] ?? 0) - (bareOff[0] ?? 0),
    )
  })

  test("G2 All switches off: no grid drawn; Ctrl ' brings it back", async ({
    page,
  }) => {
    await openBook(page)
    const bare = await bareColumnPoint(page)
    const on = await pixelAt(page, bare)
    // Design's first show: Grid, Guides, Snap on, Rulers off
    await expect(viewSwitch(page, 'Rulers')).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    for (const name of ['Grid', 'Guides', 'Snap']) {
      const button = viewSwitch(page, name)
      await expect(button).toHaveAttribute('aria-pressed', 'true')
      await button.click()
      await expect(button).toHaveAttribute('aria-pressed', 'false')
    }
    await expect(page.locator('.pk-grid-under')).toHaveCount(0)
    await page.mouse.move(2, 450)
    expect(apart(await pixelAt(page, bare), on)).toBeGreaterThanOrEqual(6)
    await page.locator('.pk-design-table').focus()
    await page.keyboard.press("Control+'")
    await expect(viewSwitch(page, 'Grid')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(under(page).locator('.pk-grid-under')).toHaveCount(1)
  })

  test.describe('G6 layout-grids-settings', () => {
    test('Spread grid, Custom: the field names, the dot on the own number, the rects of the kit', async ({
      page,
    }) => {
      await openKit(page, 'layout-grids-settings', 'Spread grid, Custom')
      const kit = await sectionLook(page, 'Grid')
      const kitNames = await fieldNames(page)

      await openBook(page)
      await dispatch(page, {
        type: 'setSpreadGrid',
        spreadId: await spreadId(page),
        patch: { inside: 21 },
      })
      await expect(source(page, 'Custom')).toHaveAttribute(
        'aria-checked',
        'true',
      )
      expect(await fieldNames(page)).toEqual([
        'Columns',
        'Rows',
        'Gutter',
        'Row gap',
        'Top',
        'Bottom',
        'Inside',
        'Outside',
      ])
      expect(await fieldNames(page)).toEqual(kitNames)
      await expect(
        section(page, 'Grid').getByRole('img', {
          name: 'differs from master A',
        }),
      ).toHaveCount(1)
      await expect(field(page, /^Inside/)).toHaveValue('21')
      // the switch is off here (inside ≠ the others), the kit's too: the look holds either way
      expectLook(await sectionLook(page, 'Grid'), kit, 'Custom')
    })

    test("From master: the master's numbers read; Custom opens them; Reset to master returns", async ({
      page,
    }) => {
      await openKit(page, 'layout-grids-settings', 'From master')
      const kit = await sectionLook(page, 'Grid')

      await openBook(page)
      await expect(source(page, 'From master')).toHaveAttribute(
        'aria-checked',
        'true',
      )
      await expect(field(page, 'Columns')).toHaveValue('6')
      await expect(field(page, 'Columns')).toHaveAttribute('readonly', '')
      expectLook(await sectionLook(page, 'Grid'), kit, 'From master')
      // the source switch: Custom takes the numbers as the spread's own, Reset to master drops them
      await source(page, 'Custom').click()
      await expect(field(page, 'Columns')).not.toHaveAttribute('readonly', '')
      await typeIn(field(page, 'Columns'), '4')
      await expect(under(page).locator('.pk-grid-col')).toHaveCount(8)
      await section(page, 'Grid').getByText('Reset to master').click()
      await expect(source(page, 'From master')).toHaveAttribute(
        'aria-checked',
        'true',
      )
      await expect(under(page).locator('.pk-grid-col')).toHaveCount(12)
      const id = await spreadId(page)
      const book = await readBook(page)
      expect(book.spreads.find((s) => s.id === id)?.layoutGrid).toBeUndefined()
    })

    test("A spread with no master: From master off, no link, the book's numbers", async ({
      page,
    }) => {
      await openKit(page, 'layout-grids-settings', 'A spread with no master')
      const kit = await sectionLook(page, 'Grid')

      await openBook(page)
      await dispatch(page, {
        type: 'setSpreadParent',
        spreadId: await spreadId(page),
        parentId: null,
      })
      await expect(source(page, 'From master')).toBeDisabled()
      await expect(source(page, 'Custom')).toHaveAttribute(
        'aria-checked',
        'true',
      )
      await expect(
        section(page, 'Grid').getByText('Reset to master'),
      ).toHaveCount(0)
      const book = await readBook(page)
      await expect(field(page, 'Columns')).toHaveValue(
        String(book.layoutGrid.columns),
      )
      expectLook(await sectionLook(page, 'Grid'), kit, 'no master')
      // a number typed here is the book's grid
      await typeIn(field(page, 'Rows'), '3')
      await expect
        .poll(async () => (await readBook(page)).layoutGrid.rows)
        .toBe(3)
    })

    test('A number outside its range: the nearest allowed one, as the kit', async ({
      page,
    }) => {
      await openKit(page, 'layout-grids-settings', 'A number outside its range')
      await typeIn(field(page, /^Columns/), '99')
      const kitShown = await field(page, /^Columns/).inputValue()

      await openBook(page)
      await source(page, 'Custom').click()
      await typeIn(field(page, /^Columns/), '99')
      await expect(field(page, /^Columns/)).toHaveValue(kitShown)
      expect(kitShown).toBe('12')
      const id = await spreadId(page)
      const book = await readBook(page)
      expect(book.spreads.find((s) => s.id === id)?.layoutGrid?.columns).toBe(
        12,
      )
      await expect(under(page).locator('.pk-grid-col')).toHaveCount(24)
    })
  })

  test("G7 Arrange's Spacing Gap and Design's Gutter show one number", async ({
    page,
  }) => {
    await openBook(page, 'Arrange')
    const bar = page.getByRole('toolbar', { name: 'Spread' })
    await bar.getByRole('button', { name: 'All layouts' }).click()
    const sheet = page.getByRole('complementary', { name: 'Layouts' })
    const gap = sheet.getByRole('slider', { name: 'Gap' })
    await gap.focus()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    // the master's gutter is 5: two steps right
    await expect(gap).toHaveValue('7')
    await toDesign(page)
    await expect(field(page, /^Gutter/)).toHaveValue('7')
    await typeIn(field(page, /^Gutter/), '9')
    await modeSide(page, 'Arrange').click()
    // the sheet is held open across the modes
    await expect(
      bar.getByRole('button', { name: 'All layouts' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(sheet.getByRole('slider', { name: 'Gap' })).toHaveValue('9')
  })

  test('I1 Spread: sections and order; the Grid and Background rects of the kit', async ({
    page,
  }) => {
    await openKit(page, 'inspector', 'Spread')
    const titles = () =>
      inspector(page).locator('.pk-insp-body .pk-sec h3').allTextContents()
    const kitTitles = await titles()
    const kitGrid = await sectionLook(page, 'Grid')
    const kitBackground = await sectionLook(page, 'Background')

    await openBook(page)
    await dispatch(page, {
      type: 'setSpreadGrid',
      spreadId: await spreadId(page),
      patch: { inside: 21 },
    })
    await expect(source(page, 'Custom')).toHaveAttribute('aria-checked', 'true')
    // the Master section (rd-prod-w4 P31c) above Grid: the kit's order
    expect(await titles()).toEqual(kitTitles)
    expect(await titles()).toEqual(['Master', 'Grid', 'Background'])
    expectLook(await sectionLook(page, 'Grid'), kitGrid, 'Grid')
    expectLook(
      await sectionLook(page, 'Background'),
      kitBackground,
      'Background',
    )
    // a swatch is the spread's colour: the paper's ground under the grid takes it
    await section(page, 'Background')
      .getByRole('radio', { name: 'Background Cream' })
      .click()
    const id = await spreadId(page)
    await expect
      .poll(
        async () =>
          (await readBook(page)).spreads.find((s) => s.id === id)
            ?.backgroundColor,
      )
      .toBe('#f2ecdf')
  })

  test('M318 master-items Reset to master, with Undo: Same on all sides and Reset to master between Outside and Background; one Undo step', async ({
    page,
  }) => {
    // the panel's words in order, from `Outside` to the next section's title
    const tail = async () => {
      const words = await inspector(page)
        .locator(
          '.pk-sec h3, .pk-numberfield .pk-label, .pk-insp-switch, .pk-insp-links',
        )
        .evaluateAll((els) =>
          els.map((el) =>
            (el.classList.contains('pk-label')
              ? (el.firstChild?.textContent ?? '')
              : el.textContent
            ).trim(),
          ),
        )
      return words.slice(words.indexOf('Outside'))
    }
    // the kit's pages 7–8: master A, the grid Custom with its own inside 21
    await openKit(page, 'master-items', 'Reset to master, with Undo')
    const kitTail = await tail()
    const kitGrid = await sectionLook(page, 'Grid')
    expect(kitTail).toEqual([
      'Outside',
      'Same on all sides',
      'Reset to master',
      'Background',
    ])

    await openBook(page)
    const id = await spreadId(page)
    await dispatch(page, {
      type: 'setSpreadGrid',
      spreadId: id,
      patch: { inside: 21 },
    })
    await expect(source(page, 'Custom')).toHaveAttribute('aria-checked', 'true')
    expect(await tail()).toEqual(kitTail)
    expectLook(await sectionLook(page, 'Grid'), kitGrid, 'Custom grid')
    // painted: each row is the topmost thing at its own middle
    const grid = section(page, 'Grid')
    const sameRow = grid.locator('.pk-insp-switch')
    const reset = grid.getByText('Reset to master')
    for (const part of [sameRow, reset]) {
      const b = await rect(part)
      const hit = await part.evaluate(
        (el, [x, y]) => el.contains(document.elementFromPoint(x, y)),
        [b.x + b.width / 2, b.y + b.height / 2] as const,
      )
      expect(hit, part.toString()).toBe(true)
    }
    await expect(sameRow.getByRole('switch')).not.toBeChecked()

    await reset.click()
    await expect(source(page, 'From master')).toHaveAttribute(
      'aria-checked',
      'true',
    )
    await expect(sameRow).toHaveCount(0)
    await expect(reset).toHaveCount(0)
    expect(
      (await readBook(page)).spreads.find((s) => s.id === id)?.layoutGrid,
    ).toBeUndefined()
    // one Undo step gives the Custom grid back, inside 21 and both rows
    await page.locator('.pk-design-table').focus()
    await page.keyboard.press('Control+z')
    await expect(source(page, 'Custom')).toHaveAttribute('aria-checked', 'true')
    await expect(field(page, /^Inside/)).toHaveValue('21')
    expect(await tail()).toEqual(kitTail)
  })

  test("layout-grids parent inherit: the spread's own gutter survives the master's 6 → 4 columns; Reset to master returns it", async ({
    page,
  }) => {
    await openBook(page)
    const id = await spreadId(page)
    await dispatch(page, {
      type: 'setSpreadGrid',
      spreadId: id,
      patch: { columnGutterMm: 8 },
    })
    await dispatch(page, {
      type: 'setSpreadGrid',
      spreadId: await masterOf(page),
      patch: { columns: 4 },
    })
    await expect(field(page, /^Columns/)).toHaveValue('4')
    await expect(field(page, /^Gutter/)).toHaveValue('8')
    await expect(under(page).locator('.pk-grid-col')).toHaveCount(8)
    const want = await engineGrid(page)
    expectNear(
      await rect(under(page).locator('.pk-grid-col').nth(1)),
      want.columns[1] ?? { x: 0, y: 0, width: 0, height: 0 },
      'column 1',
    )
    await section(page, 'Grid').getByText('Reset to master').click()
    await expect(field(page, 'Gutter')).toHaveValue('5')
  })
})
