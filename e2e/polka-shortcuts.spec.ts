import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Designer Spec rd-prod-w2 §12 P20 (polka-shortcuts), UI ref rd-frame 4.6 and the kit's `ShortcutsSheet`: the
// product shows the kit's sheet with the rows it has a key for. H1 the sheet's rect, type and groups equal the
// kit's for the rows kept (≤ 0.5 px at 1440 × 900, the sheet painted); H2 Esc and × close, the focus back on "…";
// H3 on a Mac the kit's `capsFor` signs.

const W = 1440
const H = 900
const SURFACE = [250, 251, 248]

test.use({ viewport: { width: W, height: H } })

/** The rows the product has a key for (`src/polka/shortcuts/rows.ts`), in the kit's order. */
const KEPT = [
  'Undo',
  'Redo',
  'Save now',
  'This list',
  'Close, or back to the whole book',
  'Fit the spread',
  'Zoom in, zoom out',
  'Zoom at the pointer',
  'Move the view',
  'Open the spread',
  'Previous, next spread',
  'Move the spread',
  'Cycle the layouts',
  'Remove the photo or the spread',
  'Pick several',
  'Let go of what is picked',
  'Select, Frame, Text',
  'Inspector',
  'Grid',
  'Guides',
  'Snap',
  'Rulers',
  'Move a frame 1 mm',
  'Move it 10 mm',
  'Cut, copy, paste',
  'Duplicate',
  'Forward, backward',
  'To front, to back',
  'Lock',
  'Delete the frame',
  'Crop or type in the frame',
  'Let go of the frame',
  "The frame's menu",
  'Previous, next layout',
]

const sheet = (page: Page) =>
  page.getByRole('dialog', { name: 'Shortcuts', exact: true })
const close = (page: Page) =>
  sheet(page).getByRole('button', { name: 'Close', exact: true })
const editorMore = (page: Page) =>
  page.locator('header.pk-topbar').getByRole('button', { name: 'More' })
const startMore = (page: Page) =>
  page.locator('header.pk-startbar').getByRole('button', { name: 'More' })
const shortcutsRow = (page: Page) =>
  page.getByRole('menuitem', { name: /^Shortcuts/ })

/** `?ui=polka` opens the test library's book into the new editor. */
async function openEditor(page: Page, query = '') {
  await page.goto(`/?ui=polka&testLibrary${query}`)
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect(page.locator('header.pk-topbar')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** The sheet's fade and rise have run (sizes are read after them). */
async function settled(page: Page) {
  await expect(sheet(page)).toBeVisible()
  await page
    .locator('.pk-keyscrim')
    .evaluate((el) =>
      Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)),
    )
}

/** The kit's sheet (`#/full/editor-chrome-toolbar`, scenario Shortcuts) in a frame of W × H, its rows cut to
 *  `kept` as the sheet's `rows` does (a group left empty leaves with its heading). */
async function kitSheet(product: Page, kept: string[], query = '') {
  const page = await product.context().newPage()
  await page.setViewportSize({ width: W, height: H })
  const url = `/uikit/#/full/editor-chrome-toolbar?scenario=Shortcuts${query}`
  await page.goto(url)
  await expect(page.locator('main[data-page]')).toBeVisible()
  // the kit page's own bar stands above the frame: the window grows by it so the frame is W × H
  const f = await page.locator('.pk-frame').boundingBox()
  if (f === null) throw new Error('no kit frame')
  await page.setViewportSize({
    width: W + (W - f.width),
    height: H + (H - f.height),
  })
  await page.evaluate(() => document.fonts.ready)
  await settled(page)
  await sheet(page).evaluate((el, keep) => {
    for (const row of el.querySelectorAll('.pk-keyrow')) {
      const what = row.querySelector('.pk-keyrow-what')?.textContent ?? ''
      if (!keep.includes(what)) row.remove()
    }
    for (const head of el.querySelectorAll('.pk-keyhead')) {
      if (!head.nextElementSibling?.classList.contains('pk-keyrow'))
        head.remove()
    }
    for (const col of el.querySelectorAll('.pk-keycol')) {
      if (col.childElementCount === 0) col.remove()
    }
  }, kept)
  return page
}

/** The sheet as drawn, against the frame's box: boxes, words, type and the caps of each row. */
function drawn(page: Page) {
  return sheet(page).evaluate((el) => {
    const frame = el.closest('.pk-frame')?.getBoundingClientRect()
    if (frame === undefined) throw new Error('no frame')
    const rect = (n: Element) => {
      const r = n.getBoundingClientRect()
      return [r.x - frame.x, r.y - frame.y, r.width, r.height]
    }
    const type = (n: Element | null) => {
      if (n === null) return null
      const s = getComputedStyle(n)
      return [s.fontFamily, s.fontSize, s.fontWeight, s.lineHeight, s.color]
    }
    const all = (sel: string) => [...el.querySelectorAll(sel)]
    return {
      frame: [frame.width, frame.height],
      boxes: [
        el,
        ...all('.pk-keysheet > button, .pk-keysheet-title, .pk-keycol'),
        ...all('.pk-keyhead'),
        ...all('.pk-keyrow'),
      ].map(rect),
      heads: all('.pk-keyhead').map((h) => h.textContent),
      rows: all('.pk-keyrow-what').map((w) => w.textContent),
      caps: all('.pk-keyrow-keys').map((k) =>
        [...k.children].map((c) => `${c.tagName}:${c.textContent}`),
      ),
      type: [
        type(el.querySelector('.pk-keysheet-title')),
        type(el.querySelector('.pk-keyhead')),
        type(el.querySelector('.pk-keyrow-what')),
        type(el.querySelector('.pk-keyrow-keys kbd')),
        type(el.querySelector('.pk-keyrow-keys span')),
      ],
    }
  })
}

