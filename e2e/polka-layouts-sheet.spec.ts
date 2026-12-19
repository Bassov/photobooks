import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer Spec rd-prod-w2 §10 P15c (polka-layouts-sheet) with rd-prod-w2-2 P15c: the Layouts sheet beside the
// table in Arrange, UI ref "03" and the kit's `single-pages` scenarios 12–19 (S14, S15, S19, S22 in
// `e2e/kit-single-pages.spec.ts`). Y3 parts and order, built-in tiles named; Y4 Spacing and Background change the
// paper and undo; Y7 page 20 / page 1 tiles as S14; Y8 no photo frame; Y9 the pager's turn; Y10 My templates per
// shape; Y11 the contact sheet 3 × 2 on page 20. A 20-page book of 280 × 210 mm with the sample's margins (18 outside,
// top and bottom, 21 inside, gutters 5). Positions are taken from the sheet (the product's table is not the kit's).

const SIZES = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
] as const
const INK = 'rgb(18, 19, 17)'
const ON = `${INK} 0px 0px 0px 2px`
const PAGE_TEN = [
  'Full bleed',
  'One per page',
  'Panorama',
  'Framed single',
  'Offset pair',
  'Two portraits',
  'Hero + two',
  'Three across',
  'Landscape + two portraits',
  'Hero + grid',
]
/** The kit's spread layouts in its catalogue order (`uikit/src/book/demo/layouts.ts` `LAYOUTS`, board 04). */
const KIT_LAYOUTS = [
  'Full bleed',
  'One per page',
  'Hero + two',
  'Hero + grid',
  'Panorama',
  'Three across',
  'Framed single',
  'Offset pair',
  'Two portraits',
  'Landscape + two portraits',
  'Wave and two',
  'Three tall',
]
/** Page 1's frames stand 3 mm right of page 20's (the inside margin), drawn on a 280 mm page 100 px wide; a full
 *  bleed does not move. */
const SHIFT = PAGE_TEN.map((name) =>
  name === 'Full bleed' ? 0 : (3 / 280) * 100,
)
/** S14's rows under the tiles' top (173, 271.19, 369.38, 480.75 at 1440 × 900). */
const ROWS = [0, 98.19, 196.38, 307.75]
/** S14's columns from the tiles' block (1102, 1212, 1322 of a block at 1084). */
const COLS = [18, 128, 238]
const PAGE_TEXT =
  'Save as template keeps this page’s frames for the first or the last page of any book.'

interface Frame {
  id: string
  kind?: string
  assetId?: string
  rect: { x: number; y: number; width: number; height: number }
}
interface Spread {
  id: string
  templateId?: string
  backgroundColor?: string
  frames: Frame[]
}
interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __polkaLayouts?: {
    addTemplate: (
      name: string,
      slots: readonly { x: number; y: number; w: number; h: number }[],
      pages: 1 | 2,
    ) => string
  }
  __photobooksProject?: {
    getBookStoreSnapshot: () => { book: { spreads: Spread[] } }
  }
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = window.__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

function spreadAt(page: Page, index: number): Promise<Spread> {
  return page.evaluate((i) => {
    const s = (
      window as unknown as TestWindow
    ).__photobooksProject?.getBookStoreSnapshot().book.spreads[i]
    if (s === undefined) throw new Error('no spread')
    return s
  }, index)
}
const photoFrames = async (page: Page, index: number) =>
  (await spreadAt(page, index)).frames.filter((f) => f.kind !== 'text')

/** Spread `index` takes `templateId` and its first frame holds `assetId`. */
async function onePhoto(page: Page, index: number, assetId: string) {
  const { id: spreadId } = await spreadAt(page, index)
  await dispatch(page, {
    type: 'applyTemplate',
    spreadId,
    templateId: 'one-per-page',
  })
  const [frame] = await photoFrames(page, index)
  if (frame === undefined) throw new Error('no frame')
  await dispatch(page, { type: 'place', spreadId, frameId: frame.id, assetId })
}

/** Spread `index` with no photo frame. */
async function noPhotoFrame(page: Page, index: number) {
  const { id: spreadId } = await spreadAt(page, index)
  const frameIds = (await photoFrames(page, index)).map((f) => f.id)
  await dispatch(page, { type: 'removeFrames', spreadId, frameIds })
}

