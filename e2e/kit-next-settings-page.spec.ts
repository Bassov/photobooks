import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's Settings page (redesign stage rd-settings, item T1): Designer spec `rd-settings` 3, 4.1, 5 and its
// T1 check line. Numbers are the Studio's `14b` and `14h` and the Designer's narrow cases in
// `shared/design/rd-settings/out/measure.json`, sizes ≤ 0.5 px, colours exact. No Interface section (D8).

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const FILL = 'rgba(18, 19, 17, 0.055)'
const TINT = 'rgba(18, 19, 17, 0.07)'
const PAPER = [243, 244, 242]

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/site-settings?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(set(page)).toBeVisible()
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`${loc.toString()} has no box`)
  return b
}

async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want)) {
    const got = b[k as keyof typeof b]
    expect(
      Math.abs(got - v),
      `${loc.toString()} ${k} ${String(got)} ≈ ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
  }
}

const css = (loc: Locator, props: string[]) =>
  loc.evaluate(
    (el, ps) =>
      Object.fromEntries(
        ps.map((p) => [p, getComputedStyle(el).getPropertyValue(p)]),
      ),
    props,
  )

const set = (page: Page) => page.locator('.pk-set')
const nav = (page: Page) => page.getByRole('navigation', { name: 'Settings' })
const bar = (page: Page) => page.locator('.pk-set-bar')
const title = (page: Page) => page.getByRole('heading', { level: 1 })

test('screen settings lists four pages; Settings and Print shops are built, the hosting two not yet', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/screen/settings`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  const rows = page.locator('.pk-idx-rows .pk-idx-row')
  await expect(rows).toHaveCount(4)
  await expect(rows).toHaveText([
    /Settings/,
    /Hosting key/,
    /Setting hosting up/,
    /Print shops/,
  ])
  // Print shops is built since rd-settings T4 (its scenario files)
  for (const i of [0, 3])
    await expect(rows.nth(i)).toHaveAttribute('data-built', 'true')
  for (const i of [1, 2])
    await expect(rows.nth(i)).not.toHaveAttribute('data-built', 'true')
})

test('ST01 Library: the list, the title, the lead, the folder row, three read rows', async ({
  page,
}) => {
  await open(page, 'Library')
  await expectBox(nav(page), { x: 188, y: 84, width: 160 })
  const links = nav(page).getByRole('link')
  await expect(links).toHaveText(['Library', 'Hosting', 'Print shops', 'Site'])
  for (const [i, y] of [84, 120, 156, 192].entries())
    await expectBox(links.nth(i), { x: 188, y, width: 160, height: 34 })
  await expect(links.nth(0)).toHaveAttribute('aria-current', 'page')
  expect(
    await css(links.nth(0), [
      'background-color',
      'color',
      'font-weight',
      'font-size',
    ]),
  ).toEqual({
    'background-color': FILL,
    color: INK,
    'font-weight': '600',
    'font-size': '13.5px',
  })
  expect(
    await css(links.nth(1), ['background-color', 'color', 'font-weight']),
  ).toEqual({
    'background-color': 'rgba(0, 0, 0, 0)',
    color: INK_2,
    'font-weight': '500',
  })

  await expect(title(page)).toHaveText('Library')
  await expectBox(title(page), { x: 388, y: 84, width: 420, height: 34 })
  expect(
    await css(title(page), [
      'font-size',
      'font-weight',
      'line-height',
      'color',
    ]),
  ).toEqual({
    'font-size': '26px',
    'font-weight': '800',
    'line-height': '34px',
    color: INK,
  })
  const lead = page.locator('.pk-set-lead')
  await expect(lead).toHaveText(
    'Polka keeps every book in one folder on this computer.',
  )
  await expectBox(lead, { x: 388, y: 128, height: 19.56 })
  expect(await css(lead, ['font-size', 'color'])).toEqual({
    'font-size': '13.5px',
    color: INK_2,
  })

  const row = page.locator('.pk-set-folder-row')
  await expectBox(row, { x: 388, y: 164.56, width: 420, height: 54 })
  await expect(row).toContainText('Polka')
  await expect(row).toContainText('Pictures / Polka')
  const change = page.getByRole('button', { name: 'Change folder…' })
  await expectBox(change, { width: 114, height: 28, x: 388 + 420 - 114 })
  expect(await css(change, ['background-color', 'font-size'])).toEqual({
    'background-color': TINT,
    'font-size': '12.5px',
  })

  const facts = page.locator('.pk-set-fact')
  await expect(facts.locator('dt')).toHaveText([
    'Books',
    'Folder access',
    'Preview cache',
  ])
  await expectBox(facts.nth(0), { y: 232.56, height: 28 })
  await expectBox(facts.nth(1), { y: 262.56, height: 28 })
  await expectBox(facts.nth(2), { y: 292.56, height: 41.98 })
  await expect(facts.nth(0).locator('dd')).toHaveText('9')
  await expect(facts.nth(1).locator('dd')).toHaveText(
    'Fine: Allowed, to read and to write',
  )
  await expect(facts.nth(2).locator('dd')).toContainText('212 MB')
  await expect(facts.nth(2).locator('dd')).toContainText(
    'Built again by itself if it is cleared.',
  )
  await expectBox(facts.nth(1).locator('svg'), { width: 14, height: 14 })
  expect(await css(facts.nth(0).locator('dt'), ['font-size', 'color'])).toEqual(
    { 'font-size': '13px', color: INK_2 },
  )
  expect(
    await css(facts.nth(0).locator('.pk-set-value'), ['font-size', 'color']),
  ).toEqual({ 'font-size': '13px', color: INK })

  // painted once: the picked row's ground, the plain row's paper, the folder row's hairline
  const [picked, plain] = await pixelsAt(nav(page), [
    { x: 4, y: 17 },
    { x: 4, y: 36 + 17 },
  ])
  expect(picked?.slice(0, 3)).not.toEqual(PAPER)
  for (const c of picked?.slice(0, 3) ?? []) expect(c).toBeLessThan(236)
  expect(plain?.slice(0, 3)).toEqual(PAPER)
  const [ground] = await pixelsAt(change, [{ x: 3, y: 14 }])
  for (const c of ground?.slice(0, 3) ?? []) expect(c).toBeLessThan(236)
})

