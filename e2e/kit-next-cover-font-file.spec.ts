import { readFileSync } from 'node:fs'
import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { DESIGNS, FONTS } from '../uikit/src/cover/demo/cover'
import { fontNameOf } from '../uikit/src/cover/demo/fontName'
import { LATO } from '../uikit/src/cover/demo/fonts'

// A font file added to the book (redesign stage rd-cover, item C16): Designer spec rd-cover-1 2 (the sample font,
// its licence, the Credits row), 3 (an added font's row), 4.9.0 (the title 23.29 px, the spine 17.3 px on 26 pages; 22.63 and 22.6 on the sample book's 110), 4.9.1 (one
// face, weight 400, nothing synthesised; the row's words; Undo), 6 C16: CV24, CV25. Sizes ≤ 0.5 px, colours exact.

const NEXT = '/uikit/'
const FILL = 'rgba(18, 19, 17, 0.055)'
const SAMPLE = 'uikit/public/fonts/sample/Lato-Regular.ttf'
const ADDED = LATO.family
/** The title's size on the sample book's front (110 pages: 4.9.0's 23.29 px at the 26-page front 665.3, scaled to
 *  the 646.69 front). */
const TITLE = 22.63

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/cover-editor?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  // the added face is read from the sample file after the screen mounts: wait for it before measuring
  await page.waitForFunction(
    (family) =>
      [...document.fonts].some(
        (f) => f.family === family && f.status === 'loaded',
      ),
    ADDED,
  )
  await page.evaluate(() => document.fonts.ready)
}

const bar = (page: Page) => page.getByRole('toolbar', { name: 'Cover' })
const fontButton = (page: Page) =>
  page.getByRole('button', { name: /^Title font: / })
const list = (page: Page) => page.locator('.pk-fontlist')
const fonts = (page: Page) => page.getByRole('listbox', { name: 'Fonts' })
const row = (page: Page, name: string) =>
  fonts(page).getByRole('option', { name, exact: true })
const inBook = (page: Page) =>
  fonts(page).getByRole('group', { name: 'In this book' }).getByRole('option')
const face = (page: Page, which: 'spine' | 'front') =>
  page.locator(`.pk-coverset-face[data-face="${which}"]`)
const title = (page: Page) => face(page, 'front').locator('.pk-cover-title')
const spineText = (page: Page) =>
  face(page, 'spine').locator('.pk-coverset-spinetext')