async function addTemplate(page: Page, name: string, pages: 1 | 2) {
  await page.evaluate(
    ([n, p]) => {
      ;(window as unknown as TestWindow).__polkaLayouts?.addTemplate(
        n,
        [{ x: 10, y: 10, w: 40, h: 80 }],
        p,
      )
    },
    [name, pages] as const,
  )
}

/** `?ui=polka&testLibrary`, 20 pages of 280 × 210 mm with the sample's grid; page 20 holds one photo. */
async function openBook(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size)
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = window.__photobooksProject?.getSnapshot() as
          | {
              restorePending: boolean
              actionBusy: boolean
              bookId: string | null
            }
          | undefined
        const w = window as unknown as TestWindow
        return (
          s !== undefined &&
          !s.restorePending &&
          !s.actionBusy &&
          s.bookId !== null &&
          w.__polkaFrame !== undefined &&
          w.__polkaLayouts !== undefined
        )
      }),
    )
    .toBe(true)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setPageCount', pages: 20 })
  await dispatch(page, {
    type: 'setBookGrid',
    patch: {
      top: 18,
      bottom: 18,
      outside: 18,
      inside: 21,
      columnGutterMm: 5,
      rowGutterMm: 5,
    },
  })
  await dispatch(page, {
    type: 'addToGallery',
    assetIds: ['e2e-a', 'e2e-b', 'e2e-c', 'e2e-d'],
  })
  await onePhoto(page, 10, 'e2e-c')
  await page.evaluate(() => document.fonts.ready)
}

async function turnTo(page: Page, index: number) {
  await page.evaluate((i) => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(i)
  }, index)
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
}

const bar = (page: Page) => page.getByRole('toolbar', { name: 'Spread' })
const allLayouts = (page: Page) =>
  bar(page).getByRole('button', { name: 'All layouts' })
const sheet = (page: Page) =>
  page.getByRole('complementary', { name: 'Layouts' })
const sheetTab = (page: Page, name: RegExp) =>
  sheet(page)
    .getByRole('radiogroup', { name: 'Layouts or my templates' })
    .getByRole('radio', { name })
const chips = (page: Page) =>
  sheet(page).getByRole('radiogroup', { name: /^Photos on the/ })
const tiles = (page: Page) => sheet(page).locator('.pk-lsheet-tile')
const tilesBlock = (page: Page) => sheet(page).locator('.pk-lsheet-tiles')
const sheetTile = (page: Page, name: string) =>
  sheet(page).getByRole('radio', { name, exact: true })
const pressed = (page: Page) =>
  sheet(page).locator('.pk-lsheet-tile[aria-checked="true"]')
const save = (page: Page) =>
  sheet(page).getByRole('button', { name: 'Save as template' })
const contactBtn = (page: Page) =>
  sheet(page).getByRole('button', { name: 'Contact sheet' })
const body = (page: Page) => sheet(page).locator('.pk-lsheet-body')
const paper = (page: Page) => page.locator('.pk-ontable-paper')
const slots = (page: Page) => page.locator('.pk-ontable .pk-slot')
const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)
const after = (loc: Locator, prop: string) =>
  loc.evaluate(
    (el, p) => getComputedStyle(el, '::after').getPropertyValue(p),
    prop,
  )

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error('no box')
  return b
}

/** What is painted at the centre of `loc` (brought into view): true when `loc` itself or a child is on top. */
async function onTop(loc: Locator): Promise<boolean> {
  await loc.scrollIntoViewIfNeeded()
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(
      r.left + r.width / 2,
      r.top + r.height / 2,
    )
    return hit !== null && (hit === el || el.contains(hit))
  })
}

async function openSheet(page: Page) {
  await allLayouts(page).click()
  await expect(sheet(page)).toBeVisible()
  await expect(allLayouts(page)).toHaveAttribute('aria-pressed', 'true')
}

/** The step Undo names in its tooltip (React Aria shows it after a pointer move, nothing focused). An earlier
 *  tooltip is gone first: React Aria closes one 500 ms after the pointer leaves, and a hover in the frame where
 *  that close has fired but not rendered yet opens nothing (Y4's second call came ~550 ms after its first). */
