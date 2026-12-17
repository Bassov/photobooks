import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's index (redesign stage rd-foundation, item F10): spec `rd-foundation` 6.1, 6.2, 6.3,
// 6.5 and 7; spec `rd-foundation-1` 1.2 and its F10 check line. Owner D10: search and counts only,
// no kind or milestone filter, no fold. Numbers are the Studio's (15, 15b, 15d, 15e), ≤ 0.5 px.

const NEXT = '/uikit/'
const INK = 'rgb(18, 19, 17)'
const INK_3 = 'rgb(142, 146, 139)'

const SCREENS = [
  ['Start', 'rd-start', 3],
  ['Editor frame', 'rd-frame', 3],
  ['Whole book and spreads', 'rd-book', 9],
  ['Design', 'rd-design', 8],
  ['Masters', 'rd-masters', 4],
  ['Cover and Book settings', 'rd-cover', 3],
  ['Finish', 'rd-finish', 4],
  ['Settings', 'rd-settings', 4],
  ['Shelf', 'rd-shelf', 3],
] as const

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page) {
  await page.goto(`${NEXT}#/`)
  await expect(page.locator('main')).toHaveAttribute('data-page', 'index')
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** Box against expected values (absent keys are not checked), each ≤ 0.5 px. */
async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want))
    expect(b[k as keyof typeof b], `${loc.toString()} ${k}`).toBeCloseTo(v, 0)
}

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

const search = (page: Page) =>
  page.getByRole('searchbox', { name: 'Search screens and features' })
const count = (page: Page) => page.locator('.pk-idx-count')
const groups = (page: Page) =>
  page.locator('main section.pk-idx-g:not(.is-arch)')
const rows = (page: Page) => page.locator('main .pk-idx-row')

/** Something painted in the box: several colours, not only the ground. */
async function painted(loc: Locator, ground: readonly number[]) {
  const b = await box(loc)
  const pts = [0.2, 0.4, 0.6, 0.8].flatMap((fx) =>
    [0.3, 0.5, 0.7].map((fy) => ({ x: b.width * fx, y: b.height * fy })),
  )
  const px = await pixelsAt(loc, pts)
  const off = px.filter((c) =>
    c.slice(0, 3).some((v, i) => Math.abs(v - (ground[i] ?? 0)) > 8),
  )
  expect(off.length, `${loc.toString()} painted`).toBeGreaterThan(4)
  expect(new Set(px.map((c) => c.join())).size).toBeGreaterThan(3)
}

