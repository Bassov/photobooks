import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's feature, screen, full-view, not-built, unknown and Credits pages (redesign stage
// rd-foundation, item F11): spec `rd-foundation` 6.3, 6.6–6.9 and 7 `kit-next-pages` (no filter, no
// fold: D10; no interface size: D8), spec `rd-foundation-1` 1.3 and its F11 check line. Sizes
// ≤ 0.5 px, colours exact (computed); what must be seen is also hit-tested.

const NEXT = '/uikit/'
const SIZES = [
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
] as const

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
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

/** Settled computed value (transitions are 120 ms). */
async function settled(loc: Locator, prop: string) {
  let last = ''
  await expect
    .poll(async () => {
      const now = await loc.evaluate(
        (el, p) => getComputedStyle(el).getPropertyValue(p),
        prop,
      )
      const same = now === last
      last = now
      return same
    })
    .toBe(true)
  return last
}

/** Painted on top: the element hit at the box's centre lies inside `loc` (pointer-events: none
 *  layers, as a tooltip, are hit-tested too). */
async function onTop(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const x = r.x + r.width / 2
    const y = r.y + r.height / 2
    const inView = x >= 0 && y >= 0 && x < innerWidth && y < innerHeight
    const css = document.head.appendChild(document.createElement('style'))
    css.textContent = '* { pointer-events: auto !important }'
    const hit = document.elementFromPoint(x, y)
    css.remove()
    return inView && hit !== null && el.contains(hit)
  })
}

async function open(page: Page, path: string) {
  await page.goto(`${NEXT}#/${path}`)
  await expect(page.locator('main[data-page]')).toBeVisible()
}

const demo = (page: Page) => page.getByRole('region', { name: 'Demo' })
const stage = (page: Page) => page.locator('.pk-pg-stage')
const pager = (page: Page) =>
  page.getByRole('group', { name: 'Pages', exact: true })
const seg = (page: Page) =>
  demo(page).locator('.pk-pg-switch > [role="radiogroup"]')
const select = (page: Page) =>
  demo(page).getByRole('button', { name: /Scenario/ })

