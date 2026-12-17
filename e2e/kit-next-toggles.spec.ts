import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Checks motion end states (hover / press / fade / flight): run with motion on.
test.use({ reducedMotion: 'no-preference' })

// The new kit's toggles, tabs and toolbars (redesign stage rd-foundation, item F3): spec `rd-foundation`
// sections 3, 4, 5 and 7 for ToolGroup, ViewToggle, Segmented / Tabs, Chip and Toolbar; spec
// `rd-foundation-1` 1.4 (the matrix rules, one column under 1100). Every value is read from computed
// style: at rest, in the real state (pointer hover, Tab focus, mouse down, disabled), and the forced
// specimen (data-force) equals the real state.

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
  'font-weight',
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
  await expect(page.locator('#card-toggles')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

type Kind = 'tool' | 'view' | 'seg' | 'chip' | 'trigger'
const ROW: Record<Kind, [string, string]> = {
  tool: ['Tool', '.pk-tool'],
  view: ['View', '.pk-view'],
  seg: ['Segmented, tab', '.pk-seg-item'],
  chip: ['Chip', '.pk-chip'],
  trigger: ['Chip that opens', '.pk-chip'],
}
/** The control in the Toggles and tabs matrix. */
const mx = (page: Page, kind: Kind, state: string) =>
  page.locator(
    `#card-toggles .pk-mx-cell[data-row="${ROW[kind][0]}"][data-state="${state}"] ${ROW[kind][1]}`,
  )

/** Real hover, Tab focus and (where the control has one) mouse down on the Default specimen equal the
 *  forced ones. The real specimen is read before the press ends: a release would switch it on. */
async function realEqualsForced(page: Page, kind: Kind, withPressed: boolean) {
  const real = mx(page, kind, 'Default')
  const forced = (s: string) => mx(page, kind, s)
  await real.hover()
  const hover = await settled(real)
  expect(hover, `${kind} hover`).toEqual(await settled(forced('Hover')))
  await page.mouse.move(0, 0)

  await tabTo(page, real)
  const focus = await settled(real)
  expect(focus, `${kind} focus`).toEqual(await settled(forced('Focus')))
  await real.blur()

  let pressed: Record<string, string> | null = null
  if (withPressed) {
    const b = await box(real)
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
    await page.mouse.down()
    pressed = await settled(real)
    await page.mouse.up()
    await page.mouse.move(0, 0)
    expect(pressed, `${kind} pressed`).toEqual(await settled(forced('Pressed')))
  }
  return { hover, focus, pressed }
}

test('the two cards: titles, spans, side rows, every specimen painted where it stands', async ({
  page,
}) => {
  await open(page)
  const side = page.getByRole('navigation', { name: 'Components' })
  await expect(
    side.getByRole('group', { name: 'Actions' }).getByRole('link'),
  ).toHaveText([
    'Buttons',
    'Icon buttons',
    'Toggles and tabs',
    'Links and keys',
    'Toolbars',
  ])

  const col = (await box(page.locator('.pk-cmp-cards'))).width
  const unit = (col - 11 * 14) / 12
  for (const [id, title, note, span] of [
    [
      'toggles',
      'Toggles and tabs',
      'On is one soft tint. The current tool alone is ink',
      7,
    ],
    [
      'toolbars',
      'Toolbars',
      'One bar under the spread: the pager first, then what the mode needs',
      12,
    ],
  ] as const) {
    const card = page.locator(`#card-${id}`)
    await expect(card.locator('.pk-card-h > span:first-child')).toHaveText(
      title,
    )
    await expect(card.locator('.pk-card-note')).toHaveText(note)
    expect((await box(card)).width).toBeCloseTo(
      span * unit + (span - 1) * 14,
      0,
    )
  }
  // Toggles (7) stands beside Links (5) on one row
  expect((await box(page.locator('#card-toggles'))).y).toBeCloseTo(
    (await box(page.locator('#card-links'))).y,
    0,
  )

  // nothing covers a specimen: the hit at its centre is the specimen itself
  const hits = await page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>(
        ':is(#card-toggles, #card-toolbars) :is(.pk-tool, .pk-view, .pk-seg-item, .pk-chip, .pk-btn, .pk-pager-btn, .pk-zoom, .pk-lay)',
      ),
    ].map((el) => {
      el.scrollIntoView({ block: 'center' })
      const r = el.getBoundingClientRect()
      const top = document.elementFromPoint(
        r.x + r.width / 2,
        r.y + r.height / 2,
      )
      return el.contains(top)
        ? 'ok'
        : `${el.className} "${el.textContent}" under ${top?.className ?? 'nothing'}`
    }),
  )
  // line 1: 3 tools, 4 view switches, 3 + 2 segments; line 2: 2 tabs, 5 chips, 1 chip that opens;
  // matrix: 6 tools, 6 views, 5 segments, 5 chips, 5 chips that open; Toolbars: 2 bars of pager (2),
  // Arrange: 2 bar buttons + 3 layouts, Design: 3 tools + 4 views + zoom
  expect(hits.length).toBe(
    3 + 4 + 5 + 2 + 5 + 1 + (6 + 6 + 5 + 5 + 5) + (4 + 2 + 3 + 3 + 4 + 1),
  )
  expect(hits.filter((h) => h !== 'ok')).toEqual([])
})