test('the registry on the index: nine screens in program order, not-built rows match the feature pages, shots painted', async ({
  page,
}) => {
  await open(page)
  await expect(groups(page)).toHaveCount(9)
  await expect(rows(page)).toHaveCount(41)
  await expect(count(page)).toHaveText('9 screens, 41 features')
  // Not built is read from the registry, not pinned: each stage item builds pages, so a hard count
  // moved with every merge. The rows marked not built are exactly the features whose own page shows
  // "Not built yet" (the registry's built flag + demo); there may be none left (the not-built page
  // itself is checked on the hidden kit-sample-unbuilt in kit-next-pages).
  const flags = await rows(page).evaluateAll((els) =>
    els.map((el) => ({
      slug: el.querySelector('.pk-idx-row-slug')?.textContent ?? '',
      built: el.getAttribute('data-built'),
    })),
  )
  const notBuilt = flags.filter((f) => f.built !== 'true')
  expect(notBuilt.length).toBeLessThan(flags.length)
  for (const { slug, built } of flags) {
    expect(built, slug).toMatch(/^(true|false)$/)
    await page.evaluate((s) => {
      location.hash = `#/feature/${s}`
    }, slug)
    // the kit's own main (a built page's demo can hold a main of its own)
    await expect(page.locator('main[data-page]')).toHaveAttribute(
      'data-page',
      'feature',
    )
    await expect(page.locator('.pk-pg-slug').first()).toHaveText(slug)
    await expect(page.locator('.pk-pg-notbuilt'), slug).toHaveCount(
      built === 'true' ? 0 : 1,
    )
  }
  await open(page)
  await expect(
    page.locator('.pk-idx-row:not([data-built="true"])'),
  ).toHaveCount(notBuilt.length)
  for (const [i, [title, stage, n]] of SCREENS.entries()) {
    const g = groups(page).nth(i)
    await expect(g.locator('.pk-idx-g-name')).toHaveText(title)
    await expect(g.locator('.pk-idx-g-count')).toHaveText(
      (n as number) === 1 ? '1 feature' : `${String(n)} features`,
    )
    await expect(g.locator('.pk-idx-row')).toHaveCount(n)
    // not built (spec 6.3): name and right cell --ink-3, the cell reads the stage; still a link.
    // Built pages (the stages' own items) are checked by their specs.
    for (const row of await g
      .locator('.pk-idx-row:not([data-built="true"])')
      .all()) {
      await expect(row.locator('.pk-idx-row-cell')).toHaveText(stage)
      expect(
        (await css(row.locator('.pk-idx-row-name'), ['color'])).color,
      ).toBe(INK_3)
      expect(
        (await css(row.locator('.pk-idx-row-cell'), ['color'])).color,
      ).toBe(INK_3)
      const slug = await row.locator('.pk-idx-row-slug').innerText()
      await expect(row).toHaveAttribute('href', `#/feature/${slug}`)
    }
  }
  // the hidden sample (spec 6.7): not listed, reachable by address
  await expect(page.locator('main')).not.toContainText('kit-sample')
  await expect(page.locator('main')).not.toContainText('Kit sample')
  // shots: 300 px wide copies, shown cover from the top, painted
  const table = [232, 234, 230]
  for (const shot of await page.locator('.pk-idx-shot').all()) {
    const img = shot.locator('img')
    await expect
      .poll(() =>
        img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth),
      )
      .toBe(300)
    expect(await css(img, ['object-fit', 'object-position'])).toEqual({
      'object-fit': 'cover',
      'object-position': '50% 0%',
    })
  }
  await painted(page.locator('.pk-idx-shot').first(), table)
  await painted(page.locator('.pk-idx-shot').last(), table)
  await expect(page.locator('.pk-idx-shot').first()).toHaveAttribute(
    'href',
    '#/screen/start',
  )
  await page.goto(`${NEXT}#/feature/kit-sample`)
  await expect(page.locator('main')).toHaveAttribute('data-page', 'feature')
  await expect(page.getByRole('heading', { name: 'Kit sample' })).toBeVisible()
})

test('search: titles, names and slugs, case-blind; / focuses, Esc clears; counts narrow', async ({
  page,
}) => {
  await open(page)
  await page.locator('main').click({ position: { x: 5, y: 5 } })
  await page.keyboard.press('/')
  await expect(search(page)).toBeFocused()
  await expect(search(page)).toHaveValue('')
  await page.keyboard.type('CROP')
  await expect(count(page)).toHaveText('1 of 41 features')
  await expect(groups(page)).toHaveCount(1)
  await expect(rows(page)).toHaveText([/Crop in the frame/])
  await page.keyboard.press('Escape')
  await expect(search(page)).toHaveValue('')
  await expect(count(page)).toHaveText('9 screens, 41 features')
  // a slug
  await search(page).fill('pdf-export')
  await expect(rows(page)).toHaveText([/Print-ready PDF/])
  // a screen title keeps all its features
  await search(page).fill('finish')
  await expect(count(page)).toHaveText('4 of 41 features')
  await expect(groups(page).locator('.pk-idx-g-name')).toHaveText(['Finish'])
  // while narrowed the Archive is not a match
  await expect(page.getByRole('region', { name: 'Archive' })).toHaveCount(0)
})

