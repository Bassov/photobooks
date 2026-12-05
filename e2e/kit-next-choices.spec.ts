import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// The new kit's choices (redesign stage rd-foundation, item F5): spec `rd-foundation` sections 4, 5
// and 7 for Checkbox, CheckboxGroup, Switch, Slider (one thumb) and Stepper on the cards Choices and
// Sliders and stepper. Owner D10: no radio and no two-ended slider. Every value is read from computed
// style at rest and in the real state (pointer hover, Tab focus, keys), and the forced specimen
// (data-force) equals the real state.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

const LOOK = [
  'background-color',
  'background-image',
  'box-shadow',
  'opacity',
  'outline-style',
  'outline-color',
  'outline-width',
  'outline-offset',
  'color',
] as const

async function css(loc: Locator, props: readonly string[] = LOOK) {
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
async function settled(loc: Locator, props: readonly string[] = LOOK) {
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
  await expect(page.locator('#card-choices')).toBeVisible()
  await expect(page.locator('#card-sliders')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const cell = (page: Page, row: string, state: string) =>
  page.locator(
    `#card-choices .pk-mx-cell[data-row="${row}"][data-state="${state}"]`,
  )
const check = (page: Page, state: string) =>
  cell(page, 'Tick box', state).locator('.pk-check')
const sw = (page: Page, state: string) =>
  cell(page, 'Switch', state).locator('.pk-switch')
const slider = (page: Page, label: string) =>
  page.locator('#card-sliders .pk-slider').filter({
    has: page.locator('.pk-slider-label', { hasText: label }),
  })
const stepper = (page: Page, label: string) =>
  page.locator(`#card-sliders .pk-cell[data-label="${label}"] .pk-step`)

test('the two cards, their side rows, and no radio or two-ended slider (D10)', async ({
  page,
}) => {
  await open(page)
  const side = page.getByRole('navigation', { name: 'Components' })
  const fields = await side
    .getByRole('group', { name: 'Fields' })
    .getByRole('link')
    .allTextContents()
  expect(fields.filter((t) => ['Choices', 'Sliders'].includes(t))).toEqual([
    'Choices',
    'Sliders',
  ])
  const titles = await page
    .locator('.pk-cmp-cards > .pk-card .pk-card-h > span:first-child')
    .allTextContents()
  expect(
    titles.filter((t) => ['Choices', 'Sliders and stepper'].includes(t)),
  ).toEqual(['Choices', 'Sliders and stepper'])

  const col = (await box(page.locator('.pk-cmp-cards'))).width
  const unit = (col - 11 * 14) / 12
  for (const [id, span] of [
    ['choices', 8],
    ['sliders', 6],
  ] as const) {
    expect((await box(page.locator(`#card-${id}`))).width).toBeCloseTo(
      span * unit + (span - 1) * 14,
      0,
    )
  }

  // the matrix: Tick box and Switch down, the seven states across; "–" where a form has none
  const mx = page.locator('#card-choices .pk-mx')
  await expect(mx.locator('.pk-mx-name')).toHaveText(['Tick box', 'Switch'])
  await expect(mx.locator('.pk-mx-th')).toHaveText([
    'Off',
    'On',
    'Mixed',
    'Hover',
    'Focus',
    'Disabled',
    'Wrong',
    '–',
    '–',
  ])
  await expect(
    mx.locator('.pk-mx-cell[data-row="Tick box"] .pk-check'),
  ).toHaveCount(7)
  await expect(
    mx.locator('.pk-mx-cell[data-row="Switch"] .pk-switch'),
  ).toHaveCount(5)

  // no Radio row in Fields or the card titles; no radio, one thumb per slider
  // and no "Two ends" on this lane's cards (Segmented / ChipGroup render
  // role="radio" elsewhere on the page)
  expect(fields.filter((t) => /radio/i.test(t))).toEqual([])
  expect(titles.filter((t) => /radio/i.test(t))).toEqual([])
  const ours = page.locator('#card-choices, #card-sliders')
  await expect(ours.getByRole('radio')).toHaveCount(0)
  await expect(ours.getByRole('radiogroup')).toHaveCount(0)
  for (const id of ['choices', 'sliders']) {
    await expect(page.locator(`#card-${id}`)).not.toContainText(/radio/i)
    await expect(page.locator(`#card-${id}`)).not.toContainText(/two ends/i)
  }
  // five in the card; every slider on the page (the Photo bar card's zoom too) has one thumb
  await expect(page.locator('#card-sliders .pk-slider')).toHaveCount(5)
  const sliders = page.locator('.pk-slider')
  for (const s of await sliders.all()) {
    await expect(s.getByRole('slider')).toHaveCount(1)
    await expect(s.locator('.pk-slider-thumb')).toHaveCount(1)
  }
})

test('Checkbox: 16, r 4, on, mixed, hover, Tab focus, wrong, disabled; Space toggles (spec 4)', async ({
  page,
}) => {
  await open(page)
  const v = (value: string) => resolved(page, 'box-shadow', value)
  const ink = await resolved(page, 'background-color', 'var(--ink)')
  const off = check(page, 'Off')
  const offBox = off.locator('.pk-check-box')

  const b = await box(offBox)
  expect([b.width, b.height]).toEqual([16, 16])
  const rest = await settled(offBox)
  expect(rest['box-shadow']).toBe(
    await v('inset 0 0 0 1px rgba(18, 19, 17, 0.4)'),
  )
  expect(rest['background-color']).toBe(
    await resolved(page, 'background-color', 'var(--surface)'),
  )
  expect(rest['outline-style']).toBe('none')
  expect(
    await css(offBox, ['border-top-left-radius', 'border-bottom-right-radius']),
  ).toEqual({
    'border-top-left-radius': '4px',
    'border-bottom-right-radius': '4px',
  })

  // on: ink, no outline, the tick shows; mixed: ink with the dash
  const on = await settled(check(page, 'On').locator('.pk-check-box'))
  expect(on['background-color']).toBe(ink)
  expect(on['box-shadow']).toBe('none')
  await expect(
    check(page, 'On').locator('.pk-check-box svg[data-icon="tick"]'),
  ).toHaveCSS('opacity', '1')
  const mixed = check(page, 'Mixed')
  expect(
    await mixed
      .getByRole('checkbox')
      .evaluate((el) => (el as HTMLInputElement).indeterminate),
  ).toBe(true)
  expect(
    (await settled(mixed.locator('.pk-check-box')))['background-color'],
  ).toBe(ink)
  await expect(mixed.locator('.pk-check-box svg[data-icon="minus"]')).toHaveCSS(
    'opacity',
    '1',
  )

  // hover: the outline goes to ink; the forced specimen equals it
  await off.hover()
  const hover = await settled(offBox)
  expect(hover['box-shadow']).toBe(await v('inset 0 0 0 1px var(--ink)'))
  expect(hover).toEqual(
    await settled(check(page, 'Hover').locator('.pk-check-box')),
  )
  await page.mouse.move(0, 0)

  // Tab focus: 2 px ink, 2 px away, on the box; equals the forced (on) specimen
  const onInput = check(page, 'On').getByRole('checkbox')
  await tabTo(page, onInput)
  const focus = await settled(check(page, 'On').locator('.pk-check-box'))
  expect(focus).toMatchObject({
    'outline-style': 'solid',
    'outline-width': '2px',
    'outline-offset': '2px',
    'outline-color': ink,
  })
  expect(focus).toEqual(
    await settled(check(page, 'Focus').locator('.pk-check-box')),
  )

  // Space toggles, from the keyboard
  await page.keyboard.press('Space')
  await expect(onInput).not.toBeChecked()
  await page.keyboard.press('Space')
  await expect(onInput).toBeChecked()

  // a click toggles and shows no ring
  await page.mouse.move(0, 0)
  await off.click()
  await expect(off.getByRole('checkbox')).toBeChecked()
  await page.mouse.move(0, 0)
  expect((await settled(offBox))['outline-style']).toBe('none')

  // wrong: inset 1.5 px ink
  expect(
    (await settled(check(page, 'Wrong').locator('.pk-check-box')))[
      'box-shadow'
    ],
  ).toBe(await v('inset 0 0 0 1.5px var(--ink)'))
  // disabled: the box at .38
  const dis = check(page, 'Disabled')
  await expect(dis.getByRole('checkbox')).toBeDisabled()
  expect((await settled(dis.locator('.pk-check-box'))).opacity).toBe('0.38')
})

test('CheckboxGroup and the wrong tick box with its line', async ({ page }) => {
  await open(page)
  const group = page
    .locator('#card-choices')
    .getByRole('group', { name: 'Marks' })
  await expect(group.getByRole('checkbox')).toHaveCount(3)
  const rows = group.locator('.pk-check')
  for (const r of await rows.all()) {
    expect((await box(r)).height).toBeCloseTo(28, 0)
    expect(await css(r, ['font-size', 'font-weight', 'column-gap'])).toEqual({
      'font-size': '12.5px',
      'font-weight': '400',
      'column-gap': '8px',
    })
  }
  await expect(
    group.getByRole('checkbox', { name: 'Crop marks' }),
  ).toBeChecked()
  await expect(
    group.getByRole('checkbox', { name: 'Bleed, 3 mm' }),
  ).toBeChecked()
  const booklet = group.getByRole('checkbox', { name: 'Booklet order' })
  await expect(booklet).not.toBeChecked()
  await tabTo(page, booklet)
  await page.keyboard.press('Space')
  await expect(booklet).toBeChecked()

  const publish = page.getByRole('checkbox', {
    name: 'I have the right to publish these photos',
  })
  const msg = page.locator('#card-choices .pk-check-msg')
  await expect(msg).toHaveText('Tick this to publish')
  await expect(publish).toHaveAttribute(
    'aria-describedby',
    (await msg.getAttribute('id')) ?? 'none',
  )
  expect(
    await css(msg, ['font-size', 'font-weight', 'color', 'column-gap']),
  ).toEqual({
    'font-size': '12px',
    'font-weight': '500',
    color: await resolved(page, 'color', 'var(--ink)'),
    'column-gap': '6px',
  })
  const tri = await box(msg.locator('svg'))
  expect([tri.width, tri.height]).toEqual([13, 13])
  expect(
    (await settled(page.locator('#card-choices .pk-check-wrap .pk-check-box')))[
      'box-shadow'
    ],
  ).toBe(await resolved(page, 'box-shadow', 'inset 0 0 0 1.5px var(--ink)'))
})

test('Switch: 30×18 r 9, thumb 14 at 2 / 14, hover, Tab focus, disabled; Space toggles (spec 4)', async ({
  page,
}) => {
  await open(page)
  const bg = (v: string) => resolved(page, 'background-color', v)
  const off = sw(page, 'Off')
  const track = off.locator('.pk-switch-track')
  const thumbAt = async (s: Locator) => {
    const t = await box(s.locator('.pk-switch-track'))
    const th = await box(s.locator('.pk-switch-thumb'))
    return { x: th.x - t.x, y: th.y - t.y, w: th.width, h: th.height }
  }

  const t = await box(track)
  expect([t.width, t.height]).toEqual([30, 18])
  expect(await css(track, ['border-top-left-radius'])).toEqual({
    'border-top-left-radius': '9px',
  })
  expect((await settled(track))['background-color']).toBe(
    await bg('rgba(18, 19, 17, 0.22)'),
  )
  expect(await thumbAt(off)).toEqual({ x: 2, y: 2, w: 14, h: 14 })
  expect(
    await css(off.locator('.pk-switch-thumb'), [
      'background-color',
      'box-shadow',
    ]),
  ).toEqual({
    'background-color': await bg('var(--surface)'),
    'box-shadow': await resolved(page, 'box-shadow', 'var(--shadow-contact)'),
  })

  // on: ink, the thumb at 14
  const on = sw(page, 'On')
  expect(
    (await settled(on.locator('.pk-switch-track')))['background-color'],
  ).toBe(await bg('var(--ink)'))
  await expect.poll(async () => (await thumbAt(on)).x).toBe(14)
  // paint: ink at the left of the track, the surface thumb at the right
  const [ground, knob] = await pixelsAt(on.locator('.pk-switch-track'), [
    { x: 6, y: 9 },
    { x: 21, y: 9 },
  ])
  expect(Math.max(...(ground ?? []).slice(0, 3))).toBeLessThan(40)
  expect(Math.min(...(knob ?? []).slice(0, 3))).toBeGreaterThan(235)

  // hover: off ink 32 %, on #262824; the forced specimen equals the real one
  await off.hover()
  const hoverOff = await settled(track)
  expect(hoverOff['background-color']).toBe(await bg('rgba(18, 19, 17, 0.32)'))
  expect(hoverOff).toEqual(
    await settled(sw(page, 'Hover').locator('.pk-switch-track')),
  )
  await on.hover()
  expect(
    (await settled(on.locator('.pk-switch-track')))['background-color'],
  ).toBe('rgb(38, 40, 36)')
  await page.mouse.move(0, 0)

  // Tab focus: the ring on the track; equals the forced (on) specimen
  const onInput = on.getByRole('switch')
  await tabTo(page, onInput)
  const focus = await settled(on.locator('.pk-switch-track'))
  expect(focus).toMatchObject({
    'outline-style': 'solid',
    'outline-width': '2px',
    'outline-offset': '2px',
    'outline-color': await resolved(page, 'outline-color', 'var(--ink)'),
  })
  expect(focus).toEqual(
    await settled(sw(page, 'Focus').locator('.pk-switch-track')),
  )
  await page.keyboard.press('Space')
  await expect(onInput).not.toBeChecked()
  await expect.poll(async () => (await thumbAt(on)).x).toBe(2)
  await page.keyboard.press('Space')
  await expect(onInput).toBeChecked()

  // a click toggles and shows no ring
  await off.click()
  await expect(off.getByRole('switch')).toBeChecked()
  await page.mouse.move(0, 0)
  expect((await settled(track))['outline-style']).toBe('none')

  // disabled: .38
  const dis = sw(page, 'Disabled')
  await expect(dis.getByRole('switch')).toBeDisabled()
  expect((await settled(dis.locator('.pk-switch-track'))).opacity).toBe('0.38')

  // a setting's row: the word at the left in ink-2, the switch at the right end of 190
  const row = page
    .locator('#card-choices .pk-switch')
    .filter({ hasText: 'Endpapers' })
  const r = await box(row)
  expect(r.width).toBeCloseTo(190, 0)
  const rt = await box(row.locator('.pk-switch-track'))
  expect(rt.x + rt.width).toBeCloseTo(r.x + r.width, 0)
  expect(await css(row.locator('.pk-switch-label'), ['color'])).toEqual({
    color: await resolved(page, 'color', 'var(--ink-2)'),
  })
})

test('Slider: line 2, thumb 12, hover ring, Tab focus ring and no outline, disabled; arrows, Home, End (spec 4)', async ({
  page,
}) => {
  await open(page)
  const shadow = (v: string) => resolved(page, 'box-shadow', v)
  const zoom = slider(page, 'Zoom')
  const track = zoom.locator('.pk-slider-track')
  const line = zoom.locator('.pk-slider-line')
  const thumb = zoom.locator('.pk-slider-thumb')
  const input = zoom.getByRole('slider')

  const tb = await box(track)
  const lb = await box(line)
  expect(tb.height).toBe(16)
  expect(lb.height).toBe(2)
  expect(lb.y - tb.y).toBe(7)
  const th = await box(thumb)
  expect([th.width, th.height]).toEqual([12, 12])
  expect(th.y - tb.y).toBe(2)
  // the thumb's centre at the value (128 of 100..200 = 28 %)
  expect(th.x + 6 - tb.x).toBeCloseTo(0.28 * tb.width, 0)
  const rest = await settled(thumb)
  expect(rest).toMatchObject({
    'background-color': await resolved(page, 'background-color', 'var(--ink)'),
    'box-shadow': await shadow('0 0 0 2px var(--surface)'),
    'outline-style': 'none',
  })
  await expect(zoom.locator('.pk-slider-value')).toHaveText('128 %')
  expect(
    await css(zoom.locator('.pk-slider-label'), ['width', 'color']),
  ).toEqual({
    width: '76px',
    color: await resolved(page, 'color', 'var(--ink-2)'),
  })

  // a value from the middle: no ink part
  expect(
    await css(slider(page, 'Straighten').locator('.pk-slider-line'), [
      'background-image',
      'background-color',
    ]),
  ).toEqual({
    'background-image': 'none',
    'background-color': await resolved(
      page,
      'background-color',
      'rgba(18, 19, 17, 0.18)',
    ),
  })

  // hover: a 6 px tint ring; the forced specimen equals the real one
  await thumb.hover()
  const hover = await settled(thumb)
  expect(hover['box-shadow']).toBe(
    await shadow('0 0 0 2px var(--surface), 0 0 0 6px var(--tint-on)'),
  )
  expect(hover).toEqual(
    await settled(slider(page, 'Hover').locator('.pk-slider-thumb')),
  )
  await page.mouse.move(0, 0)

  // Tab focus: the ink ring outside the surface ring, no outline; equals the forced one
  await tabTo(page, input)
  const focus = await settled(thumb)
  expect(focus['box-shadow']).toBe(
    await shadow('0 0 0 2px var(--surface), 0 0 0 4px var(--ink)'),
  )
  expect(focus['outline-style']).toBe('none')
  expect(focus).toEqual(
    await settled(slider(page, 'Margin').locator('.pk-slider-thumb')),
  )

  // keys: arrows step, Home / End go to the ends
  await page.keyboard.press('ArrowRight')
  await expect(input).toHaveValue('129')
  await expect(zoom.locator('.pk-slider-value')).toHaveText('129 %')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(input).toHaveValue('127')
  await page.keyboard.press('End')
  await expect(input).toHaveValue('200')
  await expect
    .poll(async () => {
      const [t, h] = [await box(track), await box(thumb)]
      return Math.round(h.x + 6 - (t.x + t.width))
    })
    .toBe(0)
  await page.keyboard.press('Home')
  await expect(input).toHaveValue('100')
  await expect(zoom.locator('.pk-slider-value')).toHaveText('100 %')

  // the pointer gives no focus ring
  const b = await box(thumb)
  await page.mouse.click(b.x + 6, b.y + 6)
  await page.mouse.move(0, 0)
  expect((await settled(thumb))['box-shadow']).toBe(
    await shadow('0 0 0 2px var(--surface)'),
  )

  // disabled: .38
  const gap = slider(page, 'Gap')
  await expect(gap.getByRole('slider')).toBeDisabled()
  expect((await settled(gap.locator('.pk-slider-track'))).opacity).toBe('0.38')
})

test('Stepper: h 28, buttons 24×28, value min-w 22, ends ink 22 %, typing, disabled; keys and buttons stop at the ends (spec 4)', async ({
  page,
}) => {
  await open(page)
  const st = stepper(page, 'Stepper')
  const input = st.locator('.pk-step-value')
  const [fewer, more] = [
    st.locator('.pk-step-btn').first(),
    st.locator('.pk-step-btn').last(),
  ]
  const color = (v: string) => resolved(page, 'color', v)

  expect((await box(st)).height).toBe(28)
  for (const b of [fewer, more]) {
    const bb = await box(b)
    expect([bb.width, bb.height]).toEqual([24, 28])
  }
  expect(
    await css(input, ['min-width', 'font-size', 'font-weight', 'text-align']),
  ).toEqual({
    'min-width': '22px',
    'font-size': '12px',
    'font-weight': '400',
    'text-align': 'center',
  })
  expect(await css(st, ['box-shadow', 'border-top-left-radius'])).toEqual({
    'box-shadow': await resolved(
      page,
      'box-shadow',
      'inset 0 0 0 1px var(--edge)',
    ),
    'border-top-left-radius': '8px',
  })
  await expect(input).toHaveValue('26')
  expect((await settled(more)).color).toBe(await color('var(--ink-2)'))

  // at its least: that button ink 22 %
  const least = stepper(page, 'At its least')
  await expect(least.locator('.pk-step-btn').first()).toBeDisabled()
  expect((await settled(least.locator('.pk-step-btn').first())).color).toBe(
    await color('rgba(18, 19, 17, 0.22)'),
  )

  // typing: 1.5 px ink on surface; the forced specimen equals the real one
  await tabTo(page, input)
  const typing = await settled(st)
  expect(typing['box-shadow']).toBe(
    await resolved(page, 'box-shadow', 'inset 0 0 0 1.5px var(--ink)'),
  )
  expect(typing['background-color']).toBe(
    await resolved(page, 'background-color', 'var(--surface)'),
  )
  expect(typing).toEqual(await settled(stepper(page, 'Typing')))

  // keys: arrows step, End / Home go to the ends and stop there
  await page.keyboard.press('ArrowUp')
  await expect(input).toHaveValue('27')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await expect(input).toHaveValue('25')
  await page.keyboard.press('End')
  await expect(input).toHaveValue('40')
  await page.keyboard.press('ArrowUp')
  await expect(input).toHaveValue('40')
  await expect(more).toBeDisabled()
  expect((await settled(more)).color).toBe(
    await color('rgba(18, 19, 17, 0.22)'),
  )
  await page.keyboard.press('Home')
  await expect(input).toHaveValue('20')
  await expect(fewer).toBeDisabled()

  // buttons: + and − change the value; − stops at the least
  await more.click()
  await more.click()
  await expect(input).toHaveValue('22')
  await fewer.click()
  await fewer.click()
  await expect(input).toHaveValue('20')
  await fewer.click({ force: true })
  await expect(input).toHaveValue('20')

  // disabled: as a field
  const dis = stepper(page, 'Disabled')
  await expect(dis.locator('.pk-step-value')).toBeDisabled()
  expect(
    await settled(dis, ['box-shadow', 'background-color', 'color']),
  ).toEqual({
    'box-shadow': await resolved(
      page,
      'box-shadow',
      'inset 0 0 0 1px var(--hair)',
    ),
    'background-color': await resolved(page, 'background-color', 'var(--off)'),
    color: await color('var(--ink-3)'),
  })
})

test('Choices matrix columns: even at 1440 and 1280, by content at 1024; nothing scrolls', async ({
  page,
}) => {
  await open(page)
  const mx = page.locator('#card-choices .pk-mx')
  const columns = async () =>
    (await mx.evaluate((el) => getComputedStyle(el).gridTemplateColumns))
      .split(' ')
      .map((v) => parseFloat(v))
  const noScroll = async () => {
    for (const id of ['choices', 'sliders']) {
      const { sw: s, cw } = await page
        .locator(`#card-${id}`)
        .evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth }))
      expect(s, id).toBeLessThanOrEqual(cw)
    }
  }

  for (const width of [1440, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    await expect.poll(async () => (await columns())[0]).toBe(84)
    const states = (await columns()).slice(1)
    expect(states).toHaveLength(7)
    const even = Math.min(...states)
    expect(
      states.every((w) => w - even <= 0.5),
      states.join(' '),
    ).toBe(true)
    await noScroll()
  }

  await page.setViewportSize({ width: 1024, height: 768 })
  await expect.poll(async () => (await columns())[0]).toBeLessThanOrEqual(110)
  expect(await css(mx, ['column-gap', 'justify-content'])).toEqual({
    'column-gap': '14px',
    'justify-content': 'space-between',
  })
  expect((await columns()).length).toBe(8)
  const col = await box(page.locator('.pk-cmp'))
  for (const id of ['choices', 'sliders']) {
    const b = await box(page.locator(`#card-${id}`))
    expect(b.x).toBeCloseTo(col.x, 0)
    expect(b.width).toBeCloseTo(976, 0)
  }
  await noScroll()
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
    await page.locator('#card-sliders').scrollIntoViewIfNeeded()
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

test('every choice specimen is painted where it stands (nothing covers it)', async ({
  page,
}) => {
  await open(page)
  const hits = await page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>(
        ':is(#card-choices, #card-sliders) :is(.pk-check-box, .pk-switch-track, .pk-slider-thumb, .pk-step)',
      ),
    ].map((el) => {
      el.scrollIntoView({ block: 'center' })
      const r = el.getBoundingClientRect()
      const top = document.elementFromPoint(
        r.x + r.width / 2,
        r.y + r.height / 2,
      )
      const own = el.closest('.pk-check, .pk-switch, .pk-slider, .pk-step')
      return own?.contains(top)
        ? 'ok'
        : `${el.className} under ${top?.className ?? 'nothing'}`
    }),
  )
  // 7 + 3 + 1 tick boxes, 5 + 2 switches, 5 sliders, 4 steppers
  expect(hits.length).toBe(11 + 7 + 5 + 4)
  expect(hits.filter((h) => h !== 'ok')).toEqual([])
})
