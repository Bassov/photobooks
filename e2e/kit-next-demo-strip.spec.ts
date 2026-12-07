import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The demo's strip on `#/demo` of the new kit (redesign stage rd-demo, item X2): Designer spec rd-demo 3 (the
// strip, measured at 1440, its forms, its menus) and 4.2 (the data-* hooks, the tab title). The window under it is
// X3's (kit-next-demo-page.spec.ts). Numbers ±0.5 as the spec.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

interface Rect {
  x?: number
  y?: number
  w?: number
  h?: number
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

async function expectBox(loc: Locator, want: Rect) {
  const b = await box(loc)
  const got: Rect = {}
  if (want.x !== undefined) got.x = b.x
  if (want.y !== undefined) got.y = b.y
  if (want.w !== undefined) got.w = b.width
  if (want.h !== undefined) got.h = b.height
  for (const k of Object.keys(want) as (keyof Rect)[])
    expect(
      Math.abs((got[k] ?? NaN) - (want[k] ?? NaN)),
      `${loc.toString()} ${k} ${String(got[k])}`,
    ).toBeLessThanOrEqual(0.5)
}

/** A token as the browser computes it for `prop`. */
async function resolved(page: Page, prop: string, value: string) {
  return page.evaluate(
    ([p, v]) => {
      const probe = document.createElement('div')
      probe.style.setProperty(p, v)
      document.body.append(probe)
      const out = getComputedStyle(probe).getPropertyValue(p)
      probe.remove()
      return out
    },
    [prop, value] as const,
  )
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

async function open(page: Page, width = 1440) {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(`${NEXT}#/demo`)
  await expect(page.locator('main[data-page="demo"] .pk-demo')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

// a <header> inside <main> is no banner: found by its name
const strip = (page: Page) =>
  page.locator('header.pk-demo-strip[aria-label="Demo"]')
const place = (page: Page) => strip(page).getByRole('button', { name: /Place/ })
const line = (page: Page) => strip(page).getByRole('status')

async function pick(page: Page, name: string) {
  await place(page).click()
  await page.getByRole('option', { name }).click()
  await expect(page.locator('.pk-demo')).toHaveAttribute('data-place', name)
  // the list fades out over --t-state and, while it does, still stands at y 36 over the strip's lower edge
  await expect(page.locator('.pk-select-pop')).toHaveCount(0)
}

test.describe('kit-next demo strip', () => {
  test('#/demo: the strip with no kit bar over an empty window, its title and hooks', async ({
    page,
  }) => {
    await open(page)
    await expect(page).toHaveTitle('Demo, Polka UI kit')
    await expect(page.locator('.pk-kitbar')).toHaveCount(0)
    const demo = page.locator('.pk-demo')
    await expect(demo).toHaveAttribute('data-place', 'First run')
    await expect(demo).toHaveAttribute('data-screen', 'start')
    await expect(demo).toHaveAttribute('data-form', 'wide')
    await expectBox(page.locator('.pk-demo-win'), {
      x: 0,
      y: 36,
      w: 1440,
      h: 864,
    })
    // since X3 the product's first run stands in the window (kit-next-demo-page.spec.ts)
    await expect(
      page.locator('.pk-demo-win > .pk-demo-product > .pk-demo-part'),
    ).toHaveCount(1)
    // the empty state: nothing said yet
    await expect(line(page)).toHaveText('')
  })

  test('at 1440: the boxes of spec 3', async ({ page }) => {
    await open(page)
    const s = strip(page)
    await expectBox(s, { x: 0, y: 0, w: 1440, h: 36 })
    expect(await css(s, 'background-color')).toBe(
      await resolved(page, 'background-color', 'var(--table)'),
    )
    expect(await css(s, 'box-shadow')).toBe(
      await resolved(page, 'box-shadow', 'inset 0 -1px 0 var(--hair)'),
    )
    const crumbs = s.getByRole('navigation', { name: 'Crumbs' })
    await expectBox(crumbs, { x: 16, w: 86 })
    const kit = crumbs.getByRole('link', { name: 'UI kit' })
    await expect(kit).toHaveAttribute('href', '#/')
    expect(await css(kit, 'color')).toBe(
      await resolved(page, 'color', 'var(--ink-2)'),
    )
    const here = crumbs.getByText('Demo', { exact: true })
    await expectBox(here, { x: 67 })
    expect(await css(here, 'font-weight')).toBe('600')
    expect(await css(here, 'color')).toBe(
      await resolved(page, 'color', 'var(--ink)'),
    )
    expect(await css(crumbs.locator('svg'), 'color')).toBe(
      await resolved(page, 'color', 'var(--ink-3)'),
    )

    const sel = place(page)
    await expectBox(sel, { x: 114, y: 4, w: 172, h: 28 })
    expect(await css(sel, 'border-radius')).toBe('8px')
    expect(await css(sel, 'background-color')).toBe(
      await resolved(page, 'background-color', 'var(--surface)'),
    )
    expect(await css(sel, 'box-shadow')).toBe(
      await resolved(page, 'box-shadow', 'inset 0 0 0 1px var(--edge)'),
    )
    const value = sel.locator('.pk-select-value')
    await expect(value).toHaveText('First run')
    await expectBox(value, { x: 122 })

    const link = s.getByRole('link', { name: 'Its page in the kit' })
    await expectBox(link, { x: 298, w: 99 })
    await expect(link).toHaveAttribute('href', '#/feature/open-save-project')
    expect(await css(link, 'font-weight')).toBe('500')
    await expectBox(line(page), { x: 421, w: 893 })
    const over = s.getByRole('button', { name: 'Start over' })
    await expectBox(over, { x: 1326, y: 4, w: 80, h: 28 })
    expect(await css(over, 'font-weight')).toBe('600')
    expect(await css(over, 'background-color')).toBe('rgba(0, 0, 0, 0)')
    await over.hover()
    await expect
      .poll(() => css(over, 'background-color'))
      .toBe(await resolved(page, 'background-color', 'var(--tint)'))
    const full = s.getByRole('button', { name: 'Full view' })
    await expectBox(full, { x: 1408, y: 4, w: 28, h: 28 })
    await expectBox(full.locator('svg'), { w: 14, h: 14 })
    await full.hover()
    await expect(page.getByRole('tooltip')).toHaveText('Full view')
  })

  test('the select open: the kit menu 212 wide at x 114, y 36, the present place on --fill with the tick', async ({
    page,
  }) => {
    await open(page)
    await pick(page, 'Spread')
    await place(page).click()
    const list = page.getByRole('listbox')
    await expectBox(list, { x: 114, y: 36, w: 212, h: 331 })
    const ring = await resolved(
      page,
      'box-shadow',
      'inset 0 0 0 1.5px var(--ink)',
    )
    // the ring comes in over --t-state
    await expect.poll(() => css(place(page), 'box-shadow')).toBe(ring)
    await expect(list.getByRole('option')).toHaveCount(11)
    const here = list.getByRole('option', { name: 'Spread' })
    await expect(here).toHaveAttribute('aria-selected', 'true')
    await expectBox(here, { w: 200, h: 28 })
    await page.mouse.move(1000, 600)
    expect(await css(here, 'background-color')).toBe(
      await resolved(page, 'background-color', 'var(--fill)'),
    )
    await expectBox(here.locator('svg'), { w: 13, h: 13 })
    await expect(
      list.getByRole('option', { name: 'Books' }).locator('svg'),
    ).toHaveCount(0)
    await expectBox(list.getByRole('separator'), { w: 192, h: 1 })
    // the list paints over the window: its middle is the list's own
    const b = await box(list)
    const hit = await page.evaluate(
      ([x, y]) =>
        document.elementFromPoint(x, y)?.closest('[role="listbox"]') !== null,
      [b.x + b.width / 2, b.y + b.height - 20] as const,
    )
    expect(hit).toBe(true)
    await list.getByRole('option', { name: 'Cover' }).click()
    await expect(page.locator('.pk-demo')).toHaveAttribute(
      'data-place',
      'Cover',
    )
    await expect(
      strip(page).getByRole('link', { name: 'Its page in the kit' }),
    ).toHaveAttribute('href', '#/screen/cover')
  })

  test('a note 12.5 / 500 --ink; a standing line 12.5 / 400 --ink-2 with its link 10 after', async ({
    page,
  }) => {
    await open(page)
    await strip(page).getByRole('button', { name: 'Start over' }).click()
    const l = line(page)
    await expect(l).toHaveText('Started over. The library is empty again.')
    await expect(l).toHaveAttribute('data-kind', 'note')
    expect(await css(l, 'font-size')).toBe('12.5px')
    expect(await css(l, 'font-weight')).toBe('500')
    expect(await css(l, 'color')).toBe(
      await resolved(page, 'color', 'var(--ink)'),
    )

    await pick(page, 'Published site')
    await expect(l).toHaveAttribute('data-kind', 'stand')
    await expect(l).toHaveAttribute('data-key', 'site')
    expect(await css(l, 'font-size')).toBe('12.5px')
    expect(await css(l, 'font-weight')).toBe('400')
    expect(await css(l, 'color')).toBe(
      await resolved(page, 'color', 'var(--ink-2)'),
    )
    const words = l.locator('.pk-demo-words')
    await expect(words).toHaveText(
      'The published site, as a visitor gets it at photos.example.com.',
    )
    const back = l.getByRole('link', { name: 'Back to Polka' })
    const w = await box(words)
    const k = await box(back)
    expect(Math.abs(k.x - (w.x + w.width) - 10)).toBeLessThanOrEqual(0.5)
    await back.click()
    await expect(page.locator('.pk-demo')).toHaveAttribute(
      'data-place',
      'Books',
    )
    await expect(l).toHaveText('')
  })

  test('a note stands 6 s or until a jump brings the place its standing line', async ({
    page,
  }) => {
    await page.clock.install()
    await open(page)
    await pick(page, 'Unsupported browser')
    await expect(line(page)).toHaveAttribute('data-key', 'unsupported')
    await strip(page).getByRole('button', { name: 'Start over' }).click()
    await expect(line(page)).toHaveAttribute('data-key', 'over')
    await pick(page, 'Unsupported browser')
    await expect(line(page)).toHaveAttribute('data-key', 'unsupported')
    await strip(page).getByRole('button', { name: 'Start over' }).click()
    await page.clock.runFor(5900)
    await expect(line(page)).toHaveAttribute('data-key', 'over')
    await page.clock.runFor(200)
    // the first run has no standing line: nothing is said
    await expect(line(page)).toHaveText('')
  })

  test('forms switch at 899 / 900 and 719 / 720 by the strip width', async ({
    page,
  }) => {
    await open(page, 900)
    const demo = page.locator('.pk-demo')
    await expect(demo).toHaveAttribute('data-form', 'wide')
    await expect(
      strip(page).getByRole('button', { name: 'Start over' }),
    ).toBeVisible()
    await page.setViewportSize({ width: 899, height: 900 })
    await expect(demo).toHaveAttribute('data-form', 'narrow')
    const s = strip(page)
    await expect(
      s.getByRole('link', { name: 'Its page in the kit' }),
    ).toHaveCount(0)
    await expect(s.getByRole('button', { name: 'Start over' })).toHaveCount(0)
    await expect(s.getByRole('button', { name: 'Full view' })).toHaveCount(0)
    const more = s.getByRole('button', { name: 'More' })
    await expectBox(more, { x: 899 - 4 - 28, y: 4, w: 28, h: 28 })
    await expectBox(line(page), {
      x: 114 + 172 + 24,
      w: 899 - 4 - 28 - 12 - 310,
    })
    await page.setViewportSize({ width: 720, height: 900 })
    await expect(demo).toHaveAttribute('data-form', 'narrow')
    await page.setViewportSize({ width: 719, height: 900 })
    await expect(demo).toHaveAttribute('data-form', 'phone')
    await expect(s.getByRole('navigation', { name: 'Crumbs' })).toHaveCount(0)
    await page.setViewportSize({ width: 390, height: 844 })
    const back = s.getByRole('link', { name: 'UI kit' })
    await expectBox(back, { x: 6, y: 4, w: 28, h: 28 })
    await expect(back).toHaveAttribute('href', '#/')
    await expectBox(back.locator('svg'), { w: 14, h: 14 })
    await expectBox(place(page), { x: 40, w: 318, h: 28 })
    await expectBox(more, { x: 358, w: 28 })
    // the line is not drawn but stays a status
    await expect(line(page)).toHaveCount(1)
    await expectBox(line(page), { w: 1, h: 1 })
    // React Aria shows a tooltip on hover only once the pointer has moved (hover modality)
    await page.mouse.move(200, 400)
    await back.hover()
    await expect(page.getByRole('tooltip')).toHaveText('UI kit')
  })

  test('the … menu: 212 wide, right edges together, 96 high, 135 on the site with Back to Polka', async ({
    page,
  }) => {
    await open(page, 880)
    const more = strip(page).getByRole('button', { name: 'More' })
    await more.click()
    const menu = page.getByRole('menu')
    const m = await box(menu)
    const b = await box(more)
    expect(Math.abs(m.width - 212)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(m.x + m.width - (b.x + b.width))).toBeLessThanOrEqual(0.5)
    expect(Math.abs(m.y - (b.y + b.height + 4))).toBeLessThanOrEqual(0.5)
    expect(Math.abs(m.height - 96)).toBeLessThanOrEqual(0.5)
    const on = await resolved(page, 'background-color', 'var(--tint-on)')
    await expect.poll(() => css(more, 'background-color')).toBe(on)
    await expect(menu.getByRole('menuitem')).toHaveText([
      'Its page in the kit',
      'Start over',
      'Full view',
    ])
    await menu.getByRole('menuitem', { name: 'Start over' }).click()
    await expect(line(page)).toHaveAttribute('data-key', 'over')

    await pick(page, 'Published site')
    // narrower than 900 the standing line shows its words only
    await expect(line(page).getByRole('link')).toHaveCount(0)
    await more.click()
    expect(Math.abs((await box(menu)).height - 135)).toBeLessThanOrEqual(0.5)
    await expect(menu.getByRole('menuitem')).toHaveText([
      'Back to Polka',
      'Its page in the kit',
      'Start over',
      'Full view',
    ])
    await expect(menu.getByRole('separator')).toHaveCount(1)
    await menu.getByRole('menuitem', { name: 'Full view' }).click()
    await expect(page).toHaveURL(/#\/full\/demo$/)
  })

  test("every control's hit area is the strip's 36 px", async ({ page }) => {
    await open(page)
    await pick(page, 'Published site')
    const s = strip(page)
    const controls = [
      s.getByRole('link', { name: 'UI kit' }),
      place(page),
      s.getByRole('link', { name: 'Its page in the kit' }),
      s.getByRole('link', { name: 'Back to Polka' }),
      s.getByRole('button', { name: 'Start over' }),
      s.getByRole('button', { name: 'Full view' }),
    ]
    for (const c of controls) {
      const b = await box(c)
      const cx = b.x + b.width / 2
      for (const y of [0.5, 35.5]) {
        const hit = await c.evaluate(
          (el, [x, yy]) => {
            const at = document.elementFromPoint(x, yy)
            return at !== null && (at === el || el.contains(at))
          },
          [cx, y] as const,
        )
        expect(hit, `${c.toString()} at y ${String(y)}`).toBe(true)
      }
      expect(Math.abs(b.height - 28) <= 0.5 || b.height < 28).toBe(true)
    }
  })

  test("the cut line's tooltip has all of it, only while cut", async ({
    page,
  }) => {
    await open(page)
    await pick(page, 'Unsupported browser')
    const l = line(page)
    const text =
      'Shown in place of Polka where it cannot run. Its three texts are on its page in the kit.'
    // at 1440 the whole line fits: nothing to tell
    expect(await l.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(
      false,
    )
    await page.setViewportSize({ width: 720, height: 900 })
    await expect(page.locator('.pk-demo')).toHaveAttribute(
      'data-form',
      'narrow',
    )
    expect(await l.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
    expect(await css(l, 'text-overflow')).toBe('ellipsis')
    await l.hover()
    await expect(page.getByRole('tooltip')).toHaveText(text)
    await page.mouse.move(700, 600)
    await expect(page.getByRole('tooltip')).toHaveCount(0)
  })
})
