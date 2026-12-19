import { PDFDocument, type PDFPage } from '@cantoo/pdf-lib'
import type { Locator, Page } from '@playwright/test'
import { pageContent, pageLines } from '../src/core/pdf/pdfText.test-helpers'
import { expect, test } from './fixtures/coverage'
import { dispatch, openProduct, openSpread } from './fixtures/polkaBookSettings'
import { gatePdfWorker, readExportBytes } from './fixtures/printJob'

/* A master's items on a spread in Design (Designer Spec rd-prod-w4 §8 P33a, Musts I1, I2, I3, I6, I8, I9; kit
   `#/full/master-items`): kit `MasterItem` at the engine's boxes of master A's text and page numbers, its menu,
   Override, Hide with Undo, a changed item, Ctrl Shift press. The book is the test library's, 20 pages: pages 6–7
   are its fourth spread. Master A carries a Cyrillic text on the right page and page numbers outside (no op makes a
   master's text live yet, so the text is a `Text`, not a running head). */

test.use({ viewport: { width: 1440, height: 900 } })

const SIZE = { widthMm: 280, heightMm: 210, pages: 20 }
const SIX_SEVEN = 3
const LIBRARY = 'photobooks-e2e-library'
const HEAD = { x: 330, y: 14, width: 90, height: 9 }
const WORDS = 'Свет и тени'

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

interface SpreadView {
  id: string
  hidden: string[]
  own: string[]
  copies: { id: string; overridesId: string; rect: Rect }[]
}

const spreadOf = (page: Page, index: number): Promise<SpreadView> =>
  page.evaluate((i) => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => { book: unknown }
    }
    const book = api.getBookStoreSnapshot().book as {
      spreads: {
        id: string
        frames: { id: string }[]
        parentOverrides?: {
          hiddenIds?: string[]
          frames?: { id: string; overridesId: string; rect: Rect }[]
        }
      }[]
    }
    const s = book.spreads[i]
    if (s === undefined) throw new Error('no spread')
    return {
      id: s.id,
      hidden: s.parentOverrides?.hiddenIds ?? [],
      own: s.frames.map((f) => f.id),
      copies: (s.parentOverrides?.frames ?? []).map((f) => ({
        id: f.id,
        overridesId: f.overridesId,
        rect: f.rect,
      })),
    }
  }, index)

const parentId = (page: Page) =>
  page.evaluate(() => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => {
        book: { parents?: { id: string }[]; defaultParentId?: string }
      }
    }
    const { book } = api.getBookStoreSnapshot()
    return book.defaultParentId ?? book.parents?.[0]?.id ?? ''
  })

const modeSide = (page: Page, name: 'Arrange' | 'Design') =>
  page.locator('.pk-mode').getByRole('radio', { name, exact: true })
const items = (page: Page) => page.locator('.po-master-items .pk-master-item')
const item = (page: Page, id: string) =>
  page.locator(`.po-master-items .pk-master-item[data-item="${id}"]`)
const status = (page: Page) => page.locator('.pk-table-status')
const toast = (page: Page) => page.locator('.pk-toast')
const menu = (page: Page) => page.locator('[data-item-menu]')
const inspector = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })

/** Master A's text and page numbers; pages 6–7 open in Design, the pointer away. */
async function openItems(page: Page): Promise<string> {
  await openProduct(page, SIZE)
  const parent = await parentId(page)
  expect(parent).not.toBe('')
  await dispatch(page, {
    type: 'addTextFrame',
    spreadId: parent,
    rect: HEAD,
    id: 'head',
  })
  await dispatch(page, {
    type: 'editText',
    spreadId: parent,
    frameId: 'head',
    text: WORDS,
  })
  await dispatch(page, {
    type: 'setParentPageNumbers',
    parentId: parent,
    position: 'outer',
  })
  // the spread's own photo frames go: nothing of its own lies over the master's items
  const spread = await spreadOf(page, SIX_SEVEN)
  await dispatch(page, {
    type: 'removeFrames',
    spreadId: spread.id,
    frameIds: spread.own,
  })
  await openSpread(page, SIX_SEVEN)
  await modeSide(page, 'Design').click()
  await expect(modeSide(page, 'Design')).toBeChecked()
  await page.mouse.move(2, 450)
  await expect(items(page)).toHaveCount(3)
  return parent
}