test('nothing matches (15b): the query in the line, the link clears it; painted', async ({
  page,
}) => {
  await open(page)
  await search(page).fill('calendar')
  await expect(count(page)).toHaveText('0 of 41 features')
  const none = page.locator('.pk-idx-none')
  await expect(none.locator('b')).toHaveText('Nothing matches “calendar”')
  await expect(none).toContainText(
    'The search looks at the names of screens and features and at their slugs.',
  )
  await expect(page.locator('.pk-idx-groups, .pk-idx-foot')).toHaveCount(0)
  await expectBox(none, { y: 180.38 + 24.5 + 56 })
  await painted(none.locator('b'), [243, 244, 242])
  await none.getByRole('link', { name: 'Clear the search' }).click()
  await expect(search(page)).toHaveValue('')
  await expect(count(page)).toHaveText('9 screens, 41 features')
  await expect(groups(page)).toHaveCount(9)
})

test('Back restores the search and the scroll position', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await open(page)
  await search(page).fill('e')
  const row = page.locator('.pk-idx-row', { hasText: 'Publish online' })
  await row.scrollIntoViewIfNeeded()
  await page.evaluate(
    () =>
      new Promise((ok) =>
        requestAnimationFrame(() => requestAnimationFrame(ok)),
      ),
  )
  const y = await page.evaluate(() => window.scrollY)
  expect(y).toBeGreaterThan(300)
  await row.click()
  // the page's own main (a built page's demo holds the frame's main, the table)
  await expect(page.locator('main[data-page]')).toHaveAttribute(
    'data-page',
    'feature',
  )
  await page.goBack()
  await expect(page.locator('main[data-page]')).toHaveAttribute(
    'data-page',
    'index',
  )
  await expect(search(page)).toHaveValue('e')
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(y, 0)
})

test('Archive cell, foot and the one yellow button', async ({ page }) => {
  await open(page)
  const arch = page.getByRole('region', { name: 'Archive' })
  const link = arch.getByRole('link', { name: 'Open the archive' })
  // the kit's Archive page, in the same tab (spec switch-1 3.1)
  await expect(link).toHaveAttribute('href', '#/archive')
  await expect(link).not.toHaveAttribute('target', /./)
  await expect(arch).toContainText('kept as a frozen copy')
  await expect(
    page.locator('.pk-idx-foot').getByRole('link', { name: 'Credits' }),
  ).toHaveAttribute('href', '#/credits')
  // live since rd-demo X3: a press leads to the demo
  const demo = page.getByRole('button', { name: 'Open the demo' })
  await expect(demo).toBeEnabled()
  await demo.click()
  await expect(page).toHaveURL(/#\/demo$/)
  await expect(page.locator('main[data-page="demo"] .pk-demo')).toBeVisible()
})

test('no filter and no fold control in the DOM (D10)', async ({ page }) => {
  await open(page)
  const main = page.locator('main')
  await expect(main.getByRole('button')).toHaveText(['Open the demo'])
  await expect(
    main.locator(
      '[aria-expanded], [role="radiogroup"], [role="tablist"], [role="combobox"], select',
    ),
  ).toHaveCount(0)
  await expect(main).not.toContainText(
    /Collapse all|Expand all|Any milestone|Interactive|Static/,
  )
})

test('index at 1440: 15 and rd-foundation-1 1.2', async ({ page }) => {
  await open(page)
  await expectBox(page.locator('.pk-idx'), { x: 130, width: 1180 })
  await expectBox(page.locator('.pk-idx-search .pk-search'), {
    x: 874.36,
    width: 273.64,
    height: 34,
  })
  await expectBox(page.getByRole('button', { name: 'Open the demo' }), {
    x: 1160,
    width: 150,
    height: 34,
  })
  await expectBox(page.locator('.pk-idx-tools'), { y: 180.38, height: 24.5 })
  // "9 screens, 41 features" in 11.5 px (123 wide with 40 features)
  await expectBox(count(page), { x: 1310 - 120, width: 120 })
  expect(await css(count(page), ['font-size', 'color'])).toEqual({
    'font-size': '11.5px',
    color: 'rgb(91, 95, 89)',
  })
  await expectBox(page.locator('.pk-idx-shot').first(), {
    x: 130,
    y: 228.88,
    width: 150,
    height: 93.75,
  })
  await expectBox(page.locator('.pk-idx-g-h').first(), {
    x: 298,
    y: 228.88,
    width: 402,
    height: 24,
  })
  await expectBox(page.locator('.pk-idx-rows').first(), {
    x: 298,
    y: 258.88,
    width: 402,
  })
  await expectBox(rows(page).first(), { height: 32 })
  await expectBox(groups(page).nth(1), { x: 740, y: 228.88, width: 570 })
  await expect(page.locator('.pk-search-key')).toBeVisible()
})

test('index at 1024 (15d): one column, shot 150, the search shrinks', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await open(page)
  await expectBox(page.locator('.pk-idx'), { x: 24, width: 976 })
  await expectBox(page.locator('.pk-idx-h .pk-lead'), { x: 24, width: 580.22 })
  await expectBox(page.locator('.pk-idx-search .pk-search'), {
    x: 616.22,
    width: 221.78,
    height: 34,
  })
  await expectBox(page.locator('.pk-idx-tools'), { y: 180.38, height: 24.5 })
  await expectBox(page.locator('.pk-idx-shot').first(), {
    x: 24,
    y: 228.88,
    width: 150,
    height: 93.75,
  })
  await expectBox(page.locator('.pk-idx-rows').first(), {
    x: 192,
    y: 258.88,
    width: 808,
  })
  const g0 = await box(groups(page).nth(0))
  await expectBox(groups(page).nth(1), {
    x: 24,
    y: g0.y + g0.height + 28,
    width: 976,
  })
})

