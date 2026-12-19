import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's templates on the Layouts sheet (redesign stage rd-book, item B12; Designer spec rd-book §3
// TemplateCell, §4.6, §6 B12; Studio hand-off 4.6, `04b`): LS06–LS08 on `#/full/layouts-shuffle`. Numbers:
// the Studio's `04b` as measured (rd-book out/measure.json).

const NEXT = '/uikit/'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const SURFACE = 'rgb(250, 251, 248)'
const TINT_ON = 'rgba(18, 19, 17, 0.1)'
const CONTACT = 'rgba(18, 19, 17, 0.18) 0px 1px 1px 0px'
const TILE_HOVER = `rgba(18, 19, 17, 0.3) 0px 0px 0px 1px, ${CONTACT}`
const EMPTY_LINE =
  'Save as template keeps this spread’s frames for other spreads.'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/layouts-shuffle?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(page.locator('.pk-ontable-paper')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

async function nearBox(
  loc: Locator,
  want: { x?: number; y?: number; width?: number; height?: number },
  what: string,
) {
  const b = await box(loc)
  for (const k of ['x', 'y', 'width', 'height'] as const) {
    const w = want[k]
    if (w !== undefined) near(b[k], w, `${what} ${k}`)
  }
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const sheet = (page: Page) =>
  page.getByRole('complementary', { name: 'Layouts' })
const tab = (page: Page, name: RegExp) =>
  sheet(page)
    .getByRole('radiogroup', { name: 'Layouts or my templates' })
    .getByRole('radio', { name })
const chip = (page: Page, name: string) =>
  sheet(page)
    .getByRole('radiogroup', { name: 'Photos on the spread' })
    .getByRole('radio', { name, exact: true })
const mine = (page: Page) =>
  sheet(page)
    .getByRole('radiogroup', { name: 'My templates', exact: true })
    .getByRole('radio')
const cells = (page: Page) => sheet(page).locator('.pk-tcell')
const cell = (page: Page, name: string) =>
  cells(page).filter({
    has: page.getByRole('radio', { name, exact: true }),
  })
const more = (page: Page, name: string) =>
  cell(page, name).getByRole('button', { name: /Rename…, Duplicate, Delete/ })
const menu = (page: Page) => page.getByRole('menu')
const field = (page: Page) =>
  sheet(page).getByRole('textbox', { name: 'Template name' })
const names = (loc: Locator) =>
  loc.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
const toast = (page: Page) => page.locator('.pk-toast')

/** Ink somewhere along a line of the box: the darkest of the points, as a 0–255 channel. */
async function darkest(loc: Locator, y: number, from: number, to: number) {
  const pts = Array.from({ length: to - from }, (_, i) => ({ x: from + i, y }))
  const px = await pixelsAt(loc, pts)
  return Math.min(...px.map((c) => Math.max(c[0] ?? 0, c[1] ?? 0, c[2] ?? 0)))
}

test.describe('LS06 My templates', () => {
  test('two template cells of 04b, the menu of Three tall 176 wide at (1250, 260), drawn on top', async ({
    page,
  }) => {
    await open(page, 'My templates')
    await expect(tab(page, /^My templates/)).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(await names(mine(page))).toEqual(['Wave and two', 'Three tall'])

    // cells 154 × 80.75 from y 173; the name row 22 tall 3 px into the cell's 4 px gap
    for (const [name, x] of [
      ['Wave and two', 1102],
      ['Three tall', 1268],
    ] as const) {
      await nearBox(
        cell(page, name),
        { x, y: 173, width: 154, height: 80.75 },
        `${name} cell`,
      )
      await nearBox(
        cell(page, name).locator('.pk-lsheet-tile'),
        { x, y: 173, width: 154, height: 57.75 },
        `${name} tile`,
      )
      const row = cell(page, name).locator('.pk-tcell-row')
      await nearBox(
        row,
        { x, y: 231.75, width: 154, height: 22 },
        `${name} row`,
      )
      const word = cell(page, name).locator('.pk-tcell-name')
      await expect(word).toHaveText(name)
      await nearBox(word, { x, y: 236.15 }, `${name} name`)
      expect(await css(word, 'font-size')).toBe('12px')
      expect(await css(word, 'color')).toBe(INK_2)

      // "…" 24 × 22, radius 6, --ink-2, its right edge 4 px outside the tile's
      const btn = more(page, name)
      await nearBox(
        btn,
        { x: x + 154 + 4 - 24, y: 231.75, width: 24, height: 22 },
        `${name} …`,
      )
      expect(await css(btn, 'border-radius')).toBe('6px')
      expect(await css(btn, 'color')).toBe(INK_2)
      await nearBox(btn.locator('svg'), { width: 14, height: 14 }, '… glyph')
    }

    // the open one: --tint-on, its tile drawn as under the pointer (no lift)
    await expect(more(page, 'Three tall')).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(await css(more(page, 'Three tall'), 'background-color')).toBe(
      TINT_ON,
    )
    expect(
      await css(
        cell(page, 'Three tall').locator('.pk-lsheet-tile'),
        'box-shadow',
      ),
    ).toBe(TILE_HOVER)

    // the menu: 176 × 107 at (1250, 260), 6 px under the "…", right edges together; rows 28, a rule, Delete
    await nearBox(
      menu(page),
      { x: 1250, y: 260, width: 176, height: 107 },
      'menu',
    )
    const b = await box(more(page, 'Three tall'))
    const m = await box(menu(page))
    near(m.x + m.width, b.x + b.width, 'menu right edge')
    near(m.y - (b.y + b.height), 6, 'menu under the …')
    await expect(menu(page).getByRole('menuitem')).toHaveText([
      'Rename…',
      'Duplicate',
      'Delete',
    ])
    for (const [name, y] of [
      ['Rename…', 266],
      ['Duplicate', 294],
      ['Delete', 333],
    ] as const) {
      await nearBox(
        menu(page).getByRole('menuitem', { name }),
        { x: 1256, y, width: 164, height: 28 },
        name,
      )
    }
    await expect(menu(page).getByRole('separator')).toHaveCount(1)

    // paint: the menu's ground is the surface, its words are ink, and nothing covers it
    const [ground] = await pixelsAt(menu(page), [{ x: 170, y: 3 }])
    expect(`rgb(${(ground ?? []).slice(0, 3).join(', ')})`).toBe(SURFACE)
    expect(await darkest(menu(page), 20, 16, 70)).toBeLessThan(90)
    const hit = await page.evaluate(
      () =>
        document.elementFromPoint(1300, 280)?.closest('[role="menuitem"]')
          ?.textContent,
    )
    expect(hit).toBe('Rename…')

    // Esc closes it, focus on the "…"
    await page.keyboard.press('Escape')
    await expect(menu(page)).toHaveCount(0)
    await expect(more(page, 'Three tall')).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  })

  test('Rename…: the field in the name line; Enter keeps, Esc and an empty name put the old one back', async ({
    page,
  }) => {
    await open(page, 'My templates')
    await menu(page).getByRole('menuitem', { name: 'Rename…' }).click()
    await expect(field(page)).toBeFocused()
    await expect(more(page, 'Three tall')).toHaveCount(0)
    await page.keyboard.type('Beach trio')
    await page.keyboard.press('Enter')
    await expect(field(page)).toHaveCount(0)
    expect(await names(mine(page))).toEqual(['Wave and two', 'Beach trio'])
    await expect(more(page, 'Beach trio')).toBeFocused()

    // Esc puts the old name back
    await page.keyboard.press('Enter')
    await menu(page).getByRole('menuitem', { name: 'Rename…' }).click()
    await expect(field(page)).toBeFocused()
    await page.keyboard.type('Nope')
    await page.keyboard.press('Escape')
    await expect(field(page)).toHaveCount(0)
    expect(await names(mine(page))).toEqual(['Wave and two', 'Beach trio'])
    await expect(sheet(page)).toBeVisible()

    // an empty name too; leaving keeps a typed one
    await more(page, 'Beach trio').click()
    await menu(page).getByRole('menuitem', { name: 'Rename…' }).click()
    await expect(field(page)).toBeFocused()
    await page.keyboard.press('Backspace')
    await page.keyboard.press('Enter')
    await expect(field(page)).toHaveCount(0)
    expect(await names(mine(page))).toEqual(['Wave and two', 'Beach trio'])
    await more(page, 'Beach trio').click()
    await menu(page).getByRole('menuitem', { name: 'Rename…' }).click()
    await expect(field(page)).toBeFocused()
    await page.keyboard.type('Shore')
    await sheet(page).locator('.pk-lsheet-h h2').click()
    await expect(field(page)).toHaveCount(0)
    expect(await names(mine(page))).toEqual(['Wave and two', 'Shore'])
  })

  test('Duplicate adds “Three tall copy” after it; the tab counts 3', async ({
    page,
  }) => {
    await open(page, 'My templates')
    await menu(page).getByRole('menuitem', { name: 'Duplicate' }).click()
    expect(await names(mine(page))).toEqual([
      'Wave and two',
      'Three tall',
      'Three tall copy',
    ])
    await expect(tab(page, /^My templates/)).toHaveText('My templates3')
    await nearBox(
      cell(page, 'Three tall copy'),
      { x: 1102, y: 173 + 80.75 + 6 },
      'copy cell',
    )
  })

  test('Delete: the toast “Three tall” deleted with Undo, which puts it back in its place', async ({
    page,
  }) => {
    await open(page, 'My templates')
    await page.keyboard.press('Escape')
    await expect(menu(page)).toHaveCount(0)
    await more(page, 'Wave and two').click()
    await menu(page).getByRole('menuitem', { name: 'Delete' }).click()
    expect(await names(mine(page))).toEqual(['Three tall'])
    await expect(tab(page, /^My templates/)).toHaveText('My templates1')
    await expect(toast(page)).toHaveCount(1)
    await expect(toast(page)).toContainText('“Wave and two” deleted')

    await more(page, 'Three tall').click()
    await menu(page).getByRole('menuitem', { name: 'Delete' }).click()
    await expect(toast(page)).toHaveCount(1)
    await expect(toast(page)).toContainText('“Three tall” deleted')
    await expect(sheet(page).getByText('No templates yet')).toBeVisible()

    await toast(page).getByRole('button', { name: 'Undo' }).click()
    expect(await names(mine(page))).toEqual(['Three tall'])
    await expect(tab(page, /^My templates/)).toHaveText('My templates1')
  })

  test('Save as template: Template 3 on My templates, open for typing', async ({
    page,
  }) => {
    await open(page, 'My templates')
    await page.keyboard.press('Escape')
    await expect(menu(page)).toHaveCount(0)
    await tab(page, /^All/).click()
    await sheet(page).getByRole('button', { name: 'Save as template' }).click()
    await expect(tab(page, /^My templates/)).toHaveAttribute(
      'aria-checked',
      'true',
    )
    await expect(tab(page, /^My templates/)).toHaveText('My templates3')
    await expect(field(page)).toBeFocused()
    await expect(field(page)).toHaveValue('Template 3')
    expect(
      await field(page).evaluate((el: HTMLInputElement) => [
        el.selectionStart,
        el.selectionEnd,
      ]),
    ).toEqual([0, 'Template 3'.length])
    // the spread's own layout, Hero + grid: five frames
    await expect(cells(page).nth(2).locator('.pk-lsheet-tile i')).toHaveCount(5)
    await page.keyboard.type('Waimea')
    await page.keyboard.press('Enter')
    expect(await names(mine(page))).toEqual([
      'Wave and two',
      'Three tall',
      'Waimea',
    ])
  })
})

test.describe('LS07 Template renamed', () => {
  test('the name of Three tall is a field of the same 22 px: radius 6, inset 1.5 px ink, all selected', async ({
    page,
  }) => {
    await open(page, 'Template renamed')
    await expect(field(page)).toBeFocused()
    await expect(field(page)).toHaveValue('Three tall')
    expect(
      await field(page).evaluate((el: HTMLInputElement) => [
        el.selectionStart,
        el.selectionEnd,
      ]),
    ).toEqual([0, 'Three tall'.length])
    await nearBox(
      field(page),
      { x: 1268, y: 231.75, width: 154, height: 22 },
      'field',
    )
    expect(await css(field(page), 'border-radius')).toBe('6px')
    expect(await css(field(page), 'box-shadow')).toBe(
      `${INK} 0px 0px 0px 1.5px inset`,
    )
    expect(await css(field(page), 'background-color')).toBe(SURFACE)
    expect(await css(field(page), 'padding')).toBe('0px 6px')
    expect(await css(field(page), 'font-size')).toBe('12px')
    expect(await css(field(page), 'color')).toBe(INK)
    await expect(more(page, 'Three tall')).toHaveCount(0)
    await expect(more(page, 'Wave and two')).toBeVisible()
  })
})

test.describe('LS08 No templates', () => {
  test('the empty state in the tiles’ place: No templates yet 13.5 / 600 and its line 12.5, painted', async ({
    page,
  }) => {
    await open(page, 'No templates')
    await expect(tab(page, /^My templates/)).toHaveText('My templates0')
    await expect(cells(page)).toHaveCount(0)
    const empty = sheet(page).locator('.pk-empty')
    const title = empty.locator('.pk-empty-title')
    const line = empty.locator('.pk-empty-text')
    await expect(title).toHaveText('No templates yet')
    await expect(line).toHaveText(EMPTY_LINE)
    await nearBox(empty, { x: 1084, y: 173, width: 356 }, 'empty state')
    await nearBox(title, { x: 1102, y: 177 }, 'title')
    expect(await css(empty, 'padding')).toBe('4px 18px 14px')
    expect(await css(title, 'font-size')).toBe('13.5px')
    expect(await css(title, 'font-weight')).toBe('600')
    expect(await css(title, 'color')).toBe(INK)
    expect(await css(line, 'font-size')).toBe('12.5px')
    expect(await css(line, 'color')).toBe(INK_2)
    const t = await box(title)
    const l = await box(line)
    near(l.y - (t.y + t.height), 6, 'line under the title')
    await expect(
      sheet(page).getByRole('button', { name: 'Save as template' }),
    ).toBeVisible()

    // paint: the words are drawn on the sheet's ground
    const [ground] = await pixelsAt(empty, [{ x: 300, y: 2 }])
    expect(`rgb(${(ground ?? []).slice(0, 3).join(', ')})`).toBe(SURFACE)
    expect(await darkest(empty, 4 + t.height / 2, 18, 120)).toBeLessThan(90)
    expect(
      // the middle of its first line (12.5 × 1.45; the sentence takes two)
      await darkest(empty, l.y - t.y + 4 + 9, 18, 120),
    ).toBeLessThan(170)

    // a chip with none on a book that has templates: `No templates for 3 photos` with the same line
    await sheet(page).getByRole('button', { name: 'Save as template' }).click()
    await page.keyboard.press('Enter')
    await expect(mine(page)).toHaveCount(1)
    await chip(page, '3').click()
    await expect(title).toHaveText('No templates for 3 photos')
    await expect(line).toHaveText(EMPTY_LINE)
    await chip(page, '4+').click()
    await expect(mine(page)).toHaveCount(1)
    await chip(page, '2').click()
    await expect(title).toHaveText('No templates for 2 photos')
  })
})

// M356 (rd-prod-w2 p9, Round 136): the book demo's templates, toasts and sheet across the pager's turn and the
// whole book, as prod keeps them. The Designer's repro: `spread-list-panel` Book, the fourth cell opened.
test.describe('M356 the book demo across the pager’s turn', () => {
  const spreadBar = (page: Page) =>
    page.getByRole('toolbar', { name: 'Spread' })
  const pagerLabel = (page: Page) => spreadBar(page).locator('.pk-pager-label')
  const status = (page: Page) => page.getByText(/^Already in My templates/)

  async function openPair(page: Page) {
    await page.goto(`${NEXT}#/full/spread-list-panel?scenario=Book`)
    await expect(page.locator('.pk-fp-cell').first()).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await page
      .locator('.pk-fp-cell')
      .nth(3)
      .locator('.pk-fp-paper')
      .first()
      .dblclick()
    await expect(spreadBar(page)).toBeVisible()
    await spreadBar(page).getByRole('button', { name: 'All layouts' }).click()
    await expect(sheet(page)).toBeVisible()
  }

  async function saveNamed(page: Page, name: string) {
    await sheet(page).getByRole('button', { name: 'Save as template' }).click()
    await expect(field(page)).toBeFocused()
    await expect(field(page)).toHaveValue(name)
    await page.keyboard.press('Enter')
    await expect(field(page)).toHaveCount(0)
  }

  async function turn(page: Page) {
    const was = (await pagerLabel(page).textContent()) ?? ''
    await spreadBar(page).locator('.pk-pager-btn').nth(1).click()
    await expect(pagerLabel(page)).not.toHaveText(was)
    await expect(sheet(page)).toBeVisible()
  }

  async function remove(page: Page, name: string) {
    await more(page, name).click()
    await menu(page).getByRole('menuitem', { name: 'Delete' }).click()
  }

  test('save, the next pair, another layout saved: Template 3 and Template 4, the name open; Delete removes only the second', async ({
    page,
  }) => {
    await openPair(page)
    await saveNamed(page, 'Template 3')
    await turn(page)
    await tab(page, /^All/).click()
    await sheet(page)
      .getByRole('radiogroup', { name: 'Layouts' })
      .getByRole('radio', { name: 'Offset pair', exact: true })
      .click()
    await saveNamed(page, 'Template 4')
    expect(await names(mine(page))).toEqual([
      'Wave and two',
      'Three tall',
      'Template 3',
      'Template 4',
    ])
    await expect(tab(page, /^My templates/)).toHaveText('My templates4')
    await remove(page, 'Template 4')
    expect(await names(mine(page))).toEqual([
      'Wave and two',
      'Three tall',
      'Template 3',
    ])
    await expect(tab(page, /^My templates/)).toHaveText('My templates3')
  })

  test('the Delete toast stays through the turn and its Undo puts the template back on the next pair', async ({
    page,
  }) => {
    await openPair(page)
    await saveNamed(page, 'Template 3')
    await remove(page, 'Template 3')
    const deleted = toast(page).filter({ hasText: '“Template 3” deleted' })
    await expect(deleted).toHaveCount(1)
    await turn(page)
    await expect(deleted).toHaveCount(1)
    await expect(tab(page, /^My templates/)).toHaveText('My templates2')
    await deleted.getByRole('button', { name: 'Undo' }).click()
    expect(await names(mine(page))).toEqual([
      'Wave and two',
      'Three tall',
      'Template 3',
    ])
    await expect(tab(page, /^My templates/)).toHaveText('My templates3')
  })

  test('Whole book with the status standing, then the same pair: the sheet closed, no status', async ({
    page,
  }) => {
    await openPair(page)
    await saveNamed(page, 'Template 3')
    await sheet(page).getByRole('button', { name: 'Save as template' }).click()
    await expect(status(page)).toHaveText(
      'Already in My templates as “Template 3”',
    )
    await page.getByRole('button', { name: 'Whole book' }).first().click()
    await expect(spreadBar(page)).toHaveCount(0)
    await page
      .locator('.pk-fp-cell')
      .nth(3)
      .locator('.pk-fp-paper')
      .first()
      .dblclick()
    await expect(spreadBar(page)).toBeVisible()
    await expect(sheet(page)).toHaveCount(0)
    await expect(status(page)).toHaveCount(0)
    await expect(
      spreadBar(page).getByRole('button', { name: 'All layouts' }),
    ).toHaveAttribute('aria-pressed', 'false')
  })
})