async function box(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

/** The first family of a computed `font-family`, unquoted. */
const family = async (loc: Locator) =>
  (await css(loc, 'font-family')).split(',')[0]?.trim().replaceAll('"', '')

const near = (got: number, want: number, what: string) => {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

/** Set in the added face: its family, weight 400, upright, nothing synthesised. */
async function inAdded(loc: Locator, what: string) {
  expect(await family(loc), `${what} family`).toBe(ADDED)
  expect(await css(loc, 'font-weight'), `${what} weight`).toBe('400')
  expect(await css(loc, 'font-style'), `${what} style`).toBe('normal')
  expect(await css(loc, 'font-synthesis-weight'), `${what} synthesis`).toBe(
    'none',
  )
  expect(await css(loc, 'font-synthesis-style'), `${what} synthesis`).toBe(
    'none',
  )
}

/** The list's rows in their order: the two the book uses, the added font, then the others. */
const ROWS = [
  ...FONTS.filter((f) => f.inBook).map((f) => f.name),
  LATO.name,
  ...FONTS.filter((f) => !f.inBook).map((f) => f.name),
]

test('CV24: the font added, its row last under In this book with the tick; the title, spine, designs set in it', async ({
  page,
}) => {
  await open(page, 'Font added')
  await expect(list(page)).toBeVisible()
  // the list is 32 taller a font (343 → 375), its bottom edge 10 px above the bar (728)
  const l = await box(list(page))
  const b = await box(bar(page))
  near(l.width, 240, 'list width')
  near(l.height, 375, 'list height')
  near(l.y + l.height, 728, 'list bottom')
  near(b.y - (l.y + l.height), 10, 'list above the bar')

  await expect(fonts(page).getByRole('option')).toHaveText(ROWS)
  await expect(inBook(page).last()).toHaveText(LATO.name)
  const lato = row(page, LATO.name)
  const r = await box(lato)
  near(r.width, 228, 'row width')
  near(r.height, 32, 'row height')
  expect(await css(lato, 'font-size')).toBe('17px')
  await inAdded(lato, 'row')
  await expect(lato).toHaveAttribute('aria-selected', 'true')
  expect(await css(lato, 'background-color')).toBe(FILL)
  near((await box(lato.locator('svg'))).width, 13, 'tick')
  await expect(row(page, 'Schibsted Grotesk').locator('svg')).toHaveCount(0)

  // the button says the font's name in the interface face, 500 14
  const btn = fontButton(page)
  await expect(btn).toHaveAccessibleName('Title font: Lato')
  await expect(btn).toHaveText('Lato')
  const word = btn.locator('span').first()
  expect(await family(word)).toBe('Schibsted Grotesk')
  expect(await css(word, 'font-weight')).toBe('500')
  expect(await css(word, 'font-size')).toBe('14px')

  // the title and the spine: the added face at the cover's sizes; the title's capitals and tracking as drawn
  await inAdded(title(page), 'title')
  near(parseFloat(await css(title(page), 'font-size')), TITLE, 'title size')
  near(
    parseFloat(await css(title(page), 'letter-spacing')),
    0.16 * TITLE,
    'title tracking',
  )
  expect(await css(title(page), 'text-transform')).toBe('uppercase')
  await inAdded(spineText(page), 'spine')
  // the 30 mm spine of 110 pages: `spineType`'s cap of 3.5 % of the front (switch-accept C1; 4.9.0's 17.3 was the
  // 26-page spine's)
  near(parseFloat(await css(spineText(page), 'font-size')), 22.6, 'spine size')

  // the four designs in the bar
  const designs = bar(page)
    .getByRole('group', { name: 'Design' })
    .locator('.pk-cover-title')
  await expect(designs).toHaveCount(DESIGNS.length)
  for (const [i] of DESIGNS.entries())
    await inAdded(designs.nth(i), `design ${String(i)}`)

  // the whole book's Cover cell
  await page.keyboard.press('Escape')
  await expect(list(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Whole book' }).click()
  const cell = page
    .getByRole('region', { name: 'Whole book' })
    .getByRole('list')
    .getByRole('listitem', { name: 'Cover', exact: true })
  await expect(cell).toBeVisible()
  await inAdded(cell.locator('.pk-cover-title'), 'Cover cell')
})

test('CV24 by paint: the title is drawn in the added face, not the interface face', async ({
  page,
}) => {
  await open(page, 'Font added')
  await page.keyboard.press('Escape')
  await expect(list(page)).toHaveCount(0)
  const front = face(page, 'front')
  const added = await front.screenshot()
  // the same title, weight and size in the built-in face (inline, not through React: nothing else moves)
  await title(page).evaluate((el) => {
    ;(el as HTMLElement).style.fontFamily = 'var(--font-ui)'
  })
  expect(await family(title(page))).toBe('Schibsted Grotesk')
  expect(await css(title(page), 'font-weight')).toBe('400')
  const builtIn = await front.screenshot()
  expect(added.equals(builtIn)).toBe(false)
  // and back: the added face draws the same pixels again
  await title(page).evaluate((el, f) => {
    ;(el as HTMLElement).style.fontFamily = `'${f}', var(--font-ui)`
  }, ADDED)
  expect((await front.screenshot()).equals(added)).toBe(true)
})

test('CV24: one step of Undo takes the title back to the design`s face; the font stays in the list; Redo', async ({
  page,
}) => {
  await open(page, 'Font added')
  await page.keyboard.press('Escape')
  await expect(list(page)).toHaveCount(0)
  const undo = page.getByRole('button', { name: 'Undo', exact: true })
  // RAC shows a tooltip after a pointer move (hover modality)
  await page.mouse.move(0, 0)
  await undo.hover()
  await expect(page.getByRole('tooltip')).toContainText(
    'Undo Change the title font',
  )
  await undo.click()
  await expect(fontButton(page)).toHaveAccessibleName(
    'Title font: Schibsted Grotesk',
  )
  expect(await family(title(page))).toBe('Schibsted Grotesk')
  expect(await css(title(page), 'font-weight')).toBe('600')
  expect(await family(spineText(page))).toBe('Schibsted Grotesk')
  expect(await css(spineText(page), 'font-weight')).toBe('600')
  await fontButton(page).click()
  await expect(fonts(page).getByRole('option')).toHaveText(ROWS)
  await expect(row(page, LATO.name)).toHaveAttribute('aria-selected', 'false')
  await expect(row(page, 'Schibsted Grotesk')).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Redo', exact: true }).click()
  await expect(fontButton(page)).toHaveAccessibleName('Title font: Lato')
  await inAdded(title(page), 'title after Redo')
  await inAdded(spineText(page), 'spine after Redo')
})

test('CV25: the added font the title does not use: its row without the tick, the tick on Schibsted Grotesk', async ({
  page,
}) => {
  await open(page, 'Added font the title does not use')
  await expect(list(page)).toBeVisible()
  const l = await box(list(page))
  near(l.height, 375, 'list height')
  near(l.y + l.height, 728, 'list bottom')
  await expect(inBook(page).last()).toHaveText(LATO.name)
  const lato = row(page, LATO.name)
  await inAdded(lato, 'row')
  await expect(lato).toHaveAttribute('aria-selected', 'false')
  await expect(lato.locator('svg')).toHaveCount(0)
  expect(await css(lato, 'background-color')).toBe('rgba(0, 0, 0, 0)')
  const current = row(page, 'Schibsted Grotesk')
  await expect(current).toHaveAttribute('aria-selected', 'true')
  near((await box(current.locator('svg'))).width, 13, 'tick')
  await expect(fontButton(page)).toHaveAccessibleName(
    'Title font: Schibsted Grotesk',
  )
  expect(await family(title(page))).toBe('Schibsted Grotesk')
  expect(await css(title(page), 'font-weight')).toBe('600')

  // picking it sets the title in it and closes the list
  await lato.click()
  await expect(list(page)).toHaveCount(0)
  await expect(fontButton(page)).toHaveAccessibleName('Title font: Lato')
  await inAdded(title(page), 'title')
})

test('the row`s words come from inside the file: the sample gives Lato; no name table gives the file`s name', () => {
  const bytes = readFileSync(SAMPLE)
  const buf = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  )
  expect(fontNameOf(buf, 'Lato-Regular.ttf')).toBe('Lato')
  expect(fontNameOf(buf, 'renamed.ttf')).toBe('Lato')
  expect(fontNameOf(new ArrayBuffer(64), 'My Font.otf')).toBe('My Font')
})

test('Credits lists Lato; the font and its licence ship beside each other', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/credits`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  const faces = page.getByRole('region', { name: 'Typefaces' })
  const lato = faces.getByRole('listitem').filter({ hasText: 'Lato' })
  await expect(lato).toContainText(
    'Łukasz Dziedzic, 2010–2015; the sample of an added font',
  )
  const link = lato.getByRole('link', { name: 'SIL OFL 1.1' })
  const licence = new URL((await link.getAttribute('href')) ?? '', page.url())
  expect(licence.pathname).toBe(`${NEXT}fonts/sample/OFL-Lato.txt`)
  const text = await page.request.get(licence.href)
  expect(text.ok()).toBe(true)
  expect(await text.text()).toContain('Open Font License')
  const font = await page.request.get(
    new URL('Lato-Regular.ttf', licence.href).href,
  )
  expect(font.ok()).toBe(true)
  expect((await font.body()).byteLength).toBe(657212)
})
