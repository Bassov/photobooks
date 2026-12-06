import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's Print shops edited (redesign stage rd-settings, item T5): Designer spec `rd-settings` 2 (the
// `IconButton` 28), 3 (`ShopCard`, the two questions), 4.6 and its T5 check line. Numbers are the Studio's `14g`
// and board `52` (figs 5–7) in `shared/design/rd-settings/out/measure.json`, the card 392 wide (spec 0); sizes
// ≤ 0.5 px, colours exact.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const SURFACE = 'rgb(250, 251, 248)'
const TINT_ON = 'rgba(18, 19, 17, 0.1)'

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/settings-print-shops?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.pk-set')).toBeVisible()
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`${loc.toString()} has no box`)
  return b
}

async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want)) {
    const got = b[k as keyof typeof b]
    expect(
      Math.abs(got - v),
      `${loc.toString()} ${k} ${String(got)} ≈ ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
  }
}

const css = (loc: Locator, props: string[]) =>
  loc.evaluate(
    (el, ps) =>
      Object.fromEntries(
        ps.map((p) => [p, getComputedStyle(el).getPropertyValue(p)]),
      ),
    props,
  )

const builtIn = (page: Page) =>
  page.getByRole('grid', { name: 'Built-in print shops' }).getByRole('row')
const own = (page: Page) =>
  page.getByRole('grid', { name: 'Your print shops' }).getByRole('row')
const card = (page: Page) => page.locator('.pk-set-sheet')
const field = (page: Page, label: string) =>
  card(page).getByRole('textbox', { name: label, exact: true })
const row = (page: Page, label: string) =>
  card(page)
    .locator('.pk-field-root')
    .filter({ has: page.getByRole('textbox', { name: label, exact: true }) })
const more = (page: Page) =>
  card(page).getByRole('button', { name: 'Rename, Duplicate, Delete…' })
const nameField = (page: Page) =>
  card(page).getByRole('textbox', { name: 'Name', exact: true })
const names = (page: Page) => own(page).locator('.pk-li-name')

async function selection(loc: Locator) {
  return loc.evaluate((el) => {
    const input = el as HTMLInputElement
    return [input.selectionStart, input.selectionEnd, input.value.length]
  })
}

/** Types `value` in the field and leaves it with `key` (Enter or Tab). */
async function enter(page: Page, label: string, value: string, key = 'Enter') {
  await field(page, label).fill(value)
  await field(page, label).press(key)
}

test('PS03 Wrong values: two wrong fields, the card 758.94, the row keeps the last right numbers', async ({
  page,
}) => {
  await open(page, 'Wrong values')
  await expectBox(card(page), { x: 848, y: 132, width: 392, height: 758.94 })
  await expect(own(page).nth(0).locator('.pk-li-facts')).toHaveText(
    'Bleed 5 mm, safe 8 mm, 24–200 pages',
  )
  const groups = card(page).locator('.pk-shop-group')
  await expectBox(groups.nth(0), { y: 177.19, height: 220.38 })
  await expectBox(groups.nth(1), { y: 397.56, height: 187.38 })

  const wrong: [string, string, number, string][] = [
    [
      'Largest page side',
      '90',
      251.19,
      'The largest side cannot be under the smallest.',
    ],
    [
      'Most',
      '201',
      472.56,
      '24 to 201 is not whole steps of 2. Try 200 or 202.',
    ],
  ]
  for (const [label, value, y, words] of wrong) {
    await expect(field(page, label)).toHaveValue(value)
    await expect(field(page, label)).toHaveAttribute('aria-invalid', 'true')
    await expectBox(row(page, label), { x: 868, y, width: 352, height: 66.38 })
    const fld = row(page, label).locator('.pk-fld')
    await expectBox(fld, { x: 1026, y, width: 194, height: 28 })
    expect(await css(fld, ['box-shadow'])).toEqual({
      'box-shadow': `${INK} 0px 0px 0px 1.5px inset`,
    })
    await expect(fld.locator('.pk-fld-wrong')).toHaveCount(1)
    const msg = row(page, label).locator('.pk-msg')
    await expect(msg).toHaveText(words)
    await expectBox(msg, { x: 1026, y: y + 32, width: 194, height: 34.38 })
    expect(
      await css(msg, ['font-size', 'font-weight', 'line-height', 'color']),
    ).toEqual({
      'font-size': '12px',
      'font-weight': '500',
      'line-height': '16.2px',
      color: INK,
    })
    await expect(field(page, label)).toHaveAccessibleDescription(words)
  }
  // the rows under them move down; the others stand as at rest
  await expectBox(row(page, 'Bleed'), { y: 323.56, height: 28 })
  await expectBox(row(page, 'Step'), { y: 544.94, height: 28 })
  await expectBox(row(page, 'Minimum'), { y: 842.94, height: 28 })

  // a right value: the message goes as it is typed back in, and it is kept on leaving
  await enter(page, 'Largest page side', '320', 'Tab')
  await expect(row(page, 'Largest page side').locator('.pk-msg')).toHaveCount(0)
  await enter(page, 'Most', '160', 'Tab')
  await expect(row(page, 'Most').locator('.pk-msg')).toHaveCount(0)
  await expect(own(page).nth(0).locator('.pk-li-facts')).toHaveText(
    'Bleed 5 mm, safe 8 mm, 24–160 pages',
  )
  await expectBox(card(page), { height: 682.19 })
})

test('PS03: the five sentences and Most cannot be under Fewest; 0 is right where it may be', async ({
  page,
}) => {
  await open(page, 'A shop of your own')
  const facts = own(page).nth(0).locator('.pk-li-facts')
  const said = (label: string) => row(page, label).locator('.pk-msg')

  // a number that must be above 0, left empty or at 0
  await enter(page, 'Fewest', '')
  await expect(said('Fewest')).toHaveText('Enter a number above 0.')
  await enter(page, 'Smallest page side', '0')
  await expect(said('Smallest page side')).toHaveText('Enter a number above 0.')
  await enter(page, 'Largest page side', '90')
  await expect(said('Largest page side')).toHaveText(
    'The largest side cannot be under the smallest.',
  )
  await enter(page, 'Step', '3')
  await expect(said('Step')).toHaveText(
    'Pages come in spreads: the step must be even.',
  )
  await enter(page, 'Most', '201')
  await expect(said('Most')).toHaveText(
    '24 to 201 is not whole steps of 2. Try 200 or 202.',
  )
  await enter(page, 'Most', '20')
  await expect(said('Most')).toHaveText('Most cannot be under Fewest.')
  await enter(page, 'Minimum', '200')
  await expect(said('Minimum')).toHaveText(
    'Minimum cannot be above Warn under.',
  )
  await expect(facts).toHaveText('Bleed 5 mm, safe 8 mm, 24–200 pages')

  // Bleed and the cover numbers may be 0; an empty one goes back to what was kept
  await enter(page, 'Bleed', '0')
  await expect(said('Bleed')).toHaveCount(0)
  await expect(facts).toHaveText('Bleed 0 mm, safe 8 mm, 24–200 pages')
  await enter(page, 'Hinge', '0')
  await expect(said('Hinge')).toHaveCount(0)
  await enter(page, 'Wrap', '', 'Tab')
  await expect(field(page, 'Wrap')).toHaveValue('15')
  await expect(said('Wrap')).toHaveCount(0)

  // Esc puts back what was kept and keeps the focus
  await field(page, 'Safe margin').fill('7')
  await field(page, 'Safe margin').press('Escape')
  await expect(field(page, 'Safe margin')).toHaveValue('8')
  await expect(field(page, 'Safe margin')).toBeFocused()
  await expect(facts).toHaveText('Bleed 0 mm, safe 8 mm, 24–200 pages')
})

test('PS04 The card’s menu: the “…” 28 × 28, its menu 184 × 107 under it, right edges together', async ({
  page,
}) => {
  await open(page, "The card's menu")
  const btn = more(page)
  // IconButton size 28 (spec 2): 28 × 28, radius --r-sm, icon 16; open on --tint-on; 6 px out of the card's padding
  await expectBox(btn, { x: 1198, y: 145.6, width: 28, height: 28 })
  await expect(btn).toHaveAttribute('data-size', '28')
  await expect(btn).toHaveAttribute('aria-expanded', 'true')
  expect(
    await css(btn, ['border-top-left-radius', 'background-color']),
  ).toEqual({
    'border-top-left-radius': '8px',
    'background-color': TINT_ON,
  })
  await expectBox(btn.locator('svg'), { width: 16, height: 16 })
  await expectBox(card(page).locator('.pk-shop-name'), {
    x: 868,
    width: 322,
  })

  const menu = page.getByRole('menu')
  // the kit Menu's own 4 px under the button (spec 4.6); React Aria places it on whole pixels: 173.6 + 4 → 177
  await expectBox(menu, { x: 1226 - 184, y: 177, width: 184, height: 107 })
  const b = await box(btn)
  const m = await box(menu)
  expect(Math.abs(m.x + m.width - (b.x + b.width))).toBeLessThanOrEqual(0.5)
  await expect(menu.getByRole('menuitem')).toHaveText([
    'Rename',
    'Duplicate',
    'Delete…',
  ])
  await expect(menu.getByRole('separator')).toHaveCount(1)
  for (const item of await menu.getByRole('menuitem').all())
    await expectBox(item, { height: 28 })

  // painted once: the menu lies over the card's fields
  const over = await page.evaluate(
    ({ x, y }) =>
      (document.elementFromPoint(x, y)?.closest('.pk-menu') ?? null) !== null,
    { x: m.x + m.width / 2, y: m.y + 70 },
  )
  expect(over).toBe(true)

  // Duplicate from the menu: `<name> copy`, then `<name> copy 2`, each added last and picked
  await menu.getByRole('menuitem', { name: 'Duplicate' }).click()
  await expect(names(page)).toHaveText(['Generic copy', 'Generic copy copy'])
  await expect(own(page).nth(1)).toHaveAttribute('aria-selected', 'true')
  await expect(card(page)).toHaveAttribute('aria-label', 'Generic copy copy')
  await expect(field(page, 'Smallest page side')).toHaveValue('100')
  await own(page).nth(0).click()
  await more(page).click()
  await page.getByRole('menuitem', { name: 'Duplicate' }).click()
  await expect(names(page)).toHaveText([
    'Generic copy',
    'Generic copy copy',
    'Generic copy copy 2',
  ])
  // the list's Duplicate counts the same way
  await builtIn(page)
    .nth(0)
    .getByRole('button', { name: 'Duplicate Generic' })
    .click()
  await expect(names(page).last()).toHaveText('Generic copy 2')
})

test('PS05 Rename: the name in its field, caret at the end; Enter keeps, Esc and empty put back', async ({
  page,
}) => {
  await open(page, 'Rename')
  const name = nameField(page)
  await expect(name).toBeFocused()
  await expect(name).toHaveValue('Generic copy')
  expect(await selection(name)).toEqual([12, 12, 12])
  const fld = card(page).locator('.pk-shop-namefld .pk-fld')
  await expectBox(fld, { x: 859, y: 145.6, width: 331, height: 28 })
  expect(
    await css(fld, [
      'background-color',
      'box-shadow',
      'border-top-left-radius',
      'font-size',
      'font-weight',
      'padding-left',
    ]),
  ).toEqual({
    'background-color': SURFACE,
    'box-shadow': `${INK} 0px 0px 0px 1.5px inset`,
    'border-top-left-radius': '8px',
    'font-size': '16px',
    'font-weight': '600',
    'padding-left': '8px',
  })
  // the words keep their place: 9 px in, as the name at rest
  await expectBox(card(page).locator('.pk-shop-head'), { y: 144.6, height: 30 })

  await name.press('End')
  await name.pressSequentially(' B')
  await name.press('Enter')
  await expect(nameField(page)).toHaveCount(0)
  await expect(card(page).locator('.pk-shop-name')).toHaveText('Generic copy B')
  await expect(names(page)).toHaveText(['Generic copy B'])
  await expect(card(page)).toHaveAttribute('aria-label', 'Generic copy B')
  await expect(more(page)).toBeFocused()

  // from the menu: Esc puts back
  await more(page).click()
  await page.getByRole('menuitem', { name: 'Rename' }).click()
  await expect(nameField(page)).toBeFocused()
  expect(await selection(nameField(page))).toEqual([14, 14, 14])
  await nameField(page).fill('Folio')
  await nameField(page).press('Escape')
  await expect(card(page).locator('.pk-shop-name')).toHaveText('Generic copy B')
  await expect(more(page)).toBeFocused()

  // an empty name is not kept; leaving keeps
  await more(page).click()
  await page.getByRole('menuitem', { name: 'Rename' }).click()
  await nameField(page).fill('  ')
  await nameField(page).press('Enter')
  await expect(names(page)).toHaveText(['Generic copy B'])
  await more(page).click()
  await page.getByRole('menuitem', { name: 'Rename' }).click()
  await nameField(page).fill('Folio')
  await field(page, 'Bleed').click()
  await expect(names(page)).toHaveText(['Folio'])
  await expect(nameField(page)).toHaveCount(0)
})

test('PS06 New print shop: the row added and picked, the name selected, Generic’s numbers', async ({
  page,
}) => {
  await open(page, 'New print shop')
  await expect(names(page)).toHaveText(['Generic copy', 'New print shop'])
  await expect(own(page).nth(1)).toHaveAttribute('aria-selected', 'true')
  await expectBox(own(page).nth(1), { y: 416, height: 54 })
  await expect(nameField(page)).toBeFocused()
  await expect(nameField(page)).toHaveValue('New print shop')
  expect(await selection(nameField(page))).toEqual([0, 14, 14])
  await expectBox(card(page), { x: 848, y: 132, width: 392, height: 682.19 })
  await expect(field(page, 'Smallest page side')).toHaveValue('50')
  await expect(field(page, 'Spine base')).toHaveValue('5.8')

  // typing replaces it all
  await nameField(page).pressSequentially('Folio')
  await nameField(page).press('Enter')
  await expect(names(page)).toHaveText(['Generic copy', 'Folio'])

  // the list's New print shop: added last, picked, its name selected; a second takes the next free name
  await page.getByRole('button', { name: 'New print shop' }).click()
  await expect(names(page).last()).toHaveText('New print shop')
  await expect(own(page).last()).toHaveAttribute('aria-selected', 'true')
  await expect(nameField(page)).toBeFocused()
  expect(await selection(nameField(page))).toEqual([0, 14, 14])
  await nameField(page).press('Enter')
  await page.getByRole('button', { name: 'New print shop' }).click()
  await expect(names(page).last()).toHaveText('New print shop 2')
})

test('PS07 Delete: the question with its second sentence; the default falls back, the none line', async ({
  page,
}) => {
  await open(page, 'Delete')
  const dlg = page.getByRole('alertdialog', {
    name: 'Delete “Generic copy”?',
  })
  await expect(dlg).toBeVisible()
  await expectBox(dlg, { width: 400, height: 160.38 })
  await expect(dlg.locator('p')).toHaveText(
    'Books that use it keep its numbers. New books will start with Generic.',
  )
  const cancel = dlg.getByRole('button', { name: 'Cancel' })
  const del = dlg.getByRole('button', { name: 'Delete print shop' })
  await expectBox(cancel, { width: 76, height: 34 })
  await expectBox(del, { width: 141, height: 34 })
  expect(await css(del, ['background-color'])).toEqual({
    'background-color': INK,
  })
  await expect(cancel).toBeFocused()
  await expect(page.locator('.pk-select-btn')).toHaveText('Generic copy')

  await del.click()
  await expect(dlg).toHaveCount(0)
  await expect(own(page)).toHaveCount(0)
  await expect(page.locator('.pk-shops-none > p')).toHaveText(
    'None yet. Duplicate a built-in shop, or start a new one.',
  )
  await expect(card(page)).toHaveCount(0)
  await expect(page.locator('.pk-select-btn')).toHaveText('Generic')
  await expect(
    page.getByRole('button', { name: 'New print shop' }),
  ).toBeFocused()
})

test('PS07: Delete picks the next of one’s own, the one before when it was last; Cancel keeps it', async ({
  page,
}) => {
  await open(page, 'Three of your own')
  await expect(names(page)).toHaveText([
    'Generic copy',
    'Lulu Photo book copy',
    'Generic copy 2',
  ])
  const ask = async () => {
    await more(page).click()
    await page.getByRole('menuitem', { name: 'Delete…' }).click()
    return page.getByRole('alertdialog')
  }

  // Cancel: nothing goes, focus back on the "…"
  let dlg = await ask()
  await expect(dlg.locator('p')).toHaveText(
    'Books that use it keep its numbers.',
  )
  await dlg.getByRole('button', { name: 'Cancel' }).click()
  await expect(dlg).toHaveCount(0)
  await expect(own(page)).toHaveCount(3)
  await expect(more(page)).toBeFocused()

  // the middle one: the next is picked, focus on its row
  dlg = await ask()
  await expect(dlg).toHaveAccessibleName('Delete “Lulu Photo book copy”?')
  await dlg.getByRole('button', { name: 'Delete print shop' }).click()
  await expect(names(page)).toHaveText(['Generic copy', 'Generic copy 2'])
  await expect(own(page).nth(1)).toHaveAttribute('aria-selected', 'true')
  await expect(own(page).nth(1)).toBeFocused()
  await expect(card(page)).toHaveAttribute('aria-label', 'Generic copy 2')

  // the last one: the one before is picked
  dlg = await ask()
  await dlg.getByRole('button', { name: 'Delete print shop' }).click()
  await expect(names(page)).toHaveText(['Generic copy'])
  await expect(own(page).nth(0)).toHaveAttribute('aria-selected', 'true')
  await expect(own(page).nth(0)).toBeFocused()
  await expect(card(page)).toHaveAttribute('aria-label', 'Generic copy')
  // new books still start with Generic
  await expect(page.locator('.pk-select-btn')).toHaveText('Generic')
})
