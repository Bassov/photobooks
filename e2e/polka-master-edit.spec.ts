import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { dispatch, openProduct, openSpread } from './fixtures/polkaBookSettings'

/* The master's page (Designer Spec rd-prod-w4 §7 P32a, Musts E1–E5, E8; kit `#/full/parent-spreads`): kit `EditBand`
   above wave 3's Design table on the master's id, kit `MasterBar` under it, the master's panel beside it; `Done`, Esc
   and Arrange back where it was opened from. The book is the test library's, 20 pages, with its default master A
   and master B `Chapter`: pages 6–7 are its fourth spread. */

test.use({ viewport: { width: 1440, height: 900 } })

const SIZE = { widthMm: 280, heightMm: 210, pages: 20 }
const SIX_SEVEN = 3

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

interface Parent {
  id: string
  name: string
  frames: number
  numbers: { id: string; align?: string }[] | undefined
  columns: number | undefined
}

const readParents = (page: Page): Promise<Parent[]> =>
  page.evaluate(() => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => { book: unknown }
    }
    const book = api.getBookStoreSnapshot().book as {
      parents?: {
        id: string
        name: string
        frames: unknown[]
        pageNumbers?: { id: string; align?: string }[]
        layoutGrid?: { columns?: number }
      }[]
    }
    return (book.parents ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      frames: p.frames.length,
      numbers: p.pageNumbers,
      columns: p.layoutGrid?.columns,
    }))
  })

const modeSide = (page: Page, name: 'Arrange' | 'Design') =>
  page.locator('.pk-mode').getByRole('radio', { name, exact: true })
const tagOf = (page: Page, pages: string) =>
  page.locator(`.pk-fp-grid .pk-mtag[aria-label^="Master of pages ${pages}:"]`)
const band = (page: Page) => page.locator('.pk-band')
const done = (page: Page) => band(page).getByRole('button', { name: 'Done' })
const bar = (page: Page) => page.locator('.pk-spreadbar')
const inspector = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const field = (page: Page, name: string) =>
  inspector(page).getByRole('textbox', { name, exact: true })
const sameSwitch = (page: Page) =>
  inspector(page).getByRole('switch', { name: 'Same on all sides' })
/** A switch is pressed by its label (its input is the label's hidden part). */
const switchLabel = (page: Page, name: string) =>
  inspector(page).locator('label.pk-switch').filter({ hasText: name })
const numbersSwitch = (page: Page) =>
  inspector(page).getByRole('switch', { name: 'Show on this master' })
const chips = (page: Page) => page.locator('.po-master-chip')
const folios = (page: Page) =>
  page.locator('.spread-view:not(.spread-view--thumb) .spread-view-folio')

/** The book in Design on the whole book, with master B `Chapter` beside its default A. */
async function openBook(page: Page) {
  await openProduct(page, SIZE)
  await expect.poll(async () => (await readParents(page)).length).toBe(1)
  await dispatch(page, {
    type: 'addParent',
    id: 'master-b',
    name: 'Chapter',
    letter: true,
  })
  await modeSide(page, 'Design').click()
  await expect(modeSide(page, 'Design')).toBeChecked()
  await expect(page.locator('.pk-mrow')).toBeVisible()
}

/** Master A opened by the tag of pages 6–7. */
async function openMasterA(page: Page) {
  await openBook(page)
  await tagOf(page, '6–7').click()
  await page.getByRole('menuitem', { name: 'Edit master A' }).click()
  await expect(band(page)).toContainText('Editing master A')
}

/** The band's, the bar's and the panel's parts, each with its words and its box. */
function partsOf(page: Page) {
  return page.locator('body').evaluate((body) => {
    const sel = [
      '.pk-band',
      '.pk-band b',
      '.pk-band-done',
      '.pk-spreadbar',
      '.pk-pager',
      '.pk-spreadbar .pk-tool',
      '.pk-spreadbar .pk-view',
      '.pk-spreadbar .pk-zoom',
      '.pk-frame-insp',
      '.pk-insp-h',
      '.pk-insp-title',
      '.pk-sec',
      '.pk-sec h3',
      '.pk-sec .pk-fld',
      '.pk-sec .pk-switch',
      '.pk-mi-note',
      '.pk-insp-links',
    ].join(', ')
    return [...body.querySelectorAll(sel)].map((el) => {
      const r = el.getBoundingClientRect()
      const words =
        el.matches(
          '.pk-band, .pk-spreadbar, .pk-frame-insp, .pk-insp-h, .pk-sec',
        ) || el.matches('.pk-zoom')
          ? ''
          : el.textContent.trim()
      return {
        what: `${el.classList.item(0) ?? el.tagName} ${words}`,
        box: { x: r.x, y: r.y, width: r.width, height: r.height },
      }
    })
  })
}