test('index at 390 (15e): phone head, two-line group head, rows without slug, Archive one column', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page)
  await expectBox(page.locator('.pk-idx'), { x: 16, width: 358 })
  await expectBox(page.getByRole('button', { name: 'Open the demo' }), {
    x: 224,
    y: 76,
    width: 150,
    height: 34,
  })
  await expectBox(page.locator('.pk-idx-h .pk-lead'), {
    x: 16,
    y: 122,
    width: 358,
  })
  await expectBox(page.locator('.pk-idx-search .pk-search'), {
    x: 16,
    y: 190.67,
    width: 358,
    height: 34,
  })
  await expect(page.locator('.pk-search-key')).toBeHidden()
  await expectBox(page.locator('.pk-idx-tools'), { y: 240.67, height: 20.5 })
  await expectBox(count(page), { x: 374 - 120 })
  await expectBox(page.locator('.pk-idx-shot').first(), {
    x: 16,
    y: 279.17,
    width: 96,
    height: 60,
  })
  await expectBox(page.locator('.pk-idx-g-h').first(), {
    x: 124,
    y: 279.17 + 7.1,
    width: 250,
    height: 45.8,
  })
  await expectBox(page.locator('.pk-idx-g-name').first(), {
    x: 124,
    height: 24,
  })
  await expectBox(page.locator('.pk-idx-g-count').first(), { x: 124 })
  const link = await box(page.locator('.pk-idx-g-h').first().getByRole('link'))
  expect(link.x + link.width).toBeCloseTo(374, 0)
  await expectBox(page.locator('.pk-idx-rows').first(), {
    x: 16,
    y: 349.17,
    width: 358,
  })
  await expectBox(rows(page).first(), { width: 358, height: 32 })
  await expect(rows(page).first().locator('.pk-idx-row-slug')).toBeHidden()
  const g0 = await box(groups(page).nth(0))
  await expectBox(groups(page).nth(1), { y: g0.y + g0.height + 24 })
  // the Archive: one column, its name and link on one line
  const arch = page.getByRole('region', { name: 'Archive' })
  await expectBox(arch, { x: 16, width: 358 })
  const name = await box(arch.locator('.pk-idx-g-name'))
  const open2 = await box(arch.getByRole('link'))
  expect(name.x).toBeCloseTo(16, 0)
  expect(Math.abs(open2.y - name.y)).toBeLessThan(8)
  // the key still works without its mark
  await page.locator('main').click({ position: { x: 5, y: 5 } })
  await page.keyboard.press('/')
  await expect(search(page)).toBeFocused()
})

