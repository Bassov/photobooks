import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's Settings page, Library's states and Site's rules (redesign stage rd-settings, item T2): Designer
// spec `rd-settings` 4.2, 4.3, 4.5 and its T2 check line. Numbers are the Studio's board `52` (figs 1–3) in
// `shared/design/rd-settings/out/measure.json` placed on the page of `14b` / `14h`: the column at 388, its first
// read row at 232.56, its first field row at 183.13. Sizes ≤ 0.5 px, colours exact.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const INK_3 = 'rgb(142, 146, 139)'
const PAPER = [243, 244, 242]
const COL = 388
const CONTROL = COL + 158

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/site-settings?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.pk-set')).toBeVisible()
}

async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`${loc.toString()} has no box`)
  for (const [k, v] of Object.entries(want)) {
    const got = b[k as keyof typeof b]
    expect(
      Math.abs(got - v),
      `${loc.toString()} ${k} ${String(got)} ≈ ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
  }
}

const css = (loc: Locator, props: string[], pseudo?: string) =>
  loc.evaluate(
    (el, [ps, p]) =>
      Object.fromEntries(
        ps.map((x) => [x, getComputedStyle(el, p).getPropertyValue(x)]),
      ),
    [props, pseudo ?? null] as const,
  )

const facts = (page: Page) => page.locator('.pk-set-fact')
const value = (page: Page, i: number) =>
  facts(page).nth(i).locator('.pk-set-value').first()
const rows = (page: Page) => page.locator('.pk-set-row')
const field = (page: Page, name: string) => page.getByRole('textbox', { name })
const count = (page: Page) => page.locator('.pk-set-count')
const pick = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Settings' }).getByRole('link', { name })

test('ST02 Library, Chrome asks again: Not counted, the triangle, Allow access under it; allowing counts at once', async ({
  page,
}) => {
  await open(page, 'Library, Chrome asks again')
  await expectBox(facts(page).nth(0), { x: COL, y: 232.56, height: 28 })
  await expectBox(facts(page).nth(1), { y: 262.56, height: 53.19 })
  await expectBox(facts(page).nth(2), { y: 317.75, height: 41.98 })
  await expect(value(page, 0)).toHaveText('Not counted')
  await expect
    .poll(() => css(value(page, 0), ['color', 'font-size']))
    .toEqual({
      color: INK_2,
      'font-size': '13px',
    })
  await expect(value(page, 1)).toHaveText(
    'To look at: Chrome asks again after a restart',
  )
  await expect
    .poll(() => css(value(page, 1), ['color']))
    .toEqual({ color: INK })
  await expectBox(value(page, 1).locator('svg'), {
    x: CONTROL,
    y: 262.56 + 7.09,
    width: 14,
    height: 14,
  })
  const allow = page.getByRole('button', { name: 'Allow access' })
  await expectBox(allow, { x: CONTROL, y: 287.75, width: 103, height: 28 })
  // painted once: the command's grey ground
  const [ground] = await pixelsAt(allow, [{ x: 3, y: 14 }])
  expect(ground?.slice(0, 3)).not.toEqual(PAPER)
  for (const c of ground?.slice(0, 3) ?? []) expect(c).toBeLessThan(236)

  await allow.click()
  await expect(value(page, 0)).toHaveText('9')
  await expect
    .poll(() => css(value(page, 0), ['color']))
    .toEqual({ color: INK })
  await expect(value(page, 1)).toHaveText('Fine: Allowed, to read and to write')
  await expect(allow).toHaveCount(0)
  await expectBox(facts(page).nth(1), { y: 262.56, height: 28 })
})

test('ST03 Library, folder not found: the triangle, the line under it, Change folder… stays', async ({
  page,
}) => {
  await open(page, 'Library, folder not found')
  await expect(value(page, 0)).toHaveText('Not counted')
  await expect(value(page, 1)).toHaveText('To look at: The folder is not found')
  const line = facts(page).nth(1).locator('.pk-set-fact-line')
  await expect(line).toHaveText(
    'A drive may be disconnected. Connect it, or use another folder.',
  )
  // the line takes two lines in 262 (the Studio drew these words nowhere): 5 + 18.2 + 2 + 2 × 16.8
  await expectBox(facts(page).nth(1), { y: 262.56, height: 58.78 })
  await expectBox(line, { x: CONTROL, y: 262.56 + 25.18, height: 33.6 })
  await expect
    .poll(() => css(line, ['color', 'font-size']))
    .toEqual({
      color: INK_2,
      'font-size': '12px',
    })
  await expectBox(facts(page).nth(2), { y: 323.34 })
  await expect(
    page.getByRole('button', { name: 'Change folder…' }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Allow access' })).toHaveCount(
    0,
  )
})

test('ST04 Library, being read: two skeleton lines, then the values', async ({
  page,
}) => {
  await page.clock.install()
  await page.clock.pauseAt(Date.now() + 60_000)
  await open(page, 'Library, being read')
  const skel = page.locator('.pk-set-fact .pk-skel')
  await expect(skel).toHaveCount(2)
  await expectBox(skel.nth(0), { x: CONTROL, width: 28, height: 9 })
  await expectBox(skel.nth(1), { x: CONTROL, width: 52, height: 9 })
  await expectBox(facts(page).nth(0), { y: 232.56, height: 28 })
  await expect(facts(page).nth(0).locator('dd')).toHaveText('Being read')
  // painted once: the skeleton's ground on the paper
  const [ground] = await pixelsAt(skel.nth(1), [{ x: 26, y: 4 }])
  expect(ground?.slice(0, 3)).not.toEqual(PAPER)

  await page.clock.runFor(2900)
  await expect(skel).toHaveCount(2)
  await page.clock.runFor(200)
  await expect(skel).toHaveCount(0)
  await expect(value(page, 0)).toHaveText('9')
  await expect(value(page, 0)).toHaveAttribute('data-arrived', 'true')
  await expect(facts(page).nth(2).locator('.pk-set-value')).toHaveText('212 MB')
})

test('ST07 Site, no values: three placeholders, what the site says instead; Intro follows Author as it is kept', async ({
  page,
}) => {
  await open(page, 'Site, no values')
  await expectBox(rows(page).nth(0), { x: COL, y: 183.13, height: 49.8 })
  await expectBox(rows(page).nth(1), { y: 242.92, height: 49.8 })
  await expectBox(rows(page).nth(2), { y: 302.72, height: 89.8 })
  const title = field(page, 'Site title')
  const author = field(page, 'Author')
  const intro = field(page, 'Intro')
  for (const f of [title, author, intro]) await expect(f).toHaveValue('')
  await expect(title).toHaveAttribute('placeholder', 'Polka')
  await expect(author).toHaveAttribute('placeholder', 'Your name')
  await expect(intro).toHaveAttribute(
    'placeholder',
    'A line or two about your books',
  )
  await expect
    .poll(() => css(title, ['color'], '::placeholder'))
    .toEqual({
      color: INK_3,
    })
  await expect(count(page)).toHaveText('0 / 160')
  await expectBox(count(page), {
    x: CONTROL + 262 - 43,
    y: 302.72 + 73,
    height: 16.8,
  })
  await expect
    .poll(() => css(count(page), ['color', 'font-weight']))
    .toEqual({
      color: INK_2,
      'font-weight': '400',
    })
  // the count is part of the Intro's description
  await expect(intro).toHaveAccessibleDescription(
    'The first lines of your home page. 0 / 160',
  )

  await author.fill('Ada Lee')
  await expect(intro).toHaveAttribute(
    'placeholder',
    'A line or two about your books',
  )
  await author.press('Tab')
  await expect(intro).toHaveAttribute('placeholder', 'Books by Ada Lee.')
})

test('ST08 Site, near the end: the Intro in hand at 151, the count ink 600; 160 stops typing', async ({
  page,
}) => {
  await open(page, 'Site, near the end')
  const intro = field(page, 'Intro')
  await expect(intro).toBeFocused()
  await expectBox(intro, { x: CONTROL, y: 302.72, width: 262, height: 86 })
  await expectBox(rows(page).nth(2), { height: 107.8 })
  await expect(count(page)).toHaveText('151 / 160')
  await expectBox(count(page), { x: CONTROL + 262 - 60, y: 302.72 + 91 })
  await expect
    .poll(() => css(count(page), ['color', 'font-weight']))
    .toEqual({
      color: INK,
      'font-weight': '600',
    })
  await expect
    .poll(() => css(intro, ['background-color', 'box-shadow']))
    .toEqual({
      'background-color': 'rgb(250, 251, 248)',
      'box-shadow': `${INK} 0px 0px 0px 1.5px inset`,
    })

  // the caret stands after the last word
  await page.keyboard.type('abcdefghijkl')
  await expect(count(page)).toHaveText('160 / 160')
  expect((await intro.inputValue()).length).toBe(160)
  expect(await intro.inputValue()).toMatch(/movabcdefghi$/)
})

test('the count turns ink 600 at 150 and says what is left once; a pasted line break is a space', async ({
  page,
}) => {
  await open(page, 'Site')
  const intro = field(page, 'Intro')
  await intro.fill('x'.repeat(149))
  await expect(count(page)).toHaveText('149 / 160')
  await expect
    .poll(() => css(count(page), ['color', 'font-weight']))
    .toEqual({
      color: INK_2,
      'font-weight': '400',
    })
  const left = page.locator('.pk-set-rows [role=status]')
  await expect(left).toHaveText('')
  await page.keyboard.press('End')
  await page.keyboard.type('y')
  await expect(count(page)).toHaveText('150 / 160')
  await expect
    .poll(() => css(count(page), ['color', 'font-weight']))
    .toEqual({
      color: INK,
      'font-weight': '600',
    })
  await expect(left).toHaveText('10 characters left')

  await intro.fill('')
  await page.keyboard.insertText('One line\nand another\r\nand a third')
  await expect(intro).toHaveValue('One line and another and a third')
  // Shift+Enter is a line break typed: a space too
  await page.keyboard.press('Shift+Enter')
  await expect(intro).toHaveValue('One line and another and a third ')
})

test('No Save: kept on leave and on Enter, Esc puts back what was kept and keeps focus', async ({
  page,
}) => {
  await open(page, 'Site')
  const title = field(page, 'Site title')
  await title.fill('Nora’s books')
  await title.press('Tab')
  await expect(field(page, 'Author')).toBeFocused()
  await pick(page, 'Library').click()
  await pick(page, 'Site').click()
  await expect(title).toHaveValue('Nora’s books')

  await title.fill('A third title')
  await title.press('Enter')
  await title.fill('Not this one')
  await title.press('Escape')
  await expect(title).toHaveValue('A third title')
  await expect(title).toBeFocused()

  const intro = field(page, 'Intro')
  await intro.fill('A new intro')
  await intro.press('Enter')
  await expect(intro).toHaveValue('A new intro')
  await intro.fill('Gone')
  await intro.press('Escape')
  await expect(intro).toHaveValue('A new intro')
  await expect(intro).toBeFocused()
})

test('a folder place too long for its row is cut with an ellipsis, the whole text in a tooltip; a whole one is not', async ({
  page,
}) => {
  await open(page, 'Library')
  const name = page.locator('.pk-set-folder-word')
  const place = page.locator('.pk-set-folder-place')
  await expect(place).not.toHaveAttribute('tabindex')
  await expect(name).not.toHaveAttribute('tabindex')
  // one column at 16 (spec 4.1 `one`): the place has 220 − 32 − 114 − 12 = 62 px
  await page.setViewportSize({ width: 220, height: 600 })
  await expect(place).toHaveAttribute('tabindex', '0')
  await expect(name).not.toHaveAttribute('tabindex')
  expect(
    await place.evaluate((el) => [
      el.scrollWidth > el.clientWidth,
      getComputedStyle(el).textOverflow,
    ]),
  ).toEqual([true, 'ellipsis'])
  await page.mouse.move(0, 0)
  await place.hover()
  await expect(page.getByRole('tooltip')).toHaveText('Pictures / Polka')
})