test('the bar: back at 16, then Settings 10 px on; Back takes the press; no Interface, no radio', async ({
  page,
}) => {
  await open(page, 'Library')
  await expectBox(bar(page), { x: 0, y: 0, width: 1440, height: 56 })
  const back = bar(page).getByRole('button', { name: 'Whole book' })
  await expectBox(back, { x: 16, y: 11.91, height: 32.19 })
  const word = page.locator('.pk-set-bar-title')
  await expect(word).toHaveText('Settings')
  const b = await box(back)
  await expectBox(word, { x: b.x + b.width + 10, y: 16.8, height: 22.39 })
  expect(
    await css(word, ['font-size', 'font-weight', 'letter-spacing', 'color']),
  ).toEqual({
    'font-size': '16px',
    'font-weight': '800',
    'letter-spacing': '-0.32px',
    color: INK,
  })
  expect(
    await css(bar(page), ['background-color', 'border-bottom-width']),
  ).toEqual({
    'background-color': 'rgba(0, 0, 0, 0)',
    'border-bottom-width': '0px',
  })
  await expect(page.getByText('Interface')).toHaveCount(0)
  await expect(page.locator('input[type=radio]')).toHaveCount(0)
  await back.click()
  await expect(page.locator('.pk-set-host')).toHaveAttribute(
    'data-shown',
    'book',
  )
})

test('ST09 From Start: Library with ‹ Books', async ({ page }) => {
  await open(page, 'From Start')
  await expect(title(page)).toHaveText('Library')
  const back = bar(page).getByRole('button', { name: 'Books' })
  await expectBox(back, { x: 16, y: 11.91 })
  await back.click()
  await expect(page.locator('.pk-set-host')).toHaveAttribute(
    'data-shown',
    'books',
  )
})

