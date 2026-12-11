import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's review of missing files (redesign stage rd-book, item B14): Designer spec `rd-book` 3
// (`MissingReview`, `MissRow`: 344 wide, 10 px above the link, left edges together; title 13.5 / 600; help 12.5
// `--ink-2`; row 26 tall, name Geist Mono 11.5, `pages 1–2` 11.5 `--ink-2` at the right, cross 22 × 22 6 px after
// it; found: tick 12 px + `Found in …` 11.5 / 500 ink, no cross, padding-right 8; foot: command 28 tall, link at
// the right end), 6 (B14) and the hand-off 4.8; Studio `02h` (measured: the popover 344 × 190.14 at 228, 627) and
// `33` row 2 (Looking, found). Scenarios MF02–MF05 on `#/full/missing-files`, and the live review from MF01.
// Real pointer and keys; sizes ≤ 0.5 px, colours exact.

const NEXT = '/uikit/next/'
const SLUG = 'missing-files'
const MF01 = 'Book opens, two files gone'
const MF02 = 'Review'
const MF03 = 'Looking in another folder'
const MF04 = 'One found'
const MF05 = 'Relinked'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const SURFACE = [250, 251, 248] as const
const TITLE = '2 photos are not in Thailand 2026'
const HELP =
  'The files were moved, renamed or deleted. Their frames print empty until the photos are back.'
const FOUND_HELP =
  'Found by name, size and date. Relink puts the photo back in its frame and reads it from Thailand selects from now on.'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
}

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const review = (page: Page) =>
  page.getByRole('dialog', { name: 'Missing files' })
const pop = (page: Page) => page.locator('.pk-missrev')
const rows = (page: Page) => pop(page).locator('.pk-missrow')
const link = (page: Page, n: number) =>
  page.getByRole('button', { name: `${String(n)} missing`, exact: true })
const cross = (page: Page, file: string) =>
  review(page).getByRole('button', { name: `Remove ${file} from the book` })
const missingSlots = (page: Page) =>
  page
    .getByRole('region', { name: 'Whole book' })
    .locator('.pk-slot[data-kind="missing"]')

/** The two rows' files, in the book's order (rd-frame's `SAMPLE_MISSING`). */
async function files(page: Page) {
  return rows(page).locator('.pk-leftout-file').allTextContents()
}

test('MF02: the review on the tray link, as 02h: box, title, help, rows, foot, painted', async ({
  page,
}) => {
  await open(page, MF02)
  await expect(review(page)).toBeVisible()
  // no opening toast while the review stands
  await expect(page.getByRole('alert')).toHaveCount(0)
  const p = await box(pop(page))
  const l = await box(link(page, 2))
  near(p.width, 344, 'width')
  near(p.height, 190.14, 'height')
  near(p.x, 222, 'x')
  near(p.y, 627, 'y')
  near(l.y - (p.y + p.height), 10, 'gap above the link')
  near(p.x, l.x, 'left edges together')
  expect(await css(pop(page), 'padding')).toBe('14px 8px 8px')
  expect(await css(pop(page), 'border-radius')).toBe('12px')

  const title = pop(page).locator('.pk-leftout-title')
  const help = pop(page).locator('.pk-leftout-help')
  await expect(title).toHaveText(TITLE)
  await expect(help).toHaveText(HELP)
  const t = await box(title)
  near(t.x - p.x, 8, 'title x')
  near(t.y - p.y, 14, 'title y')
  near(t.height, 18.89, 'title height')
  expect(await css(title, 'font-size')).toBe('13.5px')
  expect(await css(title, 'font-weight')).toBe('600')
  const h = await box(help)
  near(h.y - p.y, 36.89, 'help y')
  near(h.height, 36.25, 'help height')
  expect(await css(help, 'font-size')).toBe('12.5px')
  expect(await css(help, 'color')).toBe(INK_2)

  // a row a file: 26 tall from +79.14, the name in Geist Mono 11.5, the pages at the right, the cross 6 px after
  await expect(rows(page)).toHaveCount(2)
  const names = await files(page)
  expect(names).toHaveLength(2)
  const wheres = ['pages 7–8', 'pages 13–14']
  for (let i = 0; i < 2; i++) {
    const row = rows(page).nth(i)
    const r = await box(row)
    near(r.y - p.y, 79.14 + 26 * i, `row ${String(i)} y`)
    near(r.x - p.x, 8, `row ${String(i)} x`)
    near(r.width, 328, `row ${String(i)} width`)
    near(r.height, 26, `row ${String(i)} height`)
    const name = row.locator('.pk-leftout-file')
    expect(await css(name, 'font-family')).toMatch(/^"Geist Mono"/)
    expect(await css(row, 'font-size')).toBe('11.5px')
    const where = row.locator('.pk-missrow-where')
    await expect(where).toHaveText(wheres[i] ?? '')
    expect(await css(where, 'font-size')).toBe('11.5px')
    expect(await css(where, 'color')).toBe(INK_2)
    const x = cross(page, names[i] ?? '')
    const w = await box(where)
    const c = await box(x)
    near(c.width, 22, 'cross width')
    near(c.height, 22, 'cross height')
    near(c.x - (w.x + w.width), 6, 'cross 6 px after the pages')
    near(r.x + r.width - (c.x + c.width), 2, 'cross at the row end')
  }

  // the foot: the 28 px command at the left, the link at the right end (02h: 163 × 28 at +16, +150.14)
  const cmd = review(page).getByRole('button', {
    name: 'Look in another folder…',
  })
  const again = review(page).getByRole('link', {
    name: 'Check the folder again',
  })
  const b = await box(cmd)
  near(b.height, 28, 'command height')
  near(b.width, 163, 'command width')
  near(b.x - p.x, 16, 'command x')
  near(b.y - p.y, 150.14, 'command y')
  const a = await box(again)
  near(a.x + a.width, p.x + p.width - 16, 'link at the right end')

  // paint: the popover's ground over the book, the title's ink in front
  const [ground = []] = await pixelsAt(pop(page), [{ x: 3, y: 100 }])
  for (let k = 0; k < 3; k++)
    expect(
      Math.abs((ground[k] ?? -99) - (SURFACE[k] ?? 0)),
      `ground ${String(ground)}`,
    ).toBeLessThanOrEqual(3)
  const top = await page.evaluate(
    ([x, y]) =>
      document.elementFromPoint(x, y)?.closest('.pk-missrev') !== null,
    [p.x + 20, p.y + 20] as const,
  )
  expect(top, 'the review is on top').toBe(true)
})

