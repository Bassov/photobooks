import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { dispatch, openProduct, openSpread } from './fixtures/polkaBookSettings'

/* The Master section of the Spread panel (Designer Spec rd-prod-w4 §6 P31c, Musts T7, T11, T12 `default-master`;
   kit `#/full/inspector` "Spread"): kit `MasterSection` above the Grid section, its select through the tag's apply
   (one step, the kept items' toast with Undo), `Edit master` off with `None`, and the Grid's source read against
   the spread's real master. The book is the test library's, 20 pages: pages 6–7 are its fourth spread. */

test.use({ viewport: { width: 1440, height: 900 } })

const SIZE = { widthMm: 280, heightMm: 210, pages: 20 }
const SIX_SEVEN = 3

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

interface BookView {
  parents: { id: string; letter: string | undefined }[]
  def: string | undefined
  spreads: {
    id: string
    parentId: string | null | undefined
    frames: { id: string; rect: Rect }[]
    copies: { id: string; rect: Rect }[]
    grid: unknown
  }[]
}

const readBook = (page: Page): Promise<BookView> =>
  page.evaluate(() => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => { book: unknown }
    }
    const book = api.getBookStoreSnapshot().book as {
      parents?: { id: string; letter?: string }[]
      defaultParentId?: string
      spreads: {
        id: string
        parentId?: string | null
        layoutGrid?: unknown
        frames: { id: string; rect: Rect }[]
        parentOverrides?: { frames?: { id: string; rect: Rect }[] }
      }[]
    }
    return {
      parents: (book.parents ?? []).map((p) => ({
        id: p.id,
        letter: p.letter,
      })),
      def: book.defaultParentId,
      spreads: book.spreads.map((s) => ({
        id: s.id,
        parentId: s.parentId,
        frames: s.frames.map((f) => ({ id: f.id, rect: f.rect })),
        copies: (s.parentOverrides?.frames ?? []).map((f) => ({
          id: f.id,
          rect: f.rect,
        })),
        grid: s.layoutGrid ?? null,
      })),
    }
  })

const modeSide = (page: Page, name: 'Arrange' | 'Design') =>
  page.locator('.pk-mode').getByRole('radio', { name, exact: true })
const inspector = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const section = (scope: Locator, title: string) =>
  scope.locator('.pk-sec').filter({
    has: scope.page().locator('h3', { hasText: new RegExp(`^${title}$`) }),
  })
const masterSelect = (scope: Locator) =>
  section(scope, 'Master').locator('.pk-insp-master .pk-select-btn')
const editMaster = (scope: Locator) =>
  section(scope, 'Master').getByRole('button', { name: 'Edit master' })
const source = (page: Page, name: string) =>
  section(inspector(page), 'Grid')
    .getByRole('radiogroup', { name: 'Grid from' })
    .getByRole('radio', { name })
const toast = (page: Page) => page.locator('.pk-toast')
const tagOf = (page: Page, pages: string) =>
  page.locator(`.pk-fp-grid .pk-mtag[aria-label^="Master of pages ${pages}:"]`)

/** The select's words, the kit's spaces as plain ones. */
const shown = async (scope: Locator) =>
  ((await masterSelect(scope).locator('.pk-select-value').textContent()) ?? '')
    .replace(/\s+/g, ' ')
    .trim()

/** Picks `letter`'s master (or `None`) in the section's select. */
async function pick(page: Page, name: RegExp | 'None') {
  await masterSelect(inspector(page)).click()
  await page
    .getByRole('option', { name: name === 'None' ? /^None$/ : name })
    .click()
  await expect(page.getByRole('listbox')).toHaveCount(0)
}

/** The book (20 pages, its default master A and master B `Chapter`), pages 6–7 open in Design, nothing picked. */
async function openSection(page: Page) {
  await openProduct(page, SIZE)
  await expect.poll(async () => (await readBook(page)).parents.length).toBe(1)
  await dispatch(page, {
    type: 'addParent',
    id: 'master-b',
    name: 'Chapter',
    letter: true,
  })
  await openSpread(page, SIX_SEVEN)
  await toDesign(page)
}

