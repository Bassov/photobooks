import type { Locator, Page } from '@playwright/test'
import { genericPrintProfile } from '../src/core/print/genericProfile'
import { expect, test } from './fixtures/coverage'
import {
  dispatch,
  openProduct,
  openSettings,
  openSpread,
  pageSize,
  pop,
  seedLibrary,
  settled,
  sizeButton,
  topSize,
} from './fixtures/polkaBookSettings'

// Designer Spec rd-prod-w5 §8 P37c (polka-book-settings-print): Book settings opened by the bar's size button; page
// numbers, the print shop, its line and warnings, the cover's material and lamination, against the kit's
// `book-settings` scenarios (Musts S1, S2, S4–S8; D8: no interface size, so no S9).

test.use({ viewport: { width: 1440, height: 900 } })

/** Lulu's numbers (the kit's `LULU`) as a shop of the library's own, named with a middot as a user may. */
const LULU = {
  ...genericPrintProfile(),
  id: 'custom-lulu',
  name: 'Lulu · Photo book',
  basedOn: 'Generic',
  trimMinMm: 152,
  trimMaxMm: 305,
  bleedMinMm: 3.175,
  bleedMaxMm: 3.175,
  safeMarginMm: 12.7,
  pageCount: { min: 24, step: 2, max: 240 },
}

const list = (page: Page) => page.locator('.pk-select-pop .pk-list')
const option = (page: Page, name: string) =>
  list(page).getByRole('option', { name, exact: true })
/** Book settings' selects, by their labels. */
const LABELS = {
  'Print shop': /Print shop$/,
  'Cover material': /Cover material$/,
  Lamination: /Lamination$/,
} as const
const select = (page: Page, label: keyof typeof LABELS) =>
  pop(page).getByRole('button', { name: LABELS[label] })
const shopLine = (page: Page) => pop(page).locator('.pk-bs-note').last()

/** Picks `name` in the Book settings select labelled `label`. */
async function choose(page: Page, label: keyof typeof LABELS, name: string) {
  await select(page, label).click()
  await settled(page.locator('.pk-select-pop'))
  await option(page, name).click()
  await expect(list(page)).toHaveCount(0)
}

/** The warnings drawn, each as one line: the first sentence, then the rest. */
const warnings = (page: Page) =>
  pop(page)
    .locator('.pk-bs-warn')
    .evaluateAll((els) =>
      els.map((el) => el.textContent.replace(/\s+/g, ' ').trim()),
    )

/** Esc closes Book settings. */
async function close(page: Page) {
  await page.keyboard.press('Escape')
  await expect(pop(page)).toHaveCount(0)
}

interface Style {
  material: string
  finish: string
}

const coverStyle = (page: Page) =>
  page.evaluate(() => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => { book: { cover: { style: Style } } }
    }
    const { material, finish } = api.getBookStoreSnapshot().book.cover.style
    return { material, finish }
  })

const undo = (page: Page) => page.getByRole('button', { name: 'Undo' })

/** The Undo tooltip's words (RAC shows it on a mouse hover). */
async function undoWords(page: Page) {
  await page.mouse.move(0, 400)
  await undo(page).hover()
  const tip = page.getByRole('tooltip')
  await expect(tip).toBeVisible()
  const words = (await tip.textContent()) ?? ''
  await page.mouse.move(0, 400)
  await expect(tip).toHaveCount(0)
  return words
}

test('S1, S2, S8: the size button opens Book settings on itself; a size picked changes the bar; Esc goes back to it', async ({
  page,
}) => {
  await openProduct(page)
  await expect(sizeButton(page)).toBeEnabled()
  await expect(topSize(page)).toHaveText('28 × 21 cm')

  await openSettings(page)
  // S1: the popover's left edge on the button's, 8 px under it; the focus on `Page size`
  const button = await sizeButton(page).boundingBox()
  const box = await pop(page).boundingBox()
  expect(button && box).toBeTruthy()
  expect(Math.abs((box?.x ?? 0) - (button?.x ?? 0))).toBeLessThanOrEqual(1)
  expect(
    Math.abs((box?.y ?? 0) - ((button?.y ?? 0) + (button?.height ?? 0) + 8)),
  ).toBeLessThanOrEqual(1)
  await expect(pageSize(page)).toBeFocused()

  // S2: a size picked changes the bar's W × H at once, the popover still open
  await pageSize(page).click()
  await settled(page.locator('.pk-select-pop'))
  await list(page)
    .getByRole('option')
    .filter({
      has: page.locator('.pk-list-text').getByText('A4', { exact: true }),
    })
    .click()
  await expect(list(page)).toHaveCount(0)
  await expect(topSize(page)).toHaveText('29.7 × 21 cm')
  await expect(pop(page)).toBeVisible()

  // S8: Esc closes it and the focus is back on the size button
  await close(page)
  await expect(sizeButton(page)).toBeFocused()
})

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/** The open spread's page numbers: their words, whether each is nearer the spread's middle than its edge (the inner
 *  place), and the box of its glyphs on the screen. */