async function undoName(page: Page): Promise<string> {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur()
  })
  await page.mouse.move(2, 400)
  const tip = page.getByRole('tooltip')
  await expect(tip).toHaveCount(0)
  const undo = await box(
    page.locator('header.pk-topbar button[aria-label="Undo"]'),
  )
  await page.mouse.move(undo.x + undo.width / 2, undo.y + undo.height / 2, {
    steps: 2,
  })
  await expect(tip).toBeVisible()
  const text = (await tip.textContent()) ?? ''
  await page.mouse.move(2, 400)
  return text
}

/** S14's tiles, from the tiles' block: three a row, 100 × 75, no fold, the ten in order, each painted. */
async function expectPageTiles(page: Page) {
  await expect(tiles(page)).toHaveCount(10)
  expect(
    await tiles(page).evaluateAll((els) =>
      els.map((e) => e.getAttribute('aria-label')),
    ),
  ).toEqual(PAGE_TEN)
  const block = await box(tilesBlock(page))
  expect(Math.abs(block.width - 356)).toBeLessThanOrEqual(0.5)
  for (const [i, t] of (await tiles(page).all()).entries()) {
    const b = await box(t)
    expect(Math.abs(b.x - block.x - (COLS[i % 3] ?? NaN))).toBeLessThanOrEqual(
      0.5,
    )
    expect(
      Math.abs(b.y - block.y - (ROWS[Math.floor(i / 3)] ?? NaN)),
    ).toBeLessThanOrEqual(0.5)
    expect(Math.abs(b.width - 100)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(b.height - 75)).toBeLessThanOrEqual(0.5)
  }
  expect(await after(tiles(page).first(), 'content')).toBe('none')
  // the name under every built-in tile; the third row's wraps on two lines
  const names = sheet(page).locator('.pk-lsheet-name')
  await expect(names).toHaveText(PAGE_TEN)
  await expect(names.nth(8)).toHaveText('Landscape + two portraits')
  expect(Math.abs((await box(names.nth(8))).height - 26.38)).toBeLessThan(1)
  // Save as template right under the ten (S14: 580.94 − 173)
  const s = await box(save(page))
  expect(Math.abs(s.y - block.y - 407.94)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(s.x - block.x - 18)).toBeLessThanOrEqual(0.5)
  for (const t of await tiles(page).all()) expect(await onTop(t)).toBe(true)
}

/** Each tile's first frame, from its tile's left edge (px). */
const frameLefts = (page: Page) =>
  tiles(page).evaluateAll((els) =>
    els.map((el) => {
      const frame = el.querySelector('i')
      return (
        (frame?.getBoundingClientRect().left ?? NaN) -
        el.getBoundingClientRect().left
      )
    }),
  )