test('matrix columns: even at 1440 and 1280, by content at 1024; one column at 1024; no page-level sideways scroll', async ({
  page,
}) => {
  await open(page)
  const m = page.locator('#card-toggles .pk-mx')
  const columns = async () =>
    (await m.evaluate((el) => getComputedStyle(el).gridTemplateColumns))
      .split(' ')
      .map((v) => parseFloat(v))

  for (const [width, height] of [
    [1440, 900],
    [1280, 800],
  ] as const) {
    await page.setViewportSize({ width, height })
    await expect.poll(async () => (await columns())[0]).toBe(110)
    const states = (await columns()).slice(1)
    expect(states).toHaveLength(6)
    const even = Math.min(...states)
    expect(
      states.every((w) => w - even <= 0.5),
      `${String(width)}: ${states.join(' ')}`,
    ).toBe(true)
    // nothing collides: within a row each specimen ends at least the gap before the next one
    const tight = await m.evaluate((el) => {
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
    for (const id of ['toggles', 'toolbars']) {
      const { sw, cw } = await page
        .locator(`#card-${id}`)
        .evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth }))
      expect(sw, `${id} at ${String(width)}`).toBeLessThanOrEqual(cw)
    }
    const page_ = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      cw: document.documentElement.clientWidth,
    }))
    expect(page_.sw).toBeLessThanOrEqual(page_.cw)
  }

  await page.setViewportSize({ width: 1024, height: 768 })
  await expect.poll(async () => (await columns())[0]).toBeLessThanOrEqual(110)
  expect(await css(m, ['column-gap', 'justify-content', 'min-width'])).toEqual({
    'column-gap': '14px',
    'justify-content': 'space-between',
    'min-width': 'max-content',
  })
  expect(await columns()).toHaveLength(7)
  const cmp = await box(page.locator('.pk-cmp'))
  for (const id of ['toggles', 'toolbars']) {
    const card = page.locator(`#card-${id}`)
    const b = await box(card)
    expect(b.x).toBeCloseTo(cmp.x, 0)
    expect(b.width).toBeCloseTo(976, 0)
    const { sw, cw } = await card.evaluate((el) => ({
      sw: el.scrollWidth,
      cw: el.clientWidth,
    }))
    expect(sw, id).toBeLessThanOrEqual(cw)
  }
  const page_ = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    cw: document.documentElement.clientWidth,
  }))
  expect(page_.sw).toBeLessThanOrEqual(page_.cw)
})

