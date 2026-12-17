import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's components page frame and its first cards (redesign stage rd-foundation, item F2):
// spec `rd-foundation` sections 4, 5 and 7 for Buttons, Sizes, Icon buttons and Links, keys, rules,
// labels; spec `rd-foundation-1` 1.4 (the frame under 1100, the matrix rules) and section 2 (Link).
// Every value is read from computed style: at rest, in the real state (pointer hover, Tab focus,
// mouse down, disabled, pending), and the forced specimen (data-force) equals the real state.

const NEXT = '/uikit/'

test.use({ viewport: { width: 1440, height: 900 } })

const STATE_PROPS = [
  'background-color',
  'color',
  'box-shadow',
  'transform',
  'opacity',
  'outline-style',
  'outline-color',
  'outline-width',
  'outline-offset',
  'text-decoration-color',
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

/** A CSS value as the browser computes it (so tokens compare exactly, `color-mix()` included). */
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

async function open(page: Page) {
  await page.goto(`${NEXT}#/components`)
  await expect(page.locator('#card-buttons')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const btn = (page: Page, row: string, state: string) =>
  page.locator(
    `#card-buttons .pk-mx-cell[data-row="${row}"][data-state="${state}"] .pk-btn`,
  )

/** Real hover, Tab focus and mouse down on the Default specimen equal the forced ones. */
async function realEqualsForced(
  page: Page,
  real: Locator,
  forced: (s: 'hover' | 'focus' | 'pressed') => Locator,
) {
  await real.hover()
  const hover = await settled(real)
  expect(hover).toEqual(await settled(forced('hover')))
  await page.mouse.move(0, 0)

  await tabTo(page, real)
  const focus = await settled(real)
  expect(focus).toEqual(await settled(forced('focus')))
  await page.keyboard.press('Shift+Tab')

  const b = await box(real)
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  await page.mouse.down()
  const pressed = await settled(real)
  await page.mouse.up()
  await page.mouse.move(0, 0)
  expect(pressed).toEqual(await settled(forced('pressed')))
  return { hover, focus, pressed }
}

test('the kit root is the kit container; the components page frame at 1440', async ({
  page,
}) => {
  await open(page)
  const root = await css(page.locator('.pk-kit'), [
    'container-name',
    'container-type',
  ])
  expect(root).toEqual({
    'container-name': 'kit',
    'container-type': 'inline-size',
  })

  // side list: the rows come from the cards' own files; Sizes has no row and follows Buttons
  const side = page.getByRole('navigation', { name: 'Components' })
  await expect(side).toBeVisible()
  await expect(
    side.getByRole('group', { name: 'Actions' }).getByRole('link'),
  ).toHaveText([
    'Buttons',
    'Icon buttons',
    'Toggles and tabs',
    'Links and keys',
    'Toolbars',
  ])
  expect((await box(side)).width).toBeCloseTo(150 + 4, 0)
  // the current row at the page's top: the first card's (Foundations' Colour since F9)
  const row = side.getByRole('link').first()
  expect(
    await css(row, ['height', 'font-size', 'background-color', 'font-weight']),
  ).toEqual({
    height: '27px',
    'font-size': '13px',
    'background-color': await resolved(page, 'background-color', 'var(--fill)'),
    'font-weight': '600',
  })
  await expect(row).toHaveAttribute('aria-current', 'true')

  // cards: in order, 12-column spans, 14 px apart, the chrome's material, every one scrolls sideways
  // (this item's four cards, in this order, among the cards later items add)
  const titles = await page
    .locator('.pk-cmp-cards > .pk-card .pk-card-h > span:first-child')
    .allTextContents()
  const own = ['Buttons', 'Sizes', 'Icon buttons', 'Links, keys, rules, labels']
  expect(titles.filter((t) => own.includes(t))).toEqual(own)
  const grid = await css(page.locator('.pk-cmp-cards'), [
    'column-gap',
    'row-gap',
  ])
  expect(grid).toEqual({ 'column-gap': '14px', 'row-gap': '14px' })
  const col = (await box(page.locator('.pk-cmp-cards'))).width
  const unit = (col - 11 * 14) / 12
  for (const [id, span] of [
    ['buttons', 12],
    ['sizes', 8],
    ['icon-buttons', 4],
    ['links', 5],
  ] as const) {
    const card = page.locator(`#card-${id}`)
    expect((await box(card)).width).toBeCloseTo(
      span * unit + (span - 1) * 14,
      0,
    )
    expect(
      await css(card, [
        'overflow-x',
        'background-color',
        'border-top-left-radius',
        'padding-left',
      ]),
    ).toEqual({
      'overflow-x': 'auto',
      'background-color': await resolved(
        page,
        'background-color',
        'var(--surface)',
      ),
      'border-top-left-radius': '12px',
      'padding-left': '18px',
    })
  }
  // the column: 1392 at 1440, 150 list + 30 gap
  expect((await box(page.locator('.pk-cmp'))).width).toBeCloseTo(1392, 0)

  // a side row scrolls to its card and stays current; scrolling by hand gives the mark back
  await side.getByRole('link', { name: 'Links and keys' }).click()
  await expect(page).toHaveURL(/#\/components\/links$/)
  await expect(
    side.getByRole('link', { name: 'Links and keys' }),
  ).toHaveAttribute('aria-current', 'true')
  await expect(page.locator('#card-links')).toBeInViewport()
  await page.mouse.move(700, 500)
  await page.mouse.wheel(0, -5000)
  await expect(row).toHaveAttribute('aria-current', 'true')
})

test('matrix columns: even at 1440 and 1280, by content at 1024', async ({
  page,
}) => {
  await open(page)
  const mx = page.locator('#card-buttons .pk-mx')
  const columns = async () =>
    (await mx.evaluate((el) => getComputedStyle(el).gridTemplateColumns))
      .split(' ')
      .map((v) => parseFloat(v))

  for (const [width, evenCount] of [
    [1440, 6],
    [1280, 5],
  ] as const) {
    await page.setViewportSize({ width, height: 900 })
    await expect.poll(async () => (await columns())[0]).toBe(150)
    // even columns (`minmax(auto, 1fr)`): every state column has the one fr width unless what
    // stands in it cannot shrink that far (at 1280 the focus ring's column holds 136)
    const states = (await columns()).slice(1)
    expect(states).toHaveLength(6)
    const even = Math.min(...states)
    expect(
      states.filter((w) => w - even <= 0.5).length,
      `${String(width)}: ${states.join(' ')}`,
    ).toBeGreaterThanOrEqual(evenCount)
    expect(await mx.evaluate((el) => el.style.getPropertyValue('--mx-n'))).toBe(
      '6',
    )
    // nothing collides: within a row, each specimen ends at least the gap before the next one
    const tight = await mx.evaluate((el) => {
      const rows = new Map<string, DOMRect[]>()
      for (const c of el.querySelectorAll<HTMLElement>('.pk-mx-cell')) {
        const r = (c.firstElementChild ?? c).getBoundingClientRect()
        rows.set(c.dataset.row ?? '', [
          ...(rows.get(c.dataset.row ?? '') ?? []),
          r,
        ])
      }
      return [...rows.values()].flatMap((rs) =>
        rs
          .slice(1)
          .map((r, i) => r.left - (rs[i]?.right ?? 0))
          .filter((gap) => gap < 11.5),
      )
    })
    expect(tight, String(width)).toEqual([])
    expect(await css(mx, ['column-gap', 'min-width'])).toEqual({
      'column-gap': '12px',
      'min-width': '0px',
    })
    // nothing scrolls inside a card at these widths
    for (const card of await page.locator('.pk-card').all()) {
      const { sw, cw } = await card.evaluate((el) => ({
        sw: el.scrollWidth,
        cw: el.clientWidth,
      }))
      expect(sw).toBeLessThanOrEqual(cw)
    }
  }

  await page.setViewportSize({ width: 1024, height: 768 })
  await expect.poll(async () => (await columns())[0]).toBeLessThanOrEqual(110)
  expect(await css(mx, ['column-gap', 'justify-content', 'min-width'])).toEqual(
    {
      'column-gap': '14px',
      'justify-content': 'space-between',
      'min-width': 'max-content',
    },
  )
  // the six states of a button fit the 976 px card (the Designer measured 110 118 118 136 118 118 132)
  const card = page.locator('#card-buttons')
  const { sw, cw } = await card.evaluate((el) => ({
    sw: el.scrollWidth,
    cw: el.clientWidth,
  }))
  expect(sw).toBeLessThanOrEqual(cw)
  expect((await columns()).length).toBe(7)
})

test('under 1100 no side list and every card one column (1024)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await open(page)
  await expect(
    page.getByRole('navigation', { name: 'Components' }),
  ).toBeHidden()
  const col = await box(page.locator('.pk-cmp'))
  expect(col.width).toBeCloseTo(976, 0)
  for (const card of await page.locator('.pk-cmp-cards > .pk-card').all()) {
    const b = await box(card)
    expect(b.x).toBeCloseTo(col.x, 0)
    expect(b.width).toBeCloseTo(976, 0)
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

test('every specimen is painted where it stands (nothing covers it)', async ({
  page,
}) => {
  await open(page)
  const hits = await page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>(
        ':is(#card-buttons, #card-sizes, #card-icon-buttons, #card-links) :is(.pk-btn, .pk-iconbtn, .pk-link, .pk-kbd, .pk-tip)',
      ),
    ].map((el) => {
      el.scrollIntoView({ block: 'center' })
      const r = el.getBoundingClientRect()
      const top = document.elementFromPoint(
        r.x + r.width / 2,
        r.y + r.height / 2,
      )
      // a tooltip takes no pointer (pointer-events: none): the hit is the cell it stands in
      const own = el.classList.contains('pk-tip') ? el.parentElement : el
      return own?.contains(top)
        ? 'ok'
        : `${el.className} "${el.textContent}" under ${top?.className ?? 'nothing'}`
    }),
  )
  // 28 buttons in the matrix + 5 sizes, 6 icon buttons, 3 links, 5 keys, 1 tooltip
  expect(hits.length).toBe(28 + 5 + 6 + 3 + 5 + 1)
  expect(hits.filter((h) => h !== 'ok')).toEqual([])
})

test('Button forms: rest, hover, Tab focus, mouse down, disabled, busy (spec 4)', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await open(page)
  const v = (value: string) => resolved(page, 'background-color', value)
  const c = (value: string) => resolved(page, 'color', value)
  const ring = {
    'outline-style': 'solid',
    'outline-width': '2px',
    'outline-offset': '2px',
    'outline-color': await c('var(--ink)'),
  }
  const forms = [
    {
      row: 'Command',
      rest: 'var(--tint)',
      hover: 'var(--tint-hover)',
      pressed: 'var(--tint-press)',
      scale: true,
      off: ['var(--off)', 'var(--ink-3)'],
      busy: ['var(--tint)', 'var(--ink-2)'],
    },
    {
      row: 'Main action',
      rest: 'var(--yellow)',
      hover: 'var(--yellow-hover)',
      pressed: 'var(--yellow-press)',
      scale: true,
      off: ['var(--yellow-off)', 'rgba(18, 19, 17, 0.42)'],
      busy: ['var(--yellow)', 'var(--ink)'],
    },
    {
      row: 'Confirms a loss',
      rest: 'var(--ink)',
      hover: '#262824',
      pressed: '#33352f',
      scale: true,
      off: ['rgba(18, 19, 17, 0.26)', 'var(--on-ink)'],
      busy: ['var(--ink)', 'rgba(244, 245, 241, 0.82)'],
    },
    {
      row: 'Field: a value, a choice',
      rest: 'transparent',
      hover: 'var(--tint)',
      pressed: 'var(--tint-on)',
      scale: true,
      off: ['transparent', 'var(--ink-3)'],
      busy: null,
    },
    {
      row: 'In a bar or a menu',
      rest: 'transparent',
      hover: 'var(--tint)',
      pressed: 'var(--tint-press)',
      scale: false,
      off: ['transparent', 'var(--ink-3)'],
      busy: null,
    },
  ] as const

  for (const f of forms) {
    const real = btn(page, f.row, 'Default')
    const rest = await settled(real)
    expect(rest['background-color'], f.row).toBe(await v(f.rest))
    expect(rest['outline-style'], f.row).toBe('none')
    const s = await realEqualsForced(page, real, (st) =>
      btn(
        page,
        f.row,
        {
          hover: 'Hover',
          focus: 'Focus from the keyboard',
          pressed: 'Pressed',
        }[st],
      ),
    )
    expect(s.hover['background-color'], f.row).toBe(await v(f.hover))
    expect(s.pressed['background-color'], f.row).toBe(await v(f.pressed))
    expect(s.pressed.transform, f.row).toBe(
      f.scale ? 'matrix(0.97, 0, 0, 0.97, 0, 0)' : 'none',
    )
    expect(s.focus, f.row).toMatchObject(ring)

    const off = btn(page, f.row, 'Disabled')
    await expect(off).toBeDisabled()
    const offCss = await css(off, ['background-color', 'color', 'cursor'])
    expect(offCss, f.row).toEqual({
      'background-color': await v(f.off[0]),
      color: await c(f.off[1]),
      cursor: 'default',
    })
  }

  // a click shows no ring
  const cmd = btn(page, 'Command', 'Default')
  await cmd.click()
  await expect(cmd).toBeFocused()
  expect((await settled(cmd))['outline-style']).toBe('none')

  // busy: the ring 12 px before the caller's label, the form stays; a bar and a field have none
  for (const [row, ground, text] of forms.flatMap((f) =>
    f.busy ? [[f.row, ...f.busy] as const] : [],
  )) {
    const busy = btn(page, row, 'Busy')
    await expect(busy).toHaveAttribute('data-pending', 'true')
    expect(
      await css(busy, ['background-color', 'color', 'cursor']),
      row,
    ).toEqual({
      'background-color': await v(ground),
      color: await c(text),
      cursor: 'progress',
    })
    // layout size (the box of a turning ring is wider than the ring)
    const ring = busy.locator('.pk-spinner')
    expect(
      await ring.evaluate((el) => [
        (el as HTMLElement).offsetWidth,
        (el as HTMLElement).offsetHeight,
      ]),
    ).toEqual([12, 12])
    const label = await box(busy.locator('span').last())
    expect((await box(ring)).x).toBeLessThan(label.x)
  }
  await expect(
    page.locator('#card-buttons .pk-mx-cell[data-state="Busy"]'),
  ).toHaveCount(3)
  await expect(
    page.locator('#card-buttons .pk-mx-th', { hasText: '–' }),
  ).toHaveCount(2)
  // the loss form's ring is on-ink 30 %
  expect(
    await css(btn(page, 'Confirms a loss', 'Busy').locator('.pk-spinner'), [
      'border-left-color',
    ]),
  ).toEqual({ 'border-left-color': 'rgba(244, 245, 241, 0.3)' })

  // geometry at 34 and the field's outline and caret
  expect(
    await css(btn(page, 'Command', 'Default'), [
      'height',
      'padding-left',
      'padding-right',
      'border-top-left-radius',
      'font-size',
      'font-weight',
      'column-gap',
    ]),
  ).toEqual({
    height: '34px',
    'padding-left': '15px',
    'padding-right': '15px',
    'border-top-left-radius': '10px',
    'font-size': '13.5px',
    'font-weight': '600',
    'column-gap': '7px',
  })
  const field = btn(page, 'Field: a value, a choice', 'Default')
  expect(await css(field, ['box-shadow', 'font-weight'])).toEqual({
    'box-shadow': 'rgba(18, 19, 17, 0.16) 0px 0px 0px 1px inset',
    'font-weight': '500',
  })
  const caret = field.locator('svg').last()
  expect(await css(caret, ['width', 'height', 'color'])).toEqual({
    width: '11px',
    height: '11px',
    color: await c('var(--ink-2)'),
  })
  expect(
    await css(btn(page, 'Field: a value, a choice', 'Disabled'), [
      'box-shadow',
    ]),
  ).toEqual({ 'box-shadow': 'rgba(18, 19, 17, 0.1) 0px 0px 0px 1px inset' })
  expect(await css(btn(page, 'Confirms a loss', 'Default'), ['color'])).toEqual(
    { color: await c('var(--paper)') },
  )
  const bar = btn(page, 'In a bar or a menu', 'Default')
  expect(await css(bar, ['height', 'padding-left', 'font-size'])).toEqual({
    height: '32px',
    'padding-left': '11px',
    'font-size': '13px',
  })
  expect(await css(bar.locator('svg'), ['width'])).toEqual({ width: '14px' })
})

test('Button sizes 48, 34, 32, 28, 22 (spec 4)', async ({ page }) => {
  await open(page)
  const cell = (label: string) =>
    page.locator(`#card-sizes .pk-cell[data-label="${label}"] .pk-btn`)
  const rows = [
    ['48, first run', '48px', '24px', '10px', '16px', '7px', ['16px']],
    ['34, bars and pages', '34px', '15px', '10px', '13.5px', '7px', []],
    ['32, the bar under the spread', '32px', '11px', '10px', '13px', '7px', []],
    ['28, panels and sheets', '28px', '11px', '8px', '12.5px', '6px', []],
    ['22, a label row', '22px', '7px', '6px', '12px', '5px', ['12px']],
  ] as const
  for (const [label, h, pad, r, fs, gap, icon] of rows) {
    const b = cell(label)
    expect(
      await css(b, [
        'height',
        'padding-left',
        'border-top-left-radius',
        'font-size',
        'column-gap',
      ]),
      label,
    ).toEqual({
      height: h,
      'padding-left': pad,
      'border-top-left-radius': r,
      'font-size': fs,
      'column-gap': gap,
    })
    expect(await b.locator('svg').count(), label).toBe(icon.length)
    for (const w of icon) {
      expect(await css(b.locator('svg'), ['width', 'height'])).toEqual({
        width: w,
        height: w,
      })
    }
  }
  // 28 is a command: ground --tint, hover --tint-hover; 22 is in a label row: hover --tint
  const b28 = cell('28, panels and sheets')
  expect((await settled(b28))['background-color']).toBe(
    await resolved(page, 'background-color', 'var(--tint)'),
  )
  await b28.hover()
  expect((await settled(b28))['background-color']).toBe(
    await resolved(page, 'background-color', 'var(--tint-hover)'),
  )
  expect((await settled(cell('22, a label row')))['background-color']).toBe(
    await resolved(page, 'background-color', 'var(--tint)'),
  )
})

test('IconButton: 34, states, built-in tooltip; the tooltip specimen equals the live one', async ({
  page,
}) => {
  await open(page)
  const cell = (label: string) =>
    page.locator(
      `#card-icon-buttons .pk-cell[data-label="${label}"] .pk-iconbtn`,
    )
  const real = cell('Default')
  await expect(real).toHaveAccessibleName('Undo')
  expect(
    await css(real, [
      'width',
      'height',
      'border-top-left-radius',
      'background-color',
    ]),
  ).toEqual({
    width: '34px',
    height: '34px',
    'border-top-left-radius': '10px',
    'background-color': 'rgba(0, 0, 0, 0)',
  })
  expect(await css(real.locator('svg'), ['width', 'height'])).toEqual({
    width: '16px',
    height: '16px',
  })

  // the word comes on hover (300 ms, the product's timing), 16 px above. React Aria shows a
  // hover tooltip once the pointer has been used (interaction modality "pointer"): click the page
  await page.mouse.click(5, 300)
  await real.hover()
  const tip = page.locator('.pk-tip:not([data-static])')
  await expect(tip).toBeVisible()
  await expect(tip).toHaveText('UndoCtrl Z')
  const tipBox = await box(tip)
  const btnBox = await box(real)
  expect(
    Math.abs(btnBox.y - (tipBox.y + tipBox.height) - 16),
  ).toBeLessThanOrEqual(1)
  const tipProps = [
    'height',
    'border-top-left-radius',
    'background-color',
    'color',
    'font-size',
    'font-weight',
    'padding-left',
    'padding-right',
    'column-gap',
  ]
  const live = await settled(tip, tipProps)
  const still = page.locator('#card-icon-buttons .pk-tip[data-static]')
  expect(await css(still, tipProps)).toEqual(live)
  expect(live).toMatchObject({
    height: '28px',
    'border-top-left-radius': '7px',
    'background-color': await resolved(page, 'background-color', 'var(--ink)'),
    color: await resolved(page, 'color', 'var(--on-ink)'),
    'font-size': '12.5px',
    'font-weight': '500',
    'padding-left': '10px',
    'padding-right': '5px',
    'column-gap': '9px',
  })
  const keyProps = [
    'height',
    'background-color',
    'font-size',
    'border-top-left-radius',
  ]
  expect(await css(tip.locator('kbd'), keyProps)).toEqual({
    height: '18px',
    'background-color': 'rgba(244, 245, 241, 0.16)',
    'font-size': '11px',
    'border-top-left-radius': '4px',
  })
  expect(await css(still.locator('kbd'), keyProps)).toEqual(
    await css(tip.locator('kbd'), keyProps),
  )

  const s = await realEqualsForced(page, real, (st) =>
    cell({ hover: 'Hover', focus: 'Focus', pressed: 'Pressed' }[st]),
  )
  expect(s.hover['background-color']).toBe(
    await resolved(page, 'background-color', 'var(--tint)'),
  )
  expect(s.pressed['background-color']).toBe(
    await resolved(page, 'background-color', 'var(--tint-press)'),
  )
  expect(s.focus['outline-style']).toBe('solid')
  expect((await settled(cell('Open')))['background-color']).toBe(
    await resolved(page, 'background-color', 'var(--tint-on)'),
  )
  const off = cell('Disabled')
  await expect(off).toBeDisabled()
  expect((await settled(off)).opacity).toBe('0.28')
})

test('Link and quiet link: rest, hover, Tab focus radius 3, disabled (rd-foundation-1 §2)', async ({
  page,
}) => {
  await open(page)
  const cell = (label: string) =>
    page.locator(`#card-links .pk-cell[data-label="${label}"] .pk-link`)
  const c = (value: string) => resolved(page, 'color', value)
  const props = [
    'color',
    'text-decoration-line',
    'text-decoration-color',
    'text-underline-offset',
    'font-size',
    'font-weight',
    'cursor',
  ]
  const link = cell('Link')
  await expect(link).toHaveRole('link')
  expect(await settled(link, props)).toEqual({
    color: await c('var(--ink)'),
    'text-decoration-line': 'underline',
    'text-decoration-color': 'rgba(18, 19, 17, 0.35)',
    'text-underline-offset': '3px',
    'font-size': '12.5px',
    'font-weight': '500',
    cursor: 'pointer',
  })
  await link.hover()
  expect(await settled(link, props)).toMatchObject({
    color: await c('var(--ink)'),
    'text-decoration-color': await c('var(--ink)'),
  })
  await page.mouse.move(0, 0)

  const quiet = cell('Quiet link')
  expect(await settled(quiet, props)).toMatchObject({
    color: await c('var(--ink-2)'),
    'text-decoration-color': 'rgba(18, 19, 17, 0.3)',
    'text-underline-offset': '3px',
  })
  await quiet.hover()
  expect(await settled(quiet, props)).toMatchObject({
    color: await c('var(--ink)'),
    'text-decoration-color': await c('var(--ink)'),
  })
  await page.mouse.move(0, 0)

  for (const l of [link, quiet]) {
    await tabTo(page, l)
    expect(
      await settled(l, [
        'outline-style',
        'outline-width',
        'outline-offset',
        'border-top-left-radius',
      ]),
    ).toEqual({
      'outline-style': 'solid',
      'outline-width': '2px',
      'outline-offset': '2px',
      'border-top-left-radius': '3px',
    })
  }
  await link.click()
  expect((await settled(link, ['outline-style']))['outline-style']).toBe('none')

  const off = cell('Disabled')
  await expect(off).toHaveAttribute('aria-disabled', 'true')
  expect(await settled(off, props)).toMatchObject({
    color: await c('var(--ink-3)'),
    'text-decoration-color': await c('var(--edge)'),
    cursor: 'default',
  })
})

test('Kbd, Keys, Rule and the Spinner at rest and under reduced motion (spec 4)', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await open(page)
  const key = page.locator('#card-links .pk-kbd').first()
  expect(
    await css(key, [
      'height',
      'min-width',
      'border-top-left-radius',
      'font-size',
      'font-weight',
      'background-color',
      'color',
    ]),
  ).toEqual({
    height: '18px',
    'min-width': '18px',
    'border-top-left-radius': '4px',
    'font-size': '11px',
    'font-weight': '500',
    'background-color': 'rgba(18, 19, 17, 0.07)',
    color: await resolved(page, 'color', 'var(--ink)'),
  })
  expect(await key.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(
    /^"Geist Mono"/,
  )
  await expect(
    page.locator('#card-links .pk-keys').first().locator('kbd'),
  ).toHaveText(['Ctrl', 'Z'])
  expect(
    await css(page.locator('#card-links .pk-keys').first(), ['column-gap']),
  ).toEqual({
    'column-gap': '3px',
  })

  const v = page.locator(
    '#card-links [role="separator"][data-orientation="vertical"]',
  )
  await expect(v).toHaveAttribute('aria-orientation', 'vertical')
  expect(
    await css(v, [
      'width',
      'height',
      'background-color',
      'margin-left',
      'margin-right',
    ]),
  ).toEqual({
    width: '1px',
    height: '20px',
    'background-color': 'rgba(18, 19, 17, 0.12)',
    'margin-left': '8px',
    'margin-right': '8px',
  })
  const hr = page.locator('#card-links hr.pk-rule')
  expect(
    await css(hr, ['height', 'background-color', 'border-top-width']),
  ).toEqual({
    height: '1px',
    'background-color': await resolved(page, 'background-color', 'var(--hair)'),
    'border-top-width': '0px',
  })

  const spin = btn(page, 'Main action', 'Busy').locator('.pk-spinner')
  expect(
    await css(spin, [
      'border-top-width',
      'border-left-color',
      'border-top-color',
      'animation-name',
      'animation-duration',
    ]),
  ).toEqual({
    // 1.5 px as written; Chromium snaps a border to whole device pixels (1 at DPR 1)
    'border-top-width': '1px',
    'border-left-color': 'rgba(18, 19, 17, 0.2)',
    'border-top-color': await resolved(page, 'color', 'var(--ink)'),
    'animation-name': 'pk-spin',
    'animation-duration': '0.8s',
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await css(spin, ['animation-name', 'rotate'])).toEqual({
    'animation-name': 'none',
    rotate: '40deg',
  })
  // no press scale under reduced motion
  const cmd = btn(page, 'Command', 'Pressed')
  expect((await settled(cmd)).transform).toBe('none')
})
