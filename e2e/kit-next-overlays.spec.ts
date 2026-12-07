import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's overlays (redesign stage rd-foundation, item F8): spec `rd-foundation` sections 3, 4,
// 5 and 7 for Menu, MenuHeading, MenuItem, MenuRule, Popover and Dialog and the cards Menus, Popover
// and tooltip, Dialogs; spec `rd-foundation-1` section 3 (what floats: the menu's and the popover's
// limits, the dialog's scrolling middle) and its section 5 F8 checks. Values are read from computed
// style; the keyboard rules are driven for real.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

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

/** Keyboard focus: React Aria shows the ring only for keyboard modality. */
async function tabTo(page: Page, loc: Locator) {
  await loc.focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await expect(loc).toBeFocused()
}

/** Settled computed values (transitions are 120 ms). */
async function settled(loc: Locator, props: readonly string[]) {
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

async function open(page: Page) {
  await page.goto(`${NEXT}#/components`)
  await expect(page.locator('#card-menus')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const cell = (page: Page, card: string, label: string) =>
  page.locator(`#card-${card} .pk-cell[data-label="${label}"]`)

/** Every running animation (fade, rise) has ended: boxes are where they stand. */
async function still(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        // the busy specimens' spinners turn for ever
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => null)),
    ),
  )
}

/** A floating box's place (React Aria rounds the position it writes): within 1 px. */
function near(actual: number, expected: number, what: string) {
  expect(
    Math.abs(actual - expected),
    `${what}: ${String(actual)} vs ${String(expected)}`,
  ).toBeLessThanOrEqual(1)
}

/** The element painted at a box's centre lies inside `loc` (nothing covers it). */
async function paintedAtCentre(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return el.contains(top)
  })
}

/** The focused element lies wholly inside the scroller's visible box. */
async function focusedInView(scroller: Locator) {
  return scroller.evaluate((el) => {
    const f = document.activeElement
    if (!f || !el.contains(f)) return false
    const s = el.getBoundingClientRect()
    const r = f.getBoundingClientRect()
    return r.top >= s.top - 0.5 && r.bottom <= s.bottom + 0.5
      ? true
      : `row ${String(r.top)}–${String(r.bottom)} menu ${String(s.top)}–${String(s.bottom)} scrollTop ${String(el.scrollTop)}`
  })
}

test('Overlays cards: side rows, order, spans; nothing scrolls sideways; one column at 1024', async ({
  page,
}) => {
  await open(page)
  const side = page.getByRole('navigation', { name: 'Components' })
  await expect(
    side.getByRole('group', { name: 'Overlays' }).getByRole('link'),
  ).toHaveText(['Menus', 'Popover and tooltip', 'Dialogs'])
  const titles = await page
    .locator('.pk-cmp-cards > .pk-card .pk-card-h > span:first-child')
    .allTextContents()
  expect(titles.slice(-3)).toEqual(['Menus', 'Popover and tooltip', 'Dialogs'])

  const col = (await box(page.locator('.pk-cmp-cards'))).width
  const unit = (col - 11 * 14) / 12
  for (const [id, span] of [
    ['menus', 12],
    ['popover', 3],
    ['dialogs', 9],
  ] as const) {
    expect((await box(page.locator(`#card-${id}`))).width).toBeCloseTo(
      span * unit + (span - 1) * 14,
      0,
    )
  }
  await expect(page.locator('#card-menus .pk-card-note')).toHaveText(
    'Rows 28 tall. A row that loses something stands last, after a rule, and is not red',
  )

  const ids = ['menus', 'popover', 'dialogs'] as const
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
    // the overlay cards fit their content at every width (the dialogs' scrim wraps under two dialogs)
    for (const id of ids) {
      const { sw, cw } = await page
        .locator(`#card-${id}`)
        .evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth }))
      expect(sw, `${id} at ${String(width)}`).toBeLessThanOrEqual(cw)
    }
  }
  // 1024: one column, every card the column's width
  const c = await box(page.locator('.pk-cmp'))
  for (const id of ids) {
    const b = await box(page.locator(`#card-${id}`))
    expect(b.x).toBeCloseTo(c.x, 0)
    expect(b.width).toBeCloseTo(976, 0)
  }
})

