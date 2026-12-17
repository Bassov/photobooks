import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { tileOf } from '../uikit/src/components-page/sample'

// Checks motion end states (hover / press / fade / flight): run with motion on.
test.use({ reducedMotion: 'no-preference' })

// The new kit's Loading and empty, Lists and Photo tiles cards (redesign stage rd-foundation, item
// F7): spec `rd-foundation` sections 4, 5 and 7 for EmptyState, Skeleton, List / ListRow and
// PhotoTile. Every value is read from computed style: at rest, in the real state (pointer hover,
// Tab focus, selected, disabled), and the forced specimen (data-force) equals the real state.

const NEXT = '/uikit/'

test.use({ viewport: { width: 1440, height: 900 } })

const STATE_PROPS = [
  'background-color',
  'box-shadow',
  'transform',
  'opacity',
  'outline-style',
  'outline-color',
  'outline-width',
  'outline-offset',
] as const

async function css(loc: Locator, props: readonly string[], pseudo?: string) {
  return loc.evaluate(
    (el, [ps, pe]) =>
      Object.fromEntries(
        ps.map((p) => [p, getComputedStyle(el, pe).getPropertyValue(p)]),
      ),
    [props, pseudo ?? null] as const,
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

/** Settled computed values (transitions are 120 and 240 ms). */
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
  await expect(page.locator('#card-photo-tiles')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function ink(page: Page) {
  return {
    ink: await resolved(page, 'color', 'var(--ink)'),
    ink2: await resolved(page, 'color', 'var(--ink-2)'),
    ink3: await resolved(page, 'color', 'var(--ink-3)'),
  }
}

const OWN = [
  ['loading-empty', 'Loading and empty', 4],
  ['lists', 'Lists', 6],
  ['photo-tiles', 'Photo tiles', 6],
] as const

test('the three cards: Feedback rows, titles, spans at 1440', async ({
  page,
}) => {
  await open(page)
  const side = page.getByRole('navigation', { name: 'Components' })
  const rows = await side
    .getByRole('group', { name: 'Feedback' })
    .getByRole('link')
    .allTextContents()
  const names = OWN.map(([, t]) => t as string)
  expect(rows.filter((r) => names.includes(r))).toEqual(names)
  const titles = await page
    .locator('.pk-cmp-cards > .pk-card .pk-card-h > span:first-child')
    .allTextContents()
  expect(titles.filter((t) => names.includes(t))).toEqual(names)

  const col = (await box(page.locator('.pk-cmp-cards'))).width
  const unit = (col - 11 * 14) / 12
  for (const [id, , span] of OWN) {
    const card = page.locator(`#card-${id}`)
    expect((await box(card)).width).toBeCloseTo(
      span * unit + (span - 1) * 14,
      0,
    )
    expect((await css(card, ['overflow-x']))['overflow-x']).toBe('auto')
  }

  // a side row scrolls to its card
  await side.getByRole('link', { name: 'Photo tiles' }).click()
  await expect(page).toHaveURL(/#\/components\/photo-tiles$/)
  await expect(page.locator('#card-photo-tiles')).toBeInViewport()
})

test('one column at 1024; no page-level sideways scroll at 1440×900, 1280×800, 1024×768', async ({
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
  const col = await box(page.locator('.pk-cmp'))
  for (const [id] of OWN) {
    const b = await box(page.locator(`#card-${id}`))
    expect(b.x).toBeCloseTo(col.x, 0)
    expect(b.width).toBeCloseTo(col.width, 0)
  }
})

test('EmptyState and Skeleton', async ({ page }) => {
  await open(page)
  const c = await ink(page)
  const card = page.locator('#card-loading-empty')
  const title = card.locator('.pk-empty-title')
  const text = card.locator('.pk-empty-text')
  const action = card.locator('.pk-empty-action')
  await expect(title).toHaveText('No book matches “tyrol 2019”')
  expect(
    await css(title, ['font-size', 'font-weight', 'letter-spacing', 'color']),
  ).toEqual({
    'font-size': '16px',
    'font-weight': '600',
    'letter-spacing': '-0.16px',
    color: c.ink,
  })
  expect(
    await css(text, ['font-size', 'font-weight', 'line-height', 'color']),
  ).toEqual({
    'font-size': '13.5px',
    'font-weight': '400',
    'line-height': '19.575px',
    color: c.ink2,
  })
  const [t, x, a] = [await box(title), await box(text), await box(action)]
  expect(x.y - (t.y + t.height)).toBeCloseTo(6, 0)
  expect(a.y - (x.y + x.height)).toBeCloseTo(12, 0) // gap 6 + the action's own 6
  await expect(action.locator('.pk-link')).toHaveText('Clear search')

  const table = await resolved(page, 'background-color', 'var(--table)')
  const line = card.locator('.pk-skel[data-line]').first()
  expect((await box(line)).height).toBeCloseTo(9, 1)
  expect(
    await css(line, ['border-top-left-radius', 'background-color']),
  ).toEqual({ 'border-top-left-radius': '3px', 'background-color': table })
  const block = card.locator('.pk-skel:not([data-line])')
  const bb = await box(block)
  expect([bb.width, bb.height]).toEqual([44, 58])
  expect(
    await css(block, ['border-top-left-radius', 'background-color']),
  ).toEqual({ 'border-top-left-radius': '2px', 'background-color': table })
  await expect(block).toHaveAttribute('aria-hidden', 'true')
})

const li = (page: Page, i: number) => page.locator('#card-lists .pk-li').nth(i)

test('ListRow: rest, hover (real = forced), selected, disabled, focus, click', async ({
  page,
}) => {
  await open(page)
  const c = await ink(page)
  const fill = await resolved(page, 'background-color', 'var(--fill)')
  const rest = li(page, 0)
  await rest.scrollIntoViewIfNeeded()

  // rest: min-h 54, hairline below, name 14/600, facts 11.5 --ink-2 5 px under
  expect((await box(rest)).height).toBeCloseTo(54, 0)
  expect(
    await css(rest, [
      'min-height',
      'border-bottom-width',
      'border-bottom-style',
      'border-bottom-color',
      'background-color',
      'box-shadow',
    ]),
  ).toEqual({
    'min-height': '54px',
    'border-bottom-width': '1px',
    'border-bottom-style': 'solid',
    'border-bottom-color': await resolved(
      page,
      'border-bottom-color',
      'var(--hair)',
    ),
    'background-color': 'rgba(0, 0, 0, 0)',
    'box-shadow': 'none',
  })
  const name = rest.locator('.pk-li-name')
  const facts = rest.locator('.pk-li-facts')
  expect(await css(name, ['font-size', 'font-weight', 'color'])).toEqual({
    'font-size': '14px',
    'font-weight': '600',
    color: c.ink,
  })
  expect(await css(facts, ['font-size', 'color', 'margin-top'])).toEqual({
    'font-size': '11.5px',
    color: c.ink2,
    'margin-top': '5px',
  })
  const [n, f] = [await box(name), await box(facts)]
  expect(Math.abs(f.y - (n.y + n.height) - 5)).toBeLessThanOrEqual(0.5)

  // hover: --fill, 12 px past each end; the forced specimen equals the real one
  await rest.hover({ position: { x: 40, y: 20 } })
  const hover = await settled(rest, ['background-color', 'box-shadow'])
  expect(hover).toEqual({
    'background-color': fill,
    'box-shadow': await resolved(
      page,
      'box-shadow',
      '-12px 0 0 var(--fill), 12px 0 0 var(--fill)',
    ),
  })
  expect(hover).toEqual(
    await settled(li(page, 1), ['background-color', 'box-shadow']),
  )
  await page.mouse.move(0, 0)

  // selected: a 3 px ink bar, 12 px left of the row, 12 px in from top and bottom, r 2
  const sel = li(page, 2)
  await expect(sel).toHaveAttribute('aria-selected', 'true')
  const bar = {
    content: '""',
    position: 'absolute',
    left: '-12px',
    top: '12px',
    bottom: '12px',
    width: '3px',
    'border-top-left-radius': '2px',
    'background-color': c.ink,
  }
  expect(await css(sel, Object.keys(bar), '::before')).toEqual(bar)
  expect((await css(rest, ['content'], '::before')).content).toBe('none')

  // disabled: name and facts --ink-3, no hover, not selectable
  const off = li(page, 3)
  await expect(off).toHaveAttribute('aria-disabled', 'true')
  for (const part of ['.pk-li-name', '.pk-li-facts'])
    expect((await css(off.locator(part), ['color'])).color).toBe(c.ink3)
  await off.hover({ position: { x: 40, y: 20 } })
  expect(await settled(off, ['background-color'])).toEqual({
    'background-color': 'rgba(0, 0, 0, 0)',
  })
  const ob = await box(off) // a plain mouse click: Playwright refuses aria-disabled targets
  await page.mouse.click(ob.x + 40, ob.y + 20)
  await expect(off).not.toHaveAttribute('aria-selected', 'true')
  await page.mouse.move(0, 0)

  // focus from the keyboard: 2 px ink, 2 px away
  await tabTo(page, rest)
  expect(
    await settled(rest, [
      'outline-style',
      'outline-width',
      'outline-color',
      'outline-offset',
    ]),
  ).toEqual({
    'outline-style': 'solid',
    'outline-width': '2px',
    'outline-color': c.ink,
    'outline-offset': '2px',
  })

  // a click selects and shows no ring
  await rest.click({ position: { x: 40, y: 20 } })
  await expect(rest).toHaveAttribute('aria-selected', 'true')
  await expect(sel).toHaveAttribute('aria-selected', 'false')
  expect((await css(rest, ['outline-style']))['outline-style']).toBe('none')
  await expect(rest).not.toHaveAttribute('data-focus-visible')
})

test('List keyboard: arrows move through rows, Space and Enter select, the ring shows', async ({
  page,
}) => {
  await open(page)
  await tabTo(page, li(page, 0))
  await page.keyboard.press('ArrowDown')
  await expect(li(page, 1)).toBeFocused()
  await expect(li(page, 1)).toHaveAttribute('data-focus-visible', 'true')
  expect((await css(li(page, 1), ['outline-style']))['outline-style']).toBe(
    'solid',
  )
  await page.keyboard.press('ArrowDown')
  await expect(li(page, 2)).toBeFocused()
  await page.keyboard.press('ArrowDown') // the disabled row is passed over
  await expect(li(page, 3)).not.toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(li(page, 1)).toBeFocused()
  await page.keyboard.press('Space')
  await expect(li(page, 1)).toHaveAttribute('aria-selected', 'true')
  await expect(li(page, 2)).toHaveAttribute('aria-selected', 'false')
  await page.keyboard.press('ArrowUp')
  await expect(li(page, 0)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(li(page, 0)).toHaveAttribute('aria-selected', 'true')
  await expect(li(page, 1)).toHaveAttribute('aria-selected', 'false')
})

const tile = (page: Page, state: string) =>
  page.locator(`#card-photo-tiles .pk-cell[data-label="${state}"] .pk-tile`)

test('PhotoTile: rest, hover and focus (real = forced), selected, placed, arriving, missing, click', async ({
  page,
}) => {
  await open(page)
  const c = await ink(page)
  const def = tile(page, 'Default')
  await def.scrollIntoViewIfNeeded()

  // every photo of this card read and faded in (`A picture on its way` holds some back on purpose)
  for (const img of await page
    .locator('#card-photo-tiles .pk-tile img')
    .all()) {
    await expect(img).toHaveAttribute('data-pic', 'there')
    expect(
      await img.evaluate((i: HTMLImageElement) => i.naturalWidth),
    ).toBeGreaterThan(0)
    await expect
      .poll(async () => (await css(img, ['opacity'])).opacity)
      .toBe('1')
  }

  // rest: the row's height, the photo's width, r 2, the contact shadow
  const b = await box(def)
  expect(b.height).toBeCloseTo(52, 0)
  // the Default specimen is the sample's 04 (Designer Spec rd-demo-book 2), at its own ratio
  expect(b.width).toBeCloseTo(52 * tileOf('04').ratio, 0)
  const restCss = await settled(def)
  expect(restCss).toMatchObject({
    'box-shadow': await resolved(page, 'box-shadow', 'var(--shadow-contact)'),
    transform: 'none',
    opacity: '1',
    'outline-style': 'none',
  })
  expect(
    (await css(def, ['border-top-left-radius']))['border-top-left-radius'],
  ).toBe('2px')

  // hover: up 3 px; the forced specimen equals the real one
  await def.hover()
  const hover = await settled(def)
  expect(hover.transform).toBe('matrix(1, 0, 0, 1, 0, -3)')
  expect(hover).toEqual(await settled(tile(page, 'Hover')))
  await page.mouse.move(0, 0)
  await settled(def)

  // focus from the keyboard and selected: 2 px of ink, 2 px away
  const ring = {
    'outline-style': 'solid',
    'outline-width': '2px',
    'outline-color': c.ink,
    'outline-offset': '2px',
  }
  await tabTo(page, def)
  const focus = await settled(def)
  expect(focus).toMatchObject(ring)
  expect(focus).toEqual(await settled(tile(page, 'Focus')))
  await page.keyboard.press('Shift+Tab')
  const sel = tile(page, 'Selected')
  await expect(sel).toHaveAttribute('aria-selected', 'true')
  expect(await settled(sel)).toMatchObject(ring)

  // placed: .38, the tick; hover brings it to .8
  const placed = tile(page, 'Placed')
  expect((await settled(placed)).opacity).toBe('0.38')
  const mark = await box(placed.locator('.pk-tile-mark'))
  expect([mark.width, mark.height]).toEqual([14, 14])
  await placed.hover()
  expect((await settled(placed)).opacity).toBe('0.8')
  await page.mouse.move(0, 0)

  // arriving: the table's colour, no shadow, no photo
  const arriving = tile(page, 'Arriving')
  expect(await css(arriving, ['background-color', 'box-shadow'])).toEqual({
    'background-color': await resolved(
      page,
      'background-color',
      'var(--table)',
    ),
    'box-shadow': 'none',
  })
  expect((await box(arriving)).width).toBeCloseTo(52 * 0.75, 0)
  await expect(arriving.locator('img')).toHaveCount(0)

  // missing: the fill, an edge inside, the 14 px triangle in the middle
  const missing = tile(page, 'Missing')
  expect(await css(missing, ['background-color', 'box-shadow'])).toEqual({
    'background-color': await resolved(page, 'background-color', 'var(--fill)'),
    'box-shadow': await resolved(
      page,
      'box-shadow',
      'inset 0 0 0 1px var(--edge)',
    ),
  })
  const mb = await box(missing)
  const tb = await box(missing.locator('.pk-tile-tri'))
  expect([tb.width, tb.height]).toEqual([14, 14])
  expect(tb.x + 7).toBeCloseTo(mb.x + mb.width / 2, 0)
  expect(tb.y + 7).toBeCloseTo(mb.y + mb.height / 2, 0)

  // a click selects and shows no ring of focus
  await def.click()
  await expect(def).toHaveAttribute('aria-selected', 'true')
  await expect(def).not.toHaveAttribute('data-focus-visible')
})

test('the missing tile paints its triangle; the arriving tile paints none', async ({
  page,
}) => {
  await open(page)
  const missing = tile(page, 'Missing')
  const arriving = tile(page, 'Arriving')
  await missing.scrollIntoViewIfNeeded()
  const grid = (b: { width: number; height: number }) =>
    Array.from(
      { length: Math.floor(b.width) * Math.floor(b.height) },
      (_, i) => ({
        x: (i % Math.floor(b.width)) + 0.5,
        y: Math.floor(i / Math.floor(b.width)) + 0.5,
      }),
    )
  const dark = (px: number[][]) =>
    px.filter(([r = 255, g = 255, b = 255]) => r + g + b < 3 * 90).length
  const inked = dark(await pixelsAt(missing, grid(await box(missing))))
  // the ink triangle (about half of 14 × 14, less the light mark inside)
  expect(inked).toBeGreaterThan(40)
  expect(dark(await pixelsAt(arriving, grid(await box(arriving))))).toBe(0)
})

test('PhotoTiles keyboard: arrows move along the row, Space and Enter select', async ({
  page,
}) => {
  await open(page)
  const t = (i: number) => page.locator('#card-loading-empty .pk-tile').nth(i)
  await tabTo(page, t(0))
  await expect(t(0)).toHaveAttribute('data-focus-visible', 'true')
  await page.keyboard.press('ArrowRight')
  await expect(t(1)).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(t(2)).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(t(1)).toBeFocused()
  await page.keyboard.press('Space')
  await expect(t(1)).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await expect(t(2)).toHaveAttribute('aria-selected', 'true')
  await expect(t(1)).toHaveAttribute('aria-selected', 'false')
})