test('ToolGroup: as an icon button 32; the current tool is ink; one Tab stop, arrows move (spec 4)', async ({
  page,
}) => {
  await open(page)
  const bg = (v: string) => resolved(page, 'background-color', v)
  const c = (v: string) => resolved(page, 'color', v)
  const rest = mx(page, 'tool', 'Default')
  expect(
    await css(rest, [
      'width',
      'height',
      'border-top-left-radius',
      'background-color',
      'color',
    ]),
  ).toEqual({
    width: '32px',
    height: '32px',
    'border-top-left-radius': '10px',
    'background-color': 'rgba(0, 0, 0, 0)',
    color: await c('var(--ink)'),
  })
  expect(await css(rest.locator('svg'), ['width', 'height'])).toEqual({
    width: '16px',
    height: '16px',
  })
  const s = await realEqualsForced(page, 'tool', true)
  expect(s.hover['background-color']).toBe(await bg('var(--tint)'))
  expect(s.focus).toMatchObject({
    'outline-style': 'solid',
    'outline-width': '2px',
    'outline-offset': '2px',
    'outline-color': await c('var(--ink)'),
  })
  expect(s.pressed?.['background-color']).toBe(await bg('var(--tint-press)'))
  expect((await css(mx(page, 'tool', 'Disabled'), ['opacity'])).opacity).toBe(
    '0.28',
  )
  const current = mx(page, 'tool', 'On or open')
  await expect(current).toHaveAttribute('aria-checked', 'true')
  expect(await settled(current)).toMatchObject({
    'background-color': await bg('var(--ink)'),
    color: await c('var(--on-ink)'),
  })

  // the line's group: radiogroup, one Tab stop, arrows move, Space chooses
  const group = page
    .locator('#card-toggles .pk-line')
    .first()
    .getByRole('radiogroup', { name: 'Tools' })
  const select = group.getByRole('radio', { name: 'Select' })
  const frame = group.getByRole('radio', { name: 'Frame' })
  await expect(select).toBeChecked()
  await tabTo(page, select)
  await page.keyboard.press('ArrowRight')
  await expect(frame).toBeFocused()
  await page.keyboard.press('Space')
  await expect(frame).toBeChecked()
  await expect(select).not.toBeChecked()
  await page.keyboard.press('Tab')
  await expect(group.locator(':focus')).toHaveCount(0)

  // the pointer shows no ring
  await select.click()
  expect((await settled(select))['outline-style']).toBe('none')
})

test('ViewToggle: off --ink-3; on ink 9 %, on under the pointer ink 14 % (spec 4)', async ({
  page,
}) => {
  await open(page)
  const bg = (v: string) => resolved(page, 'background-color', v)
  const c = (v: string) => resolved(page, 'color', v)
  const rest = mx(page, 'view', 'Default')
  expect(
    await css(rest, ['width', 'height', 'background-color', 'color']),
  ).toEqual({
    width: '32px',
    height: '32px',
    'background-color': 'rgba(0, 0, 0, 0)',
    color: await c('var(--ink-3)'),
  })
  await expect(rest).toHaveAttribute('aria-pressed', 'false')
  const s = await realEqualsForced(page, 'view', true)
  expect(s.hover['background-color']).toBe(await bg('var(--tint)'))
  expect(s.focus['outline-offset']).toBe('2px')
  expect(s.pressed?.['background-color']).toBe(await bg('var(--tint-press)'))
  expect((await css(mx(page, 'view', 'Disabled'), ['opacity'])).opacity).toBe(
    '0.28',
  )

  const on = mx(page, 'view', 'On or open')
  await expect(on).toHaveAttribute('aria-pressed', 'true')
  expect(await settled(on)).toMatchObject({
    'background-color': 'rgba(18, 19, 17, 0.09)',
    color: await c('var(--ink)'),
  })
  await on.hover()
  const onHover = await settled(on)
  expect(onHover['background-color']).toBe('rgba(18, 19, 17, 0.14)')
  // the line's Guides is forced on + hover: the same
  const guides = page
    .locator('#card-toggles .pk-line')
    .first()
    .getByRole('button', { name: 'Guides' })
  expect(await settled(guides)).toEqual(onHover)
  await page.mouse.move(0, 0)

  // each on or off by itself: a click switches one
  const snap = page
    .locator('#card-toggles .pk-line')
    .first()
    .getByRole('button', { name: 'Snap' })
  await expect(snap).toHaveAttribute('aria-pressed', 'false')
  await snap.click()
  await expect(snap).toHaveAttribute('aria-pressed', 'true')
  await expect(guides).toHaveAttribute('aria-pressed', 'true')
})