for (const size of SIZES) {
  const at = `${String(size.width)} × ${String(size.height)}`

  test.describe(`P15c the Layouts sheet at ${at}`, () => {
    test('Y3 All layouts opens the sheet beside the table: its parts in the order of "03", the tiles named', async ({
      page,
    }) => {
      await openBook(page, size)
      await turnTo(page, 9)
      await expect(sheet(page)).toHaveCount(0)
      await openSheet(page)
      // beside the table at its right: the paper is not under it
      const aside = await box(sheet(page))
      expect(Math.abs(aside.x + aside.width - size.width)).toBeLessThanOrEqual(
        1,
      )
      expect(Math.abs(aside.width - 356)).toBeLessThanOrEqual(0.5)
      const p = await box(paper(page))
      expect(p.x + p.width).toBeLessThanOrEqual(aside.x)
      expect(await onTop(sheet(page).getByText('Layouts').first())).toBe(true)
      // head, tabs, chips, tiles, Save as template, Contact sheet, Spacing, Background: top to bottom
      const parts = [
        sheet(page).getByRole('radiogroup', {
          name: 'Layouts or my templates',
        }),
        chips(page),
        tilesBlock(page),
        save(page),
        contactBtn(page),
        sheet(page).getByRole('slider', { name: 'Margin' }),
        sheet(page).getByRole('slider', { name: 'Gap' }),
        sheet(page).getByRole('radiogroup', { name: 'Background' }),
      ]
      const tops: number[] = []
      for (const part of parts) tops.push((await box(part)).y)
      expect(tops).toEqual([...tops].sort((a, b) => a - b))
      await expect(chips(page)).toHaveAttribute(
        'aria-label',
        'Photos on the spread',
      )
      await expect(sheetTab(page, /^All/)).toHaveAttribute(
        'aria-checked',
        'true',
      )
      // every built-in tile carries its name; no native title
      const n = await tiles(page).count()
      expect(n).toBeGreaterThan(1)
      expect(
        await sheet(page).locator('.pk-lsheet-name').allTextContents(),
      ).toEqual(
        await tiles(page).evaluateAll((els) =>
          els.map((e) => e.getAttribute('aria-label')),
        ),
      )
      // Q-54: a spread's tiles read in the kit's board 04 order (`LAYOUTS`), filtered to the ones the spread offers
      const names = await sheet(page)
        .locator('.pk-lsheet-name')
        .allTextContents()
      expect(names).toEqual(KIT_LAYOUTS.filter((name) => names.includes(name)))
      expect(names.slice(0, 6)).toEqual(KIT_LAYOUTS.slice(0, 6))
      // (the kit Stepper's fields carry an empty `title`: no tooltip)
      await expect(sheet(page).locator('[title]:not([title=""])')).toHaveCount(
        0,
      )
      // only the list scrolls: no page-level scroll
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollHeight <= window.innerHeight &&
            document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true)
      // a tile takes its layout in one named step
      await sheetTile(page, 'Full bleed').click()
      await expect
        .poll(async () => (await spreadAt(page, 9)).templateId)
        .toBe('full-bleed')
      await expect(sheetTile(page, 'Full bleed')).toHaveAttribute(
        'aria-checked',
        'true',
      )
      expect(await undoName(page)).toMatch(/^Undo Change the layout/)
      // the button again closes it
      await allLayouts(page).click()
      await expect(sheet(page)).toHaveCount(0)
      await expect(allLayouts(page)).toHaveAttribute('aria-pressed', 'false')
      // the keyboard: Enter opens it, the close button gives the focus back, Space opens it again
      await allLayouts(page).focus()
      await page.keyboard.press('Enter')
      await expect(sheet(page)).toBeVisible()
      await sheet(page).getByRole('button', { name: 'Close' }).click()
      await expect(sheet(page)).toHaveCount(0)
      await expect(allLayouts(page)).toBeFocused()
      await page.keyboard.press(' ')
      await expect(sheet(page)).toBeVisible()
      await expect(allLayouts(page)).toHaveAttribute('aria-pressed', 'true')
    })

    test('Y4 Spacing and Background change the paper and undo', async ({
      page,
    }) => {
      await openBook(page, size)
      await turnTo(page, 10)
      await openSheet(page)
      const margin = sheet(page).getByRole('slider', { name: 'Margin' })
      const before = await box(slots(page).first())
      await margin.focus()
      await page.keyboard.press('ArrowRight')
      await page.keyboard.press('ArrowRight')
      await expect
        .poll(async () => (await box(slots(page).first())).y)
        .toBeGreaterThan(before.y + 1)
      expect(await undoName(page)).toMatch(/^Undo Change grid/)
      await page.keyboard.press('Control+z')
      await page.keyboard.press('Control+z')
      await expect
        .poll(async () =>
          Math.abs((await box(slots(page).first())).y - before.y),
        )
        .toBeLessThanOrEqual(0.5)
      // Gap: a two-frame layout's frames move apart
      await sheetTile(page, 'Offset pair').click()
      await expect(slots(page)).toHaveCount(2)
      const apart = async () => {
        const [a, b] = [
          await box(slots(page).nth(0)),
          await box(slots(page).nth(1)),
        ]
        return Math.abs(b.x - a.x) + Math.abs(b.y - a.y)
      }
      const was = await apart()
      await sheet(page).getByRole('slider', { name: 'Gap' }).focus()
      await page.keyboard.press('ArrowRight')
      await page.keyboard.press('ArrowRight')
      await expect.poll(apart).not.toBe(was)
      // Background: the paper's ground is the swatch's, and back
      const ground = async () => {
        const [px] = await pixelsAt(paper(page), [{ x: 3, y: 3 }])
        return px?.slice(0, 3)
      }
      expect(await ground()).toEqual([255, 255, 255])
      await sheet(page)
        .getByRole('radio', { name: 'Background #3a3a38' })
        .click()
      await expect.poll(ground).toEqual([58, 58, 56])
      await expect(
        sheet(page).getByRole('radio', { name: 'Background #3a3a38' }),
      ).toHaveAttribute('aria-checked', 'true')
      expect(await undoName(page)).toMatch(/^Undo Spread background/)
      await page.keyboard.press('Control+z')
      await expect.poll(ground).toEqual([255, 255, 255])
    })

    test('Y7 page 20 and page 1 with a photo: S14’s tiles, the page’s layout pressed; page 1’s frames 3 mm right', async ({
      page,
    }) => {
      await openBook(page, size)
      await onePhoto(page, 0, 'e2e-d')
      await turnTo(page, 10)
      await openSheet(page)
      await expect(chips(page)).toHaveAttribute(
        'aria-label',
        'Photos on the page',
      )
      await expectPageTiles(page)
      const on = sheetTile(page, 'One per page')
      await expect(on).toHaveAttribute('aria-checked', 'true')
      await expect(pressed(page)).toHaveCount(1)
      expect(await css(on, 'box-shadow')).toBe(ON)
      expect(await css(on.locator('i').first(), 'background-color')).toBe(INK)
      const onName = sheet(page).locator('.pk-lsheet-name').nth(1)
      expect(await css(onName, 'font-weight')).toBe('600')
      const last = await frameLefts(page)
      // page 1: the same sheet, every frame 3 mm (of a 280 mm page drawn 100 px wide) further right
      await turnTo(page, 0)
      await expect(sheet(page)).toBeVisible()
      await expectPageTiles(page)
      await expect(sheetTile(page, 'One per page')).toHaveAttribute(
        'aria-checked',
        'true',
      )
      const first = await frameLefts(page)
      for (const [i, x] of first.entries())
        expect(
          Math.abs(x - (last[i] ?? NaN) - (SHIFT[i] ?? NaN)),
        ).toBeLessThanOrEqual(0.15)
    })

    test('Y8 no photo frame: nothing pressed, Save as template off; a page and a pair', async ({
      page,
    }) => {
      await openBook(page, size)
      await noPhotoFrame(page, 0)
      await noPhotoFrame(page, 1)
      await addTemplate(page, 'Pair one', 2)
      await turnTo(page, 0)
      await openSheet(page)
      // page 1, then pages 2–3: the pair counts its one template
      for (const [index, mine] of [
        [0, 'My templates0'],
        [1, 'My templates1'],
      ] as const) {
        await turnTo(page, index)
        await expect(tiles(page).first()).toBeVisible()
        await expect(pressed(page)).toHaveCount(0)
        const off = save(page)
        await expect(off).toHaveAttribute('aria-disabled', 'true')
        expect(await css(off, 'background-color')).toBe(
          'rgba(18, 19, 17, 0.035)',
        )
        expect(await css(off, 'color')).toBe('rgb(142, 146, 139)')
        await off.scrollIntoViewIfNeeded()
        const [g] = await pixelsAt(off, [{ x: 3, y: 3 }])
        expect(Math.abs((g?.[0] ?? 0) - 242)).toBeLessThanOrEqual(3)
        await off.click({ force: true })
        await expect(sheetTab(page, /^My templates/)).toHaveText(mine)
      }
    })

    test('Y9 the pager turns with the sheet open: 18–19 → 20 → 18–19, the shape’s tiles at once, the list at its top', async ({
      page,
    }) => {
      await openBook(page, size)
      await turnTo(page, 9)
      await openSheet(page)
      await expect(chips(page)).toHaveAttribute(
        'aria-label',
        'Photos on the spread',
      )
      const block = await box(tilesBlock(page))
      const pairSave = (await box(save(page))).y - block.y
      await body(page).evaluate((el) => {
        el.scrollTop = 120
      })
      await bar(page).getByRole('button', { name: 'Next spread' }).click()
      // the frame after the press: still open, the page's tiles, the list at its top
      const next = await page.evaluate(
        () =>
          new Promise<{ open: boolean; w: number; h: number; top: number }>(
            (done) =>
              requestAnimationFrame(() => {
                const t = document.querySelector('.pk-lsheet-tile')
                const b = document.querySelector('.pk-lsheet-body')
                const r = t?.getBoundingClientRect()
                done({
                  open: document.querySelector('.pk-lsheet') !== null,
                  w: r?.width ?? 0,
                  h: r?.height ?? 0,
                  top: b?.scrollTop ?? -1,
                })
              }),
          ),
      )
      expect(next.open).toBe(true)
      expect(Math.abs(next.w - 100)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(next.h - 75)).toBeLessThanOrEqual(0.5)
      expect(next.top).toBe(0)
      await expect(bar(page).locator('.pk-pager-label')).toHaveText('20 / 20')
      await expect(chips(page)).toHaveAttribute(
        'aria-label',
        'Photos on the page',
      )
      await expectPageTiles(page)
      await expect(allLayouts(page)).toHaveAttribute('aria-pressed', 'true')
      const pageSave =
        (await box(save(page))).y - (await box(tilesBlock(page))).y
      expect(Math.abs(pageSave - pairSave)).toBeLessThanOrEqual(1.25)
      // back: the pair's tiles (154 × 57.75, the fold)
      await bar(page).getByRole('button', { name: 'Previous spread' }).click()
      await expect(bar(page).locator('.pk-pager-label')).toHaveText(
        '18–19 / 20',
      )
      await expect(chips(page)).toHaveAttribute(
        'aria-label',
        'Photos on the spread',
      )
      const t = await box(tiles(page).first())
      expect(Math.abs(t.width - 154)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(t.height - 57.75)).toBeLessThanOrEqual(0.5)
      expect(await after(tiles(page).first(), 'content')).not.toBe('none')
      await expect(allLayouts(page)).toHaveAttribute('aria-pressed', 'true')
    })

    test('Y9 the turn keeps the tab and the chip; each shape counts its own templates', async ({
      page,
    }) => {
      await openBook(page, size)
      await addTemplate(page, 'Pair one', 2)
      await addTemplate(page, 'Pair two', 2)
      await turnTo(page, 9)
      await openSheet(page)
      await sheetTab(page, /^My templates/).click()
      await chips(page).getByRole('radio', { name: '1', exact: true }).click()
      await bar(page).getByRole('button', { name: 'Next spread' }).click()
      await expect(bar(page).locator('.pk-pager-label')).toHaveText('20 / 20')
      await expect(sheetTab(page, /^My templates/)).toHaveAttribute(
        'aria-checked',
        'true',
      )
      await expect(
        chips(page).getByRole('radio', { name: '1', exact: true }),
      ).toHaveAttribute('aria-checked', 'true')
      await expect(sheetTab(page, /^My templates/)).toHaveText('My templates0')
      await expect(sheet(page).locator('.pk-lsheet-none')).toContainText(
        PAGE_TEXT,
      )
    })

    test('Y10 My templates on page 20: none of one page, the page’s words; one `pages: 1` template: one cell, S19’s line, its menu acts', async ({
      page,
    }) => {
      await openBook(page, size)
      await addTemplate(page, 'Pair one', 2)
      await addTemplate(page, 'Pair two', 2)
      await turnTo(page, 10)
      await openSheet(page)
      await sheetTab(page, /^My templates/).click()
      await expect(sheetTab(page, /^My templates/)).toHaveText('My templates0')
      const none = sheet(page).locator('.pk-lsheet-none')
      await expect(none).toContainText('No templates for a single page yet')
      await expect(none).toContainText(PAGE_TEXT)
      expect(await onTop(none)).toBe(true)
      await addTemplate(page, 'Last page', 1)
      await expect(sheetTab(page, /^My templates/)).toHaveText('My templates1')
      const cells = sheet(page).locator('.pk-tcell')
      await expect(cells).toHaveCount(1)
      const cell = cells.first()
      await expect(cell.locator('.pk-tcell-name')).toHaveText('Last page')
      expect(Math.abs((await box(cell)).height - 98)).toBeLessThanOrEqual(0.5)
      const tile = await box(cell.locator('.pk-lsheet-tile'))
      expect(Math.abs(tile.width - 100)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(tile.height - 75)).toBeLessThanOrEqual(0.5)
      const line = await box(cell.locator('.pk-tcell-row'))
      expect(Math.abs(line.y - tile.y - 76)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(line.width - 100)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(line.height - 22)).toBeLessThanOrEqual(0.5)
      const more = cell.locator('.pk-iconbtn')
      const m = await box(more)
      expect(Math.abs(m.width - 24)).toBeLessThanOrEqual(0.5)
      expect(
        Math.abs(m.x + m.width - (tile.x + tile.width) - 4),
      ).toBeLessThanOrEqual(0.5)
      expect(await onTop(cell.locator('.pk-lsheet-tile'))).toBe(true)
      // the menu's three rows: Duplicate, Rename…, Delete
      // a menu still fading takes the pointer and doubles the rows: one menu at a time
      const menu = page.locator('.pk-menu-pop')
      const menuRow = async (name: string) => {
        await expect(menu).toHaveCount(0)
        await cells.last().locator('.pk-iconbtn').click()
        await expect(menu).toHaveCount(1)
        await menu.getByRole('menuitem', { name }).click()
      }
      await menuRow('Duplicate')
      await expect(cells.locator('.pk-tcell-name')).toHaveText([
        'Last page',
        'Last page copy',
      ])
      await menuRow('Rename…')
      // by its class: React Aria may still hide the sheet from the tree while the menu fades
      const field = sheet(page).locator('input.pk-tcell-fld')
      await expect(field).toBeFocused()
      await page.keyboard.type('Closing photo')
      await page.keyboard.press('Enter')
      await expect(cells.locator('.pk-tcell-name')).toHaveText([
        'Last page',
        'Closing photo',
      ])
      await expect(page.locator('.pk-menu-pop')).toHaveCount(0)
      // M352: Delete leaves the kit's toast `“<name>” deleted` with Undo, which puts the tile back in its place
      await menuRow('Delete')
      await expect(cells.locator('.pk-tcell-name')).toHaveText(['Last page'])
      await expect(sheetTab(page, /^My templates/)).toHaveText('My templates1')
      const toast = page
        .getByRole('status')
        .filter({ hasText: '“Closing photo” deleted' })
      await expect(toast).toBeVisible()
      expect(await onTop(toast)).toBe(true)
      const undo = toast.getByRole('button', { name: 'Undo' })
      expect(await onTop(undo)).toBe(true)
      await undo.click()
      await expect(cells.locator('.pk-tcell-name')).toHaveText([
        'Last page',
        'Closing photo',
      ])
      await expect(sheetTab(page, /^My templates/)).toHaveText('My templates2')
      await expect(toast).toHaveCount(0)
      await menuRow('Delete')
      await expect(cells.locator('.pk-tcell-name')).toHaveText(['Last page'])
      await expect(sheetTab(page, /^My templates/)).toHaveText('My templates1')
      // a template taken is pressed
      await cell.locator('.pk-lsheet-tile').click()
      await expect(cell.locator('.pk-lsheet-tile')).toHaveAttribute(
        'aria-checked',
        'true',
      )
    })

    test('Y12 Save as template again on page 20: the status line `Already in My templates as “Template 1”` (M351) until the sheet closes', async ({
      page,
    }) => {
      await openBook(page, size)
      await turnTo(page, 10)
      await openSheet(page)
      await save(page).click()
      const field = sheet(page).locator('input.pk-tcell-fld')
      await expect(field).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(sheetTab(page, /^My templates/)).toHaveText('My templates1')
      const line = page.locator('.pk-table-status')
      await expect(line).toHaveCount(0)
      await save(page).click()
      await expect(sheetTab(page, /^My templates/)).toHaveText('My templates1')
      await expect(line).toHaveText('Already in My templates as “Template 1”')
      await expect(line).toHaveAttribute('role', 'status')
      // the kit's line: 28 high, 12.5px/500 ink-2 on the status paper, radius 8; painted (it takes no pointer, so
      // the pixels of its box, not a hit test: its paper at the left edge, its ink in the words)
      expect(Math.abs((await box(line)).height - 28)).toBeLessThanOrEqual(0.5)
      expect(await css(line, 'font-size')).toBe('12.5px')
      expect(await css(line, 'font-weight')).toBe('500')
      expect(await css(line, 'color')).toBe('rgb(91, 95, 89)')
      expect(await css(line, 'border-top-left-radius')).toBe('8px')
      const words = await box(line)
      const across = Array.from(
        { length: Math.floor(words.width / 2) },
        (_, i) => ({
          x: i * 2,
          y: 14,
        }),
      )
      await expect
        .poll(async () => {
          const px = await pixelsAt(line, across)
          const dark = px.filter((p) => (p[0] ?? 255) < 160).length
          return [px[2]?.slice(0, 3), dark > 5]
        })
        .toEqual([[250, 251, 248], true])
      await allLayouts(page).click()
      await expect(sheet(page)).toHaveCount(0)
      await expect(line).toHaveCount(0)
    })

    test('Y13 the pager drops the `Already in My templates` line (M354): gone in the turn’s first frame, at +2 s and on the way back', async ({
      page,
    }) => {
      await openBook(page, size)
      await turnTo(page, 9)
      await openSheet(page)
      await save(page).click()
      await expect(sheet(page).locator('input.pk-tcell-fld')).toBeFocused()
      await page.keyboard.press('Enter')
      await save(page).click()
      const line = page.locator('.pk-table-status')
      await expect(line).toHaveText('Already in My templates as “Template 1”')
      // the line's ink, probed on the page where it stood (it takes no pointer: pixels, not a hit test)
      const at = await box(line)
      const across = Array.from(
        { length: Math.floor(at.width / 2) },
        (_, i) => ({ x: at.x + i * 2, y: at.y + 14 }),
      )
      const inked = async () =>
        (await pixelsAt(page.locator('body'), across)).filter(
          (p) => (p[0] ?? 255) < 160,
        ).length
      await expect.poll(inked).toBeGreaterThan(5)
      await bar(page).getByRole('button', { name: 'Next spread' }).click()
      // the frame after the press: no line, no fade
      const first = await page.evaluate(
        () =>
          new Promise<number>((done) =>
            requestAnimationFrame(() => {
              done(document.querySelectorAll('.pk-table-status').length)
            }),
          ),
      )
      expect(first).toBe(0)
      await expect(bar(page).locator('.pk-pager-label')).toHaveText('20 / 20')
      expect(await inked()).toBe(0)
      // M351's line reads 1.5 s: none in any frame of the next 2 s
      const seen = await page.evaluate(
        () =>
          new Promise<number>((done) => {
            const end = performance.now() + 2000
            let frames = 0
            const look = () => {
              if (document.querySelector('.pk-table-status') !== null) frames++
              if (performance.now() < end) requestAnimationFrame(look)
              else done(frames)
            }
            requestAnimationFrame(look)
          }),
      )
      expect(seen).toBe(0)
      expect(await inked()).toBe(0)
      await bar(page).getByRole('button', { name: 'Previous spread' }).click()
      await expect(bar(page).locator('.pk-pager-label')).toHaveText(
        '18–19 / 20',
      )
      await expect(sheetTab(page, /^My templates/)).toHaveAttribute(
        'aria-checked',
        'true',
      )
      await expect(line).toHaveCount(0)
      expect(await inked()).toBe(0)
    })

    test('Y11 Contact sheet 3 × 2 on page 20: six frames 77 × 84.5 mm, the photo in the first, nothing pressed, one step', async ({
      page,
    }) => {
      await openBook(page, size)
      await turnTo(page, 10)
      await openSheet(page)
      await contactBtn(page).click()
      await expect
        .poll(async () => (await spreadAt(page, 10)).templateId)
        .toBe('contact-3x2')
      const frames = await photoFrames(page, 10)
      expect(frames).toHaveLength(6)
      for (const f of frames) {
        expect(Math.abs(f.rect.width - 77)).toBeLessThanOrEqual(0.01)
        expect(Math.abs(f.rect.height - 84.5)).toBeLessThanOrEqual(0.01)
      }
      expect(frames.map((f) => f.rect.x).slice(0, 3)).toEqual([18, 100, 182])
      expect(frames[0]?.assetId).toBe('e2e-c')
      // painted: six slots on the paper
      await expect(slots(page)).toHaveCount(6)
      // painted: the six on the paper, each a frame at its centre (the painter's frame over the kit's slot)
      expect(
        await slots(page).evaluateAll((els) =>
          els.map((el) => {
            const r = el.getBoundingClientRect()
            const hit = document.elementFromPoint(
              r.left + r.width / 2,
              r.top + r.height / 2,
            )
            return hit?.closest('.pk-slot, .spread-frame') != null
          }),
        ),
      ).toEqual([true, true, true, true, true, true])
      await expect(pressed(page)).toHaveCount(0)
      await expect(
        bar(page).locator('[role="radio"][aria-checked="true"]'),
      ).toHaveCount(0)
      expect(await undoName(page)).toMatch(/^Undo Change the layout/)
      await page.keyboard.press('Control+z')
      await expect
        .poll(async () => (await spreadAt(page, 10)).templateId)
        .toBe('one-per-page')
      await expect(sheetTile(page, 'One per page')).toHaveAttribute(
        'aria-checked',
        'true',
      )
    })
  })
}