test('MF03: Looking: the progress row with Stop stands where the foot was; Stop ends it', async ({
  page,
}) => {
  await open(page, MF03)
  const foot = pop(page).locator('.pk-missrev-foot')
  const prog = foot.locator('.pk-prog')
  await expect(prog).toHaveAttribute('data-state', 'wait')
  await expect(prog.locator('.pk-prog-h > span[id]')).toHaveText(
    'Looking through Thailand selects…',
  )
  const bar = review(page).getByRole('progressbar', {
    name: 'Looking through Thailand selects…',
  })
  await expect(bar).toBeVisible()
  expect(await bar.getAttribute('aria-valuenow')).toBeNull()
  // as 33 2.2: the foot 52.5 tall, the row 312 × 37.5 at +8, +11 (the hairline and 10), Stop at its right end in 11.5
  const f = await box(foot)
  const r = await box(prog)
  near(f.height, 52.5, 'foot height')
  near(r.x - f.x, 8, 'row x')
  near(r.y - f.y, 11, 'row y')
  near(r.width, 312, 'row width')
  near(r.height, 37.5, 'row height')
  const stop = review(page).getByRole('link', { name: 'Stop' })
  const s = await box(stop)
  near(s.x + s.width, r.x + r.width - 8, 'Stop at the right end')
  expect(await css(stop, 'font-size')).toBe('11.5px')
  await expect(rows(page)).toHaveCount(2)
  await expect(pop(page).locator('.pk-leftout-title')).toHaveText(TITLE)
  // no command meanwhile; Stop has the focus; Stop: back to rest, the command takes focus, nothing found
  await expect(
    review(page).getByRole('button', { name: /Look in/ }),
  ).toHaveCount(0)
  await expect(stop).toBeFocused()
  await stop.click()
  const cmd = review(page).getByRole('button', {
    name: 'Look in another folder…',
  })
  await expect(cmd).toBeFocused()
  await expect(pop(page).locator('[data-found]')).toHaveCount(0)
})

test('MF04: one found: tick and Found in, no cross; the title counts; Relink 1 photo', async ({
  page,
}) => {
  await open(page, MF04)
  await expect(pop(page).locator('.pk-leftout-title')).toHaveText(
    '1 of 2 photos found',
  )
  await expect(pop(page).locator('.pk-leftout-help')).toHaveText(FOUND_HELP)
  const found = rows(page).nth(0)
  await expect(found).toHaveAttribute('data-found', '')
  const where = found.locator('.pk-missrow-where')
  await expect(where).toHaveText('Found in Thailand selects')
  expect(await css(where, 'font-weight')).toBe('500')
  expect(await css(where, 'color')).toBe(INK)
  expect(await css(where, 'font-size')).toBe('11.5px')
  const tick = where.locator('svg')
  const t = await box(tick)
  near(t.width, 12, 'tick width')
  near(t.height, 12, 'tick height')
  expect(await css(found, 'padding-right')).toBe('8px')
  await expect(found.getByRole('button')).toHaveCount(0)
  const r = await box(found)
  const w = await box(where)
  near(r.x + r.width - 8, w.x + w.width, 'found words 8 px from the row end')
  // the other row keeps its cross
  await expect(rows(page).nth(1).getByRole('button')).toHaveCount(1)
  const relink = review(page).getByRole('button', { name: 'Relink 1 photo' })
  await expect(relink).toBeFocused()
  const b = await box(relink)
  near(b.height, 28, 'Relink height')
  near(b.width, 106, 'Relink width')
  const p = await box(pop(page))
  const other = review(page).getByRole('link', {
    name: 'Look in another folder…',
  })
  const o = await box(other)
  near(o.x + o.width, p.x + p.width - 16, 'link at the right end')
})