test('Segmented and Tabs: the box, the item, hover, disabled, on, focus 0 px away; arrows move (spec 4)', async ({
  page,
}) => {
  await open(page)
  const bg = (v: string) => resolved(page, 'background-color', v)
  const c = (v: string) => resolved(page, 'color', v)
  const line1 = page.locator('#card-toggles .pk-line').first()
  const position = line1.getByRole('radiogroup', { name: 'Position' })
  expect(
    await css(position, [
      'padding-left',
      'padding-top',
      'border-top-left-radius',
      'box-shadow',
    ]),
  ).toEqual({
    'padding-left': '2px',
    'padding-top': '2px',
    'border-top-left-radius': '8px',
    'box-shadow': await resolved(
      page,
      'box-shadow',
      'inset 0 0 0 1px var(--edge)',
    ),
  })
  const rest = mx(page, 'seg', 'Default')
  expect(
    await css(rest, [
      'height',
      'padding-left',
      'padding-right',
      'border-top-left-radius',
      'font-size',
      'font-weight',
      'color',
      'background-color',
    ]),
  ).toEqual({
    height: '26px',
    'padding-left': '11px',
    'padding-right': '11px',
    'border-top-left-radius': '6px',
    'font-size': '12.5px',
    'font-weight': '500',
    color: await c('var(--ink-2)'),
    'background-color': 'rgba(0, 0, 0, 0)',
  })
  const s = await realEqualsForced(page, 'seg', false)
  expect(s.hover).toMatchObject({
    'background-color': 'rgba(18, 19, 17, 0.035)',
    color: await c('var(--ink)'),
  })
  expect(s.focus).toMatchObject({
    'outline-style': 'solid',
    'outline-width': '2px',
    'outline-offset': '0px',
  })
  expect(await css(mx(page, 'seg', 'Disabled'), ['color', 'opacity'])).toEqual({
    color: await c('var(--ink-3)'),
    opacity: '0.6',
  })
  expect(await settled(mx(page, 'seg', 'On or open'))).toMatchObject({
    'background-color': await bg('var(--tint-on)'),
    color: await c('var(--ink)'),
    'font-weight': '600',
  })
  // the line's forced hover and disabled are the matrix's
  expect(
    await settled(position.getByRole('radio', { name: 'Centre' })),
  ).toEqual(await settled(mx(page, 'seg', 'Hover')))

  // one Tab stop; arrows move and skip the disabled one
  const outer = position.getByRole('radio', { name: 'Outer' })
  const centre = position.getByRole('radio', { name: 'Centre' })
  await tabTo(page, outer)
  await page.keyboard.press('ArrowRight')
  await expect(centre).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(position.getByRole('radio', { name: 'Inner' })).not.toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(outer).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(position.locator(':focus')).toHaveCount(0)

  // Tabs: the same look with counts, a tablist; arrows move and choose
  const tabs = page.getByRole('tablist', { name: 'Templates' })
  const all = tabs.getByRole('tab', { name: /All/ })
  const mine = tabs.getByRole('tab', { name: /My templates/ })
  await expect(all).toHaveAttribute('aria-selected', 'true')
  expect(await css(tabs, ['padding-left', 'box-shadow'])).toEqual(
    await css(position, ['padding-left', 'box-shadow']),
  )
  expect(await settled(all)).toEqual(
    await settled(mx(page, 'seg', 'On or open')),
  )
  expect(await settled(mine)).toEqual(await settled(rest))
  expect(
    await css(mine.locator('.pk-seg-count'), [
      'font-size',
      'color',
      'font-family',
    ]),
  ).toEqual({
    'font-size': '11px',
    color: await c('var(--ink-3)'),
    'font-family': await resolved(page, 'font-family', 'var(--font-mono)'),
  })
  await mine.hover()
  expect((await settled(mine))['background-color']).toBe(
    'rgba(18, 19, 17, 0.035)',
  )
  await page.mouse.move(0, 0)
  await tabTo(page, all)
  await page.keyboard.press('ArrowRight')
  await expect(mine).toBeFocused()
  await expect(mine).toHaveAttribute('aria-selected', 'true')
  expect((await settled(mine))['outline-offset']).toBe('0px')
})