test('Menu: the box, rows, heading, rule, keys, tick, marks, tick boxes, a row that is off (spec 4)', async ({
  page,
}) => {
  await open(page)
  const v = (prop: string, value: string) => resolved(page, prop, value)
  const pointer = cell(page, 'menus', 'A row under the pointer')
  const menu = pointer.locator('.pk-menu')
  expect(
    await css(menu, [
      'width',
      'padding-top',
      'padding-left',
      'border-top-left-radius',
      'background-color',
      'box-shadow',
    ]),
  ).toEqual({
    width: '176px',
    'padding-top': '6px',
    'padding-left': '6px',
    'border-top-left-radius': '12px',
    'background-color': await v('background-color', 'var(--surface)'),
    'box-shadow': await v('box-shadow', 'var(--shadow-float)'),
  })
  await expect(menu).toHaveAttribute('role', 'menu')

  // rows 28 tall, padding 0 10, radius 7, 13 px, gap 10; the forced row under the pointer is --fill
  const rows = menu.locator('.pk-mi')
  await expect(rows).toHaveText(['Open', 'Rename', 'Duplicate', 'Remove…'])
  const rest = await css(rows.nth(1), [
    'height',
    'padding-left',
    'padding-right',
    'border-top-left-radius',
    'font-size',
    'column-gap',
    'background-color',
    'color',
  ])
  expect(rest).toEqual({
    height: '28px',
    'padding-left': '10px',
    'padding-right': '10px',
    'border-top-left-radius': '7px',
    'font-size': '13px',
    'column-gap': '10px',
    'background-color': 'rgba(0, 0, 0, 0)',
    color: await v('color', 'var(--ink)'),
  })
  const fill = await v('background-color', 'var(--fill)')
  expect(
    (await settled(rows.first(), ['background-color']))['background-color'],
  ).toBe(fill)

  // real hover and the row in focus (arrows) take the same --fill, no ring
  await rows.nth(1).hover()
  expect(
    await settled(rows.nth(1), ['background-color', 'outline-style']),
  ).toEqual({ 'background-color': fill, 'outline-style': 'none' })
  await page.mouse.move(0, 0)
  await rows.nth(2).focus()
  await page.keyboard.press('ArrowUp')
  await expect(rows.nth(1)).toBeFocused()
  expect(
    await settled(rows.nth(1), ['background-color', 'outline-style']),
  ).toEqual({ 'background-color': fill, 'outline-style': 'none' })

  // the row that loses something: last, after a rule, ink (no red)
  const last = await menu.evaluate((el) => {
    const kids = [...el.children]
    const end = kids[kids.length - 1]
    return [
      kids.at(-2)?.getAttribute('role'),
      end?.textContent,
      end ? getComputedStyle(end).color : '',
    ]
  })
  expect(last).toEqual(['separator', 'Remove…', await v('color', 'var(--ink)')])
  const rule = menu.locator('.pk-msep')
  expect(
    await css(rule, [
      'height',
      'margin-top',
      'margin-bottom',
      'margin-left',
      'margin-right',
      'background-color',
    ]),
  ).toEqual({
    height: '1px',
    'margin-top': '5px',
    'margin-bottom': '5px',
    'margin-left': '4px',
    'margin-right': '4px',
    'background-color': await v('background-color', 'var(--hair)'),
  })

  // keys: mono 11.5 --ink-2 at the right end; a row that is off is --ink-3
  const keysMenu = cell(page, 'menus', 'Keys; a row that is off').locator(
    '.pk-menu',
  )
  const cut = keysMenu.getByRole('menuitem', { name: /Cut/ })
  const keys = cut.locator('.pk-mi-keys')
  await expect(keys).toHaveText('Ctrl X')
  const k = await css(keys, ['font-size', 'color', 'font-family'])
  expect(k['font-size']).toBe('11.5px')
  expect(k.color).toBe(await v('color', 'var(--ink-2)'))
  expect(k['font-family']).toContain('Geist Mono')
  const rowBox = await box(cut)
  const keysBox = await box(keys)
  expect(keysBox.x + keysBox.width).toBeCloseTo(rowBox.x + rowBox.width - 10, 0)
  const paste = keysMenu.getByRole('menuitem', { name: /Paste/ })
  await expect(paste).toHaveAttribute('aria-disabled', 'true')
  expect((await css(paste, ['color'])).color).toBe(
    await v('color', 'var(--ink-3)'),
  )

  // one of several: a heading 26 tall 11.5 / 500 --ink-3; the ticked row has the 13 px tick at the right
  const several = cell(page, 'menus', 'One of several').locator('.pk-menu')
  const head = several.locator('.pk-mh')
  await expect(head).toHaveText('Master of pages 7–8')
  expect(
    await css(head, [
      'height',
      'font-size',
      'font-weight',
      'color',
      'padding-left',
    ]),
  ).toEqual({
    height: '26px',
    'font-size': '11.5px',
    'font-weight': '500',
    color: await v('color', 'var(--ink-3)'),
    'padding-left': '10px',
  })
  const ticked = several.getByRole('menuitemradio', { name: 'A Default' })
  await expect(ticked).toHaveAttribute('aria-checked', 'true')
  await expect(
    several.getByRole('menuitemradio', { name: 'None' }),
  ).toHaveAttribute('aria-checked', 'false')
  const tick = ticked.locator('.pk-mi-tick svg')
  const tb = await box(tick)
  expect(tb.width).toBeCloseTo(13, 1)
  const trow = await box(ticked)
  expect(tb.x + tb.width).toBeCloseTo(trow.x + trow.width - 10, 0)
  await expect(several.locator('.pk-mi-tick')).toHaveCount(1)

  // marks at the left: 16 px, --ink-2, 10 px in (M168)
  const marks = cell(page, 'menus', 'Marks at the left').locator('.pk-mi')
  const mark = marks.first().locator('svg.pk-mi-mark')
  const mb = await box(mark)
  expect(mb.width).toBeCloseTo(16, 1)
  expect(mb.x).toBeCloseTo((await box(marks.first())).x + 10, 0)
  expect((await css(mark, ['color'])).color).toBe(
    await v('color', 'var(--ink-2)'),
  )

  // several at once: tick boxes 16, radius 4; on = ink, off = surface with an ink 40 % outline
  const boxes = cell(page, 'menus', 'Several at once')
  const placed = boxes.getByRole('menuitemcheckbox', {
    name: 'Placed',
    exact: true,
  })
  const low = boxes.getByRole('menuitemcheckbox', { name: 'Low-res only' })
  await expect(placed).toHaveAttribute('aria-checked', 'true')
  await expect(low).toHaveAttribute('aria-checked', 'false')
  expect(
    await css(placed.locator('.pk-mi-box'), [
      'width',
      'height',
      'border-top-left-radius',
      'background-color',
    ]),
  ).toEqual({
    width: '16px',
    height: '16px',
    'border-top-left-radius': '4px',
    'background-color': await v('background-color', 'var(--ink)'),
  })
  expect(
    await css(low.locator('.pk-mi-box'), ['background-color', 'box-shadow']),
  ).toEqual({
    'background-color': await v('background-color', 'var(--surface)'),
    'box-shadow': await v(
      'box-shadow',
      'inset 0 0 0 1px rgba(18, 19, 17, 0.4)',
    ),
  })
  // a press toggles one, the others stay
  await low.click()
  await expect(low).toHaveAttribute('aria-checked', 'true')
  await expect(placed).toHaveAttribute('aria-checked', 'true')

  // MenuItem as a link: an <a> with its address, the current one ticked
  const links = cell(page, 'menus', 'Links; the current one ticked')
  const current = links.getByRole('menuitem', { name: 'Components' })
  expect(await current.evaluate((el) => el.tagName)).toBe('A')
  await expect(current).toHaveAttribute('href', '#/components')
  await expect(current.locator('.pk-mi-tick')).toHaveCount(1)
  await expect(
    links.getByRole('menuitem', { name: 'Archive' }),
  ).toHaveAttribute('href', '../index.html#/')
  await expect(links.locator('.pk-mi-tick')).toHaveCount(1)
})

