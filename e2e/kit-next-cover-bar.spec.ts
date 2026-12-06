import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'
import { COLOURS, DESIGNS, FONTS } from '../uikit/next/src/cover/demo/cover'

// The Cover bar (redesign stage rd-cover, item C3): spec rd-cover 3 (`CoverBar`, `FontButton`, `FontList`), 4.8
// (one Tab stop a group, ← → inside), 6 (C3), scenario CV02; rd-cover-1 4.9.0 (the list's left edge is the rule
// from the spine's note, not a number); rd-cover-2 6 (the near-black picked). Colours exact, sizes ≤ 0.5 px.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const INK_3 = 'rgb(142, 146, 139)'
const FILL = 'rgba(18, 19, 17, 0.055)'
const RING =
  'rgb(250, 251, 248) 0px 0px 0px 2px, rgb(18, 19, 17) 0px 0px 0px 4px'
const DESIGN_REST =
  'rgba(18, 19, 17, 0.18) 0px 1px 1px 0px, rgba(18, 19, 17, 0.1) 0px 0px 0px 1px'
const NEAR_BLACK = '#1d1d1f'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/cover-editor?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const bar = (page: Page) => page.getByRole('toolbar', { name: 'Cover' })
const group = (page: Page, name: string) =>
  bar(page).getByRole('group', { name, exact: true })
const fontButton = (page: Page) =>
  page.getByRole('button', { name: /^Title font: / })
const list = (page: Page) => page.locator('.pk-fontlist')
const fonts = (page: Page) => page.getByRole('listbox', { name: 'Fonts' })
const row = (page: Page, name: string) =>
  fonts(page).getByRole('option', { name, exact: true })
const note = (page: Page) => page.locator('.pk-coverset .pk-tnote')
const front = (page: Page) =>
  page.locator('.pk-coverset-face[data-face="front"] .pk-cover')
const title = (page: Page) => front(page).locator('.pk-cover-title')