function need<T>(v: T | null | undefined): T {
  if (v === null || v === undefined) throw new Error('missing')
  return v
}

function expectNear(got: Rect, want: Rect, what: string) {
  for (const k of ['x', 'y', 'width', 'height'] as const) {
    expect(
      Math.abs(got[k] - want[k]),
      `${what} ${k}: ${String(got[k])} vs ${String(want[k])}`,
    ).toBeLessThanOrEqual(0.5)
  }
}

/** Some pixel of the box is darker than `below` on every channel. */
async function inked(box: Locator, below = 90) {
  const b = await box.boundingBox()
  if (b === null) throw new Error('not visible')
  const points = Array.from({ length: 48 }, (_, i) => ({
    x: ((i % 8) + 0.5) * (b.width / 8),
    y: (Math.floor(i / 8) + 0.5) * (b.height / 6),
  }))
  const rgba = await pixelsAt(box, points)
  return rgba.some((c) => c.slice(0, 3).every((v) => v < below))
}

/** The folios the spread view of pages 6–7 prints (Done first when on the master): words, alignment, box. */
async function foliosOn67(page: Page) {
  if ((await band(page).count()) > 0) await done(page).click()
  await openSpread(page, SIX_SEVEN)
  await expect(folios(page)).toHaveCount(2)
  await page.evaluate(() => document.fonts.ready)
  const got = await folios(page).evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect()
      return {
        text: el.textContent.trim(),
        align: el.getAttribute('data-align') ?? '',
        box: { x: r.x, y: r.y, width: r.width, height: r.height },
      }
    }),
  )
  expect(got.map((f) => f.text)).toEqual(['6', '7'])
  return got
}

/** Master A opened from the Spread panel of the open spread. */
async function editMasterFromSpread(page: Page) {
  await inspector(page).getByRole('button', { name: 'Edit master' }).click()
  await expect(band(page)).toContainText('Editing master A')
}

/** A glyph is painted in `box` (page px) of the open spread: every 1 px, some pixel 60 darker than the box's lightest
   (a folio is a 3.1 mm caption, ~5 px at this zoom: its anti-aliased ink stays light). */
async function inkIn(page: Page, box: Rect) {
  const spread = page.locator('.spread-view:not(.spread-view--thumb)').first()
  const s = need(await spread.boundingBox())
  const points: { x: number; y: number }[] = []
  for (let y = Math.ceil(box.y); y < box.y + box.height; y++)
    for (let x = Math.ceil(box.x); x < box.x + box.width; x++)
      points.push({ x: x - s.x, y: y - s.y })
  const tone = (await pixelsAt(spread, points)).map((c) =>
    Math.max(...c.slice(0, 3)),
  )
  return Math.max(...tone) - Math.min(...tone) >= 60
}