test('Menu: opens under its trigger; arrows, Home / End, type-ahead; Esc returns focus', async ({
  page,
}) => {
  await open(page)
  const trigger = page.getByRole('button', { name: 'Edit', exact: true })
  await trigger.scrollIntoViewIfNeeded()
  await tabTo(page, trigger)
  await page.keyboard.press('Enter')
  const menu = page.getByRole('menu', { name: 'Edit' })
  await expect(menu).toBeVisible()
  await expect(menu.getByRole('menuitem', { name: /Cut/ })).toBeFocused()

  // 248 wide, under its trigger 4 px away, left edges in line; it is painted on top
  await still(page)
  const t = await box(trigger)
  const m = await box(menu)
  expect(m.width).toBeCloseTo(248, 0)
  near(m.x, t.x, 'menu x')
  near(m.y, t.y + t.height + 4, 'menu y')
  expect(await paintedAtCentre(menu)).toBe(true)

  await page.keyboard.press('ArrowDown')
  await expect(menu.getByRole('menuitem', { name: /Copy/ })).toBeFocused()
  // the row that is off is skipped
  await page.keyboard.press('ArrowDown')
  await expect(menu.getByRole('menuitem', { name: /Duplicate/ })).toBeFocused()
  await page.keyboard.press('End')
  await expect(
    menu.getByRole('menuitem', { name: /Delete frame/ }),
  ).toBeFocused()
  await page.keyboard.press('Home')
  await expect(menu.getByRole('menuitem', { name: /Cut/ })).toBeFocused()
  await page.keyboard.press('d')
  await expect(menu.getByRole('menuitem', { name: /Duplicate/ })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(trigger).toBeFocused()

  // a menu with a ticked row opens on it (pointer); Esc returns focus to its trigger. A floating
  // menu is named by its trigger.
  const master = page.getByRole('button', { name: 'Master A' })
  await master.click()
  const list = page.getByRole('menu', { name: 'Master A' })
  await expect(list).toBeVisible()
  await expect(
    list.getByRole('menuitemradio', { name: 'A Default' }),
  ).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(list).toBeHidden()
  await expect(master).toBeFocused()
})

test('a menu longer than the window: 8 px clear, scrolls inside, the ticked row in view, focus followed (1024×400)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 400 })
  await open(page)
  const trigger = page.getByRole('button', { name: 'Pages 60–61' })
  await trigger.scrollIntoViewIfNeeded()
  await trigger.click()
  const menu = page.getByRole('menu', { name: 'Pages 60–61' })
  await expect(menu).toBeVisible()
  await expect(menu.getByRole('menuitemradio')).toHaveCount(40)
  await still(page)

  const m = await box(menu)
  expect(m.y).toBeGreaterThanOrEqual(8 - 0.5)
  expect(m.y + m.height).toBeLessThanOrEqual(400 - 8 + 0.5)
  // it runs to the limit on the side it opened to
  expect(Math.min(m.y - 8, 400 - 8 - (m.y + m.height))).toBeCloseTo(0, 0)
  const scroll = await menu.evaluate((el) => ({
    sh: el.scrollHeight,
    ch: el.clientHeight,
  }))
  expect(scroll.sh).toBeGreaterThan(scroll.ch)
  expect(
    await css(menu, [
      'overflow-y',
      'overscroll-behavior-y',
      'scrollbar-width',
      'scrollbar-color',
      'padding-top',
      'padding-bottom',
    ]),
  ).toEqual({
    'overflow-y': 'auto',
    'overscroll-behavior-y': 'contain',
    'scrollbar-width': 'thin',
    'scrollbar-color': 'rgba(18, 19, 17, 0.2) rgba(0, 0, 0, 0)',
    'padding-top': '6px',
    'padding-bottom': '6px',
  })

  // the ticked row is in focus and in view on opening
  const ticked = menu.getByRole('menuitemradio', { name: 'Pages 60–61' })
  await expect(ticked).toBeFocused()
  await expect(ticked).toHaveAttribute('aria-checked', 'true')
  expect(await focusedInView(menu)).toBe(true)
  // …and the heading has scrolled out with the rows above it (it does not stick)
  expect((await box(menu.locator('.pk-mh'))).y).toBeLessThan(m.y)

  // Arrow Down keeps the row in focus in view, to the end and back to the heading
  for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowDown')
  await expect(
    menu.getByRole('menuitemradio', { name: 'Pages 76–77' }),
  ).toBeFocused()
  await expect.poll(() => focusedInView(menu)).toBe(true)
  await page.keyboard.press('End')
  await expect(
    menu.getByRole('menuitemradio', { name: 'Pages 80–81' }),
  ).toBeFocused()
  await expect.poll(() => focusedInView(menu)).toBe(true)
  await page.keyboard.press('Home')
  await expect(
    menu.getByRole('menuitemradio', { name: 'Pages 2–3' }),
  ).toBeFocused()
  await expect.poll(() => focusedInView(menu)).toBe(true)
  // the heading scrolls with the rows: scrolled back to the top it stands over the first row, 6 px in
  // (polled: the keys' smooth scroll may still be settling)
  await expect
    .poll(async () => {
      await menu.evaluate((el) => {
        el.scrollTop = 0
      })
      return Math.round((await box(menu.locator('.pk-mh'))).y - m.y)
    })
    .toBe(6)

  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(trigger).toBeFocused()
})