test('Chip: rest, hover, Tab focus, disabled, on, open; a filter row in mono; arrows move (spec 4)', async ({
  page,
}) => {
  await open(page)
  const bg = (v: string) => resolved(page, 'background-color', v)
  const c = (v: string) => resolved(page, 'color', v)
  const shadow = (v: string) => resolved(page, 'box-shadow', v)
  const rest = mx(page, 'chip', 'Default')
  expect(
    await css(rest, [
      'height',
      'padding-left',
      'padding-right',
      'border-top-left-radius',
      'font-size',
      'font-weight',
      'color',
      'box-shadow',
      'background-color',
    ]),
  ).toEqual({
    height: '26px',
    'padding-left': '10px',
    'padding-right': '10px',
    'border-top-left-radius': '8px',
    'font-size': '12px',
    'font-weight': '500',
    color: await c('var(--ink-2)'),
    'box-shadow': await shadow('inset 0 0 0 1px var(--edge)'),
    'background-color': 'rgba(0, 0, 0, 0)',
  })
  const s = await realEqualsForced(page, 'chip', false)
  expect(s.hover['background-color']).toBe(await bg('var(--tint)'))
  expect(s.focus).toMatchObject({
    'outline-width': '2px',
    'outline-offset': '2px',
  })
  expect(
    await css(mx(page, 'chip', 'Disabled'), ['color', 'box-shadow']),
  ).toEqual({
    color: await c('var(--ink-3)'),
    'box-shadow': await shadow('inset 0 0 0 1px var(--hair)'),
  })
  const on = mx(page, 'chip', 'On or open')
  await expect(on).toHaveAttribute('aria-pressed', 'true')
  expect(await settled(on)).toMatchObject({
    'background-color': await bg('var(--tint-on)'),
    color: await c('var(--ink)'),
    'font-weight': '600',
    'box-shadow': 'none',
  })
  // a click switches a chip on, as the forced one
  await rest.click()
  await page.mouse.move(0, 0)
  await expect(rest).toHaveAttribute('aria-pressed', 'true')
  expect(await settled(rest)).toEqual(await settled(on))

  // the chip that opens: the chip's look, caret 11 last; open = 1.5 px ink inset, ink
  const t = mx(page, 'trigger', 'Default')
  expect(
    await css(t, ['height', 'border-top-left-radius', 'box-shadow', 'color']),
  ).toEqual({
    height: '26px',
    'border-top-left-radius': '8px',
    'box-shadow': await shadow('inset 0 0 0 1px var(--edge)'),
    color: await c('var(--ink-2)'),
  })
  expect(await css(t.locator('svg'), ['width', 'height'])).toEqual({
    width: '11px',
    height: '11px',
  })
  const ts = await realEqualsForced(page, 'trigger', false)
  expect(ts.hover['background-color']).toBe(await bg('var(--tint)'))
  expect(await settled(mx(page, 'trigger', 'On or open'))).toMatchObject({
    'box-shadow': await shadow('inset 0 0 0 1.5px var(--ink)'),
    color: await c('var(--ink)'),
  })
  expect(
    await css(mx(page, 'trigger', 'Disabled'), ['color', 'box-shadow']),
  ).toEqual({
    color: await c('var(--ink-3)'),
    'box-shadow': await shadow('inset 0 0 0 1px var(--hair)'),
  })
  // the line's "Added order" is forced open: the same outline
  const sort = page
    .locator('#card-toggles .pk-line')
    .nth(1)
    .getByRole('button', { name: /Added order/ })
  expect((await css(sort, ['box-shadow']))['box-shadow']).toBe(
    await shadow('inset 0 0 0 1.5px var(--ink)'),
  )

  // a filter row: 6 apart, at least 36 wide, mono 400; one of them on; arrows move
  const filter = page.getByRole('radiogroup', { name: 'Photos on a page' })
  expect((await css(filter, ['column-gap']))['column-gap']).toBe('6px')
  const one = filter.getByRole('radio', { name: '1', exact: true })
  const b1 = await box(one)
  expect(b1.width).toBeGreaterThanOrEqual(36 - 0.5)
  expect(await css(one, ['font-family', 'font-weight'])).toEqual({
    'font-family': await resolved(page, 'font-family', 'var(--font-mono)'),
    'font-weight': '400',
  })
  const any = filter.getByRole('radio', { name: 'Any' })
  await expect(any).toBeChecked()
  await tabTo(page, any)
  await page.keyboard.press('ArrowRight')
  await expect(one).toBeFocused()
  await page.keyboard.press('Space')
  await expect(one).toBeChecked()
  await expect(any).not.toBeChecked()
})

