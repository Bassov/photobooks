import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Checks motion end states (hover / press / fade / flight): run with motion on.
test.use({ reducedMotion: 'no-preference' })

// The new kit's three F14 cards (redesign stage rd-foundation, spec rd-foundation-1 sections 2 and 4,
// Studio 19b): "Links under the pointer", "Screen shot on the index", "In the bar and at a page's
// end". Each forced specimen is compared with the live thing in its real state (pointer hover, Tab
// focus, an open menu): computed colours exactly, boxes within 0.5 px.

const NEXT = '/uikit/'

test.use({ viewport: { width: 1440, height: 900 } })

const STATE_PROPS = [
  'color',
  'background-color',
  'box-shadow',
  'text-decoration-color',
  'text-decoration-thickness',
  'text-underline-offset',
  'translate',
  'outline-style',
  'outline-color',
  'outline-width',
  'outline-offset',
  'border-radius',
  'font-size',
  'font-weight',
  'font-family',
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

/** Keyboard focus: React Aria and :focus-visible show the ring only for keyboard modality. */
async function tabTo(page: Page, loc: Locator) {
  await loc.focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await expect(loc).toBeFocused()
}

/** Width and height within 0.5 px. */
async function sameSize(a: Locator, b: Locator) {
  const [x, y] = [await box(a), await box(b)]
  expect(Math.abs(x.width - y.width)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(x.height - y.height)).toBeLessThanOrEqual(0.5)
}

async function open(page: Page, hash = 'components') {
  await page.goto(`${NEXT}#/${hash}`)
  await expect(page.locator('.pk-kit')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const OWN = [
  [
    'links-pointer',
    'Links under the pointer',
    12,
    'Links, keys, rules, labels',
  ],
  ['index-shot', 'Screen shot on the index', 6, 'Toolbars'],
  ['bar-ends', "In the bar and at a page's end", 6, 'Screen shot on the index'],
] as const

const cell = (page: Page, row: string, state: string) =>
  page.locator(
    `#card-links-pointer .pk-mx-cell[data-row="${row}"][data-state="${state}"]`,
  )

test('the three cards follow their named cards, spans 12 / 6 / 6 at 1440, no side rows', async ({
  page,
}) => {
  await open(page)
  await expect(page.locator('#card-bar-ends')).toBeVisible()
  const titles = await page
    .locator('.pk-cmp-cards > .pk-card .pk-card-h > span:first-child')
    .allTextContents()
  for (const [, title, , after] of OWN) {
    expect(titles.indexOf(title)).toBe(titles.indexOf(after) + 1)
  }
  const side = await page
    .getByRole('navigation', { name: 'Components' })
    .getByRole('link')
    .allTextContents()
  for (const [, title] of OWN) expect(side).not.toContain(title)

  const col = (await box(page.locator('.pk-cmp-cards'))).width
  const unit = (col - 11 * 14) / 12
  for (const [id, , span] of OWN) {
    expect((await box(page.locator(`#card-${id}`))).width).toBeCloseTo(
      span * unit + (span - 1) * 14,
      0,
    )
  }
  // D10: no "Collapse all" line, no folded group
  await expect(page.getByText(/Collapse all|Expand all/)).toHaveCount(0)
})

test('one column at 1024', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await open(page)
  const col = (await box(page.locator('.pk-cmp-cards'))).width
  for (const [id] of OWN) {
    expect((await box(page.locator(`#card-${id}`))).width).toBeCloseTo(col, 0)
  }
})

test('the matrix: four rows by four states, "–" where a state does not exist', async ({
  page,
}) => {
  await open(page)
  const mx = page.locator('#card-links-pointer .pk-mx')
  await expect(mx.locator('.pk-mx-name')).toHaveText([
    'Link',
    'Quiet link',
    'Crumb',
    'Action on ink',
  ])
  // the grid in reading order: corner, four heads, then per row its name and four cells
  const grid = await mx
    .locator(':scope > span')
    .evaluateAll((els) =>
      els.map((e) =>
        e.classList.contains('pk-mx-cell') ? 'cell' : e.textContent.trim(),
      ),
    )
  expect(grid).toEqual([
    '',
    'Default',
    'Hover',
    'Focus from the keyboard',
    'Disabled',
    'Link',
    'cell',
    'cell',
    'cell',
    'cell',
    'Quiet link',
    'cell',
    'cell',
    'cell',
    '–',
    'Crumb',
    'cell',
    'cell',
    'cell',
    '–',
    'Action on ink',
    'cell',
    'cell',
    'cell',
    '–',
  ])
  expect(
    await css(mx, ['grid-template-columns']).then((c) =>
      String(c['grid-template-columns']).split(' ').at(0),
    ),
  ).toBe('150px')
})

test('Link, quiet link, crumb and the action on ink: forced states equal the real ones', async ({
  page,
}) => {
  await open(page)
  const tokens = {
    ink: await resolved(page, 'color', 'var(--ink)'),
    ink2: await resolved(page, 'color', 'var(--ink-2)'),
    ink3: await resolved(page, 'color', 'var(--ink-3)'),
    edge: await resolved(page, 'color', 'var(--edge)'),
    yellow: await resolved(page, 'color', 'var(--yellow)'),
  }
  const targets: [string, string][] = [
    ['Link', '.pk-link'],
    ['Quiet link', '.pk-link'],
    ['Crumb', '.pk-pg-crumb >> nth=1'],
    ['Action on ink', '.pk-toast-act'],
  ]
  const at = (row: string, state: string, sel: string) =>
    cell(page, row, state).locator(sel)
  for (const [row, sel] of targets) {
    const real = at(row, 'Default', sel)
    const hover = at(row, 'Hover', sel)
    const focus = at(row, 'Focus from the keyboard', sel)
    await sameSize(real, hover)
    await sameSize(real, focus)

    await real.hover()
    expect(await settled(real)).toEqual(await settled(hover))
    await page.mouse.move(0, 0)

    await tabTo(page, real)
    expect(await settled(real)).toEqual(await settled(focus))
    await page.keyboard.press('Shift+Tab')
  }

  // the values themselves (rd-foundation-1 section 2)
  const link = await settled(at('Link', 'Hover', '.pk-link'))
  expect([link.color, link['text-decoration-color']]).toEqual([
    tokens.ink,
    tokens.ink,
  ])
  const quiet = await settled(at('Quiet link', 'Hover', '.pk-link'))
  expect([quiet.color, quiet['text-decoration-color']]).toEqual([
    tokens.ink,
    tokens.ink,
  ])
  const crumbRest = await settled(
    at('Crumb', 'Default', '.pk-pg-crumb >> nth=1'),
  )
  expect(crumbRest.color).toBe(tokens.ink2)
  const crumb = await settled(at('Crumb', 'Hover', '.pk-pg-crumb >> nth=1'))
  expect([crumb.color, crumb['text-decoration-color']]).toEqual([
    tokens.ink,
    tokens.ink,
  ])
  expect(crumb['text-underline-offset']).toBe('3px')
  for (const [row, sel] of targets.slice(0, 3)) {
    const ring = await settled(at(row, 'Focus from the keyboard', sel))
    expect(ring).toMatchObject({
      'outline-style': 'solid',
      'outline-width': '2px',
      'outline-offset': '2px',
      'outline-color': tokens.ink,
      'border-radius': '3px',
    })
  }
  const act = await settled(at('Action on ink', 'Hover', '.pk-toast-act'))
  expect(act['text-decoration-thickness']).toBe('2px')
  const actRing = await settled(
    at('Action on ink', 'Focus from the keyboard', '.pk-toast-act'),
  )
  expect(actRing['outline-color']).toBe(tokens.yellow)

  const off = await settled(at('Link', 'Disabled', '.pk-link'))
  expect([off.color, off['text-decoration-color']]).toEqual([
    tokens.ink3,
    tokens.edge,
  ])
  await sameSize(
    at('Link', 'Disabled', '.pk-link'),
    at('Link', 'Default', '.pk-link'),
  )

  // the crumb trail is the feature page's own: same values there under the pointer
  await open(page, 'feature/kit-sample')
  const live = page.locator('.pk-pg-crumbs .pk-pg-crumb').first()
  await live.hover()
  const liveHover = await settled(live)
  await open(page)
  const specimen = await settled(at('Crumb', 'Hover', '.pk-pg-crumb >> nth=1'))
  expect(specimen).toEqual(liveHover)
})

test('the index shot: hover and focus as on the index', async ({ page }) => {
  await open(page)
  const live = page.locator('.pk-idx-shot').first()
  await live.hover()
  const hover = await settled(live)
  await page.mouse.move(0, 0)
  await tabTo(page, live)
  const focus = await settled(live)
  const liveBox = await box(live)
  const src = await live.locator('img').getAttribute('src')

  await open(page, 'components/links')
  const shot = (label: string) =>
    page.locator(
      `#card-index-shot .pk-cell[data-label="${label}"] .pk-idx-shot`,
    )
  await expect(shot('Default').locator('img')).toHaveAttribute('src', src ?? '')
  for (const label of ['Default', 'Hover', 'Focus']) {
    const b = await box(shot(label))
    expect(Math.abs(b.width - liveBox.width)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(b.height - liveBox.height)).toBeLessThanOrEqual(0.5)
  }
  expect(await settled(shot('Hover'))).toEqual(hover)
  expect(await settled(shot('Focus'))).toEqual(focus)
  expect(hover.translate).toBe('0px -2px')
  expect(hover['box-shadow']).toBe(
    await resolved(
      page,
      'box-shadow',
      '0 0 0 1px var(--edge), var(--shadow-object)',
    ),
  )
  expect(focus).toMatchObject({
    'outline-width': '2px',
    'outline-offset': '2px',
    'border-radius': '4px',
  })
  // the lifted shot stands 2 px above the one at rest
  expect((await box(shot('Hover'))).y).toBeCloseTo(
    (await box(shot('Default'))).y - 2,
    1,
  )
})

test("the bar's entries and the way on under the pointer as live", async ({
  page,
}) => {
  await open(page)
  const bar = page.locator('.pk-kitbar .pk-kitbar-nav')
  const current = bar.locator('[aria-current="page"]')
  await expect(current).toHaveText('Components')
  const liveCurrent = await settled(current)
  const liveScreens = bar.locator('.pk-kitbar-link', { hasText: 'Screens' })
  await liveScreens.hover()
  const liveHover = await settled(liveScreens)
  await page.mouse.move(0, 0)

  const card = page.locator('#card-bar-ends')
  const entry = (name: string) =>
    card.locator('.pk-kitbar-link', { hasText: name })
  expect(await settled(entry('Screens'))).toEqual(liveCurrent)
  expect(await settled(entry('Components'))).toEqual(liveHover)
  expect(liveHover['background-color']).toBe(
    await resolved(page, 'background-color', 'var(--tint)'),
  )
  expect(liveCurrent['background-color']).toBe(
    await resolved(page, 'background-color', 'var(--tint-on)'),
  )
  for (const name of ['Screens', 'Components', 'Archive']) {
    await sameSize(
      entry(name),
      bar.locator('.pk-kitbar-link', { hasText: name }),
    )
  }

  const way = card.locator('.pk-pg-next a')
  const wayForced = await settled(way)
  const wayBox = await box(way)

  await open(page, 'screen/start')
  const live = page.locator('.pk-pg-next a.is-r')
  await expect(live).toBeVisible()
  await live.hover()
  expect(await settled(live)).toEqual(wayForced)
  expect(wayForced['background-color']).toBe(
    await resolved(page, 'background-color', 'var(--tint)'),
  )
  expect(
    Math.abs((await box(live)).height - wayBox.height),
  ).toBeLessThanOrEqual(0.5)
})

test('the two selects: the page button at rest and open, the scenario select with 4 of 7', async ({
  page,
}) => {
  const PICK = [
    'box-shadow',
    'background-color',
    'color',
    'font-size',
    'font-weight',
    'font-family',
    'border-radius',
    'padding-left',
    'padding-right',
    'column-gap',
  ]
  // live: the bar's page button under 720
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page)
  const livePick = page.locator('.pk-kitbar .pk-kitbar-pick')
  await expect(livePick).toBeVisible()
  const liveRest = await settled(livePick, PICK)
  const liveRestBox = await box(livePick)
  await livePick.click()
  await expect(livePick).toHaveAttribute('aria-expanded', 'true')
  const liveOpen = await settled(livePick, PICK)
  await page.keyboard.press('Escape')

  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page)
  const card = page.locator('#card-bar-ends')
  const picks = card.locator('.pk-kitbar-pick')
  await expect(picks).toHaveText(['Screens', 'Components'])
  const rest = picks.first()
  const opened = picks.last()
  expect(await settled(rest, PICK)).toEqual(liveRest)
  expect(await settled(opened, PICK)).toEqual(liveOpen)
  expect(liveOpen['box-shadow']).toBe(
    await resolved(page, 'box-shadow', 'inset 0 0 0 1.5px var(--ink)'),
  )
  // the live button reads the page it is on ("Components"); "Screens" is measured on the index
  const restBox = await box(rest)
  const openBox = await box(opened)
  expect(Math.abs(openBox.width - liveRestBox.width)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(openBox.height - liveRestBox.height)).toBeLessThanOrEqual(0.5)
  expect(restBox.width).toBeCloseTo(93, 0)
  expect(restBox.height).toBeCloseTo(32, 0)

  // paint: the open one's 1.5 px ink ring, the resting one's edge, both drawn (not only styled)
  // (the darker of the first two pixel columns: the ring may straddle them)
  const lum = (px: number[] | undefined) => Math.max(...(px ?? []).slice(0, 3))
  const edgeOf = async (loc: Locator, h: number) =>
    Math.min(
      ...(
        await pixelsAt(loc, [
          { x: 0, y: h / 2 },
          { x: 1, y: h / 2 },
        ])
      ).map(lum),
    )
  expect(await edgeOf(opened, openBox.height)).toBeLessThan(70)
  const [openIn] = await pixelsAt(opened, [{ x: 4, y: 4 }])
  expect(Math.min(...(openIn ?? []).slice(0, 3))).toBeGreaterThan(230)
  const restEdge = await edgeOf(rest, restBox.height)
  expect(restEdge).toBeGreaterThan(120)
  expect(restEdge).toBeLessThan(240)

  // the scenario select of a feature page that does not fit its strip
  const SEL = [
    'box-shadow',
    'background-color',
    'color',
    'font-size',
    'font-weight',
    'font-family',
    'border-radius',
  ]
  const PLACE = ['color', 'font-size', 'font-weight', 'font-family']
  const sel = card.locator('.pk-pg-select .pk-select-btn')
  await expect(sel).toHaveText('Hidden 42 %')
  await expect(card.locator('.pk-pg-place')).toHaveText('4 of 7')
  const mine = {
    btn: await settled(sel, SEL),
    box: await box(sel),
    root: await box(card.locator('.pk-pg-select')),
    place: await settled(card.locator('.pk-pg-place'), PLACE),
    placeH: (await box(card.locator('.pk-pg-place'))).height,
  }
  await open(page, 'feature/kit-sample-long')
  const liveSel = page.locator('.pk-pg-strip .pk-pg-select .pk-select-btn')
  await expect(liveSel).toBeVisible()
  expect(mine.btn).toEqual(await settled(liveSel, SEL))
  const lb = await box(liveSel)
  expect(Math.abs(mine.box.height - lb.height)).toBeLessThanOrEqual(0.5)
  expect(
    Math.abs(
      mine.root.width -
        (await box(page.locator('.pk-pg-strip .pk-pg-select'))).width,
    ),
  ).toBeLessThanOrEqual(0.5)
  const livePlace = page.locator('.pk-pg-strip .pk-pg-place')
  expect(mine.place).toEqual(await settled(livePlace, PLACE))
  expect(
    Math.abs(mine.placeH - (await box(livePlace)).height),
  ).toBeLessThanOrEqual(0.5)
})