async function toDesign(page: Page) {
  await modeSide(page, 'Design').click()
  await expect(modeSide(page, 'Design')).toBeChecked()
  await expect(inspector(page).locator('h2')).toHaveText('Spread')
  await page.mouse.move(2, 450)
}

/** The Master section's parts against its own corner, with the type they are drawn in. */
function sectionLook(scope: Locator) {
  return section(scope, 'Master').evaluate((sec) => {
    const type = (s: CSSStyleDeclaration) =>
      `${s.fontFamily} ${s.fontWeight} ${s.fontSize} ${s.lineHeight} ${s.color}`
    const o = sec.getBoundingClientRect()
    const parts = sec.querySelectorAll(
      'h3, .pk-insp-master .pk-select-btn, .pk-insp-master .pk-select-value, .pk-insp-master > .pk-btn',
    )
    return {
      box: { x: 0, y: 0, width: o.width, height: o.height },
      parts: [...parts].map((el) => {
        const r = el.getBoundingClientRect()
        // the master's name is the sample's (`Default`) or the book's (`Untitled`): the letter is the word
        const word = el.matches('.pk-select-btn, .pk-select-value')
          ? (el.textContent.trim()[0] ?? '')
          : el.textContent.trim()
        return {
          what: `${el.classList.item(0) ?? ''} ${word} ${type(getComputedStyle(el))}`,
          box: { x: r.x - o.x, y: r.y - o.y, width: r.width, height: r.height },
        }
      }),
    }
  })
}

type Look = Awaited<ReturnType<typeof sectionLook>>

function expectNear(got: Rect, want: Rect, what: string) {
  for (const k of ['x', 'y', 'width', 'height'] as const) {
    expect(
      Math.abs(got[k] - want[k]),
      `${what} ${k}: ${String(got[k])} vs ${String(want[k])}`,
    ).toBeLessThanOrEqual(0.5)
  }
}

function expectLook(got: Look, kit: Look) {
  // the kit's still lists two changed items (199 tall); the product's list is P33b's: the width and the parts
  expectNear(
    { ...got.box, height: 0 },
    { ...kit.box, height: 0 },
    'Master section',
  )
  expect(got.parts.map((p) => p.what)).toEqual(kit.parts.map((p) => p.what))
  got.parts.forEach((p, i) => {
    const want = kit.parts[i]
    if (want !== undefined) expectNear(p.box, want.box, p.what)
  })
}

function need<T>(v: T | null | undefined): T {
  if (v === null || v === undefined) throw new Error('missing')
  return v
}

/** What a spread shows once B is the default: one that stored no master follows it (the engine's rule), one that
 *  stored A keeps A. */
function followedMaster(stored: string | null | undefined): string {
  if (stored === null) return 'None'
  return stored === undefined ? 'B Chapter' : 'A Untitled'
}

/** The topmost element at a box's middle is inside `loc`: nothing covers it. */
function drawnOnTop(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return top !== null && el.contains(top)
  })
}