test('MF05: relinked: the plain toast, one row left, the link counts one, one missing frame', async ({
  page,
}) => {
  await open(page, MF05)
  await expect(
    page.getByRole('status').filter({ hasText: '1 photo relinked' }),
  ).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(rows(page)).toHaveCount(1)
  await expect(rows(page).locator('.pk-missrow-where')).toHaveText(
    'pages 13–14',
  )
  await expect(pop(page).locator('.pk-leftout-title')).toHaveText(
    '1 photo is not in Thailand 2026',
  )
  await expect(link(page, 1)).toBeVisible()
  await expect(missingSlots(page)).toHaveCount(1)
  // still 10 px above its link
  const p = await box(pop(page))
  const l = await box(link(page, 1))
  near(l.y - (p.y + p.height), 10, 'gap above the link')
  near(p.x, l.x, 'left edges together')
})

test('the review opens from the toast and from the link; focus order and return; look, relink, remove', async ({
  page,
}) => {
  await open(page, MF01)
  // from the toast: Review closes it and opens the review above the tray's link, focus on the command
  await page
    .getByRole('alert')
    .getByRole('button', { name: 'Review', exact: true })
    .click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(review(page)).toBeVisible()
  const cmd = review(page).getByRole('button', {
    name: 'Look in another folder…',
  })
  await expect(cmd).toBeFocused()
  const names = await files(page)
  // Tab: the link, then round to the crosses in order, back to the command
  await page.keyboard.press('Tab')
  await expect(
    review(page).getByRole('link', { name: 'Check the folder again' }),
  ).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(cross(page, names[0] ?? '')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(cross(page, names[1] ?? '')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(cmd).toBeFocused()
  // Esc closes it; focus goes back to the link
  await page.keyboard.press('Escape')
  await expect(review(page)).toHaveCount(0)
  await expect(link(page, 2)).toBeFocused()
  await expect(link(page, 2)).toHaveAttribute('aria-expanded', 'false')

  // from the link: a click opens it again
  await link(page, 2).click()
  await expect(review(page)).toBeVisible()
  await expect(link(page, 2)).toHaveAttribute('aria-expanded', 'true')
  // Look in another folder…: Looking, then the first file found, Relink focused
  await cmd.click()
  await expect(review(page).getByRole('link', { name: 'Stop' })).toBeFocused()
  const relink = review(page).getByRole('button', { name: 'Relink 1 photo' })
  await expect(relink).toBeFocused({ timeout: 5000 })
  await expect(rows(page).nth(0)).toHaveAttribute('data-found', '')
  // Relink: the plain toast, one row left, its frame filled again
  await relink.click()
  await expect(
    page.getByRole('status').filter({ hasText: '1 photo relinked' }),
  ).toBeVisible()
  await expect(rows(page)).toHaveCount(1)
  await expect(missingSlots(page)).toHaveCount(1)
  await expect(link(page, 1)).toBeVisible()
  await expect(cmd).toBeFocused()

  // the last row's cross: B15's question; Cancel changes nothing
  await cross(page, names[1] ?? '').click()
  const ask = page.getByRole('alertdialog')
  await expect(ask).toContainText('Remove this photo from the book?')
  await expect(ask).toContainText('It is in a frame on pages 13–14.')
  await ask.getByRole('button', { name: 'Cancel' }).click()
  await expect(ask).toHaveCount(0)
  await expect(rows(page)).toHaveCount(1)
  await expect(review(page)).toBeVisible()
  // confirmed: the photo leaves the book, its frame empties, the link and its review leave the tray
  await cross(page, names[1] ?? '').click()
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Remove photo' })
    .click()
  await expect(review(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: /missing$/ })).toHaveCount(0)
  await expect(missingSlots(page)).toHaveCount(0)
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: '1 photo removed from the book' }),
  ).toBeVisible()
})

test('Check the folder again reads the book folder and finds nothing', async ({
  page,
}) => {
  await open(page, MF02)
  await review(page)
    .getByRole('link', { name: 'Check the folder again' })
    .click()
  await expect(pop(page).locator('.pk-prog-h > span[id]')).toHaveText(
    'Looking through Thailand 2026…',
  )
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: 'The files are still not in Thailand 2026' }),
  ).toBeVisible({ timeout: 5000 })
  await expect(rows(page)).toHaveCount(2)
  await expect(pop(page).locator('[data-found]')).toHaveCount(0)
})
