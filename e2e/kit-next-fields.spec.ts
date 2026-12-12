import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's fields (redesign stage rd-foundation, item F4): spec `rd-foundation` sections 3, 4,
// 5 and 7 for TextField, NumberField, SearchField, TextArea, Select / ListBox, Field and
// FieldMessage; spec `rd-foundation-1` section 3 (the select's list: a list longer than the window
// scrolls inside and keeps 8 px clear of its edges). Every value is read from computed style: at
// rest, in the real state (pointer hover, typing, Tab focus, disabled, wrong), and the forced
// specimen (data-force) equals the real state.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

const STATE_PROPS = [
  'background-color',
  'color',
  'box-shadow',
  'outline-style',
] as const

async function css(loc: Locator, props: readonly string[]) {
  return loc.evaluate(
    (el, ps) =>
      Object.fromEntries(
        ps.map((p) => [p, getComputedStyle(el).getPropertyValue(p)]),
      ),
    props,
  )
}

/** A CSS value as the browser computes it (so tokens compare exactly). */
async function resolved(page: Page, prop: string, value: string) {
  return page.evaluate(
    ([p, v]) => {
      const probe = document.createElement('div')
      probe.style.setProperty(p, v)
      document.querySelector('.pk-kit')?.append(probe)
      const out = getComputedStyle(probe).getPropertyValue(p)
      probe.remove()
      return out
    },
    [prop, value] as const,
  )
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** Settled computed values (transitions are 120 ms). */
async function settled(loc: Locator, props: readonly string[] = STATE_PROPS) {
  let last = ''
  await expect
    .poll(async () => {
      const now = JSON.stringify(await css(loc, props))
      const same = now === last
      last = now
      return same
    })
    .toBe(true)
  return JSON.parse(last) as Record<string, string>
}

/** Keyboard focus: React Aria shows the ring only for keyboard modality. */
async function tabTo(page: Page, loc: Locator) {
  await loc.focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await expect(loc).toBeFocused()
}

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/** Where a list stands against its field: `gap` between them, `clear` between the list's far
 *  edge and the window's (under the field: the bottom edge; over it: the top). */
function placement(field: Rect, list: Rect, windowHeight: number) {
  const under = list.y >= field.y + field.height
  return under
    ? {
        gap: list.y - (field.y + field.height),
        clear: windowHeight - (list.y + list.height),
      }
    : { gap: field.y - (list.y + list.height), clear: list.y }
}

/** The row lies wholly inside the list's box. */
async function inView(list: Locator, option: Locator) {
  const o = await box(option)
  const l = await box(list)
  return o.y >= l.y - 0.5 && o.y + o.height <= l.y + l.height + 0.5
}

async function open(page: Page) {
  await page.goto(`${NEXT}#/components`)
  await expect(page.locator('#card-fields')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

type Row = 'Text' | 'Number with a unit' | 'Select' | 'Search'
type State =
  'With a value' | 'Empty' | 'Hover' | 'Open or typing' | 'Disabled' | 'Wrong'

const cell = (page: Page, row: Row, state: State) =>
  page.locator(
    `#card-fields .pk-mx-cell[data-row="${row}"][data-state="${state}"]`,
  )
/** The box every field shares (`.pk-fld`). */
const fld = (page: Page, row: Row, state: State) =>
  cell(page, row, state).locator('.pk-fld')

/** The values spec 4 pins for a field's box in each state. */
async function expected(page: Page) {
  const shadow = (v: string) => resolved(page, 'box-shadow', v)
  const colour = (v: string) => resolved(page, 'color', v)
  return {
    rest: await shadow('inset 0 0 0 1px var(--edge)'),
    hover: await shadow('inset 0 0 0 1px var(--edge-hover)'),
    open: await shadow('inset 0 0 0 1.5px var(--ink)'),
    off: await shadow('inset 0 0 0 1px var(--hair)'),
    ink: await colour('var(--ink)'),
    ink2: await colour('var(--ink-2)'),
    ink3: await colour('var(--ink-3)'),
    surface: await colour('var(--surface)'),
    offGround: await colour('var(--off)'),
    fill: await colour('var(--fill)'),
    none: 'rgba(0, 0, 0, 0)',
  }
}

test('the Fields group: five side rows, five cards, the matrix of 4 × 6', async ({
  page,
}) => {
  await open(page)
  const side = page.getByRole('navigation', { name: 'Components' })
  // spec: Fields (12), Select and list (4), Choices (8), Labels and messages (6), Sliders and stepper (6)
  await expect(
    side.getByRole('group', { name: 'Fields' }).getByRole('link'),
  ).toHaveText([
    'Fields',
    'Select and list',
    'Choices',
    'Labels and messages',
    'Sliders',
  ])
  for (const [id, title, span] of [
    ['fields', 'Fields', 12],
    ['select-list', 'Select and list', 4],
    ['choices', 'Choices', 8],
    ['labels', 'Labels and messages', 6],
    ['sliders', 'Sliders and stepper', 6],
  ] as const) {
    const card = page.locator(`#card-${id}`)
    await expect(card.locator('.pk-card-h')).toContainText(title)
    expect(
      await card.evaluate((el) => getComputedStyle(el).gridColumnStart),
    ).toBe(`span ${String(span)}`)
  }
  await side.getByRole('link', { name: 'Labels and messages' }).click()
  await expect(page.locator('#card-labels')).toBeInViewport()

  const mx = page.locator('#card-fields .pk-mx')
  await expect(mx.locator('.pk-mx-name')).toHaveText([
    'Text',
    'Number with a unit',
    'Select',
    'Search',
  ])
  // 4 rows × 6 states, less Search · Wrong ("–")
  await expect(mx.locator('.pk-mx-cell')).toHaveCount(23)
  await expect(mx.locator('.pk-mx-cell .pk-field-root')).toHaveCount(23)
  await expect(cell(page, 'Search', 'Wrong')).toHaveCount(0)
})

test('the box at rest: 28 (text, number with a unit, select) and the 34 search (spec 4)', async ({
  page,
}) => {
  await open(page)
  const v = await expected(page)
  const geometry = [
    'height',
    'border-radius',
    'padding-left',
    'padding-right',
    'font-size',
    'font-weight',
    'box-shadow',
    'background-color',
  ]
  for (const row of ['Text', 'Number with a unit', 'Select'] as const) {
    const b = fld(page, row, 'With a value')
    expect(await css(b, geometry), row).toEqual({
      height: '28px',
      'border-radius': '8px',
      'padding-left': '8px',
      'padding-right': '8px',
      'font-size': '12.5px',
      'font-weight': '400',
      'box-shadow': v.rest,
      'background-color': v.none,
    })
  }
  // text: 12.5 / 400 ink; the empty field's words --ink-3
  const text = fld(page, 'Text', 'With a value').locator('input')
  await expect(text).toHaveValue('Thailand, summer 2026')
  expect(await css(text, ['font-size', 'font-weight', 'color'])).toEqual({
    'font-size': '12.5px',
    'font-weight': '400',
    color: v.ink,
  })
  const empty = fld(page, 'Text', 'Empty').locator('input')
  expect(
    await empty.evaluate((el) => getComputedStyle(el, '::placeholder').color),
  ).toBe(v.ink3)

  // number: figures 12 / 400, the unit --ink-3 at the right end; "Mixed" in the text's words
  const num = fld(page, 'Number with a unit', 'With a value')
  await expect(num.locator('input')).toHaveValue('18')
  expect(await css(num.locator('input'), ['font-size', 'font-weight'])).toEqual(
    { 'font-size': '12px', 'font-weight': '400' },
  )
  const unit = num.locator('.pk-fld-unit')
  await expect(unit).toHaveText('mm')
  expect(await css(unit, ['color'])).toEqual({ color: v.ink3 })
  const nb = await box(num)
  const ub = await box(unit)
  expect(nb.x + nb.width - 8 - (ub.x + ub.width)).toBeLessThanOrEqual(0.5)
  const mixed = fld(page, 'Number with a unit', 'Empty').locator('input')
  await expect(mixed).toHaveAttribute('placeholder', 'Mixed')
  expect(await css(mixed, ['font-size'])).toEqual({ 'font-size': '12.5px' })

  // select: the value, the 11 px caret --ink-2 at the right end; empty: the words --ink-3
  const sel = fld(page, 'Select', 'With a value')
  await expect(sel.locator('.pk-select-value')).toHaveText('Generic')
  const caret = sel.locator('.pk-fld-caret')
  expect(await css(caret, ['width', 'height', 'color'])).toEqual({
    width: '11px',
    height: '11px',
    color: v.ink2,
  })
  const sb = await box(sel)
  const cb = await box(caret)
  expect(Math.abs(sb.x + sb.width - 8 - (cb.x + cb.width))).toBeLessThanOrEqual(
    0.5,
  )
  const placeholder = fld(page, 'Select', 'Empty').locator('.pk-select-value')
  await expect(placeholder).toHaveText('Choose a print shop')
  expect(await css(placeholder, ['color'])).toEqual({ color: v.ink3 })

  // search: h 34, r 10, pad 0 12, 13 / 400, icon 14, gap 8, the key at the right
  const search = fld(page, 'Search', 'Empty')
  expect(await css(search, [...geometry, 'column-gap', 'color'])).toEqual({
    height: '34px',
    'border-radius': '10px',
    'padding-left': '12px',
    'padding-right': '12px',
    'font-size': '13px',
    'font-weight': '400',
    'box-shadow': v.rest,
    'background-color': v.none,
    'column-gap': '8px',
    color: v.ink3,
  })
  expect(
    await css(search.locator('.pk-search-icon'), ['width', 'height']),
  ).toEqual({ width: '14px', height: '14px' })
  const key = search.locator('.pk-search-key')
  await expect(key).toHaveText('/')
  expect(
    await css(key, ['height', 'border-radius', 'font-size', 'font-weight']),
  ).toEqual({
    height: '18px',
    'border-radius': '4px',
    'font-size': '11px',
    'font-weight': '500',
  })
  const kb = await box(key)
  const eb = await box(search)
  expect(
    Math.abs(eb.x + eb.width - 12 - (kb.x + kb.width)),
  ).toBeLessThanOrEqual(0.5)
  // with a value: ink words, the clear × (20 × 20, r 6, icon 12) in the key's place
  const full = fld(page, 'Search', 'With a value')
  expect(await css(full, ['color'])).toEqual({ color: v.ink })
  await expect(full.locator('.pk-search-key')).toHaveCount(0)
  const x = full.getByRole('button', { name: 'Clear' })
  expect(await css(x, ['width', 'height', 'border-radius', 'color'])).toEqual({
    width: '20px',
    height: '20px',
    'border-radius': '6px',
    color: v.ink2,
  })
  expect(await css(x.locator('svg'), ['width'])).toEqual({ width: '12px' })
})

test('hover, typing and open: the real state equals the forced specimen (spec 4)', async ({
  page,
}) => {
  await open(page)
  const v = await expected(page)
  for (const row of [
    'Text',
    'Number with a unit',
    'Select',
    'Search',
  ] as const) {
    // the Hover specimens hold the Empty ones' words where they differ (the search)
    const real = fld(page, row, 'Empty')
    // forced
    expect(await settled(fld(page, row, 'Hover')), row).toMatchObject({
      'box-shadow': v.hover,
    })
    expect(await settled(fld(page, row, 'Open or typing')), row).toMatchObject({
      'box-shadow': v.open,
      'background-color': v.surface,
      color: v.ink,
    })
    // real pointer hover
    await real.hover()
    expect(await settled(real), row).toEqual(
      await settled(fld(page, row, 'Hover')),
    )
    await page.mouse.move(0, 0)
    expect(await settled(real), row).toMatchObject({ 'box-shadow': v.rest })
  }
  // typing, by the pointer: no focus ring
  for (const row of ['Text', 'Number with a unit', 'Search'] as const) {
    const real = fld(page, row, 'With a value')
    await real.locator('input').click()
    await expect(real.locator('input')).toBeFocused()
    await page.mouse.move(0, 0)
    expect(await settled(real), row).toEqual(
      await settled(fld(page, row, 'Open or typing')),
    )
    await page.locator('#card-fields .pk-card-h').click()
  }
  // the select open, by the pointer
  const real = fld(page, 'Select', 'With a value')
  await real.click()
  await expect(page.locator('.pk-select-pop')).toBeVisible()
  expect(await settled(real)).toEqual(
    await settled(fld(page, 'Select', 'Open or typing')),
  )
  await page.keyboard.press('Escape')
  await expect(page.locator('.pk-select-pop')).toHaveCount(0)
})

test('disabled and wrong (spec 4: no colour, 1.5 px ink and the triangle)', async ({
  page,
}) => {
  await open(page)
  const v = await expected(page)
  for (const row of [
    'Text',
    'Number with a unit',
    'Select',
    'Search',
  ] as const) {
    const off = fld(page, row, 'Disabled')
    expect(await settled(off), row).toEqual({
      'box-shadow': v.off,
      'background-color': v.offGround,
      color: v.ink3,
      'outline-style': 'none',
    })
    // the pointer changes nothing
    await off.hover()
    expect(await settled(off), row).toMatchObject({ 'box-shadow': v.off })
    await page.mouse.move(0, 0)
  }
  for (const row of ['Text', 'Number with a unit', 'Search'] as const) {
    const input = fld(page, row, 'Disabled').locator('input')
    await expect(input).toBeDisabled()
    expect(await css(input, ['color'])).toEqual({ color: v.ink3 })
  }
  const offSelect = fld(page, 'Select', 'Disabled')
  await expect(offSelect).toBeDisabled()
  expect(await css(offSelect.locator('.pk-fld-caret'), ['color'])).toEqual({
    color: v.ink3,
  })
  await expect(
    fld(page, 'Search', 'Disabled').locator('.pk-search-key'),
  ).toHaveCount(0)

  for (const row of ['Text', 'Number with a unit', 'Select'] as const) {
    const wrong = fld(page, row, 'Wrong')
    expect(await settled(wrong), row).toMatchObject({ 'box-shadow': v.open })
    const tri = wrong.locator('.pk-fld-wrong')
    expect(await css(tri, ['width', 'height', 'color']), row).toEqual({
      width: '14px',
      height: '14px',
      color: v.ink,
    })
  }
  // the triangle stands at the right end (before the select's caret, 6 px apart)
  for (const row of ['Text', 'Number with a unit'] as const) {
    const wb = await box(fld(page, row, 'Wrong'))
    const tb = await box(fld(page, row, 'Wrong').locator('.pk-fld-wrong'))
    expect(
      Math.abs(wb.x + wb.width - 8 - (tb.x + tb.width)),
      row,
    ).toBeLessThanOrEqual(0.5)
  }
  const wrongSelect = fld(page, 'Select', 'Wrong')
  const caretBox = await box(wrongSelect.locator('.pk-fld-caret'))
  const triBox = await box(wrongSelect.locator('.pk-fld-wrong'))
  expect(
    Math.abs(caretBox.x - 6 - (triBox.x + triBox.width)),
  ).toBeLessThanOrEqual(0.5)
  await expect(fld(page, 'Text', 'Wrong').locator('input')).toHaveAttribute(
    'aria-invalid',
    'true',
  )
  await expect(
    fld(page, 'Number with a unit', 'Wrong').locator('input'),
  ).toHaveAttribute('aria-invalid', 'true')
  await expect(
    fld(page, 'Number with a unit', 'Wrong').locator('.pk-fld-unit'),
  ).toHaveText('mm')
  await expect(
    fld(page, 'Text', 'With a value').locator('input'),
  ).not.toHaveAttribute('aria-invalid', 'true')
})

test('Field and FieldMessage: labels, hint, message tied with aria-describedby (spec 3, 4)', async ({
  page,
}) => {
  await open(page)
  const v = await expected(page)
  const card = page.locator('#card-labels')

  // a wrong field: its message under it, 12 / 500 ink, the 13 px triangle, gap 6
  const title = card.getByRole('textbox', { name: 'Book title' })
  await expect(title).toHaveAttribute('aria-invalid', 'true')
  await expect(title).toHaveAccessibleDescription('A book needs a title')
  const msg = card.locator('.pk-msg')
  await expect(msg).toHaveText('A book needs a title')
  expect(
    await css(msg, ['font-size', 'font-weight', 'color', 'column-gap']),
  ).toEqual({
    'font-size': '12px',
    'font-weight': '500',
    color: v.ink,
    'column-gap': '6px',
  })
  expect(await css(msg.locator('svg'), ['width', 'height'])).toEqual({
    width: '13px',
    height: '13px',
  })
  const tb = await box(title.locator('xpath=..'))
  const mb = await box(msg)
  expect(mb.y).toBeGreaterThan(tb.y + tb.height)

  // label above: 12 / 500 --ink-2 (kit.css .k-wf > label), 5 px over the field
  const label = card.locator('.pk-label', { hasText: 'Book title' })
  expect(await css(label, ['font-size', 'font-weight', 'color'])).toEqual({
    'font-size': '12px',
    'font-weight': '500',
    color: v.ink2,
  })
  const lb = await box(label)
  expect(tb.y - (lb.y + lb.height)).toBeCloseTo(5, 0)

  // a hint: --ink-2, tied to its field
  const bleed = card.getByRole('textbox', { name: 'Bleed' })
  await expect(bleed).toHaveAccessibleDescription('Generic asks for 3 mm')
  await expect(bleed).not.toHaveAttribute('aria-invalid', 'true')
  expect(await css(card.locator('.pk-hint'), ['font-size', 'color'])).toEqual({
    'font-size': '12px',
    color: v.ink2,
  })

  // the text area while typing: r 6, pad 7 8, 13 / 1.7, at least 52, 1.5 px ink on surface
  const area = card.getByRole('textbox', { name: 'Dedication' })
  expect(
    await css(area, [
      'border-radius',
      'padding-top',
      'padding-left',
      'font-size',
      'line-height',
      'min-height',
      'box-shadow',
      'background-color',
    ]),
  ).toEqual({
    'border-radius': '6px',
    'padding-top': '7px',
    'padding-left': '8px',
    'font-size': '13px',
    'line-height': '22.1px',
    'min-height': '52px',
    'box-shadow': v.open,
    'background-color': v.surface,
  })
  // two lines of words, both in view (it grows with them)
  expect((await box(area)).height).toBeCloseTo(2 * 22.1 + 14, 0)

  // a label beside its field (Links card): 12.5 --ink-2 in a 76 px column, the field 8 px after it
  const links = page.locator('#card-links')
  const pageSize = links.getByRole('button', { name: /Page size/ })
  await expect(pageSize).toHaveText(/Custom/)
  const beside = links.locator('.pk-label', { hasText: 'Page size' })
  expect(await css(beside, ['font-size', 'color'])).toEqual({
    'font-size': '12.5px',
    color: v.ink2,
  })
  const bb = await box(beside)
  const pb = await box(pageSize)
  expect(pb.x - bb.x).toBeCloseTo(76 + 8, 0)
  expect(pb.y + pb.height / 2).toBeCloseTo(bb.y + bb.height / 2, 0)
  await expect(links.getByRole('textbox', { name: 'Columns' })).toHaveValue('6')
})

test('the list: the menu look, headings, a rule, the tick, a disabled row (spec 4)', async ({
  page,
}) => {
  await open(page)
  const v = await expected(page)
  const card = page.locator('#card-select-list')
  const list = card.locator('.pk-list').first()
  expect(
    await css(list, [
      'width',
      'padding-top',
      'padding-left',
      'border-radius',
      'box-shadow',
      'background-color',
    ]),
  ).toEqual({
    width: '230px',
    'padding-top': '6px',
    'padding-left': '6px',
    'border-radius': '12px',
    'box-shadow': await resolved(page, 'box-shadow', 'var(--shadow-float)'),
    'background-color': v.surface,
  })
  const heads = list.locator('.pk-list-head')
  await expect(heads).toHaveText(['Built in', 'Your own'])
  expect(
    await css(heads.first(), ['height', 'font-size', 'font-weight', 'color']),
  ).toEqual({
    height: '26px',
    'font-size': '11.5px',
    'font-weight': '500',
    color: v.ink3,
  })
  const row = list.getByRole('option', { name: 'Generic', exact: true })
  expect(
    await css(row, [
      'height',
      'padding-left',
      'border-radius',
      'font-size',
      'column-gap',
      'background-color',
    ]),
  ).toEqual({
    height: '28px',
    'padding-left': '10px',
    'border-radius': '7px',
    'font-size': '13px',
    'column-gap': '10px',
    'background-color': v.none,
  })
  // the chosen row: forced hover (the row in focus looks the same) and the 13 px tick at the right
  const chosen = list.getByRole('option', { name: 'Generic copy' })
  await expect(chosen).toHaveAttribute('aria-selected', 'true')
  expect(await css(chosen, ['background-color'])).toEqual({
    'background-color': v.fill,
  })
  expect(
    await css(chosen.locator('.pk-list-tick'), ['width', 'height']),
  ).toEqual({ width: '13px', height: '13px' })
  await expect(row.locator('.pk-list-tick')).toHaveCount(0)
  // real hover equals it
  await row.hover()
  expect(await settled(row, ['background-color'])).toEqual({
    'background-color': v.fill,
  })
  await page.mouse.move(0, 0)
  // a disabled row: --ink-3
  const off = list.getByRole('option', { name: 'Square 30, too small' })
  await expect(off).toHaveAttribute('aria-disabled', 'true')
  expect(await css(off, ['color'])).toEqual({ color: v.ink3 })
  // a rule: 1 px --hair, 5 px above and below, 4 px in
  const rule = list.locator('.pk-list-rule')
  expect(
    await css(rule, [
      'height',
      'margin-top',
      'margin-left',
      'background-color',
    ]),
  ).toEqual({
    height: '1px',
    'margin-top': '5px',
    'margin-left': '4px',
    'background-color': await resolved(page, 'background-color', 'var(--hair)'),
  })
  // a mark at the left: 16 px --ink-2 (M168)
  expect(
    await css(
      list
        .getByRole('option', { name: 'New print shop…' })
        .locator('.pk-list-mark'),
      ['width', 'color'],
    ),
  ).toEqual({ width: '16px', color: v.ink2 })
  // the open field above it: 1.5 px ink on surface
  const field = card.locator('.pk-select-btn').first()
  expect(await settled(field)).toMatchObject({
    'box-shadow': v.open,
    'background-color': v.surface,
  })
})

test('Select by keyboard: Enter, Space, Alt+↓ open; arrows move; Esc closes, focus returns', async ({
  page,
}) => {
  await open(page)
  const trigger = page
    .locator('#card-links')
    .getByRole('button', { name: /Page size/ })
  const pop = page.locator('.pk-select-pop')
  const active = () =>
    page.evaluate(() => document.activeElement?.textContent ?? '')

  for (const key of ['Enter', 'Space', 'Alt+ArrowDown']) {
    await tabTo(page, trigger)
    // keyboard focus: the ring, 2 px ink, 2 px away
    expect(
      await settled(trigger, [
        'outline-style',
        'outline-width',
        'outline-offset',
      ]),
    ).toEqual({
      'outline-style': 'solid',
      'outline-width': '2px',
      'outline-offset': '2px',
    })
    await page.keyboard.press(key)
    await expect(pop, key).toBeVisible()
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    // focus on the chosen row; arrows move
    await expect.poll(active, key).toBe('Custom')
    await page.keyboard.press('ArrowUp')
    await expect.poll(active, key).toBe('Square 21')
    await page.keyboard.press('Home')
    await expect.poll(active, key).toBe('A4')
    await page.keyboard.press('ArrowDown')
    await expect.poll(active, key).toBe('Square 21')
    await page.keyboard.press('Escape')
    await expect(pop, key).toHaveCount(0)
    await expect(trigger, key).toBeFocused()
    await expect(trigger).toHaveText(/Custom/)
  }
  // Enter on a row chooses it and closes
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  await expect(pop).toHaveCount(0)
  await expect(trigger).toHaveText(/Square 21/)
  await expect(trigger).toBeFocused()

  // the list: 4 px under the field (over it when there is more room there), left edges in
  // line, as wide as the field
  await trigger.click()
  await expect(pop).toBeVisible()
  const t = await box(trigger)
  const l = await box(pop.locator('.pk-list'))
  expect(placement(t, l, 900).gap).toBeCloseTo(4, 0)
  expect(l.x).toBeCloseTo(t.x, 0)
  expect(l.width).toBeCloseTo(t.width, 0)
  // a pointer opening shows no focus ring
  expect(await css(trigger, ['outline-style'])).toEqual({
    'outline-style': 'none',
  })
  await page.keyboard.press('Escape')
})

test('SearchField: typing shows the clear ×, Esc clears, the shortcut key focuses it', async ({
  page,
}) => {
  await open(page)
  const empty = fld(page, 'Search', 'Empty')
  const input = empty.locator('input')
  // the key focuses the field from anywhere on the page
  await page.evaluate(() =>
    (document.activeElement as HTMLElement | null)?.blur(),
  )
  await page.keyboard.press('/')
  await expect(input).toBeFocused()
  await expect(input).toHaveValue('')

  await page.keyboard.type('tyr')
  await expect(empty.locator('.pk-search-key')).toHaveCount(0)
  await expect(empty.getByRole('button', { name: 'Clear' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(input).toHaveValue('')
  await expect(input).toBeFocused()
  await expect(empty.locator('.pk-search-key')).toBeVisible()

  // the × clears too
  await page.keyboard.type('tyrol')
  await empty.getByRole('button', { name: 'Clear' }).click()
  await expect(input).toHaveValue('')
  // the key does not steal what is typed in another field
  const text = fld(page, 'Text', 'Empty').locator('input')
  await text.click()
  await page.keyboard.type('a/b')
  await expect(text).toHaveValue('a/b')
  await expect(input).toHaveValue('')
})

test('a select list longer than the window scrolls inside and keeps 8 px clear (rd-foundation-1 §3)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 400 })
  await open(page)
  const trigger = page
    .locator('#card-select-list')
    .getByRole('button', { name: /Page/ })
  await trigger.evaluate((el) => {
    el.scrollIntoView({ block: 'center' })
  })
  await tabTo(page, trigger)
  await page.keyboard.press('Enter')
  const pop = page.locator('.pk-select-pop')
  const list = pop.locator('.pk-list')
  await expect(list).toBeVisible()
  await expect(list.getByRole('option')).toHaveCount(40)

  const l = await box(list)
  const t = await box(trigger)
  // in the window, 4 px from the field on the side with more room, filling that room up to 8 px
  // from the window's edge
  expect(l.y).toBeGreaterThanOrEqual(8 - 0.5)
  expect(l.y + l.height).toBeLessThanOrEqual(400 - 8 + 0.5)
  const at = placement(t, l, 400)
  expect(at.gap).toBeCloseTo(4, 0)
  expect(at.clear).toBeCloseTo(8, 0)
  // it scrolls inside, its 6 px padding kept, the thin bar, the scroll stays in it
  const scroll = await list.evaluate((el) => ({
    sh: el.scrollHeight,
    ch: el.clientHeight,
  }))
  expect(scroll.sh).toBeGreaterThan(scroll.ch)
  expect(
    await css(list, [
      'overflow-y',
      'overscroll-behavior-y',
      'scrollbar-width',
      'padding-top',
    ]),
  ).toEqual({
    'overflow-y': 'auto',
    'overscroll-behavior-y': 'contain',
    'scrollbar-width': 'thin',
    'padding-top': '6px',
  })

  // on opening the chosen row is in view and has the focus
  const chosen = list.getByRole('option', { name: 'Page 32', exact: true })
  await expect(chosen).toBeFocused()
  expect(await inView(list, chosen)).toBe(true)
  // the row in focus is scrolled into view
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowDown')
  const down = list.getByRole('option', { name: 'Page 38', exact: true })
  await expect(down).toBeFocused()
  expect(await inView(list, down)).toBe(true)
  await page.keyboard.press('Home')
  const first = list.getByRole('option', { name: 'Page 1', exact: true })
  await expect(first).toBeFocused()
  expect(await inView(list, first)).toBe(true)
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
})

test('matrix columns at 1440, 1280 and 1024; cards one column at 1024', async ({
  page,
}) => {
  await open(page)
  const mx = page.locator('#card-fields .pk-mx')
  const columns = async () =>
    (await mx.evaluate((el) => getComputedStyle(el).gridTemplateColumns))
      .split(' ')
      .map((v) => parseFloat(v))
  for (const width of [1440, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    await expect.poll(async () => (await columns())[0]).toBe(130)
    const states = (await columns()).slice(1)
    expect(states).toHaveLength(6)
    // even columns: the fields shrink, every state column has the one fr width
    expect(Math.max(...states) - Math.min(...states)).toBeLessThanOrEqual(0.5)
    // nothing scrolls inside the three cards
    for (const id of ['fields', 'select-list', 'labels', 'links']) {
      const { sw, cw } = await page
        .locator(`#card-${id}`)
        .evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth }))
      expect(sw, `${id} at ${String(width)}`).toBeLessThanOrEqual(cw)
    }
  }
  await page.setViewportSize({ width: 1024, height: 768 })
  await expect.poll(async () => (await columns())[0]).toBeLessThanOrEqual(110)
  expect(await css(mx, ['column-gap', 'justify-content'])).toEqual({
    'column-gap': '14px',
    'justify-content': 'space-between',
  })
  expect((await columns()).length).toBe(7)
  const col = await box(page.locator('.pk-cmp'))
  for (const id of ['fields', 'select-list', 'labels']) {
    const b = await box(page.locator(`#card-${id}`))
    expect(b.x, id).toBeCloseTo(col.x, 0)
    expect(b.width, id).toBeCloseTo(976, 0)
  }
})

test('no page-level sideways scroll at 1440×900, 1280×800, 1024×768', async ({
  page,
}) => {
  await open(page)
  for (const [width, height] of [
    [1440, 900],
    [1280, 800],
    [1024, 768],
  ] as const) {
    await page.setViewportSize({ width, height })
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth,
        ),
      )
      .toBe(true)
  }
})

test('every field specimen is painted where it stands (nothing covers it)', async ({
  page,
}) => {
  await open(page)
  const hits = await page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>(
        '.pk-card .pk-fld, .pk-card .pk-area, .pk-card .pk-list-row, .pk-card .pk-msg',
      ),
    ].map((el) => {
      el.scrollIntoView({ block: 'center' })
      const r = el.getBoundingClientRect()
      const top = document.elementFromPoint(r.x + 4, r.y + r.height / 2)
      return el.contains(top)
        ? 'ok'
        : `${el.className} "${el.textContent}" under ${top?.className ?? 'nothing'}`
    }),
  )
  // 23 matrix fields + 2 in Select and list + 2 in Labels + 2 in Links + 1 scenario
  // select in "In the bar and at a page's end"; 1 text area; 4 list rows; 1 message
  expect(hits.length).toBe(23 + 2 + 2 + 2 + 1 + 1 + 4 + 1)
  expect(hits.filter((h) => h !== 'ok')).toEqual([])
})