test('Popover: the popover with words standing and for real; Esc returns focus', async ({
  page,
}) => {
  await open(page)
  const v = (prop: string, value: string) => resolved(page, prop, value)
  const standing = cell(page, 'popover', 'A popover with words').locator(
    '.pk-pop',
  )
  const material = {
    'padding-top': '14px',
    'padding-left': '16px',
    'padding-bottom': '14px',
    'border-top-left-radius': '12px',
    'background-color': await v('background-color', 'var(--surface)'),
    'box-shadow': await v('box-shadow', 'var(--shadow-float)'),
  }
  expect(await css(standing, Object.keys(material))).toEqual(material)
  // standing it is as wide as drawn, or the card's width where the card is narrower
  expect((await box(standing)).width).toBeLessThanOrEqual(264 + 0.5)
  const words = {
    title: {
      'font-size': '13.5px',
      'font-weight': '600',
      color: await v('color', 'var(--ink)'),
    },
    text: {
      'font-size': '12.5px',
      'font-weight': '400',
      'line-height': '18.125px',
      color: await v('color', 'var(--ink-2)'),
      'margin-top': '4px',
    },
  }
  expect(
    await css(standing.locator('.pk-pop-title'), Object.keys(words.title)),
  ).toEqual(words.title)
  expect(
    await css(standing.locator('.pk-pop-text'), Object.keys(words.text)),
  ).toEqual(words.text)
  // the tooltip of F2 stands beside it: word and key, word only
  await expect(page.locator('#card-popover .pk-tip[data-static]')).toHaveText([
    'SnapShift S',
    'Layouts, photos, captions',
  ])

  // for real: 264 wide, under its link 4 px away, left edges in line; Esc closes, focus returns
  const link = page.getByRole('link', { name: '352 ppi' })
  await link.scrollIntoViewIfNeeded()
  await tabTo(page, link)
  await page.keyboard.press('Enter')
  const pop = page.getByRole('dialog', { name: '352 ppi at this size' })
  await expect(pop).toBeVisible()
  const floating = page.locator('.pk-pop.pk-float')
  await still(page)
  expect(await css(floating, Object.keys(material))).toEqual(material)
  const p = await box(floating)
  const l = await box(link)
  expect(p.width).toBeCloseTo(264, 0)
  near(p.x, l.x, 'popover x')
  // 4 px from its link: under it, or above it where the window ends under the link (flip allowed;
  // the card is the page's last row, so at 1440 × 900 it flips)
  const under = l.y + l.height + 4
  near(
    p.y > l.y ? p.y : p.y + p.height,
    p.y > l.y ? under : l.y - 4,
    'popover y',
  )
  expect(await paintedAtCentre(floating)).toBe(true)
  await page.keyboard.press('Escape')
  await expect(pop).toBeHidden()
  await expect(link).toBeFocused()
})