test('ST06 Site: three rows, the area 262 × 68', async ({ page }) => {
  await open(page, 'Site')
  await expect(title(page)).toHaveText('Site')
  await expect(nav(page).getByRole('link', { name: 'Site' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expectBox(page.locator('.pk-set-lead'), { y: 128, height: 39.13 })
  const rows = page.locator('.pk-set-row')
  await expect(rows).toHaveCount(3)
  await expectBox(rows.nth(0), { x: 388, y: 183.13, width: 420, height: 49.8 })
  await expectBox(rows.nth(1), { y: 242.92, height: 49.8 })
  await expectBox(rows.nth(2), { y: 302.72, height: 89.8 })
  await expect(page.getByRole('textbox', { name: 'Site title' })).toHaveValue(
    'Books by Nora Vale',
  )
  await expect(page.getByRole('textbox', { name: 'Author' })).toHaveValue(
    'Nora Vale',
  )
  const area = page.getByRole('textbox', { name: 'Intro' })
  await expect(area).toHaveValue(
    'Trips, a dog and the odd city, printed so they get looked at.',
  )
  await expectBox(area, { x: 546, y: 302.72, width: 262, height: 68 })
  expect(
    await css(area, ['font-size', 'line-height', 'padding', 'border-radius']),
  ).toEqual({
    'font-size': '12.5px',
    'line-height': '18.75px',
    padding: '5px 8px 6px',
    'border-radius': '8px',
  })
  const field = page.locator('.pk-set-row .pk-fld').first()
  await expectBox(field, { x: 546, y: 183.13, width: 262, height: 28 })
  const label = rows.nth(0).locator('.pk-label')
  expect(await css(label, ['font-size', 'color'])).toEqual({
    'font-size': '13px',
    color: INK_2,
  })
  await expect(rows.nth(0).locator('.pk-hint')).toHaveText(
    'In the browser’s tab and in link previews.',
  )
  await expectBox(rows.nth(0).locator('.pk-hint'), {
    y: 183.13 + 28 + 5,
    height: 16.8,
  })
})

test('a section picked swaps the column at once; focus stays on the list', async ({
  page,
}) => {
  await open(page, 'Library')
  const site = nav(page).getByRole('link', { name: 'Site' })
  await site.click()
  await expect(title(page)).toHaveText('Site')
  await expect(site).toBeFocused()
  await expect(site).toHaveAttribute('aria-current', 'page')
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Enter')
  await expect(title(page)).toHaveText('Print shops')
  await expect(page.locator('.pk-set-lead')).toHaveCount(0)
})

test('data-form from the box width: 1072, 1071, 980, 979, 720, 719 with Library', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1072, height: 768 })
  await open(page, 'Library')
  const cases = [
    [1072, 'full', 16],
    [1071, 'fluid', 16],
    [980, 'fluid', 16],
    [979, 'under', 16],
    [720, 'under', 16],
  ] as const
  for (const [w, form, x] of cases) {
    await page.setViewportSize({ width: w, height: 768 })
    await expect(set(page)).toHaveAttribute('data-form', form)
    await expectBox(set(page), { x })
    await expectBox(nav(page), { x: 4, y: 84 })
    await expectBox(title(page), { x: 204, y: 84 })
  }
  // 720 wide: the page is 16 px from each side
  await expectBox(set(page), { width: 720 - 32 })
  await page.setViewportSize({ width: 719, height: 768 })
  await expect(set(page)).toHaveAttribute('data-form', 'one')
  await expect(nav(page)).toHaveCount(0)
  const pick = page.getByRole('button', { name: /Section/ })
  await expectBox(pick, { x: 16, y: 84, width: 240, height: 28 })
  await expectBox(title(page), { x: 16, y: 128, width: 420 })
  await pick.click()
  await page.getByRole('option', { name: 'Site' }).click()
  await expect(title(page)).toHaveText('Site')
})

test('the page scrolls and the bar does not; 40 px under the last thing', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 300 })
  await open(page, 'Site')
  const scroller = page.locator('.pk-set-scroll')
  // the Intro row ends at 392.52 in the window; the scroll starts under the 56 px bar
  const height = await scroller.evaluate((el) => el.scrollHeight)
  expect(Math.abs(height - (302.72 + 89.8 + 40 - 56))).toBeLessThanOrEqual(1)
  await page.mouse.move(700, 200)
  await page.mouse.wheel(0, 400)
  await expect
    .poll(() => scroller.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0)
  await expectBox(bar(page), { y: 0, height: 56 })
  const top = await scroller.evaluate((el) => el.scrollTop)
  await expectBox(title(page), { y: 84 - top })
  await expectBox(nav(page), { y: 84 - top })
  expect(await css(scroller, ['overflow-y', 'overscroll-behavior-y'])).toEqual({
    'overflow-y': 'auto',
    'overscroll-behavior-y': 'contain',
  })
})
