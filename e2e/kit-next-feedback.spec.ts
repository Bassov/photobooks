import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's Feedback cards (redesign stage rd-foundation, item F6): spec `rd-foundation` sections 3, 4,
// 5 and 7 for ProgressRow, Spinner, Toast, ToastRegion, StatusLine, Disclosure, Section and Badge; spec
// `rd-foundation-1` section 2 (the action under the pointer), section 3 (ToastRegion: three stand, keys,
// Undo) and section 4 (the card "Toasts, several at once"). Values are read from computed style; the
// forced specimen (data-force) equals the real state; the toast clocks run on Playwright's clock.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const ON_INK = 'rgb(244, 245, 241)'
const INK_2 = 'rgb(91, 95, 89)'
const INK_3 = 'rgb(142, 146, 139)'
const YELLOW = 'rgb(255, 212, 0)'

test.use({ viewport: { width: 1440, height: 900 } })

const STATE_PROPS = [
  'color',
  'background-color',
  'outline-style',
  'outline-color',
  'outline-width',
  'outline-offset',
  'text-decoration-line',
  'text-decoration-thickness',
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

/** A CSS value as the browser computes it (tokens compare exactly). */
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
  await expect(page.locator('#card-progress')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** Real pointer hover and Tab focus on `real` equal the forced specimens; a click shows no ring. */
async function realEqualsForced(
  page: Page,
  real: Locator,
  forced: (s: 'hover' | 'focus') => Locator,
  props: readonly string[] = STATE_PROPS,
) {
  await real.scrollIntoViewIfNeeded()
  await real.hover()
  const hover = await settled(real, props)
  expect(hover).toEqual(await settled(forced('hover'), props))
  await page.mouse.move(0, 0)

  await tabTo(page, real)
  const focus = await settled(real, props)
  expect(focus).toEqual(await settled(forced('focus'), props))
  await page.keyboard.press('Shift+Tab')
  return { hover, focus }
}

/** A column of toasts: the gaps between neighbours and each one's centre (rounded to 0.1 px). */
async function stack(toasts: Locator) {
  const bs = await toasts.evaluateAll((els) =>
    els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect),
  )
  const r = (v: number) => Math.round(v * 10) / 10
  return {
    gaps: bs.slice(1).map((b, i) => r(b.top - (bs[i]?.bottom ?? 0))),
    centres: bs.map((b) => r(b.left + b.width / 2)),
  }
}

const cell = (page: Page, card: string, row: string, state: string) =>
  page.locator(
    `#card-${card} .pk-mx-cell[data-row="${row}"][data-state="${state}"]`,
  )

test('the Feedback cards: side rows, order, spans', async ({ page }) => {
  await open(page)
  const side = page.getByRole('navigation', { name: 'Components' })
  await expect(
    side.getByRole('group', { name: 'Feedback' }).getByRole('link'),
  ).toHaveText([
    'Progress',
    'Toast and status',
    'Disclosure',
    'Badges',
    'Loading and empty',
    'Lists',
    'Photo tiles',
  ])
  const titles = await page
    .locator('.pk-cmp-cards > .pk-card .pk-card-h > span:first-child')
    .allTextContents()
  const own = [
    'Progress',
    'Toast and status line',
    'Disclosure',
    'Badges',
    'Toasts, several at once',
  ]
  expect(titles.filter((t) => own.includes(t))).toEqual(own)
  // "Toasts, several at once" has no row and is the last card of Feedback
  expect(titles.indexOf('Toasts, several at once')).toBeGreaterThan(
    titles.indexOf('Badges'),
  )

  const col = (await box(page.locator('.pk-cmp-cards'))).width
  const unit = (col - 11 * 14) / 12
  for (const [id, span] of [
    ['progress', 5],
    ['toast', 7],
    ['disclosure', 4],
    ['badges', 4],
    ['toasts-stacked', 6],
  ] as const) {
    expect((await box(page.locator(`#card-${id}`))).width).toBeCloseTo(
      span * unit + (span - 1) * 14,
      0,
    )
  }
  await side.getByRole('link', { name: 'Toast and status' }).click()
  await expect(page).toHaveURL(/#\/components\/toast$/)
  await expect(page.locator('#card-toast')).toBeInViewport()
})

test('ProgressRow: run, wait, done, fail; the busy ring', async ({ page }) => {
  await open(page)
  const rows = page.locator('#card-progress .pk-prog')
  await expect(rows).toHaveCount(4)
  const run = rows.nth(0)
  const wait = rows.nth(1)
  const done = rows.nth(2)
  const fail = rows.nth(3)

  // the head: label 12.5 / 500, the count 11.5 ink-2 at the right, the file in mono
  expect(
    await css(run.locator('.pk-prog-h'), [
      'font-size',
      'font-weight',
      'min-height',
      'column-gap',
    ]),
  ).toEqual({
    'font-size': '12.5px',
    'font-weight': '500',
    'min-height': '16px',
    'column-gap': '8px',
  })
  expect(
    await css(run.locator('.pk-prog-count'), ['font-size', 'color']),
  ).toEqual({ 'font-size': '11.5px', color: INK_2 })
  const file = await css(run.locator('code'), [
    'font-size',
    'color',
    'font-family',
  ])
  expect(file['font-size']).toBe('11.5px')
  expect(file.color).toBe(INK_2)
  expect(file['font-family']).toMatch(/^"Geist Mono"/)
  const countBox = await box(run.locator('.pk-prog-count'))
  const head = await box(run.locator('.pk-prog-h'))
  expect(countBox.x + countBox.width).toBeCloseTo(head.x + head.width, 0)

  // the line: 3 px, radius 1.5, ink on ink 12 %; the share as wide as the value
  const bar = run.getByRole('progressbar', { name: 'Reading photos' })
  await expect(bar).toHaveAttribute('aria-valuenow', '61')
  expect(
    await css(bar, ['height', 'border-top-left-radius', 'background-color']),
  ).toEqual({
    height: '3px',
    'border-top-left-radius': '1.5px',
    'background-color': 'rgba(18, 19, 17, 0.12)',
  })
  const fill = (loc: Locator) =>
    loc.evaluate((el) => {
      const s = getComputedStyle(el, '::after')
      return {
        width: parseFloat(s.width) / el.getBoundingClientRect().width,
        background: s.backgroundColor,
      }
    })
  const runFill = await fill(bar)
  expect(runFill.width).toBeCloseTo(0.61, 2)
  expect(runFill.background).toBe(INK)

  // length unknown: a 28 % piece, no value
  const waitBar = wait.getByRole('progressbar')
  await expect(waitBar).not.toHaveAttribute('aria-valuenow', /.*/)
  expect((await fill(waitBar)).width).toBeCloseTo(0.28, 2)
  expect(
    await waitBar.evaluate(
      (el) => getComputedStyle(el, '::after').animationDuration,
    ),
  ).toBe('1.4s')

  // done: a tick, the facts, no line
  await expect(done.getByRole('progressbar')).toHaveCount(0)
  expect(
    await css(done.locator('svg[data-icon="tick"]'), ['width', 'height']),
  ).toEqual({ width: '14px', height: '14px' })
  await expect(done.locator('.pk-prog-count')).toHaveText('26 pages, 48 MB')

  // failed: a triangle, "Try again" at the right, the line stopped in ink 38 %
  await expect(fail.locator('svg[data-icon="tri"]')).toBeVisible()
  const again = fail.getByRole('link', { name: 'Try again' })
  expect(await css(again, ['font-size'])).toEqual({ 'font-size': '11.5px' })
  const failFill = await fill(fail.getByRole('progressbar'))
  expect(failFill.width).toBeCloseTo(0.54, 2)
  expect(failFill.background).toBe('rgba(18, 19, 17, 0.38)')

  // the busy ring (F2's Spinner): 12 px, 0.8 s a turn, before what is waited for
  const busy = page.locator('#card-progress .pk-busy')
  await expect(busy).toHaveText('Checking photos.example.com…')
  expect(
    await css(busy.locator('.pk-spinner'), ['width', 'animation-duration']),
  ).toEqual({ width: '12px', 'animation-duration': '0.8s' })
  expect(await css(busy, ['font-size', 'color', 'column-gap'])).toEqual({
    'font-size': '12.5px',
    color: INK_2,
    'column-gap': '8px',
  })
})

test('reduced motion: the piece stands at 34 %', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  const bar = page.locator(
    '#card-progress .pk-prog[data-state="wait"] .pk-prog-t',
  )
  const piece = await bar.evaluate((el) => {
    const s = getComputedStyle(el, '::after')
    return {
      left: parseFloat(s.left) / el.getBoundingClientRect().width,
      name: s.animationName,
    }
  })
  expect(piece.name).toBe('none')
  expect(piece.left).toBeCloseTo(0.34, 2)
})

test('Toast and StatusLine: values, the action under the pointer and in focus', async ({
  page,
}) => {
  await open(page)
  const card = page.locator('#card-toast')
  const plain = card.locator('.pk-toast', { hasText: 'Spread duplicated' })
  expect(
    await css(plain, [
      'height',
      'padding-left',
      'padding-right',
      'border-top-left-radius',
      'background-color',
      'color',
      'font-size',
      'font-weight',
      'column-gap',
      'box-shadow',
    ]),
  ).toEqual({
    height: '36px',
    'padding-left': '16px',
    'padding-right': '16px',
    'border-top-left-radius': '10px',
    'background-color': INK,
    color: ON_INK,
    'font-size': '13px',
    'font-weight': '500',
    'column-gap': '10px',
    'box-shadow': await resolved(page, 'box-shadow', 'var(--shadow-object)'),
  })
  await expect(plain).toHaveAttribute('role', 'status')
  expect(
    await css(card.locator('.pk-toast svg[data-icon="tick"]'), ['width']),
  ).toEqual({ width: '14px' })

  // two lines: max 380, the second line on-ink 72 %, 12.5; with the triangle it is an alert
  const long = card.locator('.pk-toast[data-long]')
  await expect(long).toHaveAttribute('role', 'alert')
  expect(
    await css(long, ['max-width', 'padding-top', 'padding-bottom']),
  ).toEqual({
    'max-width': '380px',
    'padding-top': '11px',
    'padding-bottom': '12px',
  })
  expect((await box(long)).width).toBeLessThanOrEqual(380.5)
  expect(
    await css(long.locator('.pk-toast-words > span'), ['color', 'font-size']),
  ).toEqual({ color: 'rgba(244, 245, 241, 0.72)', 'font-size': '12.5px' })

  // the action: on-ink 600, underlined 1 px (auto), offset 3; 2 px under the pointer; ring yellow, radius 3
  const act = cell(page, 'toast', 'Action in a toast', 'Default').getByRole(
    'button',
    { name: 'Undo' },
  )
  expect(
    await css(act, [
      'color',
      'font-weight',
      'text-decoration-line',
      'text-decoration-thickness',
      'text-underline-offset',
      'border-top-left-radius',
    ]),
  ).toEqual({
    color: ON_INK,
    'font-weight': '600',
    'text-decoration-line': 'underline',
    'text-decoration-thickness': 'auto',
    'text-underline-offset': '3px',
    'border-top-left-radius': '3px',
  })
  const toastStates = await realEqualsForced(page, act, (s) =>
    cell(
      page,
      'toast',
      'Action in a toast',
      s === 'hover' ? 'Hover' : 'Focus from the keyboard',
    ).getByRole('button'),
  )
  expect(toastStates.hover['text-decoration-thickness']).toBe('2px')
  expect(toastStates.focus).toMatchObject({
    'outline-style': 'solid',
    'outline-color': YELLOW,
    'outline-width': '2px',
    'outline-offset': '2px',
  })
  // a click shows no ring
  await act.click()
  await expect(act).toBeFocused()
  expect((await settled(act))['outline-style']).toBe('none')

  // the status line: 13 / 500 ink-2, the thing done ink 600, the action ink 600 underlined; ring ink
  const status = card.getByRole('status').filter({ hasText: 'pages 7–8' })
  expect(
    await css(status, ['font-size', 'font-weight', 'color', 'white-space']),
  ).toEqual({
    'font-size': '13px',
    'font-weight': '500',
    color: INK_2,
    'white-space': 'nowrap',
  })
  expect(await css(status.locator('b'), ['color', 'font-weight'])).toEqual({
    color: INK,
    'font-weight': '600',
  })
  const sAct = cell(
    page,
    'toast',
    'Action in the status line',
    'Default',
  ).getByRole('button', { name: 'Undo' })
  expect(
    await css(sAct, [
      'color',
      'font-weight',
      'text-decoration-thickness',
      'text-underline-offset',
    ]),
  ).toEqual({
    color: INK,
    'font-weight': '600',
    'text-decoration-thickness': 'auto',
    'text-underline-offset': '3px',
  })
  const statusStates = await realEqualsForced(page, sAct, (s) =>
    cell(
      page,
      'toast',
      'Action in the status line',
      s === 'hover' ? 'Hover' : 'Focus from the keyboard',
    ).getByRole('button'),
  )
  expect(statusStates.hover['text-decoration-thickness']).toBe('2px')
  expect(statusStates.focus).toMatchObject({
    'outline-color': INK,
    'outline-width': '2px',
  })
})

test('Disclosure and Section: values, hover, Enter and Space', async ({
  page,
}) => {
  await open(page)
  const card = page.locator('#card-disclosure')
  const options = card.getByRole('button', { name: /^Options/ })
  expect(
    await css(options, ['height', 'font-size', 'font-weight', 'column-gap']),
  ).toEqual({
    height: '32px',
    'font-size': '13.5px',
    'font-weight': '500',
    'column-gap': '8px',
  })
  await expect(options).toHaveAttribute('aria-expanded', 'false')
  const caret = options.locator('svg')
  expect(await css(caret, ['width', 'color'])).toEqual({
    width: '11px',
    color: INK_2,
  })
  expect(
    await css(options.locator('.pk-disc-sum'), ['font-size', 'color']),
  ).toEqual({ 'font-size': '11.5px', color: INK_2 })
  const disc = card.locator('.pk-disc').first()
  expect(await css(disc, ['border-top-width', 'border-top-color'])).toEqual({
    'border-top-width': '1px',
    'border-top-color': await resolved(page, 'color', 'var(--hair)'),
  })

  // under the pointer the caret goes ink; the forced specimen equals it
  await options.hover()
  expect(await settled(caret, ['color'])).toEqual({ color: INK })
  expect(
    await settled(
      card.getByRole('button', { name: /^Crop marks/ }).locator('svg'),
      ['color'],
    ),
  ).toEqual({ color: INK })
  await page.mouse.move(0, 0)

  // Enter and Space toggle; the body is inset 19
  await tabTo(page, options)
  await page.keyboard.press('Enter')
  await expect(options).toHaveAttribute('aria-expanded', 'true')
  const body = disc.locator('.pk-disc-b')
  await expect(body).toBeVisible()
  expect(await css(body, ['padding-left', 'font-size'])).toEqual({
    'padding-left': '19px',
    'font-size': '12.5px',
  })
  await page.keyboard.press('Space')
  await expect(options).toHaveAttribute('aria-expanded', 'false')
  await expect(body).toBeHidden()

  // open: the Adjust rows; disabled: ink-3, it does not open
  await expect(card.getByRole('button', { name: 'Adjust' })).toHaveAttribute(
    'aria-expanded',
    'true',
  )
  const off = card.getByRole('button', { name: /^Booklet order/ })
  await expect(off).toBeDisabled()
  expect(await css(off, ['color'])).toEqual({ color: INK_3 })

  // Section: hairline above, 16 in; head 34, 13 / 600; a collapsible one toggles with Enter and Space
  const spacing = card.locator('.pk-sec').first()
  expect(
    await css(spacing, ['border-top-width', 'padding-left', 'padding-right']),
  ).toEqual({
    'border-top-width': '1px',
    'padding-left': '16px',
    'padding-right': '16px',
  })
  expect(
    await css(spacing.locator('.pk-sec-h'), [
      'height',
      'font-size',
      'font-weight',
    ]),
  ).toEqual({ height: '34px', 'font-size': '13px', 'font-weight': '600' })
  const bg = card.getByRole('button', { name: 'Background' })
  expect(await css(bg, ['height', 'font-size', 'font-weight'])).toEqual({
    height: '34px',
    'font-size': '13px',
    'font-weight': '600',
  })
  await expect(bg).toHaveAttribute('aria-expanded', 'false')
  await tabTo(page, bg)
  expect((await settled(bg))['outline-color']).toBe(INK)
  await page.keyboard.press('Space')
  await expect(bg).toHaveAttribute('aria-expanded', 'true')
  await expect(card.getByText('White')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(bg).toHaveAttribute('aria-expanded', 'false')
  await bg.hover()
  expect(await settled(bg.locator('.pk-sec-caret'), ['color'])).toEqual({
    color: INK,
  })
})

test('Badge: fact, marks, quiet, outlined; master tag', async ({ page }) => {
  await open(page)
  const card = page.locator('#card-badges')
  const fact = card.locator('.pk-bdg', { hasText: '352 ppi' })
  expect(
    await css(fact, [
      'height',
      'padding-left',
      'border-top-left-radius',
      'font-size',
      'font-weight',
      'color',
      'background-color',
      'column-gap',
    ]),
  ).toEqual({
    height: '20px',
    'padding-left': '7px',
    'border-top-left-radius': '4px',
    'font-size': '11.5px',
    'font-weight': '500',
    color: INK,
    'background-color': await resolved(page, 'background-color', 'var(--fill)'),
    'column-gap': '5px',
  })
  for (const [text, icon] of [
    ['Published', 'tick'],
    ['Missing', 'tri'],
  ] as const) {
    expect(
      await css(
        card
          .locator('.pk-bdg', { hasText: text })
          .locator(`svg[data-icon="${icon}"]`),
        ['width', 'height'],
      ),
    ).toEqual({ width: '11px', height: '11px' })
  }
  expect(
    await css(card.locator('.pk-bdg-dot'), [
      'width',
      'height',
      'background-color',
    ]),
  ).toEqual({ width: '5px', height: '5px', 'background-color': INK })
  expect(
    await css(card.locator('.pk-bdg', { hasText: 'Draft' }), ['color']),
  ).toEqual({ color: INK_2 })
  expect(
    await css(card.locator('.pk-bdg', { hasText: 'from master A' }), [
      'background-color',
      'box-shadow',
    ]),
  ).toEqual({
    'background-color': 'rgba(0, 0, 0, 0)',
    'box-shadow': 'rgba(18, 19, 17, 0.26) 0px 0px 0px 1px inset',
  })
  expect(
    await css(card.locator('.pk-mtag'), ['height', 'min-width', 'font-size']),
  ).toEqual({ height: '18px', 'min-width': '20px', 'font-size': '11px' })
})

test('Toasts, several at once: three in a column on paper, 8 apart, the newest lowest', async ({
  page,
}) => {
  await open(page)
  const card = page.locator('#card-toasts-stacked')
  const column = card.locator('.pk-toasts[data-static]')
  // the specimen is no landmark: the window's region is the only one
  await expect(column).not.toHaveAttribute('role', /.*/)
  const toasts = column.locator('.pk-toast')
  await expect(toasts).toHaveText([
    /Polka lost the library folder/,
    /Pages 9–10 deleted/,
    /Spread duplicated/,
  ])
  expect(await css(column, ['row-gap', 'justify-items'])).toEqual({
    'row-gap': '8px',
    'justify-items': 'center',
  })
  const { gaps, centres } = await stack(toasts)
  expect(gaps).toEqual([8, 8])
  // centred
  expect(Math.max(...centres) - Math.min(...centres)).toBeLessThanOrEqual(1)
  expect(await css(column.locator('..'), ['background-color'])).toEqual({
    'background-color': await resolved(
      page,
      'background-color',
      'var(--paper)',
    ),
  })
})

test.describe('ToastRegion (the window)', () => {
  const region = (page: Page) =>
    page.getByRole('region', { name: 'Notifications' })
  const standing = (page: Page) =>
    region(page).locator('.pk-toast:not([data-exiting])')
  const press = async (page: Page, name: string, times = 1) => {
    const b = page.locator('#card-toasts-stacked').getByRole('button', { name })
    // the button stands clear of the column at the window's bottom
    await b.evaluate((el) => {
      el.scrollIntoView({ block: 'center' })
    })
    // Enter, not a click: under the paused clock a pointer press after runFor does not reach React Aria
    await b.focus()
    for (let i = 0; i < times; i++) await page.keyboard.press('Enter')
    // no toast is under the pointer (that would stop the clocks)
    await page.mouse.move(0, 0)
  }
  /** The close-up motion is over (it runs on the document's timeline, not the clock). */
  const still = (page: Page) =>
    region(page).evaluate((el) =>
      Promise.all(
        el
          .getAnimations({ subtree: true })
          .map((a) => a.finished.catch(() => undefined)),
      ),
    )

  test.beforeEach(async ({ page }) => {
    // the toast clocks move only with runFor
    await page.clock.install()
    await open(page)
    await page.clock.pauseAt(Date.now() + 60_000)
  })

  test('four in a row: three stand, the fourth after the first leaves; 8 apart, 26 up', async ({
    page,
  }) => {
    // 1 at 0 ms, 2 at 500, 3 and 4 at 1000 (4 waits)
    await press(page, 'Duplicate a spread')
    await page.clock.runFor(500)
    await press(page, 'Duplicate a spread')
    await page.clock.runFor(500)
    await press(page, 'Duplicate a spread', 2)
    await expect(standing(page)).toHaveText([
      'Spread 1 duplicated',
      'Spread 2 duplicated',
      'Spread 3 duplicated',
    ])
    await still(page)
    expect(
      await css(region(page), ['position', 'row-gap', '--pk-toast-bottom']),
    ).toEqual({
      position: 'fixed',
      'row-gap': '8px',
      '--pk-toast-bottom': '26px',
    })
    const { gaps, centres } = await stack(standing(page))
    expect(gaps).toEqual([8, 8])
    expect(centres).toEqual([720, 720, 720])
    const low = await box(standing(page).last())
    expect(900 - (low.y + low.height)).toBeCloseTo(26, 0)
    // the toast is painted where it stands (nothing covers it)
    expect(
      await page.evaluate(
        ([x, y]) =>
          document.elementFromPoint(x, y)?.closest('.pk-toast')?.textContent,
        [low.x + low.width / 2, low.y + low.height / 2] as const,
      ),
    ).toBe('Spread 3 duplicated')

    // 4 s after it appeared the first leaves (at 4000), the fourth comes in at the bottom
    await page.clock.runFor(2900)
    await expect(standing(page)).toHaveText([
      'Spread 1 duplicated',
      'Spread 2 duplicated',
      'Spread 3 duplicated',
    ])
    await page.clock.runFor(200)
    await expect(standing(page)).toHaveText([
      'Spread 2 duplicated',
      'Spread 3 duplicated',
      'Spread 4 duplicated',
    ])
    await page.clock.runFor(300)
    await expect(region(page).locator('.pk-toast')).toHaveCount(3)
    await still(page)
    const after = await box(standing(page).last())
    expect(900 - (after.y + after.height)).toBeCloseTo(26, 0)
  })

  test('the pointer on a toast stops the clocks; they go on with what was left', async ({
    page,
  }) => {
    await press(page, 'Duplicate a spread')
    const t = standing(page).first()
    await expect(t).toHaveText('Spread 1 duplicated')
    await page.clock.runFor(1000)
    await t.hover()
    await page.clock.runFor(10_000)
    await expect(t).toBeVisible()
    await page.mouse.move(10, 10)
    await page.clock.runFor(2900)
    await expect(standing(page)).toHaveCount(1)
    await page.clock.runFor(200)
    await expect(standing(page)).toHaveCount(0)
  })

  test('the same key adds no row and starts the clock again', async ({
    page,
  }) => {
    await press(page, 'Copy the link')
    await page.clock.runFor(3000)
    await press(page, 'Copy the link')
    await expect(standing(page)).toHaveText(['Link copied'])
    await page.clock.runFor(3000)
    await expect(standing(page)).toHaveCount(1)
    await page.clock.runFor(1100)
    await expect(standing(page)).toHaveCount(0)
  })

  test("a second Undo takes the first one's place; F6 reaches its action, ring yellow", async ({
    page,
  }) => {
    await press(page, 'Duplicate a spread')
    await press(page, 'Delete pages')
    await press(page, 'Duplicate a spread')
    await expect(standing(page)).toHaveText([
      'Spread 1 duplicated',
      /Pages 9–10 deleted/,
      'Spread 2 duplicated',
    ])
    await still(page)
    const before = await box(standing(page).nth(1))
    await press(page, 'Delete pages')
    await expect(standing(page)).toHaveText([
      'Spread 1 duplicated',
      /Pages 11–12 deleted/,
      'Spread 2 duplicated',
    ])
    // in its place, without motion, nothing left behind
    await expect(region(page).locator('.pk-toast')).toHaveCount(3)
    const undo = standing(page).nth(1)
    expect(await undo.evaluate((el) => el.getAnimations().length)).toBe(0)
    expect((await box(undo)).y).toBeCloseTo(before.y, 0)
    // an Undo toast has no clock
    await page.clock.runFor(4100)
    await expect(standing(page)).toHaveText([/Pages 11–12 deleted/])

    // F6 (React Aria's landmark key) reaches the region and so the action
    await page
      .locator('#card-toasts-stacked')
      .getByRole('button', { name: 'Delete pages' })
      .focus()
    await page.keyboard.press('F6')
    const act = region(page).getByRole('button', { name: 'Undo' })
    await expect(act).toBeFocused()
    expect(await settled(act)).toMatchObject({
      'outline-style': 'solid',
      'outline-color': YELLOW,
    })
    // the action used: the toast leaves
    await page.keyboard.press('Enter')
    await page.clock.runFor(300)
    await expect(region(page)).toHaveCount(0)
  })
})

test('matrix columns at 1440, 1280, 1024; cards one column at 1024; no sideways scroll', async ({
  page,
}) => {
  await open(page)
  const mx = page.locator('#card-toast .pk-mx')
  const columns = async () =>
    (await mx.evaluate((el) => getComputedStyle(el).gridTemplateColumns))
      .split(' ')
      .map((v) => parseFloat(v))
  const own = ['progress', 'toast', 'disclosure', 'badges', 'toasts-stacked']
  for (const [width, height] of [
    [1440, 900],
    [1280, 800],
  ] as const) {
    await page.setViewportSize({ width, height })
    await expect.poll(async () => (await columns())[0]).toBe(130)
    const states = (await columns()).slice(1)
    expect(states).toHaveLength(3)
    // even columns (`minmax(auto, 1fr)`): the one fr width unless what stands in a column cannot shrink
    // that far; nothing in a row collides
    const even = Math.min(...states)
    expect(
      states.filter((w) => w - even <= 0.5).length,
      `${String(width)}: ${states.join(' ')}`,
    ).toBeGreaterThanOrEqual(2)
    expect(await css(mx, ['column-gap', 'min-width'])).toEqual({
      'column-gap': '12px',
      'min-width': '0px',
    })
    for (const id of own) {
      const { sw, cw } = await page
        .locator(`#card-${id}`)
        .evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth }))
      expect(sw, `${id} at ${String(width)}`).toBeLessThanOrEqual(cw)
    }
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
      ),
    ).toBe(true)
  }

  await page.setViewportSize({ width: 1024, height: 768 })
  await expect.poll(async () => (await columns())[0]).toBeLessThanOrEqual(110)
  expect(await css(mx, ['justify-content', 'column-gap'])).toEqual({
    'justify-content': 'space-between',
    'column-gap': '14px',
  })
  const col = await box(page.locator('.pk-cmp'))
  for (const id of own) {
    const b = await box(page.locator(`#card-${id}`))
    expect(b.x).toBeCloseTo(col.x, 0)
    expect(b.width).toBeCloseTo(976, 0)
  }
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
      ),
    )
    .toBe(true)
})

test('every Feedback specimen is painted where it stands', async ({ page }) => {
  await open(page)
  const misses = await page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>(
        ':is(#card-progress, #card-toast, #card-disclosure, #card-badges, #card-toasts-stacked) :is(.pk-prog-h, .pk-prog-t, .pk-busy, .pk-toast, .pk-status, .pk-disc-h, .pk-sec-h, .pk-bdg, .pk-mtag)',
      ),
    ].flatMap((el) => {
      el.scrollIntoView({ block: 'center' })
      const r = el.getBoundingClientRect()
      const top = document.elementFromPoint(
        r.x + Math.min(r.width / 2, 6),
        r.y + r.height / 2,
      )
      return el.contains(top)
        ? []
        : [`${el.className} under ${top?.className ?? 'nothing'}`]
    }),
  )
  expect(misses).toEqual([])
})