test('Dialog standing on the scrim: 400 wide, padding 22 22 18, title, words, buttons, no × (hand-off 4.5)', async ({
  page,
}) => {
  await open(page)
  const v = (prop: string, value: string) => resolved(page, prop, value)
  const dialogs = page.locator('#card-dialogs .pk-dlg[data-static]')
  await expect(dialogs).toHaveCount(2)
  const rename = dialogs.nth(0)
  const remove = dialogs.nth(1)
  await expect(rename).toHaveAttribute('role', 'dialog')
  await expect(remove).toHaveAttribute('role', 'alertdialog')
  await expect(
    page.getByRole('alertdialog', { name: 'Remove “Tyrol in March”?' }),
  ).toBeVisible()

  const material = {
    width: '400px',
    'padding-top': '22px',
    'padding-right': '22px',
    'padding-bottom': '18px',
    'padding-left': '22px',
    'border-top-left-radius': '12px',
    'background-color': await v('background-color', 'var(--surface)'),
    'box-shadow': await v('box-shadow', 'var(--shadow-dialog)'),
  }
  for (const d of [rename, remove]) {
    expect(await css(d, Object.keys(material))).toEqual(material)
    expect(
      await css(d.locator('.pk-dlg-title'), [
        'font-size',
        'font-weight',
        'line-height',
      ]),
    ).toEqual({
      'font-size': '17px',
      'font-weight': '600',
      'line-height': '21.25px',
    })
    // two buttons at the right, 8 apart, 34 tall: Cancel (command) then the one main button; no ×
    const buttons = d.getByRole('button')
    await expect(buttons).toHaveCount(2)
    await expect(buttons.first()).toHaveText('Cancel')
    await expect(buttons.first()).toHaveAttribute('data-form', 'command')
    const a = await box(buttons.first())
    const b = await box(buttons.last())
    expect(a.height).toBeCloseTo(34, 1)
    expect(b.x - (a.x + a.width)).toBeCloseTo(8, 0)
    const dl = await box(d)
    expect(b.x + b.width).toBeCloseTo(dl.x + dl.width - 22, 0)
    expect(dl.y + dl.height - (b.y + b.height)).toBeCloseTo(18, 0)
  }
  await expect(rename.getByRole('button').last()).toHaveAttribute(
    'data-form',
    'main',
  )
  await expect(remove.getByRole('button').last()).toHaveAttribute(
    'data-form',
    'loss',
  )

  // words: 13.5 / 1.45 --ink-2, 6 px under the title; the buttons 20 px under the words
  const text = remove.locator('.pk-dlg-mid > p')
  expect(
    await css(text, ['font-size', 'line-height', 'color', 'font-weight']),
  ).toEqual({
    'font-size': '13.5px',
    'line-height': '19.575px',
    color: await v('color', 'var(--ink-2)'),
    'font-weight': '400',
  })
  const title = await box(remove.locator('.pk-dlg-title'))
  const tx = await box(text)
  expect(tx.y - (title.y + title.height)).toBeCloseTo(6, 0)
  const cancel = await box(remove.getByRole('button').first())
  expect(cancel.y - (tx.y + tx.height)).toBeCloseTo(20, 0)

  // the field: its label above (12 --ink-2, 5 apart), 34 tall, radius 10, typing = 1.5 px ink inset
  const field = rename.locator('.pk-dlg-field')
  const rt = await box(rename.locator('.pk-dlg-title'))
  expect((await box(field)).y - (rt.y + rt.height)).toBeCloseTo(16, 0)
  expect(
    await css(field.locator('.pk-dlg-label'), ['font-size', 'color']),
  ).toEqual({ 'font-size': '12px', color: await v('color', 'var(--ink-2)') })
  const input = field.getByRole('textbox', { name: 'Name' })
  expect(
    await settled(input, [
      'height',
      'border-top-left-radius',
      'padding-left',
      'font-size',
      'box-shadow',
    ]),
  ).toEqual({
    height: '34px',
    'border-top-left-radius': '10px',
    'padding-left': '12px',
    'font-size': '13.5px',
    'box-shadow': await v('box-shadow', 'inset 0 0 0 1.5px var(--ink)'),
  })
  // the well is the scrim
  expect(
    await page
      .locator('#card-dialogs .pk-dlg[data-static]')
      .first()
      .evaluate(
        (el) => getComputedStyle(el.parentElement as Element).backgroundImage,
      ),
  ).toContain('rgba(232, 234, 230, 0.86)')
})