test.describe('feature page (kit-sample)', () => {
  test('head, crumbs, open notes, scenarios, full view keeps the scenario', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page, 'feature/kit-sample')
    await expect(page).toHaveTitle('Kit sample, Polka UI kit')

    const crumbs = page.getByRole('navigation', { name: 'Crumbs' })
    await expect(crumbs.getByRole('link')).toHaveCount(2)
    await expect(crumbs.getByRole('link', { name: 'Screens' })).toHaveAttribute(
      'href',
      '#/',
    )
    await expect(
      crumbs.getByRole('link', { name: 'Kit sample' }),
    ).toHaveAttribute('href', '#/screen/kit-sample')
    await expect(crumbs.locator('[aria-current="page"]')).toHaveText(
      'Kit sample',
    )

    const h1 = page.getByRole('heading', { level: 1 })
    await expect(h1.locator('span')).toHaveText('Kit sample')
    await expect(h1.locator('code')).toHaveText('kit-sample')
    await expect(page.locator('.pk-pg-ref')).toHaveText(
      'uikit#/feature/kit-sample',
    )
    await expect(
      page.getByRole('link', { name: 'On screen Kit sample' }),
    ).toHaveAttribute('href', '#/screen/kit-sample')

    // notes open on a feature page: all five parts
    const notes = page.getByRole('region', { name: 'Notes' })
    await expect(notes.getByRole('button', { name: /Notes/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    await expect(notes.locator('.pk-pg-nr-l')).toHaveText([
      'What',
      'Where',
      'Why',
      'Keys',
      'Edges',
    ])
    await expect(notes.locator('.pk-pg-edges li')).toHaveCount(3)
    await expect(notes.locator('.pk-kbd')).toHaveText(['/', 'Enter', 'Esc'])
    // three columns from 1100 up
    const cols = await notes
      .locator('.pk-pg-notes-b > *')
      .evaluateAll((els) =>
        els.map((e) => Math.round(e.getBoundingClientRect().y)),
      )
    expect(new Set(cols).size).toBe(1)
    await notes.getByRole('button', { name: /Notes/ }).click()
    await expect(notes.locator('.pk-pg-nr')).toHaveCount(0)
    await expect(notes.locator('.pk-pg-notes-sum')).toContainText(
      'The books kept in the library folder',
    )

    // the hidden page has no pager (not counted)
    await expect(pager(page)).toHaveCount(0)

    // the demo: the frame scaled to the card (1392 × 870 at 1440), the scenario shown by paint
    const st = await box(stage(page))
    expect(st.width).toBeCloseTo(1392, 0)
    expect(st.height).toBeCloseTo(870, 0)
    await expect(page.locator('.pk-pg-size')).toHaveText('1440 × 900')
    const shown = stage(page).getByText('Scenario One')
    await expect(shown).toBeVisible()
    expect(await onTop(shown)).toBe(true)

    // Segmented at 1440 with two scenarios; it writes ?scenario=
    await expect(seg(page)).toBeVisible()
    await expect(select(page)).toHaveCount(0)
    await seg(page).getByRole('radio', { name: 'Two' }).click()
    await expect(page).toHaveURL(/#\/feature\/kit-sample\?scenario=Two$/)
    await expect(page.locator('main')).toHaveAttribute('data-scenario', 'Two')
    await expect(stage(page).getByText('Scenario Two')).toBeVisible()
    await expect(seg(page).getByRole('radio', { name: 'Two' })).toBeChecked()

    // Full view: the same scenario, no kit chrome, the demo at the window's size
    await demo(page).getByRole('button', { name: 'Full view' }).click()
    await expect(page).toHaveURL(/#\/full\/kit-sample\?scenario=Two$/)
    await expect(page.locator('header')).toHaveCount(0)
    const full = page.locator('.pk-full')
    expect(await box(full)).toEqual({ x: 0, y: 0, width: 1440, height: 900 })
    const big = full.getByText('Scenario Two')
    await expect(big).toBeVisible()
    expect(await onTop(big)).toBe(true)
    await expect(page).toHaveTitle('Kit sample, Polka UI kit')
  })

  test('copy the reference: the tooltip reads "Copied" for 2 s', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page, 'feature/kit-sample')
    const copy = page.getByRole('button', { name: 'Copy the reference' })
    // React Aria shows a tooltip only after it has seen the pointer move
    await page.mouse.move(10, 400)
    await copy.hover()
    const tip = page.getByRole('tooltip')
    await expect(tip).toHaveText('Copy the reference')
    await copy.click()
    const t0 = Date.now()
    await expect(tip).toHaveText('Copied')
    expect(await onTop(tip)).toBe(true)
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'uikit#/feature/kit-sample',
    )
    // gone after 2 s, not before
    await expect(tip.filter({ hasText: 'Copied' })).toHaveCount(0, {
      timeout: 4000,
    })
    expect(Date.now() - t0).toBeGreaterThanOrEqual(1900)
  })

  test('kit-sample-long: the Select at 1440 with "1 of 16"', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page, 'feature/kit-sample-long')
    await expect(select(page)).toBeVisible()
    await expect(seg(page)).toHaveCount(0)
    await expect(page.locator('.pk-pg-place')).toHaveText('1 of 16')
    const sel = page.locator('.pk-pg-select .pk-select-btn')
    expect((await box(sel)).height).toBeCloseTo(28, 0)
    expect((await box(page.locator('.pk-pg-select'))).width).toBeCloseTo(240, 0)
    await sel.click()
    const list = page.getByRole('listbox')
    await expect(list.getByRole('option')).toHaveCount(16)
    await expect(list.getByRole('option', { selected: true })).toHaveText('One')
    const five = list.getByRole('option', { name: 'Five' })
    expect(await onTop(five)).toBe(true)
    await five.click()
    await expect(page).toHaveURL(/kit-sample-long\?scenario=Five$/)
    await expect(page.locator('.pk-pg-place')).toHaveText('5 of 16')
    await expect(stage(page).getByText('Scenario Five')).toBeVisible()
  })

  test('kit-sample: Segmented at 1024, the Select at 390', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 })
    await open(page, 'feature/kit-sample')
    await expect(seg(page)).toBeVisible()
    await expect(select(page)).toHaveCount(0)
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(select(page)).toBeVisible()
    await expect(seg(page)).toHaveCount(0)
    await expect(page.locator('.pk-pg-place')).toHaveText('1 of 2')
    await expect(page.locator('.pk-pg-size')).toBeHidden()
    // the Full view button stands at the strip's right end (padding 6)
    const strip = await box(page.locator('.pk-pg-strip'))
    const fv = await box(demo(page).getByRole('button', { name: 'Full view' }))
    expect(strip.x + strip.width - (fv.x + fv.width)).toBeCloseTo(6, 0)
  })

  for (const [w, h, sw, sh] of [
    [1280, 800, 1232, 770],
    [1024, 768, 976, 610],
    [390, 844, 358, 223.75],
  ] as const)
    test(`demo stage ${String(sw)} × ${String(sh)} at ${String(w)}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: w, height: h })
      await open(page, 'feature/kit-sample')
      await stage(page).scrollIntoViewIfNeeded()
      const b = await box(stage(page))
      expect(Math.abs(b.width - sw)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(b.height - sh)).toBeLessThanOrEqual(0.5)
      // the frame inside is scaled to the stage
      const f = await box(page.locator('.pk-pg-frame'))
      expect(Math.abs(f.width - sw)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(f.height - sh)).toBeLessThanOrEqual(0.5)
      const shown = stage(page).getByText('Scenario One')
      expect(await onTop(shown)).toBe(true)
    })

  test('notes under 1100: one column, labels 64; under 720: 52', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 768 })
    await open(page, 'feature/kit-sample')
    const notes = page.getByRole('region', { name: 'Notes' })
    const xs = await notes
      .locator('.pk-pg-notes-b > *')
      .evaluateAll((els) =>
        els.map((e) => Math.round(e.getBoundingClientRect().x)),
      )
    expect(new Set(xs).size).toBe(1)
    const cols = () =>
      notes
        .locator('.pk-pg-nr')
        .first()
        .evaluate((el) => getComputedStyle(el).gridTemplateColumns)
    expect((await cols()).startsWith('64px')).toBe(true)
    await page.setViewportSize({ width: 390, height: 844 })
    await expect.poll(cols).toMatch(/^52px/)
  })

  test('a crumb under the pointer: ink and the underline (offset 3)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page, 'feature/kit-sample')
    const crumb = page
      .getByRole('navigation', { name: 'Crumbs' })
      .getByRole('link', { name: 'Screens' })
    const ink = await resolved(page, 'color', 'var(--ink)')
    const ink2 = await resolved(page, 'color', 'var(--ink-2)')
    expect(await settled(crumb, 'color')).toBe(ink2)
    expect(await settled(crumb, 'text-decoration-color')).toBe(
      'rgba(0, 0, 0, 0)',
    )
    await crumb.hover()
    expect(await settled(crumb, 'color')).toBe(ink)
    expect(await settled(crumb, 'text-decoration-color')).toBe(ink)
    expect(await settled(crumb, 'text-decoration-line')).toBe('underline')
    expect(await settled(crumb, 'text-underline-offset')).toBe('3px')
    // the last crumb is text
    await expect(
      page
        .getByRole('navigation', { name: 'Crumbs' })
        .locator('[aria-current="page"]'),
    ).not.toHaveAttribute('href')
  })
})

test.describe('screen page (kit-sample)', () => {
  test('notes closed, the strip, the features, the way on', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page, 'screen/kit-sample')
    await expect(page).toHaveTitle('Kit sample, Polka UI kit')
    await expect(page.locator('.pk-pg-ref')).toHaveText(
      'uikit#/screen/kit-sample',
    )
    const notes = page.getByRole('region', { name: 'Notes' })
    await expect(notes.getByRole('button', { name: /Notes/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    await expect(notes.locator('.pk-pg-nr')).toHaveCount(0)
    await notes.getByRole('button', { name: /Notes/ }).click()
    // rows with no text are left out: only What
    await expect(notes.locator('.pk-pg-nr-l')).toHaveText(['What'])

    await expect(page.locator('.pk-pg-strip-t')).toHaveText(
      'The whole screen, live. Its states are on the feature pages below.',
    )
    await expect(seg(page)).toHaveCount(0)
    expect(await onTop(stage(page).getByText('Scenario One'))).toBe(true)
    await expect(pager(page)).toHaveCount(0)

    const rows = page.locator('.pk-idx-rows .pk-idx-row')
    await expect(rows).toHaveCount(3)
    await expect(rows.first()).toHaveAttribute('href', '#/feature/kit-sample')
    await expect(rows.nth(1).locator('.pk-idx-row-cell')).toHaveText(
      '16 scenarios',
    )
    // the not-built sample: its row reads the stage
    await expect(rows.nth(2)).toHaveAttribute('data-built', 'false')
    await expect(rows.nth(2).locator('.pk-idx-row-cell')).toHaveText(
      'rd-foundation',
    )
    const way = page.getByRole('navigation', { name: 'Neighbouring screens' })
    await expect(way.getByRole('link')).toHaveCount(1)
    await expect(way.getByRole('link')).toHaveAttribute('href', '#/')

    await demo(page).getByRole('button', { name: 'Full view' }).click()
    await expect(page).toHaveURL(/#\/full\/kit-sample$/)
    await expect(
      page.locator('.pk-full').getByText('Scenario One'),
    ).toBeVisible()
  })

  test('the strip at 390: the sentence wraps, 48 tall', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page, 'screen/kit-sample')
    const strip = await box(page.locator('.pk-pg-strip'))
    expect(Math.abs(strip.height - 48)).toBeLessThanOrEqual(0.5)
    const fv = await box(demo(page).getByRole('button', { name: 'Full view' }))
    expect(fv.x + fv.width).toBeCloseTo(strip.x + strip.width - 6, 0)
    expect(fv.y + fv.height / 2).toBeCloseTo(strip.y + strip.height / 2, 0)
    // rows without slug under 720
    await expect(page.locator('.pk-idx-row-slug').first()).toBeHidden()
  })
})

test.describe('pager', () => {
  test('feature pages: ‹ i / n ›, disabled ends, Alt ← →', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page, 'feature/open-save-project')
    const p = pager(page)
    await expect(p).toContainText('1 / 41')
    const prev = p.getByRole('button', { name: 'Previous page' })
    const next = p.getByRole('button', { name: 'Next page' })
    await expect(prev).toBeDisabled()
    await expect(next).toBeEnabled()
    expect((await box(next)).width).toBeCloseTo(32, 0)
    expect((await box(next)).height).toBeCloseTo(32, 0)
    await next.click()
    await expect(page).toHaveURL(/#\/feature\/recents-home$/)
    await expect(p).toContainText('2 / 41')
    await page.keyboard.press('Alt+ArrowLeft')
    await expect(page).toHaveURL(/#\/feature\/open-save-project$/)
    await page.keyboard.press('Alt+ArrowRight')
    await expect(page).toHaveURL(/#\/feature\/recents-home$/)
    // two presses in a row go two pages, even before the page has been drawn again
    await page.keyboard.press('Alt+ArrowRight')
    await page.keyboard.press('Alt+ArrowRight')
    await expect(page).toHaveURL(/#\/feature\/editor-chrome-toolbar$/)
    await expect(p).toContainText('4 / 41')

    await open(page, 'feature/site-preview-mode')
    await expect(p).toContainText('41 / 41')
    await expect(p.getByRole('button', { name: 'Next page' })).toBeDisabled()
    await page.keyboard.press('Alt+ArrowRight')
    await expect(page).toHaveURL(/#\/feature\/site-preview-mode$/)
  })

  test('screen pages: 9 screens, hidden ones not counted', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page, 'screen/start')
    await expect(pager(page)).toContainText('1 / 9')
    await expect(
      pager(page).getByRole('button', { name: 'Previous page' }),
    ).toBeDisabled()
    await page.keyboard.press('Alt+ArrowRight')
    await expect(page).toHaveURL(/#\/screen\/frame$/)
    await open(page, 'screen/shelf')
    await expect(pager(page)).toContainText('9 / 9')
    await expect(
      pager(page).getByRole('button', { name: 'Next page' }),
    ).toBeDisabled()
    await expect(pager(page)).toBeVisible()
    expect(await onTop(pager(page).locator('.pk-kitbar-pager-label'))).toBe(
      true,
    )
  })
})

test.describe('not built, unknown', () => {
  test('a not-built feature: the head, then "Not built yet"; also in full view', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    // every real feature gets built by its stage, so the hidden sample stands in (spec 6.7): built
    // false, notes set (and not shown), on the kit-sample screen of stage rd-foundation
    await open(page, 'feature/kit-sample-unbuilt')
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'Kit sample, not built',
    )
    await expect(page.locator('.pk-pg-ref')).toHaveText(
      'uikit#/feature/kit-sample-unbuilt',
    )
    await expect(
      page.getByRole('button', { name: 'Copy the reference' }),
    ).toBeVisible()
    await expect(page.getByText('Not built yet')).toBeVisible()
    expect(await onTop(page.getByText('Not built yet'))).toBe(true)
    await expect(
      page.getByText('Stage rd-foundation of the redesign brings this page.'),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'All screens' }),
    ).toHaveAttribute('href', '#/')
    await expect(page.getByRole('region', { name: 'Notes' })).toHaveCount(0)
    await expect(demo(page)).toHaveCount(0)

    await open(page, 'full/kit-sample-unbuilt')
    await expect(page.locator('header')).toHaveCount(0)
    await expect(page.getByText('Not built yet')).toBeVisible()
    expect(await onTop(page.getByText('Not built yet'))).toBe(true)
  })

  test('Shelf, the last screen, is built: its three pages, their notes, the index tile painted; the way on', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    // rd-shelf H11 built the last not-built screen (Start since rd-start S3, Settings since rd-settings T10,
    // Masters since rd-masters M1, Shelf since rd-shelf H11): no screen stands in for a not-built one any more.
    // Shelf is the last listed screen, so the way on is the index, with no next screen.
    await open(page, 'screen/shelf')
    await expect(page.getByText('Not built yet')).toHaveCount(0)
    const rows = page.locator('.pk-idx-rows .pk-idx-row')
    await expect(rows).toHaveCount(3)
    await expect(rows.locator('.pk-idx-row-slug')).toHaveText([
      'personal-site',
      'site-lightbox',
      'site-preview-mode',
    ])
    for (const row of await rows.all())
      await expect(row).toHaveAttribute('data-built', 'true')
    const way = page.getByRole('navigation', { name: 'Neighbouring screens' })
    await expect(
      way.getByRole('link', { name: /All screens/ }),
    ).toHaveAttribute('href', '#/')
    await expect(way.getByRole('link', { name: /Next screen/ })).toHaveCount(0)

    // each page shows its notes, all five parts, the keys of spec rd-shelf 5
    const keysOf = {
      'personal-site': ['←', '→', '↑', '↓', 'Home', 'End', 'Enter', 'Esc'],
      'site-lightbox': [
        '←',
        '→',
        'Page Up',
        'Page Down',
        'Space',
        'Home',
        'End',
        'G',
        '+',
        '−',
        '0',
        'Esc',
      ],
      'site-preview-mode': ['←', '→', 'G', '+', '−', 'Esc'],
    }
    for (const [slug, keys] of Object.entries(keysOf)) {
      await open(page, `feature/${slug}`)
      const notes = page.getByRole('region', { name: 'Notes' })
      await expect(notes.locator('.pk-pg-nr-l')).toHaveText([
        'What',
        'Where',
        'Why',
        'Keys',
        'Edges',
      ])
      await expect(notes.locator('.pk-kbd')).toHaveText(keys)
      expect(await onTop(notes.locator('.pk-pg-nr-l').first())).toBe(true)
    }

    // the index tile: the shot loads (300 wide) and paints the built shelf, dark spines on the light room
    await open(page, '')
    const tile = page.getByRole('link', { name: 'Shelf screen' })
    await expect(tile).toHaveAttribute('href', '#/screen/shelf')
    await expect
      .poll(() =>
        tile
          .locator('img')
          .evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth),
      )
      .toBe(300)
    const b = await box(tile)
    const px = await pixelsAt(
      tile,
      [0.2, 0.35, 0.5, 0.65, 0.8].flatMap((fx) =>
        [0.3, 0.45, 0.6, 0.75].map((fy) => ({
          x: b.width * fx,
          y: b.height * fy,
        })),
      ),
    )
    const lum = px.map(([r = 0, g = 0, bl = 0]) => (r + g + bl) / 3)
    expect(Math.max(...lum), 'a light room').toBeGreaterThan(200)
    expect(Math.min(...lum), 'dark spines').toBeLessThan(120)
    expect(new Set(px.map((c) => c.join())).size).toBeGreaterThan(6)
  })

  test('an unknown slug and an unknown full-view id', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page, 'feature/no-such-page')
    await expect(
      page.getByRole('heading', { name: 'No page for no-such-page' }),
    ).toBeVisible()
    await expect(
      page.getByText('The address names a page the kit does not have.'),
    ).toBeVisible()
    await expect(pager(page)).toHaveCount(0)
    await open(page, 'full/no-such-page')
    await expect(page.locator('header')).toHaveCount(0)
    const h = page.getByRole('heading', { name: 'No page for no-such-page' })
    await expect(h).toBeVisible()
    expect(await onTop(h)).toBe(true)
  })
})

test.describe('credits', () => {
  test('1440: two columns; Typefaces, Code, Photographs; licence texts ship', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page, 'credits')
    const faces = page.getByRole('region', { name: 'Typefaces' })
    const code = page.getByRole('region', { name: 'Code' })
    const photos = page.getByRole('region', {
      name: 'Photographs, from Wikimedia Commons',
    })
    // Schibsted Grotesk, Newsreader, Geist Mono; Lora, Fraunces, Inter, the Title font list's (rd-cover r65); Lato,
    // the sample of an added font (rd-cover-1 2)
    await expect(faces.getByRole('listitem')).toHaveCount(7)
    await expect(code.getByRole('listitem')).toHaveCount(2)
    await expect(photos.getByRole('listitem')).toHaveCount(9)
    const [f, c, p] = [await box(faces), await box(code), await box(photos)]
    expect(c.x).toBeCloseTo(f.x, 0)
    expect(c.y).toBeGreaterThan(f.y + f.height)
    expect(p.x - (f.x + f.width)).toBeCloseTo(56, 0)
    expect(f.width).toBeCloseTo(420, 0)
    expect((await box(faces.getByRole('list'))).width).toBeCloseTo(420, 0)
    expect((await box(photos.getByRole('list'))).width).toBeCloseTo(564, 0)
    expect(
      await photos
        .getByRole('list')
        .evaluate((el) => getComputedStyle(el).boxShadow),
    ).toBe('none')

    await expect(code.getByRole('listitem').first()).toContainText(
      'Meta Platforms, Inc. and affiliates',
    )
    for (const [name, text] of [
      ['MIT', 'MIT License'],
      ['Apache 2.0', 'Apache License'],
    ] as const) {
      const link = code.getByRole('link', { name })
      const url = new URL((await link.getAttribute('href')) ?? '', page.url())
        .href
      const res = await page.request.get(url)
      expect(res.ok()).toBe(true)
      expect(await res.text()).toContain(text)
    }
    // the covers are the books' fronts (rd-foundation-kit-cards M173), their photographs painted
    const covers = photos.locator('.pk-cred-cover')
    await expect(covers.locator('.ps-pb-cover')).toHaveCount(9)
    await expect
      .poll(() =>
        covers
          .locator('img')
          .evaluateAll(
            (imgs) =>
              imgs.length > 0 &&
              imgs.every((i) => (i as HTMLImageElement).naturalWidth > 0),
          ),
      )
      .toBe(true)
    expect(await onTop(covers.first())).toBe(true)
    await expect(photos.getByRole('listitem').first()).toContainText(
      'the author, 91 photographs',
    )
  })

  test('1024: one column, 24 apart', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 })
    await open(page, 'credits')
    const region = (name: string) => box(page.getByRole('region', { name }))
    const f = await region('Typefaces')
    const c = await region('Code')
    const p = await region('Photographs, from Wikimedia Commons')
    for (const b of [f, c, p]) {
      expect(b.x).toBeCloseTo(f.x, 0)
      expect(b.width).toBeCloseTo(976, 0)
    }
    // the lists fill their column (a list is rows over a hairline, not a floating card)
    for (const list of await page.getByRole('list').all())
      expect((await box(list)).width).toBeCloseTo(976, 0)
    expect(c.y - (f.y + f.height)).toBeCloseTo(24, 0)
    expect(p.y - (c.y + c.height)).toBeCloseTo(24, 0)
  })
})

test('the bar: links, the current entry', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, 'feature/kit-sample')
  const nav = page.getByRole('navigation', { name: 'Kit' })
  await expect(nav.getByRole('link', { name: 'Screens' })).toHaveAttribute(
    'href',
    '#/',
  )
  await expect(nav.getByRole('link', { name: 'Screens' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(nav.getByRole('link', { name: 'Components' })).toHaveAttribute(
    'href',
    '#/components',
  )
  await expect(nav.getByRole('link', { name: 'Archive' })).toHaveAttribute(
    'href',
    '#/archive',
  )
  await nav.getByRole('link', { name: 'Components' }).click()
  await expect(page.locator('main')).toHaveAttribute('data-page', 'components')
  await page.goBack()
  await expect(page.locator('main')).toHaveAttribute('data-page', 'feature')
})

const PAGES = [
  'feature/kit-sample',
  'feature/kit-sample-long',
  'screen/kit-sample',
  'feature/recents-home',
  'screen/start',
  'feature/no-such-page',
  'full/kit-sample',
  'credits',
] as const

for (const size of SIZES)
  test(`no page-level sideways scroll at ${String(size.width)} × ${String(size.height)}`, async ({
    page,
  }) => {
    await page.setViewportSize(size)
    for (const path of PAGES) {
      await open(page, path)
      const over = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      )
      expect(over, path).toBeLessThanOrEqual(0)
    }
  })