async function box(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const near = (got: number, want: number, what: string) => {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

test('CV01: the bar 927 × 48 at x 256.5 with its pager, rules and three labelled groups', async ({
  page,
}) => {
  await open(page, 'Cover')
  const b = await box(bar(page))
  near(b.x, 256.5, 'bar x')
  near(b.width, 927, 'bar width')
  near(b.height, 48, 'bar height')
  // the bar stands 16 px above the table's lower edge
  const t = await box(page.getByRole('main', { name: 'Table' }))
  near(t.y + t.height - (b.y + b.height), 16, 'bar to the table edge')
  near((await box(bar(page).locator('.pk-pager'))).width, 98, 'pager')
  await expect(bar(page).locator('.pk-pager-label')).toHaveText('Cover')
  await expect(
    bar(page).getByRole('button', { name: 'Previous spread' }),
  ).toBeDisabled()
  const rules = bar(page).locator('.pk-bar-rule')
  await expect(rules).toHaveCount(3)
  for (const r of await rules.all()) {
    const rb = await box(r)
    near(rb.width, 1, 'rule width')
    near(rb.height, 20, 'rule height')
    expect(await css(r, 'background-color')).toBe('rgba(18, 19, 17, 0.12)')
    expect(await css(r, 'margin-left')).toBe('8px')
    expect(await css(r, 'margin-right')).toBe('8px')
  }
  for (const [name, w] of [
    ['Title font', 245],
    ['Design', 264],
    ['Colour', 241],
  ] as const) {
    const g = group(page, name)
    near((await box(g)).width, w, `${name} group`)
    expect(await css(g, 'gap')).toBe('9px')
    const label = g.locator('.pk-coverbar-label')
    await expect(label).toHaveText(name)
    expect(await css(label, 'font-size')).toBe('12px')
    expect(await css(label, 'color')).toBe(INK_2)
    expect(await css(label, 'padding')).toBe('0px 8px 0px 4px')
  }
})

test('CV01: the font button, the four designs and the six colours as drawn', async ({
  page,
}) => {
  await open(page, 'Cover')
  const btn = fontButton(page)
  await expect(btn).toHaveAccessibleName('Title font: Schibsted Grotesk')
  const fb = await box(btn)
  near(fb.width, 168, 'font button width')
  near(fb.height, 32, 'font button height')
  expect(await css(btn, 'border-radius')).toBe('10px')
  expect(await css(btn, 'box-shadow')).toBe(
    'rgba(18, 19, 17, 0.16) 0px 0px 0px 1px inset',
  )
  expect(await css(btn, 'font-weight')).toBe('500')
  expect(await css(btn, 'font-size')).toBe('14px')
  const caret = await box(btn.locator('svg'))
  near(caret.width, 11, 'caret')

  const designs = group(page, 'Design').getByRole('button')
  await expect(designs).toHaveCount(4)
  let x0 = (await box(designs.nth(0))).x - 52
  for (const [i, d] of DESIGNS.entries()) {
    const el = designs.nth(i)
    await expect(el).toHaveAccessibleName(d.name)
    const db = await box(el)
    near(db.width, 43, `${d.name} width`)
    near(db.height, 32, `${d.name} height`)
    near(db.x - x0, 52, `${d.name} pitch`)
    x0 = db.x
    expect(await css(el, 'border-radius')).toBe('2px')
    await expect(el).toHaveAttribute('aria-pressed', String(i === 0))
    expect(await css(el, 'box-shadow')).toBe(i === 0 ? RING : DESIGN_REST)
    await expect(el.locator('.pk-cover')).toHaveAttribute('data-design', d.id)
  }
  const swatches = group(page, 'Colour').getByRole('button')
  await expect(swatches).toHaveCount(6)
  const edge = 'rgba(18, 19, 17, 0.14) 0px 0px 0px 1px inset'
  x0 = (await box(swatches.nth(0))).x - 31
  for (const [i, c] of COLOURS.entries()) {
    const el = swatches.nth(i)
    await expect(el).toHaveAccessibleName(c)
    const sb = await box(el)
    near(sb.width, 22, `${c} width`)
    near(sb.height, 22, `${c} height`)
    near(sb.x - x0, 31, `${c} pitch`)
    x0 = sb.x
    expect(await css(el, 'border-radius')).toBe('50%')
    await expect(el).toHaveAttribute('aria-pressed', String(i === 0))
    // the current one: the double ring in place of its own edge
    expect(await css(el, 'box-shadow')).toBe(i === 0 ? RING : 'none')
    expect(await css(el.locator('i'), 'box-shadow')).toBe(
      i === 0 ? 'none' : edge,
    )
    expect(await css(el.locator('i'), 'background-color')).toBe(
      await page.evaluate((hex) => {
        const s = document.createElement('i').style
        s.color = hex
        return s.color
      }, c),
    )
  }
  // the list is closed at rest
  await expect(list(page)).toHaveCount(0)
})

test('CV02: the font list stands 10 px above the bar, 12 px clear of the spine note, with its rows', async ({
  page,
}) => {
  await open(page, 'Title font list')
  await expect(list(page)).toBeVisible()
  const btn = fontButton(page)
  await expect(btn).toHaveAttribute('aria-expanded', 'true')
  expect(await css(btn, 'box-shadow')).toBe(`${INK} 0px 0px 0px 1.5px inset`)
  const l = await box(list(page))
  const b = await box(bar(page))
  const f = await box(btn)
  const n = await box(note(page))
  // rd-cover-1 4.9.0: the rule, not the number: the button's left, moved left until 12 px before the note
  near(l.x, Math.min(f.x, n.x - 12 - 240), 'list left')
  expect(l.x).toBeLessThan(f.x)
  near(n.x - (l.x + l.width), 12, 'list to the note')
  near(l.width, 240, 'list width')
  near(l.height, 343, 'list height')
  near(b.y - (l.y + l.height), 10, 'list above the bar')
  expect(await css(list(page), 'padding')).toBe('8px 6px 6px')
  expect(await css(list(page), 'border-radius')).toBe('12px')
  expect(await css(list(page), 'background-color')).toBe('rgb(250, 251, 248)')

  const search = list(page).getByRole('searchbox', { name: 'Search fonts' })
  await expect(search).toHaveAttribute('placeholder', 'Search fonts')
  const s = await box(list(page).locator('.pk-search'))
  near(s.width, 224, 'search width')
  near(s.height, 32, 'search height')

  const heads = list(page).locator('.pk-list-head')
  await expect(heads).toHaveText(['In this book', 'More fonts'])
  for (const h of await heads.all()) {
    near((await box(h)).height, 26, 'heading height')
    expect(await css(h, 'font-size')).toBe('11.5px')
    expect(await css(h, 'font-weight')).toBe('500')
    expect(await css(h, 'color')).toBe(INK_3)
  }
  const rows = fonts(page).getByRole('option')
  await expect(rows).toHaveText(FONTS.map((x) => x.name))
  for (const [i, font] of FONTS.entries()) {
    const r = rows.nth(i)
    const rb = await box(r)
    near(rb.height, 32, `${font.name} height`)
    near(rb.width, 228, `${font.name} width`)
    expect(await css(r, 'border-radius')).toBe('7px')
    expect(await css(r, 'padding')).toBe('0px 10px')
    expect(await css(r, 'font-size')).toBe('17px')
    // each row in its own face
    expect((await css(r, 'font-family')).replaceAll('"', '')).toBe(
      font.family.replaceAll("'", ''),
    )
    expect(await css(r, 'font-style')).toBe(font.italic ? 'italic' : 'normal')
  }
  const current = row(page, 'Schibsted Grotesk')
  await expect(current).toHaveAttribute('aria-selected', 'true')
  expect(await css(current, 'background-color')).toBe(FILL)
  near((await box(current.locator('svg'))).width, 13, 'tick')
  await expect(row(page, 'Newsreader').locator('svg')).toHaveCount(0)
  // the rule, then the add row (drawn, inert in the kit)
  const rule = list(page).locator('.pk-fontlist-rule')
  near((await box(rule)).height, 1, 'rule')
  const add = list(page).getByRole('button', { name: 'Add a font file' })
  await expect(add).toHaveAccessibleDescription('.ttf, .otf')
  await expect(add).toContainText('Add a font file…')
  near((await box(add)).height, 34, 'add row height')
  await add.click()
  await expect(list(page)).toBeVisible()
  await expect(current).toHaveAttribute('aria-selected', 'true')
})

test('CV02: a font picked by a click sets the title and closes the list; a search with no match says so', async ({
  page,
}) => {
  await open(page, 'Title font list')
  const search = list(page).getByRole('searchbox', { name: 'Search fonts' })
  await search.fill('zzz')
  // React Aria's empty state stands in the list as its one row
  await expect(fonts(page).getByRole('option')).toHaveText(['No fonts found'])
  await expect(list(page).locator('.pk-list-head')).toHaveCount(0)
  await search.fill('lo')
  await expect(fonts(page).getByRole('option')).toHaveText(['Lora'])
  await expect(list(page).locator('.pk-list-head')).toHaveText(['More fonts'])
  await row(page, 'Lora').click()
  await expect(list(page)).toHaveCount(0)
  await expect(fontButton(page)).toHaveAccessibleName('Title font: Lora')
  expect(await css(title(page), 'font-family')).toBe('Lora, serif')
})

test('keyboard: Enter opens the list on the title font, ↓ and Enter pick, Esc closes with focus on the button', async ({
  page,
}) => {
  await open(page, 'Cover')
  await fontButton(page).focus()
  await page.keyboard.press('Enter')
  await expect(list(page)).toBeVisible()
  await expect(row(page, 'Schibsted Grotesk')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await expect(row(page, 'Newsreader Italic')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(list(page)).toHaveCount(0)
  await expect(fontButton(page)).toBeFocused()
  await expect(fontButton(page)).toHaveAccessibleName(
    'Title font: Newsreader Italic',
  )
  expect(await css(title(page), 'font-family')).toBe('Newsreader, serif')
  expect(await css(title(page), 'font-style')).toBe('italic')

  await page.keyboard.press('Enter')
  await expect(row(page, 'Newsreader Italic')).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Escape')
  await expect(list(page)).toHaveCount(0)
  await expect(fontButton(page)).toBeFocused()
  await expect(fontButton(page)).toHaveAccessibleName(
    'Title font: Newsreader Italic',
  )
  // Enter on the title's own row closes and changes nothing
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(list(page)).toHaveCount(0)
  await expect(fontButton(page)).toHaveAccessibleName(
    'Title font: Newsreader Italic',
  )
})

test('keyboard: one Tab stop a group, ← → inside; Space picks a design', async ({
  page,
}) => {
  await open(page, 'Cover')
  const designs = group(page, 'Design').getByRole('button')
  const swatches = group(page, 'Colour').getByRole('button')
  await fontButton(page).focus()
  await page.keyboard.press('Tab')
  await expect(designs.nth(0)).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(designs.nth(1)).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(designs.nth(0)).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Tab')
  await expect(swatches.nth(0)).toBeFocused()
  await page.keyboard.press('End')
  await expect(swatches.nth(5)).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  // the group's stop is where focus last was
  await expect(designs.nth(1)).toBeFocused()
  await page.keyboard.press('Space')
  await expect(designs.nth(1)).toHaveAttribute('aria-pressed', 'true')
  await expect(designs.nth(0)).toHaveAttribute('aria-pressed', 'false')
  await expect(front(page)).toHaveAttribute('data-design', 'B')
})

test('a design or a colour picked repaints the three faces and the Cover cell; the near-black (rd-cover-2)', async ({
  page,
}) => {
  await open(page, 'Cover')
  await group(page, 'Design')
    .getByRole('button', { name: 'Cloth with a photo' })
    .click()
  const dark = group(page, 'Colour').getByRole('button', { name: NEAR_BLACK })
  await dark.click()
  // rd-cover-2 6: the near-black's swatch keeps the double ring
  await expect(dark).toHaveAttribute('aria-pressed', 'true')
  expect(await css(dark, 'box-shadow')).toBe(RING)
  // the four designs redrawn in it
  for (const d of await group(page, 'Design').locator('.pk-cover').all())
    expect(await css(d, '--cloth')).toBe(NEAR_BLACK)
  for (const which of ['front', 'back'] as const) {
    const f = page.locator(`.pk-coverset-face[data-face="${which}"] .pk-cover`)
    await expect(f).toHaveAttribute('data-design', 'B')
    expect(await css(f, '--cloth')).toBe(NEAR_BLACK)
  }
  expect(
    await css(
      page.locator('.pk-coverset-face[data-face="spine"]'),
      'background-color',
    ),
  ).toBe('rgb(29, 29, 31)')
  await page.getByRole('button', { name: 'Whole book' }).click()
  const cell = page
    .getByRole('region', { name: 'Whole book' })
    .locator('.pk-cover[data-face="front"]')
  await expect(cell).toHaveAttribute('data-design', 'B')
  expect(await css(cell, '--cloth')).toBe(NEAR_BLACK)
})

test('by paint: the bar shows its swatches and the open list covers the cover under it', async ({
  page,
}) => {
  await open(page, 'Title font list')
  const b = await box(bar(page))
  const swatches = group(page, 'Colour').getByRole('button')
  const centres = []
  for (const s of await swatches.all()) {
    const sb = await box(s)
    centres.push({ x: sb.x - b.x + 11, y: sb.y - b.y + 11 })
  }
  const px = await pixelsAt(bar(page), centres)
  const hex = (p: number[]) =>
    '#' +
    p
      .slice(0, 3)
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  expect(px.map(hex)).toEqual([...COLOURS])
  // the list's own ground at a heading's right end, though the back face lies under it
  const l = await box(list(page))
  const back = await box(page.locator('.pk-coverset-face[data-face="back"]'))
  expect(l.x).toBeLessThan(back.x + back.width)
  expect(l.y).toBeLessThan(back.y + back.height)
  const [ground, pickedRow] = await pixelsAt(list(page), [
    { x: l.width - 20, y: 8 + 32 + 6 + 13 },
    { x: l.width - 60, y: 8 + 32 + 6 + 26 + 16 },
  ])
  expect((ground ?? []).slice(0, 3).join()).toBe('250,251,248')
  // the title's row: --fill over the list's ground
  expect((pickedRow ?? []).slice(0, 3).join()).toBe('237,238,235')
})