test('Dialog for real: focus to the field else Cancel, Tab trapped, Esc and Cancel close, focus returns', async ({
  page,
}) => {
  await open(page)
  const v = (prop: string, value: string) => resolved(page, prop, value)

  // a field: focus goes to it; Tab cycles field → Cancel → Rename → field
  const opener = page.getByRole('button', { name: 'Rename master B…' })
  await opener.scrollIntoViewIfNeeded()
  await tabTo(page, opener)
  await page.keyboard.press('Enter')
  const scrim = page.locator('.pk-scrim')
  const dialog = scrim.getByRole('dialog', { name: 'Rename master B' })
  await expect(dialog).toBeVisible()
  const input = dialog.getByRole('textbox', { name: 'Name' })
  await expect(input).toBeFocused()
  const cancel = dialog.getByRole('button', { name: 'Cancel' })
  const confirm = dialog.getByRole('button', { name: 'Rename' })
  await page.keyboard.press('Tab')
  await expect(cancel).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(confirm).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(input).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(confirm).toBeFocused()
  // typing equals the forced specimen
  await input.focus()
  const forced = page
    .locator('#card-dialogs .pk-dlg[data-static]')
    .first()
    .getByRole('textbox')
  expect(await settled(input, ['box-shadow', 'background-color'])).toEqual(
    await settled(forced, ['box-shadow', 'background-color']),
  )
  // the scrim: fixed over the window, 16 px clear, the sheet's ground; the dialog painted on top
  expect(
    await css(scrim, [
      'position',
      'padding-top',
      'padding-left',
      'background-color',
    ]),
  ).toEqual({
    position: 'fixed',
    'padding-top': '16px',
    'padding-left': '16px',
    'background-color': await v(
      'background-color',
      'rgba(232, 234, 230, 0.86)',
    ),
  })
  expect(await paintedAtCentre(dialog)).toBe(true)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(opener).toBeFocused()

  // a loss: role alertdialog; no field, so focus goes to Cancel; Cancel closes and focus returns
  const lossOpener = page.getByRole('button', { name: 'Remove book…' })
  await tabTo(page, lossOpener)
  await page.keyboard.press('Enter')
  const loss = scrim.getByRole('alertdialog', {
    name: 'Remove “Tyrol in March”?',
  })
  await expect(loss).toBeVisible()
  const lossCancel = loss.getByRole('button', { name: 'Cancel' })
  await expect(lossCancel).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(loss.getByRole('button', { name: 'Remove book' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(lossCancel).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(loss).toBeHidden()
  await expect(lossOpener).toBeFocused()

  // the main button closes it too
  await lossOpener.click()
  await expect(loss).toBeVisible()
  await loss.getByRole('button', { name: 'Remove book' }).click()
  await expect(loss).toBeHidden()
})

test('a dialog taller than the window: title and buttons stay, the middle scrolls with its hairlines (520×300)', async ({
  page,
}) => {
  await open(page)
  const v = (prop: string, value: string) => resolved(page, prop, value)
  const opener = page.getByRole('button', { name: 'Remove 12 pages…' })

  // in a tall window it fits: the middle part neither scrolls nor takes the focus
  await opener.click()
  const dialog = page
    .locator('.pk-scrim')
    .getByRole('alertdialog', { name: 'Remove pages 9–20?' })
  await expect(dialog).toBeVisible()
  const mid = dialog.locator('.pk-dlg-mid')
  await expect(mid).not.toHaveAttribute('tabindex')
  await expect(mid).not.toHaveAttribute('data-below')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()

  await page.setViewportSize({ width: 520, height: 300 })
  await opener.click()
  await expect(dialog).toBeVisible()
  // the Designer's numbers (out/dialog.json): dialog 400 × 268 at y 16, middle part 146.75 tall
  await still(page)
  const d = await box(dialog)
  expect(d.x).toBeCloseTo(60, 0)
  expect(d.y).toBeCloseTo(16, 0)
  expect(d.width).toBeCloseTo(400, 0)
  expect(d.height).toBeCloseTo(268, 0)
  const m = await box(mid)
  expect(m.y).toBeCloseTo(65.25, 0)
  expect(m.height).toBeCloseTo(146.75, 0)
  expect(m.x).toBeCloseTo(d.x, 0)
  expect(m.width).toBeCloseTo(400, 0)
  const foot = await box(dialog.locator('.pk-dlg-foot'))
  expect(foot.y).toBeCloseTo(232, 0)
  expect(
    await css(mid, ['overflow-y', 'overscroll-behavior-y', 'scrollbar-width']),
  ).toEqual({
    'overflow-y': 'auto',
    'overscroll-behavior-y': 'contain',
    'scrollbar-width': 'thin',
  })
  // the buttons are painted, not covered or cut
  for (const name of ['Cancel', 'Remove pages']) {
    expect(await paintedAtCentre(dialog.getByRole('button', { name }))).toBe(
      true,
    )
  }

  // hairlines: only at an edge with content beyond it
  const below = await v('box-shadow', 'inset 0 -1px 0 var(--hair)')
  const above = await v('box-shadow', 'inset 0 1px 0 var(--hair)')
  const both = await v(
    'box-shadow',
    'inset 0 1px 0 var(--hair), inset 0 -1px 0 var(--hair)',
  )
  const shadow = async () => (await css(mid, ['box-shadow']))['box-shadow']
  await expect.poll(shadow).toBe(below)
  await mid.evaluate((el) => {
    el.scrollTop = 20
  })
  await expect.poll(shadow).toBe(both)
  await mid.evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
  await expect.poll(shadow).toBe(above)

  // keyboard: focus on Cancel; the middle part is a Tab stop while it scrolls; Tab reaches the buttons
  // and stays inside the dialog
  const cancel = dialog.getByRole('button', { name: 'Cancel' })
  const confirm = dialog.getByRole('button', { name: 'Remove pages' })
  await expect(cancel).toBeFocused()
  await expect(mid).toHaveAttribute('tabindex', '0')
  await page.keyboard.press('Shift+Tab')
  await expect(mid).toBeFocused()
  expect(await css(mid, ['outline-style', 'outline-offset'])).toEqual({
    'outline-style': 'solid',
    'outline-offset': '-2px',
  })
  await page.keyboard.press('Tab')
  await expect(cancel).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(confirm).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(mid).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(opener).toBeFocused()
})

test('every overlay specimen is painted where it stands (nothing covers it)', async ({
  page,
}) => {
  await open(page)
  const specimens = page.locator(
    '#card-menus .pk-menu, #card-popover .pk-pop, #card-dialogs .pk-dlg',
  )
  // six menus, one popover, two dialogs
  await expect(specimens).toHaveCount(6 + 1 + 2)
  for (const s of await specimens.all()) {
    await s.scrollIntoViewIfNeeded()
    expect(await paintedAtCentre(s), await s.innerText()).toBe(true)
  }
})