type Drawn = Awaited<ReturnType<typeof drawn>>

function expectSame(got: Drawn, kit: Drawn) {
  expect(got.frame).toEqual([W, H])
  expect(kit.frame).toEqual([W, H])
  expect(got.heads).toEqual(kit.heads)
  expect(got.rows).toEqual(kit.rows)
  expect(got.caps).toEqual(kit.caps)
  expect(got.type).toEqual(kit.type)
  expect(got.boxes).toHaveLength(kit.boxes.length)
  got.boxes.forEach((b, i) => {
    b.forEach((v, k) => {
      const want = kit.boxes[i]?.[k] ?? NaN
      expect(
        Math.abs(v - want),
        `box ${String(i)}[${String(k)}] = ${String(v)}, kit ${String(want)}`,
      ).toBeLessThanOrEqual(0.5)
    })
  })
}

/** The sheet's own paper is painted at its top middle (nothing covers it). */
async function painted(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error('no sheet')
  const [px] = await pixelsAt(loc, [{ x: b.width / 2, y: 10 }])
  for (const [i, v] of SURFACE.entries()) {
    expect(Math.abs((px?.[i] ?? -99) - v)).toBeLessThanOrEqual(2)
  }
}

test('H1 the sheet: the kit’s box, type and groups for the rows kept, painted', async ({
  page,
}) => {
  await openEditor(page)
  await editorMore(page).click()
  await shortcutsRow(page).click()
  await settled(page)
  const got = await drawn(page)
  expect(got.rows).toEqual(KEPT)
  expect(got.heads).toEqual([
    'Anywhere',
    'View',
    'Whole book and spreads',
    'Photos',
    'Design',
  ])
  await painted(sheet(page))

  const kit = await kitSheet(page, KEPT)
  expectSame(got, await drawn(kit))
  await kit.close()
})

test('H2 the editor: Esc and × close, the focus back on "…"; ? opens it', async ({
  page,
}) => {
  await openEditor(page)
  await editorMore(page).click()
  await shortcutsRow(page).click()
  await settled(page)
  await expect(close(page)).toBeFocused()
  // the focus stays inside while it is open (Tab and Shift Tab wrap)
  for (const key of ['Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab']) {
    await page.keyboard.press(key)
    await expect(sheet(page).locator(':focus')).toHaveCount(1)
  }
  await page.keyboard.press('Escape')
  await expect(sheet(page)).toHaveCount(0)
  await expect(editorMore(page)).toBeFocused()

  await editorMore(page).click()
  await shortcutsRow(page).click()
  await settled(page)
  await close(page).click()
  await expect(sheet(page)).toHaveCount(0)
  await expect(editorMore(page)).toBeFocused()

  // ? from the page: Ctrl Z waits under the sheet; Esc closes it, the focus on the "…"
  await page.locator('body').click({ position: { x: 700, y: 450 } })
  await page.keyboard.press('?')
  await settled(page)
  await page.keyboard.press('Escape')
  await expect(sheet(page)).toHaveCount(0)
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
})

test('H2 Start: its "…" opens the sheet over Start; Esc and × close, the focus back on "…"', async ({
  page,
}) => {
  await openEditor(page)
  await page.locator('header.pk-topbar .pk-back').click()
  await expect(startMore(page)).toBeVisible()
  // `?` is the editor's (the kit's Start opens the sheet from "…" alone)
  await page.keyboard.press('?')
  await expect(sheet(page)).toHaveCount(0)

  await startMore(page).click()
  await shortcutsRow(page).click()
  await settled(page)
  await expect(
    sheet(page).locator('xpath=ancestor::*[contains(@class,"pk-start")]'),
  ).not.toHaveCount(0)
  await painted(sheet(page))
  await page.keyboard.press('Escape')
  await expect(sheet(page)).toHaveCount(0)
  await expect(startMore(page)).toBeFocused()

  await startMore(page).click()
  await shortcutsRow(page).click()
  await settled(page)
  await close(page).click()
  await expect(sheet(page)).toHaveCount(0)
  await expect(startMore(page)).toBeFocused()
})

test('H3 a Mac: the kit’s capsFor signs', async ({ page }) => {
  await openEditor(page, '&platform=mac')
  await editorMore(page).click()
  await shortcutsRow(page).click()
  await settled(page)
  const row = (what: string) =>
    sheet(page)
      .locator('.pk-keyrow')
      .filter({
        has: page.locator('.pk-keyrow-what').getByText(what, { exact: true }),
      })
      .locator('kbd')
  await expect(row('Undo')).toHaveText(['⌘', 'Z'])
  await expect(row('Redo')).toHaveText(['⇧', '⌘', 'Z'])
  await expect(row('Move the spread')).toHaveText(['⌥', '↑', '⌥', '↓'])
  await expect(row('Remove the photo or the spread')).toHaveText(['⌫'])
  await expect(sheet(page).locator('kbd', { hasText: 'Ctrl' })).toHaveCount(0)
  await expect(sheet(page).locator('kbd', { hasText: 'Shift' })).toHaveCount(0)

  const kit = await kitSheet(page, KEPT, '&platform=mac')
  expect((await drawn(page)).caps).toEqual((await drawn(kit)).caps)
  await kit.close()
})