test.describe('the master’s page (rd-prod-w4 P32a) at 1440 × 900', () => {
  test('E1 "Master A": band 40 high in ink, the bar’s parts in order, the panel’s sections, rects of the kit', async ({
    page,
  }) => {
    await page.goto(
      `/uikit/#/full/parent-spreads?scenario=${encodeURIComponent('Master A')}&still=1`,
    )
    await expect(band(page)).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const kit = await partsOf(page)

    await openMasterA(page)
    // the kit's sample shows its page numbers: the test book's master A takes them too
    await switchLabel(page, 'Show on this master').click()
    await expect(chips(page)).toHaveCount(2)
    await page.mouse.move(2, 450)
    await page.evaluate(() => document.fonts.ready)
    const got = await partsOf(page)
    expect(got.map((p) => p.what)).toEqual(
      kit.map((p) => p.what.replace(/Default/, 'Untitled')),
    )
    got.forEach((p, i) => {
      const want = kit[i]
      if (want !== undefined) expectNear(p.box, want.box, p.what)
    })

    // the words: the band's, the panel's header and the test book's grid
    await expect(band(page)).toHaveText(
      /^Editing master AChanges appear on \d+ spreadsDone$/,
    )
    await expect(inspector(page).locator('.pk-insp-sub')).toHaveText(
      /^Untitled, used on \d+ spreads$/,
    )
    await expect(field(page, 'Name')).toHaveValue('Untitled')
    await expect(field(page, 'Columns')).toHaveValue('2')
    await expect(field(page, 'Top')).toHaveValue('15')
    await expect(sameSwitch(page)).toBeChecked()
    await expect(
      inspector(page).getByRole('link', { name: 'Change in Book settings' }),
    ).toHaveAttribute('aria-disabled', 'true')
    // the bar: pager, Select, Frame off, Text, the four views, the zoom
    await expect(bar(page).locator('.pk-pager')).toHaveText('Master A')
    await expect(
      bar(page).getByRole('radio', { name: 'Frame' }),
    ).toHaveAttribute('aria-disabled', 'true')
    await expect(page.locator('.pk-frame-tray')).toBeHidden()

    // paint: the band is ink with paper words on it; the bar and the chips are seen over the paper
    const [ground] = await pixelsAt(band(page), [{ x: 600, y: 4 }])
    expect(Math.max(...(ground ?? [255]).slice(0, 3))).toBeLessThan(40)
    expect(await inked(done(page))).toBe(true)
    // the picked tool is an ink chip on the bar
    expect(
      await inked(bar(page).getByRole('radio', { name: 'Select' }), 40),
    ).toBe(true)
    for (const chip of await chips(page).all()) {
      expect(await inked(chip)).toBe(true)
    }
    // the master's own grid is painted under the paper (2 columns on each page)
    await expect(page.locator('.pk-grid-under .pk-grid-col')).toHaveCount(4)
  })

  test('E1 "Master B": the pager on the last master, its band and panel', async ({
    page,
  }) => {
    await openMasterA(page)
    await bar(page).getByRole('button', { name: /next/i }).click()
    await expect(band(page)).toContainText('Editing master B')
    await expect(band(page)).toContainText('No spread uses it yet')
    await expect(bar(page).locator('.pk-pager')).toHaveText('Master B')
    await expect(inspector(page).locator('.pk-insp-title')).toHaveText(
      'Master B',
    )
    await expect(field(page, 'Name')).toHaveValue('Chapter')
    await expect(
      bar(page).getByRole('button', { name: /next/i }),
    ).toBeDisabled()
  })

  test('E2 "Page numbers switched off": the chips go on the master and the numbers on its spreads; on again at the book’s place', async ({
    page,
  }) => {
    await openMasterA(page)
    await expect(numbersSwitch(page)).not.toBeChecked()
    await switchLabel(page, 'Show on this master').click()
    await expect(numbersSwitch(page)).toBeChecked()
    await expect(chips(page)).toHaveCount(2)
    const on = (await readParents(page))[0]
    expect(on?.numbers?.map((n) => n.align)).toEqual(['left', 'right'])
    await expect(inspector(page).locator('.pk-mi-note')).toHaveText(
      'In the outer corners, as 1, 2, 3',
    )

    // the spread of pages 6–7 takes master A: its folios 6 and 7 are painted in the outer corners
    const outer = await foliosOn67(page)
    expect(outer.map((f) => f.align)).toEqual(['left', 'right'])
    for (const f of outer) expect(await inkIn(page, f.box)).toBe(true)

    await editMasterFromSpread(page)
    await switchLabel(page, 'Show on this master').click()
    await expect(chips(page)).toHaveCount(0)
    expect((await readParents(page))[0]?.numbers ?? []).toEqual([])
    await expect(inspector(page).locator('.pk-mi-note')).toHaveText(
      'Its spreads print no page numbers',
    )
    await expect(
      inspector(page).getByRole('link', { name: 'Change in Book settings' }),
    ).toHaveCount(0)

    // off: the spread of pages 6–7 prints no folios; where they stood is bare paper
    await done(page).click()
    await expect(inspector(page).locator('h2')).toHaveText('Spread')
    await expect(folios(page)).toHaveCount(0)
    for (const f of outer) expect(await inkIn(page, f.box)).toBe(false)

    // the book's place is inner now: on again, the master's numbers stand there
    await dispatch(page, { type: 'setBookPageNumbers', position: 'inner' })
    await editMasterFromSpread(page)
    await switchLabel(page, 'Show on this master').click()
    await expect(chips(page)).toHaveCount(2)
    expect((await readParents(page))[0]?.numbers?.map((n) => n.align)).toEqual([
      'right',
      'left',
    ])
    const inner = await foliosOn67(page)
    expect(inner.map((f) => f.align)).toEqual(['right', 'left'])
    for (const f of inner) expect(await inkIn(page, f.box)).toBe(true)
    // inner: each folio by the gutter, not where the outer ones stood
    const [left, right] = [need(inner[0]), need(inner[1])]
    const [outerLeft, outerRight] = [need(outer[0]), need(outer[1])]
    expect(left.box.x).toBeGreaterThan(outerLeft.box.x + outerLeft.box.width)
    expect(right.box.x + right.box.width).toBeLessThan(outerRight.box.x)
  })

  test('E3 "Frame tool under the pointer": its tooltip says why; F and a drag draw nothing', async ({
    page,
  }) => {
    await openMasterA(page)
    const frameTool = bar(page).getByRole('radio', { name: 'Frame' })
    await frameTool.hover()
    await expect(page.getByRole('tooltip')).toHaveText(
      'Photo frames come from layouts',
    )
    // off (`aria-disabled`): a press on it picks nothing
    await frameTool.focus()
    await page.keyboard.press('Space')
    await expect(bar(page).getByRole('radio', { name: 'Select' })).toBeChecked()
    // the table has the keyboard: F picks nothing either
    await page.locator('.pk-table').click({ position: { x: 20, y: 300 } })
    await page.keyboard.press('f')
    await expect(bar(page).getByRole('radio', { name: 'Select' })).toBeChecked()

    const before = await readParents(page)
    const paper = need(
      await page.locator('.pk-table .po-table-spread').boundingBox(),
    )
    await page.mouse.move(paper.x + 200, paper.y + 200)
    await page.keyboard.down('f')
    await page.mouse.down()
    await page.mouse.move(paper.x + 320, paper.y + 300, { steps: 6 })
    await page.mouse.up()
    await page.keyboard.up('f')
    await expect(bar(page).getByRole('radio', { name: 'Select' })).toBeChecked()
    await expect(frameTool).not.toBeChecked()
    expect(await readParents(page)).toEqual(before)
  })

  test('E4 "New master": C Untitled, its name picked in the Name field; typing renames it and the row follows', async ({
    page,
  }) => {
    await openBook(page)
    await page.getByRole('button', { name: 'New master' }).click()
    await expect(band(page)).toContainText('Editing master C')
    await expect(band(page)).toContainText('No spread uses it yet')
    const name = field(page, 'Name')
    await expect(name).toBeFocused()
    await expect(name).toHaveValue('Untitled')
    expect(
      await name.evaluate((el) => {
        const input = el as HTMLInputElement
        return [input.selectionStart, input.selectionEnd]
      }),
    ).toEqual([0, 'Untitled'.length])

    await page.keyboard.type('Openers')
    await page.keyboard.press('Enter')
    await expect(inspector(page).locator('.pk-insp-sub')).toHaveText(
      'Openers, not used yet',
    )
    expect((await readParents(page))[2]?.name).toBe('Openers')
    await done(page).click()
    const cellC = page.locator('.pk-mcell[data-letter="C"]')
    await expect(cellC).toHaveAttribute(
      'aria-label',
      'Master C, Openers, not used yet',
    )
    await expect(cellC).toBeFocused()
  })

  test('M330 "New master" starts with page numbers on, in the outer corners; one Ctrl Z takes the master away', async ({
    page,
  }) => {
    await openBook(page)
    await page.getByRole('button', { name: 'New master' }).click()
    await expect(band(page)).toContainText('Editing master C')
    await expect(numbersSwitch(page)).toBeChecked()
    await expect(inspector(page).locator('.pk-mi-note')).toHaveText(
      'In the outer corners, as 1, 2, 3',
    )
    await expect(chips(page)).toHaveCount(2)
    const made = (await readParents(page))[2]
    expect(made?.numbers?.map((n) => n.align)).toEqual(['left', 'right'])
    await done(page).click()
    await expect(page.locator('.pk-mcell[data-letter="C"]')).toBeFocused()
    await page.keyboard.press('Control+z')
    await expect.poll(async () => (await readParents(page)).length).toBe(2)
    await expect(page.locator('.pk-mcell[data-letter="C"]')).toHaveCount(0)
  })

  test('E5 a grid number typed on master A moves the columns on the master and on a spread that takes it; one step, one Ctrl Z', async ({
    page,
  }) => {
    await openMasterA(page)
    const cols = field(page, 'Columns')
    await cols.fill('5')
    await cols.press('Enter')
    await expect(page.locator('.pk-grid-under .pk-grid-col')).toHaveCount(10)
    expect((await readParents(page))[0]?.columns).toBe(5)
    // out of range: the field's wrong state, nothing stored
    await cols.fill('40')
    await cols.press('Enter')
    expect((await readParents(page))[0]?.columns).toBe(5)
    await cols.fill('5')
    await cols.press('Tab')

    // Same on all sides: Top goes to all four margins, one step
    await field(page, 'Top').fill('20')
    await field(page, 'Top').press('Enter')
    await expect(field(page, 'Outside')).toHaveValue('20')

    // the spread of pages 6–7 takes master A: its grid has five columns too
    await done(page).click()
    await openSpread(page, SIX_SEVEN)
    await expect(inspector(page).locator('h2')).toHaveText('Spread')
    await expect(field(page, 'Columns')).toHaveValue('5')
    await expect(page.locator('.pk-grid-under .pk-grid-col')).toHaveCount(10)

    // two steps (columns, margins): one Ctrl Z each
    await page.locator('body').click({ position: { x: 600, y: 30 } })
    await page.keyboard.press('ControlOrMeta+z')
    await expect(field(page, 'Top')).toHaveValue('15')
    await expect(field(page, 'Columns')).toHaveValue('5')
    await page.keyboard.press('ControlOrMeta+z')
    await expect(field(page, 'Columns')).toHaveValue('2')
    expect((await readParents(page))[0]?.columns).toBeUndefined()
  })

  test('E8 the pager steps A → B and back; Done goes back to the tag’s cell, the Spread panel’s spread; Esc and Arrange leave', async ({
    page,
  }) => {
    await openMasterA(page)
    const next = bar(page).getByRole('button', { name: /next/i })
    const previous = bar(page).getByRole('button', { name: /previous/i })
    await expect(previous).toBeDisabled()
    await next.click()
    await expect(band(page)).toContainText('Editing master B')
    await previous.click()
    await expect(band(page)).toContainText('Editing master A')

    // Done: the whole book, the focus on the tag that opened it
    await done(page).click()
    await expect(band(page)).toHaveCount(0)
    await expect(page.locator('.pk-mrow')).toBeVisible()
    await expect(tagOf(page, '6–7')).toBeFocused()

    // Esc: the same way back
    await tagOf(page, '6–7').click()
    await page.getByRole('menuitem', { name: 'Edit master A' }).click()
    await expect(band(page)).toBeVisible()
    await page.locator('.pk-table').click({ position: { x: 20, y: 300 } })
    await page.keyboard.press('Escape')
    await expect(band(page)).toHaveCount(0)
    await expect(tagOf(page, '6–7')).toBeFocused()

    // opened from the Spread panel: Done goes back to that spread
    await modeSide(page, 'Arrange').click()
    await openSpread(page, SIX_SEVEN)
    await modeSide(page, 'Design').click()
    await expect(inspector(page).locator('h2')).toHaveText('Spread')
    await inspector(page).getByRole('button', { name: 'Edit master' }).click()
    await expect(band(page)).toContainText('Editing master A')
    await done(page).click()
    await expect(inspector(page).locator('h2')).toHaveText('Spread')
    await expect(page.locator('.pk-insp-sub').first()).toContainText('6–7')

    // Arrange leaves the master for that spread, in Arrange
    await inspector(page).getByRole('button', { name: 'Edit master' }).click()
    await expect(band(page)).toBeVisible()
    await modeSide(page, 'Arrange').click()
    await expect(band(page)).toHaveCount(0)
    await expect(modeSide(page, 'Arrange')).toBeChecked()
    await expect(page.locator('.pk-fp-grid')).toHaveCount(0)
  })

  test('M317 the top bar on a master’s page reads `Whole book` (kit 110 wide) and its press stays in the book', async ({
    page,
  }) => {
    await openMasterA(page)
    const topbar = page.locator('header.pk-topbar')
    await expect(topbar.getByRole('button', { name: 'Books' })).toHaveCount(0)
    const back = topbar.getByRole('button', { name: 'Whole book' })
    await expect(back).toBeVisible()
    const box = await back.boundingBox()
    expect(box?.width ?? 0).toBeGreaterThan(108)
    expect(box?.width ?? 0).toBeLessThan(112)
    // painted: the button is what stands at its own middle
    const onTop = await back.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const hit = document.elementFromPoint(
        r.x + r.width / 2,
        r.y + r.height / 2,
      )
      return hit !== null && el.contains(hit)
    })
    expect(onTop).toBe(true)

    // the press leaves the master for the whole book, not for the library
    await back.click()
    await expect(band(page)).toHaveCount(0)
    await expect(page.locator('.pk-mrow')).toBeVisible()
    await expect(page.locator('.pk-fp-grid')).toBeVisible()
    await expect(topbar.getByRole('button', { name: 'Books' })).toBeVisible()
  })
})