test('Toolbar: the bar under the spread, Arrange and Design; Tab enters once, arrows move (spec 4)', async ({
  page,
}) => {
  await open(page)
  const bg = (v: string) => resolved(page, 'background-color', v)
  const c = (v: string) => resolved(page, 'color', v)
  const arrange = page.getByRole('toolbar', { name: 'Spread, Arrange' })
  const design = page.getByRole('toolbar', { name: 'Spread, Design' })
  for (const bar of [arrange, design]) {
    expect(
      await css(bar, [
        'height',
        'padding-left',
        'padding-right',
        'border-top-left-radius',
        'column-gap',
        'background-color',
        'box-shadow',
        'white-space',
      ]),
    ).toEqual({
      height: '48px',
      'padding-left': '8px',
      'padding-right': '8px',
      'border-top-left-radius': '14px',
      'column-gap': '2px',
      'background-color': await bg('var(--surface)'),
      'box-shadow': await resolved(
        page,
        'box-shadow',
        '0 0 0 1px var(--hair), 0 12px 30px -14px rgba(18, 19, 17, 0.36), var(--shadow-contact)',
      ),
      'white-space': 'nowrap',
    })
    // the pager first: ‹ 7–8 / 26 ›
    const prev = bar.getByRole('button', { name: 'Previous spread' })
    expect(
      await css(prev, ['width', 'height', 'border-top-left-radius', 'color']),
    ).toEqual({
      width: '26px',
      height: '32px',
      'border-top-left-radius': '10px',
      color: await c('var(--ink-2)'),
    })
    expect(
      await css(bar.locator('.pk-pager-label'), [
        'font-size',
        'color',
        'padding-left',
        'font-family',
      ]),
    ).toEqual({
      'font-size': '12px',
      color: await c('var(--ink)'),
      'padding-left': '6px',
      'font-family': await resolved(page, 'font-family', 'var(--font-mono)'),
    })
    await expect(bar.locator('.pk-pager-label')).toHaveText('7–8 / 26')
    // rules: 1 × 20, ink 12 %, 8 px either side
    const rules = bar.getByRole('separator')
    await expect(rules).toHaveCount(3)
    expect(
      await css(rules.first(), [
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
    await prev.hover()
    expect((await settled(prev))['background-color']).toBe(
      await bg('var(--tint)'),
    )
    await page.mouse.move(0, 0)
  }

  // Arrange: Shuffle, the layouts (85 × 32, the current one ringed in ink), All layouts
  await expect(
    arrange.getByRole('button', { name: 'Shuffle' }),
  ).toHaveAttribute('data-form', 'bar')
  const layouts = arrange.getByRole('radiogroup', {
    name: 'Layouts for this spread',
  })
  const hero = layouts.getByRole('radio', { name: 'Hero + grid' })
  await expect(hero).toBeChecked()
  expect(await css(hero, ['width', 'height', 'box-shadow'])).toEqual({
    width: '85px',
    height: '32px',
    'box-shadow': await resolved(page, 'box-shadow', '0 0 0 2px var(--ink)'),
  })
  expect(
    (await css(hero.locator('i').first(), ['background-color']))[
      'background-color'
    ],
  ).toBe(await bg('var(--ink)'))
  const two = layouts.getByRole('radio', { name: 'Two large' })
  expect(
    (await css(two.locator('i').first(), ['background-color']))[
      'background-color'
    ],
  ).toBe('rgb(185, 189, 181)')
  await two.hover()
  expect((await settled(two)).transform).toBe('matrix(1, 0, 0, 1, 0, -2)')
  await page.mouse.move(0, 0)

  // Design: three tools, four view switches, the zoom
  await expect(
    design.getByRole('radiogroup', { name: 'Tools' }).getByRole('radio'),
  ).toHaveCount(3)
  await expect(
    design.getByRole('group', { name: 'View' }).getByRole('button'),
  ).toHaveCount(4)
  const zoom = design.getByRole('button', { name: 'Zoom, 86 %' })
  expect(
    await css(zoom, ['height', 'padding-left', 'border-top-left-radius']),
  ).toEqual({
    height: '32px',
    'padding-left': '8px',
    'border-top-left-radius': '10px',
  })
  expect(
    await css(zoom.locator('span'), ['font-size', 'color', 'font-family']),
  ).toEqual({
    'font-size': '12px',
    color: await c('var(--ink)'),
    'font-family': await resolved(page, 'font-family', 'var(--font-mono)'),
  })
  expect(await css(zoom.locator('svg'), ['width', 'color'])).toEqual({
    width: '11px',
    color: await c('var(--ink-2)'),
  })

  // Tab enters the bar once; arrows move through it; Tab leaves it
  const prev = design.getByRole('button', { name: 'Previous spread' })
  const next = design.getByRole('button', { name: 'Next spread' })
  await tabTo(page, prev)
  await page.keyboard.press('ArrowRight')
  await expect(next).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(design.getByRole('radio', { name: 'Select' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(design.locator(':focus')).toHaveCount(0)
})