function need<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('missing')
  return value
}

/** The element's middle, client px. */
async function middle(loc: Locator): Promise<[number, number]> {
  const r = await loc.boundingBox()
  if (r === null) throw new Error('not drawn')
  return [r.x + r.width / 2, r.y + r.height / 2]
}

/** The engine's painted box of a frame or a folio, client px. */
const engineBox = (page: Page, selector: string) =>
  page.locator(`.po-paper ${selector}`).first().boundingBox()

function expectNear(got: Rect | null, want: Rect | null, what: string) {
  if (got === null || want === null) throw new Error(`${what}: not drawn`)
  for (const k of ['x', 'y', 'width', 'height'] as const) {
    expect(
      Math.abs(got[k] - want[k]),
      `${what} ${k}: ${String(got[k])} vs ${String(want[k])}`,
    ).toBeLessThanOrEqual(0.5)
  }
}

/** A pseudo-element's computed property. */
const pseudo = (loc: Locator, which: '::before' | '::after', prop: string) =>
  loc.evaluate((el, [w, p]) => getComputedStyle(el, w).getPropertyValue(p), [
    which,
    prop,
  ] as const)

test.describe('a master’s items on a spread (P33a)', () => {
  test('I1: at rest the dashed line and the letter; under the pointer the ink line; a click says and picks nothing; the menu; Hide with Undo', async ({
    page,
  }) => {
    await openItems(page)
    const head = item(page, 'head')
    // at rest: the dashed line and the tag `A`, 11.1 px beside the item (the right page's: on its left)
    await expect(head.locator('.pk-master-tag')).toHaveText('A')
    expect(await pseudo(head, '::after', 'outline-style')).toBe('dashed')
    const tagGap = await head.evaluate((el) => {
      const tag = el.querySelector('.pk-master-tag')
      if (!tag) throw new Error('no tag')
      return el.getBoundingClientRect().left - tag.getBoundingClientRect().right
    })
    expect(Math.abs(tagGap - 11.1)).toBeLessThanOrEqual(0.5)
    expect(await pseudo(head, '::before', 'content')).toBe('none')
    // under the pointer with Select: the 1 px ink line
    await page.mouse.move(...(await middle(head)))
    await expect
      .poll(() => pseudo(head, '::before', 'box-shadow'))
      .toMatch(/0px 0px 0px 1px/)
    // a click says where it comes from and picks nothing
    await page.mouse.click(...(await middle(head)))
    await expect(status(page)).toHaveText(
      'Right-click to change this on the spread. It comes from master A',
    )
    await expect(status(page).locator('b')).toHaveText('master A')
    await expect(page.locator('.pk-design-frame[data-selected]')).toHaveCount(0)
    // a right click: the master's item menu, two rows, 68 tall
    await page.mouse.click(...(await middle(head)), { button: 'right' })
    await expect(menu(page)).toHaveAttribute('data-item-menu', 'master')
    await expect(menu(page).getByRole('menuitem')).toHaveText([
      'Override on this spread',
      'Hide on this spread',
    ])
    expect((await menu(page).boundingBox())?.height).toBeCloseTo(68, 0)
    await page.keyboard.press('Escape')
    await expect(menu(page)).toHaveCount(0)
    // Hide on a page number: gone, the toast with Undo; Undo brings it back
    const pn = items(page).and(page.locator('[data-kind="number"]')).first()
    const pnId = (await pn.getAttribute('data-item')) ?? ''
    await page.mouse.click(...(await middle(pn)), { button: 'right' })
    await menu(page)
      .getByRole('menuitem', { name: 'Hide on this spread' })
      .click()
    await expect(item(page, pnId)).toHaveCount(0)
    await expect(toast(page)).toContainText('Page number hidden on pages 6–7')
    expect((await spreadOf(page, SIX_SEVEN)).hidden).toEqual([pnId])
    await toast(page).getByRole('button', { name: 'Undo' }).click()
    await expect(item(page, pnId)).toHaveCount(1)
    expect((await spreadOf(page, SIX_SEVEN)).hidden).toEqual([])
  })

  test('I2: Override makes the spread’s copy, picked and tagged; its menu; Del does nothing; Reset to master; the panel header', async ({
    page,
  }) => {
    await openItems(page)
    const head = item(page, 'head')
    await page.mouse.click(...(await middle(head)), { button: 'right' })
    await menu(page)
      .getByRole('menuitem', { name: 'Override on this spread' })
      .click()
    await expect
      .poll(async () => (await spreadOf(page, SIX_SEVEN)).copies.length)
      .toBe(1)
    const copy = need((await spreadOf(page, SIX_SEVEN)).copies[0])
    expect(copy.overridesId).toBe('head')
    expect(copy.rect).toEqual(HEAD)
    await expect(status(page)).toHaveText(
      'This text is the spread’s own now. Master A no longer changes it',
    )
    // Changed on this spread: the copy picked, the tag spelled out 19.1 px beside, the 2 px line over the dashes
    const changed = item(page, copy.id)
    await expect(changed).toHaveAttribute('data-picked', '')
    await expect(changed.locator('.pk-master-tag')).toHaveText(
      'changed from master A',
    )
    await expect(page.locator(`[data-sel-item="${copy.id}"]`)).toHaveCount(1)
    // its panel: the header names the page and the master
    await expect(inspector(page)).toContainText('Page 7, changed from master A')
    // Del says nothing and deletes nothing
    await page.keyboard.press('Delete')
    await expect(toast(page)).toHaveCount(0)
    expect((await spreadOf(page, SIX_SEVEN)).copies).toHaveLength(1)
    // Changed item's menu: three rows and a rule, 107 tall; by Shift F10 as by a right click
    await page.keyboard.press('Shift+F10')
    await expect(menu(page)).toHaveAttribute('data-item-menu', 'changed')
    await expect(menu(page).getByRole('menuitem')).toHaveText([
      /^Edit text/,
      'Reset to master',
      'Hide on this spread',
    ])
    expect((await menu(page).boundingBox())?.height).toBeCloseTo(107, 0)
    await page.keyboard.press('Escape')
    // Changed item at rest: let go, it looks as any master's item (the letter, the dashes)
    await page.mouse.click(2, 450)
    await expect(changed).not.toHaveAttribute('data-picked', '')
    await expect(changed.locator('.pk-master-tag')).toHaveText('A')
    expect(await pseudo(changed, '::after', 'outline-style')).toBe('dashed')
    // Reset to master: the copy goes, the master's item is back
    await page.mouse.click(...(await middle(changed)), { button: 'right' })
    await menu(page).getByRole('menuitem', { name: 'Reset to master' }).click()
    await expect(head).toHaveCount(1)
    expect((await spreadOf(page, SIX_SEVEN)).copies).toEqual([])
  })

  test("I3: the item's words are the engine's pixels, in the book's face; the kit's box lies on the engine's at Fit and zoomed in", async ({
    page,
  }) => {
    await openItems(page)
    const head = item(page, 'head')
    // the kit draws no words: the engine paints them, in Inter Variable (D9)
    await expect(head.locator('[data-words="off"]')).toHaveCSS(
      'visibility',
      'hidden',
    )
    // the master's text as the engine paints it (inherited items are inert: no id)
    const painted = page
      .locator('.po-paper .spread-view-parent-layer .spread-frame')
      .filter({ hasText: WORDS })
    await expect(painted).toHaveCount(1)
    expect(
      await painted.evaluate((el) => {
        const leaf = [...el.querySelectorAll('*')].find(
          (n) => n.childElementCount === 0 && n.textContent.includes('Свет'),
        )
        return getComputedStyle(leaf ?? el).fontFamily
      }),
    ).toMatch(/Inter Variable/)
    const check = async (what: string) => {
      expectNear(
        await head.boundingBox(),
        await painted.boundingBox(),
        `${what}: text`,
      )
      const folio = await engineBox(page, '.spread-view-folio')
      const pn = items(page).and(page.locator('[data-kind="number"]')).first()
      expectNear(await pn.boundingBox(), folio, `${what}: page number`)
    }
    await check('Fit')
    // zoomed in two of the camera's steps (160 %'s neighbourhood)
    const before = (await head.boundingBox())?.width ?? 0
    await page.keyboard.press('Control+=')
    await page.keyboard.press('Control+=')
    await expect
      .poll(async () => (await head.boundingBox())?.width ?? 0)
      .toBeGreaterThan(before * 1.3)
    await check('zoomed')
  })

  test('I9: Ctrl Shift through an own frame overrides and moves the copy in one gesture; two undo steps restore it', async ({
    page,
  }) => {
    await openItems(page)
    const spread = await spreadOf(page, SIX_SEVEN)
    // an own frame over the master's text
    await dispatch(page, {
      type: 'addTextFrame',
      spreadId: spread.id,
      rect: { x: 320, y: 8, width: 120, height: 24 },
      id: 'own',
    })
    await expect(
      page.locator('.pk-design-frame[data-frame="own"]'),
    ).toHaveCount(1)
    const [x, y] = await middle(item(page, 'head'))
    await page.keyboard.down('Control')
    await page.keyboard.down('Shift')
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 20, y + 10, { steps: 4 })
    await page.mouse.move(x + 40, y + 20, { steps: 4 })
    await page.mouse.up()
    await page.keyboard.up('Shift')
    await page.keyboard.up('Control')
    const moved = (await spreadOf(page, SIX_SEVEN)).copies
    expect(moved).toHaveLength(1)
    expect(moved[0]?.rect.x).toBeGreaterThan(HEAD.x)
    expect(moved[0]?.rect.y).toBeGreaterThan(HEAD.y)
    // the own frame stayed where it was and is not picked
    await expect(page.locator('.pk-design-frame[data-selected]')).toHaveCount(0)
    await page.keyboard.press('Control+z')
    await expect
      .poll(async () => (await spreadOf(page, SIX_SEVEN)).copies[0]?.rect)
      .toEqual(HEAD)
    await page.keyboard.press('Control+z')
    await expect
      .poll(async () => (await spreadOf(page, SIX_SEVEN)).copies)
      .toEqual([])
    await expect(item(page, 'head')).toHaveCount(1)
  })

  test('I9: Ctrl Shift reselects a copy covered by an own frame and moves it, one step of its own', async ({
    page,
  }) => {
    await openItems(page)
    const spread = await spreadOf(page, SIX_SEVEN)
    const head = item(page, 'head')
    await page.mouse.click(...(await middle(head)), { button: 'right' })
    await menu(page)
      .getByRole('menuitem', { name: 'Override on this spread' })
      .click()
    const copy = need((await spreadOf(page, SIX_SEVEN)).copies[0])
    await dispatch(page, {
      type: 'addTextFrame',
      spreadId: spread.id,
      rect: { x: 320, y: 8, width: 120, height: 24 },
      id: 'own',
    })
    const own = page.locator('.pk-design-frame[data-frame="own"]')
    // a plain click there takes the own frame, the copy lets go
    await page.mouse.click(...(await middle(item(page, copy.id))))
    await expect(own).toHaveAttribute('data-selected', '')
    await expect(item(page, copy.id)).not.toHaveAttribute('data-picked', '')
    // Ctrl Shift: the copy under it, picked and moved
    const [x, y] = await middle(item(page, copy.id))
    await page.keyboard.down('Control')
    await page.keyboard.down('Shift')
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 30, y + 30, { steps: 6 })
    await page.mouse.up()
    await page.keyboard.up('Shift')
    await page.keyboard.up('Control')
    await expect(item(page, copy.id)).toHaveAttribute('data-picked', '')
    await expect(own).not.toHaveAttribute('data-selected', '')
    const moved = need((await spreadOf(page, SIX_SEVEN)).copies[0])
    expect(moved.rect.x).toBeGreaterThan(HEAD.x)
    await page.keyboard.press('Control+z')
    await expect
      .poll(async () => (await spreadOf(page, SIX_SEVEN)).copies[0]?.rect)
      .toEqual(HEAD)
  })

  test('M327: a click on a changed item shows its own panel, Text 267 with both ways back, Frame 185 (kit master-items "Changed on this spread")', async ({
    page,
  }) => {
    await openItems(page)
    await page.mouse.click(...(await middle(item(page, 'head'))), {
      button: 'right',
    })
    await menu(page)
      .getByRole('menuitem', { name: 'Override on this spread' })
      .click()
    await expect
      .poll(async () => (await spreadOf(page, SIX_SEVEN)).copies.length)
      .toBe(1)
    const copy = need((await spreadOf(page, SIX_SEVEN)).copies[0])
    // let go, then a click on the copy picks it
    await page.mouse.click(2, 450)
    await expect(inspector(page).locator('.pk-insp-title')).toHaveText('Spread')
    const changed = item(page, copy.id)
    await page.mouse.click(...(await middle(changed)))
    await expect(changed).toHaveAttribute('data-picked', '')
    const panel = inspector(page)
    await expect(panel.locator('.pk-insp-title')).toHaveText('Text')
    await expect(panel.locator('.pk-insp-sub')).toHaveText(
      'Page 7, changed from master A',
    )
    const sections = panel.locator('.pk-insp-body .pk-sec')
    await expect(sections.locator('h3')).toHaveText(['Text', 'Frame'])
    const links = sections.first().locator('[data-changed-links] .pk-link')
    await expect(links).toHaveText(['Reset to master', 'Hide on this spread'])
    // the kit's step at 1440 × 900: Text 267, Frame 185 tall, 300 wide (±1 px)
    const sizes = await sections.evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect()
        return { w: r.width, h: r.height }
      }),
    )
    for (const [i, h] of [267, 185].entries()) {
      expect(
        Math.abs((sizes[i]?.h ?? 0) - h),
        `section ${String(i)}`,
      ).toBeLessThanOrEqual(1)
      expect(Math.abs((sizes[i]?.w ?? 0) - 300)).toBeLessThanOrEqual(1)
    }
    // the two links paint: each one's middle is the link itself, nothing over it
    for (const link of await links.all()) {
      const [x, y] = await middle(link)
      expect(
        await page.evaluate(
          ({ px, py }) =>
            document.elementFromPoint(px, py)?.closest('.pk-link')?.textContent,
          { px: x, py: y },
        ),
      ).toBe(await link.textContent())
    }
    // Hide on this spread: the copy goes, the item is hidden there, one step (Ctrl Z brings the copy back)
    await links.nth(1).click()
    await expect(changed).toHaveCount(0)
    expect((await spreadOf(page, SIX_SEVEN)).hidden).toEqual(['head'])
    await expect(panel.locator('.pk-insp-title')).toHaveText('Spread')
    await page.keyboard.press('Control+z')
    await expect(changed).toHaveCount(1)
    expect((await spreadOf(page, SIX_SEVEN)).hidden).toEqual([])
  })

  test('M337: the copy takes on-page typing by double click, Enter and Edit text; typed words drawn, one Undo each, the master unchanged', async ({
    page,
  }) => {
    const parent = await openItems(page)
    await page.mouse.click(...(await middle(item(page, 'head'))), {
      button: 'right',
    })
    await menu(page)
      .getByRole('menuitem', { name: 'Override on this spread' })
      .click()
    await expect
      .poll(async () => (await spreadOf(page, SIX_SEVEN)).copies.length)
      .toBe(1)
    const copy = need((await spreadOf(page, SIX_SEVEN)).copies[0])
    const changed = item(page, copy.id)
    const field = page.locator('textarea.pk-typing-field')
    const caret = page.locator('.pk-text-caret[data-over]')
    const drawn = page.locator(
      `.po-paper .spread-frame[data-frame-id="${copy.id}"] .spread-frame-text`,
    )
    const panelText = inspector(page)
      .locator('.pk-insp-body .pk-sec')
      .first()
      .getByRole('textbox')
      .first()
    const textOf = (spreadId: string, frameId: string) =>
      page.evaluate(
        ([s, f]) => {
          const api = window.__photobooksProject as unknown as {
            getBookStoreSnapshot: () => { book: unknown }
          }
          const book = api.getBookStoreSnapshot().book as {
            spreads: {
              id: string
              parentOverrides?: { frames?: FrameText[] }
            }[]
            parents?: { id: string; frames: FrameText[] }[]
          }
          interface FrameText {
            id: string
            content?: { text?: string }
          }
          const where = [
            ...book.spreads.map((x) => x.parentOverrides?.frames ?? []),
            ...(book.parents ?? [])
              .filter((x) => x.id === s)
              .map((x) => x.frames),
          ]
          return where.flat().find((x) => x.id === f)?.content?.text
        },
        [spreadId, frameId] as const,
      )
    const spreadId = (await spreadOf(page, SIX_SEVEN)).id
    const ways: [string, () => Promise<void>][] = [
      [
        'double click',
        async () => {
          await page.mouse.dblclick(...(await middle(changed)))
        },
      ],
      [
        'Enter',
        async () => {
          await page.mouse.click(...(await middle(changed)))
          await expect(changed).toHaveAttribute('data-picked', '')
          await page.keyboard.press('Enter')
        },
      ],
      [
        'Edit text',
        async () => {
          await page.mouse.click(...(await middle(changed)), {
            button: 'right',
          })
          await menu(page)
            .getByRole('menuitem', { name: /^Edit text/ })
            .click()
        },
      ],
    ]
    for (const [i, [way, start]] of ways.entries()) {
      // at rest: the master's words in the copy, nothing typed in
      await page.mouse.click(2, 450)
      await expect(field, way).toHaveCount(0)
      await expect(drawn, way).toHaveText(WORDS)
      const before = await drawn.screenshot()
      await start()
      await expect(field, way).toBeFocused()
      await expect(caret, way).toHaveCount(1)
      await expect(caret, way).toBeVisible()
      const typed = ` ${String(i + 7)}${String(i + 7)}`
      await page.keyboard.type(typed)
      await expect
        .poll(() => textOf(spreadId, copy.id), way)
        .toBe(WORDS + typed)
      // drawn on the page: the engine's words and their pixels change
      await expect(drawn, way).toHaveText(WORDS + typed)
      expect((await drawn.screenshot()).equals(before), way).toBe(false)
      await expect(panelText, way).toHaveText(WORDS + typed)
      expect(await textOf(parent, 'head'), way).toBe(WORDS)
      // out of typing, one Ctrl Z takes the whole stay back
      await page.keyboard.press('Escape')
      await expect(field, way).toHaveCount(0)
      await page.keyboard.press('Control+z')
      await expect.poll(() => textOf(spreadId, copy.id), way).toBe(WORDS)
      await expect(drawn, way).toHaveText(WORDS)
      expect(await textOf(parent, 'head'), way).toBe(WORDS)
      expect((await spreadOf(page, SIX_SEVEN)).copies, way).toHaveLength(1)
    }
  })

  test('I8: a hidden page number is gone in the PDF; a moved one prints at its new place', async ({
    page,
  }) => {
    test.setTimeout(240_000)
    await gatePdfWorker(page)
    const parent = await openItems(page)
    // page 6's number hidden by the menu
    const left = item(page, `${parent}-pn-l`)
    await page.mouse.click(...(await middle(left)), { button: 'right' })
    await menu(page)
      .getByRole('menuitem', { name: 'Hide on this spread' })
      .click()
    await expect(left).toHaveCount(0)
    // page 7's number changed and moved 30 px up-left in one Ctrl Shift gesture
    const [x, y] = await middle(item(page, `${parent}-pn-r`))
    await page.keyboard.down('Control')
    await page.keyboard.down('Shift')
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x - 30, y - 30, { steps: 6 })
    await page.mouse.up()
    await page.keyboard.up('Shift')
    await page.keyboard.up('Control')
    const copy = need((await spreadOf(page, SIX_SEVEN)).copies[0])
    expect(copy.overridesId).toBe(`${parent}-pn-r`)
    await expect
      .poll(async () => (await spreadOf(page, SIX_SEVEN)).copies[0]?.rect.y)
      .toBeLessThan(195)
    // page 9's number changed and left in place: the same text path to compare with
    await dispatch(page, {
      type: 'overrideParentFrame',
      spreadId: (await spreadOf(page, SIX_SEVEN + 1)).id,
      parentFrameId: `${parent}-pn-r`,
    })

    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as unknown as { __polkaFinish?: unknown }).__polkaFinish !==
            undefined,
        ),
      )
      .toBe(true)
    await page.evaluate(() => {
      const api = (
        window as unknown as {
          __polkaFinish?: {
            rows: (rows: readonly object[] | null | undefined) => void
            hosting: (summary: object | null | undefined) => void
          }
        }
      ).__polkaFinish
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
    const out = sheet.locator('.pk-out').nth(0)
    await out.getByRole('button', { name: 'Save PDF' }).click()
    const files = out.getByRole('list', { name: 'Files' }).locator('li')
    await expect(files).toHaveCount(2, { timeout: 120_000 })
    const [file] = await files.locator('code').allTextContents()
    const doc = await PDFDocument.load(
      await readExportBytes(page, LIBRARY, need(file)),
    )
    const pages = doc.getPages()
    const on = (n: number) => numberAt(doc, need(pages[n - 1]), String(n))
    // page 6 prints no number; page 7's copy stands away from page 9's unmoved copy (both print as texts)
    const printed = (n: number) =>
      pageLines(doc, need(pages[n - 1])).map((l) => l.trim())
    expect(printed(6)).not.toContain('6')
    expect(printed(8)).toContain('8')
    const seven = need(on(7) ?? undefined)
    const nine = need(on(9) ?? undefined)
    // the spread's mm, y down: moved up and left of where the folio stands
    expect(nine.y - seven.y).toBeGreaterThan(5)
    expect(nine.x - seven.x).toBeGreaterThan(5)
  })
})

/** Where the box of the line that reads `text` alone stands on a PDF page (the last move, `1 0 0 1 x y cm`, before
 *  its `BT`: the spread's mm), null when none. */
function numberAt(
  doc: PDFDocument,
  pdfPage: PDFPage,
  text: string,
): { x: number; y: number } | null {
  const content = pageContent(doc, pdfPage)
  const starts = [...content.matchAll(/\bBT\b/g)].map((m) => m.index)
  const at = pageLines(doc, pdfPage).findIndex((l) => l.trim() === text)
  const before = content.slice(0, starts[at] ?? 0)
  const moves = [...before.matchAll(/1 0 0 1 ([-\d.]+) ([-\d.]+) cm/g)]
  const last = moves.at(-1)
  return at < 0 || last === undefined
    ? null
    : { x: Number(last[1]), y: Number(last[2]) }
}