test('a screen shot under the pointer, pressed, with the keyboard; a row under the pointer', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await open(page)
  const shot = page.locator('.pk-idx-shot').first()
  const rest = await resolved(
    page,
    'box-shadow',
    '0 0 0 1px var(--edge), var(--shadow-contact)',
  )
  const lifted = await resolved(
    page,
    'box-shadow',
    '0 0 0 1px var(--edge), var(--shadow-object)',
  )
  expect(
    await settled(shot, ['translate', 'box-shadow', 'cursor', 'border-radius']),
  ).toEqual({
    translate: 'none',
    'box-shadow': rest,
    cursor: 'pointer',
    'border-radius': '4px',
  })
  expect(
    (await css(shot, ['transition-duration']))['transition-duration'],
  ).toBe('0.12s, 0.12s')
  const b = await box(shot)
  await page.mouse.move(b.x + 40, b.y + 40)
  expect(await settled(shot, ['translate', 'box-shadow'])).toEqual({
    translate: '0px -2px',
    'box-shadow': lifted,
  })
  await page.mouse.down()
  expect(await settled(shot, ['translate', 'box-shadow'])).toEqual({
    translate: 'none',
    'box-shadow': rest,
  })
  // let go outside: no click
  await page.mouse.move(5, 300)
  await page.mouse.up()
  await expect(page.locator('main')).toHaveAttribute('data-page', 'index')
  // keyboard focus: 2 px ink, 2 away, radius 4
  await shot.focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await expect(shot).toBeFocused()
  expect(
    await css(shot, [
      'outline-style',
      'outline-width',
      'outline-color',
      'outline-offset',
      'border-radius',
    ]),
  ).toEqual({
    'outline-style': 'solid',
    'outline-width': '2px',
    'outline-color': INK,
    'outline-offset': '2px',
    'border-radius': '4px',
  })
  // a row takes --fill
  const row = rows(page).first()
  const rb = await box(row)
  await page.mouse.move(rb.x + 20, rb.y + 16)
  expect((await settled(row, ['background-color']))['background-color']).toBe(
    await resolved(page, 'background-color', 'var(--fill)'),
  )
})

test('reduced motion: the shot changes its shadow, nothing moves', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  const shot = page.locator('.pk-idx-shot').first()
  const lifted = await resolved(
    page,
    'box-shadow',
    '0 0 0 1px var(--edge), var(--shadow-object)',
  )
  const b = await box(shot)
  await page.mouse.move(b.x + 40, b.y + 40)
  expect(await settled(shot, ['translate', 'box-shadow'])).toEqual({
    translate: 'none',
    'box-shadow': lifted,
  })
})

/** Elements of the page (not the bar) that pass the window's right edge. */
const outsideMain = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('main *')]
      .filter(
        (el) => el.getBoundingClientRect().right > window.innerWidth + 0.5,
      )
      .map((el) => el.className),
  )

for (const [width, height] of [
  [1440, 900],
  [1280, 800],
  [1024, 768],
] as const) {
  test(`no sideways scroll at ${String(width)} × ${String(height)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await open(page)
    expect(await outsideMain(page)).toEqual([])
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width)
    await search(page).fill('calendar')
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width)
  })
}

test('nothing of the index passes the window at 390 × 844', async ({
  page,
}) => {
  // The page's own content; the bar under 720 (one select in place of the nav) is F13's,
  // rd-foundation-selects, which pins the bar at 390.
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page)
  expect(await outsideMain(page)).toEqual([])
  await search(page).fill('calendar')
  expect(await outsideMain(page)).toEqual([])
})