const folios = (page: Page) =>
  page
    .locator('.spread-view:not(.spread-view--thumb) .spread-view-folio')
    .evaluateAll((els) =>
      els.map((el) => {
        const spread = el.closest('.spread-view')?.getBoundingClientRect()
        const range = document.createRange()
        range.selectNodeContents(el)
        const g = range.getBoundingClientRect()
        const middle = spread ? spread.x + spread.width / 2 : 0
        const quarter = spread ? spread.width / 4 : 0
        return {
          text: el.textContent,
          inside: Math.abs(g.x + g.width / 2 - middle) < quarter,
          glyphs: {
            x: Math.floor(g.x) - 1,
            y: Math.floor(g.y) - 1,
            width: Math.ceil(g.width) + 2,
            height: Math.ceil(g.height) + 2,
          },
        }
      }),
    )

const places = async (page: Page) => (await folios(page)).map((f) => f.inside)
const words = async (page: Page) => (await folios(page)).map((f) => f.text)

/** The screen's pixels in each box (the popover closed, nothing over the table). */
const shots = (page: Page, boxes: readonly Rect[]) =>
  Promise.all(boxes.map((clip) => page.screenshot({ clip })))

const field = (page: Page, name: string) =>
  pop(page).getByRole('textbox', { name })
const radio = (page: Page, name: string) =>
  pop(page).getByRole('radio', { name, exact: true })
const toggle = (page: Page, name: string) =>
  pop(page).getByRole('switch', { name })
/** A switch's input is hidden under its label: the label takes the click. */
const flip = (page: Page, name: string) =>
  pop(page).locator('.pk-bs-switch', { hasText: name }).click()

test('S4: page numbers off keep their values; Inner moves the number on every spread', async ({
  page,
}) => {
  await openProduct(page)
  await openSpread(page, 1)
  await openSettings(page)
  // the test book's master shows no numbers: Show reads off, the four rows are off
  await expect(toggle(page, 'Show')).not.toBeChecked()
  await expect(radio(page, 'Outer')).toBeDisabled()
  await expect(field(page, 'Start at')).toBeDisabled()
  await expect(radio(page, 'i ii iii')).toBeDisabled()
  await expect(toggle(page, 'Skip first page')).toBeDisabled()
  await expect(page.locator('.spread-view-folio')).toHaveCount(0)

  // Show: the two pages' numbers at the outer place
  await flip(page, 'Show')
  await expect(radio(page, 'Outer')).toBeChecked()
  await expect.poll(() => places(page)).toEqual([false, false])
  await expect.poll(() => words(page)).toEqual(['2', '3'])

  // Start at 5 in i ii iii
  const start = field(page, 'Start at')
  await start.click()
  await start.press('ControlOrMeta+a')
  await start.pressSequentially('5')
  await start.press('Enter')
  await radio(page, 'i ii iii').click()
  await expect.poll(() => words(page)).toEqual(['vi', 'vii'])
  await close(page)
  const outer = (await folios(page)).map((f) => f.glyphs)
  const outerOn = await shots(page, outer)

  // Inner: the numbers move to the spread's middle; the outer place is blank
  await openSettings(page)
  await radio(page, 'Inner').click()
  await expect.poll(() => places(page)).toEqual([true, true])
  await close(page)
  const inner = (await folios(page)).map((f) => f.glyphs)
  const innerOn = await shots(page, inner)
  const outerAfter = await shots(page, outer)
  const masters = await page.evaluate(() => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => {
        book: { parents?: { pageNumbers?: { align?: string }[] }[] }
      }
    }
    return (api.getBookStoreSnapshot().book.parents ?? []).map((p) =>
      (p.pageNumbers ?? []).map((n) => n.align),
    )
  })
  expect(masters.length).toBeGreaterThan(0)
  for (const aligns of masters) expect(aligns).toEqual(['right', 'left'])

  // Show off: the numbers go, the four rows are off and keep their values
  await openSettings(page)
  await flip(page, 'Show')
  await expect(page.locator('.spread-view-folio')).toHaveCount(0)
  await expect(radio(page, 'Inner')).toBeChecked()
  await expect(radio(page, 'Inner')).toBeDisabled()
  await expect(start).toHaveValue('5')
  await expect(start).toBeDisabled()
  await expect(radio(page, 'i ii iii')).toBeChecked()
  await expect(toggle(page, 'Skip first page')).toBeDisabled()
  await close(page)

  // paint: the numbers' pixels were on the screen at the outer place, then at the inner one, and only there
  const innerOff = await shots(page, inner)
  const outerOff = await shots(page, outer)
  for (const [i, off] of outerOff.entries()) {
    expect(off.equals(outerOn[i] ?? Buffer.alloc(0))).toBe(false)
    expect(off.equals(outerAfter[i] ?? Buffer.alloc(0))).toBe(true)
  }
  for (const [i, off] of innerOff.entries()) {
    expect(off.equals(innerOn[i] ?? Buffer.alloc(0))).toBe(false)
  }

  // Show on again: inside, in i ii iii from 5
  await openSettings(page)
  await flip(page, 'Show')
  await expect.poll(() => places(page)).toEqual([true, true])
  await expect.poll(() => words(page)).toEqual(['vi', 'vii'])
  await close(page)

  // every spread: another one is inside too
  await openSpread(page, 4)
  await expect.poll(() => places(page)).toEqual([true, true])
  await expect.poll(() => words(page)).toEqual(['xii', 'xiii'])
})