test.describe('Master section (rd-prod-w4 P31c) at 1440 × 900', () => {
  test('T11 the kit\'s "Spread": select 170 × 28 and Edit master 90 × 28, rects and type of the kit, above Grid', async ({
    page,
  }) => {
    await page.goto(
      `/uikit/#/full/inspector?scenario=${encodeURIComponent('Spread')}&still=1`,
    )
    await expect(page.locator('main[data-page]')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const kitPanel = inspector(page)
    const kit = await sectionLook(kitPanel)
    const kitTitles = await kitPanel
      .locator('.pk-insp-body .pk-sec h3')
      .allTextContents()

    await openSection(page)
    const panel = inspector(page)
    expect(
      await panel.locator('.pk-insp-body .pk-sec h3').allTextContents(),
    ).toEqual(kitTitles)
    expect(kitTitles.slice(0, 2)).toEqual(['Master', 'Grid'])
    expectLook(await sectionLook(panel), kit)
    const select = await masterSelect(panel).boundingBox()
    const edit = await editMaster(panel).boundingBox()
    expect([select?.width, select?.height]).toEqual([170, 28])
    expect([edit?.width, edit?.height]).toEqual([90, 28])
    await expect(editMaster(panel)).toHaveText('Edit master')
    await expect(editMaster(panel)).toBeEnabled()
    expect(await shown(panel)).toBe('A Untitled')
    expect(await drawnOnTop(masterSelect(panel))).toBe(true)
    expect(await drawnOnTop(editMaster(panel))).toBe(true)
    // the select lists the book's masters, then None
    await masterSelect(panel).click()
    await expect(page.getByRole('option')).toHaveText([
      /^A\s+Untitled$/,
      /^B\s+Chapter$/,
      'None',
    ])
    await page.keyboard.press('Escape')
  })

  test("T11 a pick in the select equals a tag's pick: the same book after, one undo step", async ({
    page,
  }) => {
    await openProduct(page, SIZE)
    await expect.poll(async () => (await readBook(page)).parents.length).toBe(1)
    await dispatch(page, {
      type: 'addParent',
      id: 'master-b',
      name: 'Chapter',
      letter: true,
    })
    const before = await readBook(page)
    // the tag's pick on the whole book
    await modeSide(page, 'Design').click()
    await expect(page.locator('.pk-mrow')).toBeVisible()
    await tagOf(page, '6–7').click()
    await page
      .getByRole('menu')
      .getByRole('menuitem', { name: 'B Chapter' })
      .click()
    await expect(tagOf(page, '6–7')).toHaveText('B')
    const byTag = await readBook(page)
    await page.keyboard.press('ControlOrMeta+z')
    await expect(tagOf(page, '6–7')).toHaveText('A')
    expect(await readBook(page)).toEqual(before)

    // the section's pick on the open spread
    await openSpread(page, SIX_SEVEN)
    await expect(inspector(page).locator('h2')).toHaveText('Spread')
    await pick(page, /^B\s+Chapter$/)
    expect(await shown(inspector(page))).toBe('B Chapter')
    expect(await readBook(page)).toEqual(byTag)
    await expect(toast(page)).toHaveCount(0)
    await page.keyboard.press('ControlOrMeta+z')
    await expect.poll(async () => shown(inspector(page))).toBe('A Untitled')
    expect(await readBook(page)).toEqual(before)
  })

  test('T7 through the section: nothing changed says nothing; changed items kept, the sentence, Undo, same rects', async ({
    page,
  }) => {
    await openSection(page)
    await pick(page, /^B\s+Chapter$/)
    await expect(toast(page)).toHaveCount(0)
    await pick(page, /^A\s+Untitled$/)
    await expect(toast(page)).toHaveCount(0)

    const book = await readBook(page)
    const a = book.parents.find((p) => p.letter === 'A')?.id ?? ''
    expect(a).not.toBe('')
    const spread = book.spreads[SIX_SEVEN]?.id ?? ''
    for (const [k, x] of [
      [1, 20],
      [2, 300],
    ] as const) {
      await dispatch(page, {
        type: 'addTextFrame',
        spreadId: a,
        id: `master-text-${String(k)}`,
        rect: { x, y: 20, width: 80, height: 20 },
      })
      await dispatch(page, {
        type: 'overrideParentFrame',
        spreadId: spread,
        parentFrameId: `master-text-${String(k)}`,
        id: `copy-${String(k)}`,
      })
    }
    const changed = (await readBook(page)).spreads[SIX_SEVEN]
    expect(changed?.copies.map((c) => c.id)).toEqual(['copy-1', 'copy-2'])

    await pick(page, /^B\s+Chapter$/)
    await expect(toast(page)).toHaveText(
      'Pages 6–7 use master B. 2 changed items stay as the spread’s ownUndo',
    )
    const after = (await readBook(page)).spreads[SIX_SEVEN]
    expect(after?.parentId).toBe('master-b')
    expect(after?.copies).toEqual([])
    // the two items are the spread's own, at the same place in the book and on the screen
    for (const copy of changed?.copies ?? [])
      expect(after?.frames.find((f) => f.id === copy.id)?.rect).toEqual(
        copy.rect,
      )
    // on the screen they are Design's own frames at those rects (the paper's mm at the camera's scale)
    const paper = need(await page.locator('.spread-view-under').boundingBox())
    const s = paper.width / (SIZE.widthMm * 2)
    for (const copy of changed?.copies ?? []) {
      const frame = page.locator(`.pk-design-frame[data-frame="${copy.id}"]`)
      expectNear(
        need(await frame.boundingBox()),
        {
          x: paper.x + copy.rect.x * s,
          y: paper.y + copy.rect.y * s,
          width: copy.rect.width * s,
          height: copy.rect.height * s,
        },
        copy.id,
      )
    }

    await toast(page).getByRole('button', { name: 'Undo' }).click()
    await expect.poll(async () => shown(inspector(page))).toBe('A Untitled')
    expect((await readBook(page)).spreads[SIX_SEVEN]?.copies).toEqual(
      changed?.copies,
    )
  })

  test('the Grid source reads From master with master A, Custom with None and after a custom grid edit', async ({
    page,
  }) => {
    await openSection(page)
    await expect(source(page, 'From master')).toHaveAttribute(
      'aria-checked',
      'true',
    )
    await pick(page, 'None')
    expect(await shown(inspector(page))).toBe('None')
    await expect(source(page, 'From master')).toBeDisabled()
    await expect(source(page, 'Custom')).toHaveAttribute('aria-checked', 'true')
    await pick(page, /^A\s+Untitled$/)
    await expect(source(page, 'From master')).toHaveAttribute(
      'aria-checked',
      'true',
    )
    // a custom grid edit: the spread's own number
    await dispatch(page, {
      type: 'setSpreadGrid',
      spreadId: (await readBook(page)).spreads[SIX_SEVEN]?.id ?? '',
      patch: { columns: 4 },
    })
    await expect(source(page, 'Custom')).toHaveAttribute('aria-checked', 'true')
    // another master keeps the spread's own grid: still Custom
    await pick(page, /^B\s+Chapter$/)
    await expect(source(page, 'Custom')).toHaveAttribute('aria-checked', 'true')
  })

  test('default-master: a fresh book takes master A; None turns Edit master off; another default follows', async ({
    page,
  }) => {
    await openSection(page)
    const panel = inspector(page)
    const book = await readBook(page)
    const a = book.parents.find((p) => p.letter === 'A')?.id
    expect(book.def).toBe(a)
    expect(await shown(panel)).toBe('A Untitled')
    await expect(editMaster(panel)).toBeEnabled()

    // None: no master, Edit master off, and the book's default stays
    await pick(page, 'None')
    expect(await shown(panel)).toBe('None')
    await expect(editMaster(panel)).toBeDisabled()
    expect((await readBook(page)).spreads[SIX_SEVEN]?.parentId).toBeNull()
    expect((await readBook(page)).def).toBe(a)

    // B the default: a spread that stored no master follows it; one with None keeps None
    await dispatch(page, { type: 'setDefaultParent', parentId: 'master-b' })
    expect(await shown(panel)).toBe('None')
    await openSpread(page, SIX_SEVEN + 1)
    await expect(panel.locator('h2')).toHaveText('Spread')
    const next = (await readBook(page)).spreads[SIX_SEVEN + 1]
    await expect
      .poll(async () => shown(panel))
      .toBe(followedMaster(next?.parentId))
    await expect(editMaster(panel)).toBeEnabled()
  })
})