test('S5 “Print shop list”: Built in and Your own, names without a middot; a pick takes the shop’s line and its Undo says Print shop', async ({
  page,
}) => {
  await openProduct(page)
  await seedLibrary(page, { printProfiles: [LULU] })
  await openSettings(page)
  await select(page, 'Print shop').click()
  await settled(page.locator('.pk-select-pop'))
  await expect(page.locator('.pk-select-pop')).toContainText('Built in')
  await expect(page.locator('.pk-select-pop')).toContainText('Your own')
  await expect(list(page).getByRole('option')).toHaveText([
    'Generic',
    'Lulu Photo book',
  ])
  await option(page, 'Lulu Photo book').click()
  await expect(list(page)).toHaveCount(0)
  await expect(select(page, 'Print shop')).toContainText('Lulu Photo book')
  await expect(shopLine(page)).toHaveText('Bleed 3.175 mm, safe 12.7 mm')
  // the kit's sample book fits Lulu: no warning
  await expect.poll(() => warnings(page)).toEqual([])

  await close(page)
  await expect.poll(() => undoWords(page)).toContain('Undo Print shop')
})

test('S5 “A shop the book does not fit”, “Two warnings”: the kit’s sentences word for word', async ({
  page,
}) => {
  await openProduct(page)
  await seedLibrary(page, { printProfiles: [LULU] })
  await openSettings(page)
  await choose(page, 'Print shop', 'Lulu Photo book')

  // the sample book cut to 20 pages: one warning
  await dispatch(page, { type: 'setPageCount', pages: 20 })
  await expect
    .poll(() => warnings(page))
    .toEqual([
      'Lulu Photo book prints 24 pages or more. This book has 20 and will print as 24.',
    ])

  // a 15 × 23 cm book of 20 pages: two warnings, the page's width first
  await dispatch(page, { type: 'setTrim', widthMm: 150, heightMm: 230 })
  await expect
    .poll(() => warnings(page))
    .toEqual([
      'Lulu Photo book takes pages from 15.2 cm. This page is 15 cm wide.',
      'Lulu Photo book prints 24 pages or more. This book has 20 and will print as 24.',
    ])
  await expect(shopLine(page)).toHaveText('Bleed 3.175 mm, safe 12.7 mm')
})

test('S5 “Shop not in this library”: its one warning alone, the field names Generic', async ({
  page,
}) => {
  await openProduct(page)
  await seedLibrary(page, { bookShop: 'photo-world-classic' })
  await openSettings(page)
  await expect
    .poll(() => warnings(page))
    .toEqual([
      'This book’s print shop is not in this library. Polka uses Generic.',
    ])
  await expect(select(page, 'Print shop')).toContainText('Generic')
})

/** The table's open spread as painted. */
const table = (page: Page): Locator =>
  page.locator('.spread-view:not(.spread-view--thumb)').first()

test('S6: material and lamination are one undo step each and change nothing on screen', async ({
  page,
}) => {
  await openProduct(page)
  await openSpread(page, 1)
  const before = await table(page).screenshot()
  await expect
    .poll(() => coverStyle(page))
    .toEqual({
      material: 'printed',
      finish: 'matte',
    })

  await openSettings(page)
  await choose(page, 'Cover material', 'Linen')
  await choose(page, 'Lamination', 'Gloss')
  await expect
    .poll(() => coverStyle(page))
    .toEqual({ material: 'linen', finish: 'gloss' })
  await close(page)
  expect(await table(page).screenshot()).toEqual(before)

  await undo(page).click()
  await expect
    .poll(() => coverStyle(page))
    .toEqual({ material: 'linen', finish: 'matte' })
  await undo(page).click()
  await expect
    .poll(() => coverStyle(page))
    .toEqual({
      material: 'printed',
      finish: 'matte',
    })
})

test('S7 “Short window”: the popover ends 8 px above the window’s bottom and scrolls inside; the page does not', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 560 })
  await openProduct(page)
  await openSettings(page)
  const box = await pop(page).boundingBox()
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(560 - 8 + 1)
  const scroller = pop(page)
  expect(
    await scroller.evaluate((el) => el.scrollHeight > el.clientHeight + 1),
  ).toBe(true)

  await scroller.hover()
  await page.mouse.wheel(0, 400)
  await expect
    .poll(() => scroller.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0)
  const pageScroll = await page.evaluate(() => {
    const root = document.scrollingElement ?? document.documentElement
    return {
      top: root.scrollTop,
      left: root.scrollLeft,
      tall: root.scrollHeight > root.clientHeight,
      wide: root.scrollWidth > root.clientWidth,
    }
  })
  expect(pageScroll).toEqual({ top: 0, left: 0, tall: false, wide: false })
  await expect(toggle(page, 'Show')).toBeVisible()
})
