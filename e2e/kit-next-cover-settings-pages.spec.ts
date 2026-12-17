import type { Locator, Page } from '@playwright/test'
import { pixelsAt, topAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'
import { photoOf } from '../uikit/src/sample/photos'

// Book settings' pages and page numbers (redesign stage rd-cover, item C13): spec rd-cover 4.6 (the endpaper cells
// leave and return in 240 ms), 4.7 (Pages 20 to 120 in twos, the three toast forms with Undo), 6 (C13), scenarios
// BS05–BS07; hand-off rd-cover 4.6, 4.7; Studio `36` figures 2–4 (kit.css .k-step button.is-off, .k-r.is-offrow,
// .k-sw.is-off, .k-pop .k-msg). The popover at (276, 51): the Pages stepper at (404, 244), `Start at` at (404, 429).

const NEXT = '/uikit/'
/** The popover hangs from the size button, right of the title: `Thailand, summer 2026` moves it this far right of the
 *  Studio's x pins below (rd-demo-book 4). */
const DX = 14.859375
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const INK_3 = 'rgb(142, 146, 139)'
const SIGN_OFF = 'rgba(18, 19, 17, 0.22)'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/book-settings?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const pop = (page: Page) => page.locator('.pk-bs')
const pages = (page: Page) => pop(page).getByRole('textbox', { name: 'Pages' })
const fewer = (page: Page) => pop(page).getByRole('button', { name: 'Fewer' })
const more = (page: Page) => pop(page).getByRole('button', { name: 'More' })
const endpapers = (page: Page) =>
  pop(page).getByRole('switch', { name: 'Endpapers' })
const show = (page: Page) => pop(page).getByRole('switch', { name: 'Show' })
/** A switch's row, as the pointer presses it (its input is visually hidden). */
const switchRow = (page: Page, name: string) =>
  pop(page).locator('.pk-switch', { hasText: new RegExp(`^${name}$`) })
/** Esc with the focus in the popover: it closes (C11). */
async function closePop(page: Page) {
  await page.keyboard.press('Escape')
  await expect(pop(page)).toHaveCount(0)
}
/** The size button opens it again. */
async function openPop(page: Page) {
  await page.locator('.pk-topbar .pk-size').click()
  await settled(pop(page))
}
/** The toast's Undo by the pointer: the popover's outside press closes it first (React Aria), then the press. */
async function undo(page: Page) {
  if (await pop(page).isVisible()) await closePop(page)
  await toast(page).getByRole('button', { name: 'Undo' }).click()
}
const startAt = (page: Page) =>
  pop(page).getByRole('textbox', { name: 'Start at' })
const topPages = (page: Page) =>
  page.locator('.pk-topbar .pk-size .pk-size-parts > span').nth(1)
const book = (page: Page) => page.getByRole('region', { name: 'Whole book' })
const cells = (page: Page) => book(page).getByRole('listitem')
const spreads = (page: Page) =>
  book(page).getByRole('listitem', { name: /^Pages / })
const endCells = (page: Page) =>
  book(page).getByRole('listitem', { name: 'Endpaper', exact: true })
const toast = (page: Page) => page.locator('.pk-toast')

async function box(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const near = (got: number, want: number, what: string) => {
  expect
    .soft(
      Math.abs(got - want),
      `${what} = ${String(got)}, want ${String(want)}`,
    )
    .toBeLessThanOrEqual(0.5)
}

async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
  what: string,
) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want)) {
    near(b[k as keyof typeof b], k === 'x' ? v + DX : v, `${what} ${k}`)
  }
}

/** A faded-in layer's settled state (the popover fades over --t-state). */
async function settled(loc: Locator) {
  await expect(loc).toBeVisible()
  await expect(loc).not.toHaveAttribute('data-entering')
  await expect.poll(() => css(loc, 'opacity')).toBe('1')
}

async function typeInto(field: Locator, text: string) {
  await field.click()
  await field.press('ControlOrMeta+a')
  await field.pressSequentially(text)
  await field.press('Enter')
}

/** The running animations' durations on the whole book's cells and their leaving copies. */
const cellMotion = (page: Page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => {
        const t = (a.effect as KeyframeEffect | null)?.target
        return t instanceof Element && t.classList.contains('pk-fp-cell')
      })
      .map((a) => Number(a.effect?.getTiming().duration)),
  )

test('C13: the stepper’s ends: at 120 the plus is off, at 20 the minus, the sign at ink 22 %', async ({
  page,
}) => {
  await open(page, '120 pages, endpapers off')
  await settled(pop(page))
  await expect(pages(page)).toHaveValue('120')
  await expect(topPages(page)).toHaveText('120 pages')
  await expect(spreads(page)).toHaveCount(60)
  await expect(more(page)).toHaveAttribute('data-disabled', 'true')
  expect(await css(more(page), 'color')).toBe(SIGN_OFF)
  await expect(fewer(page)).not.toHaveAttribute('data-disabled', 'true')
  expect(await css(fewer(page), 'color')).not.toBe(SIGN_OFF)
  // the stepper with three digits (spec 3: 74 wide), its hint 8 px after it
  await expectBox(
    pop(page).locator('.pk-step'),
    { x: 404, y: 244, height: 28 },
    'stepper',
  )

  // a press on the off plus changes nothing
  await more(page).click({ force: true })
  await expect(pages(page)).toHaveValue('120')

  // down to 20 by typing: the minus off, the plus back
  await typeInto(pages(page), '20')
  await expect(pages(page)).toHaveValue('20')
  await expect(topPages(page)).toHaveText('20 pages')
  await expect(spreads(page)).toHaveCount(10)
  await expect(fewer(page)).toHaveAttribute('data-disabled', 'true')
  expect(await css(fewer(page), 'color')).toBe(SIGN_OFF)
  await expect(more(page)).not.toHaveAttribute('data-disabled', 'true')
  await expect(pop(page)).toBeVisible()
})

test('C13: more pages add empty spreads at the end; fewer take the last ones with the three toast forms and Undo', async ({
  page,
}) => {
  await open(page, 'Book settings')
  await settled(pop(page))
  await expect(spreads(page)).toHaveCount(55)

  // More: an empty spread at the end, no toast; the popover stands at once and the plus keeps the focus
  await more(page).click()
  await expect(pages(page)).toHaveValue('112')
  await expect(topPages(page)).toHaveText('112 pages')
  await expect(spreads(page)).toHaveCount(56)
  await expect(spreads(page).last()).toHaveAccessibleName(
    'Pages 111–112, 2 empty',
  )
  await expect(toast(page)).toHaveCount(0)
  await expect(pop(page)).toBeVisible()
  await expect(pop(page)).not.toHaveAttribute('data-entering')
  // the stepper's buttons take no focus (React Aria gives it to the field), so the field has it again
  await expect(pages(page)).toBeFocused()

  // a spread with no photos taken: `1 spread removed.`; from the keyboard too (↓ in the field)
  await page.keyboard.press('ArrowDown')
  await expect(pages(page)).toHaveValue('110')
  await expect(toast(page)).toHaveText(/^1 spread removed\.\s*Undo$/)
  await expect(pages(page)).toBeFocused()

  // three spreads, two with a photo (the colophon, 87, 86): `3 spreads removed. Their 2 photos are back in the tray.`
  await typeInto(pages(page), '104')
  await expect(spreads(page)).toHaveCount(52)
  await expect(topPages(page)).toHaveText('104 pages')
  await expect(toast(page)).toHaveText(
    /^3 spreads removed\. Their 2 photos are back in the tray\.\s*Undo$/,
  )

  // Undo: the three spreads back with their photos, 110 pages
  await undo(page)
  await expect(spreads(page)).toHaveCount(55)
  await expect(topPages(page)).toHaveText('110 pages')
  await expect(spreads(page).last()).toHaveAccessibleName('Pages 109–110')
  await expect(
    spreads(page).nth(53).locator('.pk-fp-paper img'),
  ).not.toHaveCount(0)

  // the colophon (no photo), then one spread with a photo: `1 spread removed. Its photo is back in the tray.`
  await page.locator('.pk-topbar .pk-size').click()
  await settled(pop(page))
  await expect(pages(page)).toHaveValue('110')
  await fewer(page).click()
  await expect(toast(page)).toHaveText(/^1 spread removed\.\s*Undo$/)
  await fewer(page).click()
  await expect(toast(page)).toHaveText(
    /^1 spread removed\. Its photo is back in the tray\.\s*Undo$/,
  )

  // two empty spreads: `2 spreads removed.`
  await more(page).click()
  await more(page).click()
  await expect(pages(page)).toHaveValue('110')
  await typeInto(pages(page), '106')
  await expect(toast(page)).toHaveText(/^2 spreads removed\.\s*Undo$/)
  // the toast's look (rd-foundation-1 F6): ink ground, its Undo
  expect(await css(toast(page), 'background-color')).toBe(INK)
})

test('BS06: pages taken away: the toast stands; Undo puts the spreads back', async ({
  page,
}) => {
  await open(page, 'Pages taken away')
  await settled(pop(page))
  await expect(pages(page)).toHaveValue('106')
  await expect(spreads(page)).toHaveCount(53)
  await expect(toast(page)).toHaveText(
    /^2 spreads removed\. Their photo is back in the tray\.\s*Undo$/,
  )
  await undo(page)
  await expect(spreads(page)).toHaveCount(55)
  await expect(topPages(page)).toHaveText('110 pages')
  await expect(toast(page)).toHaveCount(0)
})

test('BS05, C13: endpapers off: the two cells leave in 240 ms and come back with their photo', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await open(page, '120 pages, endpapers off')
  await settled(pop(page))
  await expect(endpapers(page)).not.toBeChecked()
  await expect(endCells(page)).toHaveCount(0)
  // the cover then pages 1–2 in the first row
  await expect(cells(page).nth(1)).toHaveAccessibleName(/^Pages 1–2/)

  // on: both cells come back (fading in, the others opening up, 240 ms), each with the photo
  await switchRow(page, 'Endpapers').click()
  expect(await cellMotion(page)).toContain(240)
  await expect(endCells(page)).toHaveCount(2)
  await expect(cells(page).nth(1)).toHaveAccessibleName('Endpaper')
  for (const c of await endCells(page).all())
    await expect(c.locator('.pk-fp-paper img')).toHaveCount(1)
  await expect.poll(() => cellMotion(page)).toEqual([])
  // paint, with the popover away (it stands over the first row): the front endpaper shows the photo, not the tint
  await closePop(page)
  const front = endCells(page).first().locator('.pk-fp-paper')
  await expect
    .poll(() =>
      front
        .locator('img')
        .evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0),
    )
    .toBe(true)
  const fb = await box(front)
  const tint = await front
    .locator('.pk-fp-endpaper')
    .evaluate((el) => getComputedStyle(el).getPropertyValue('--pk-fp-tint'))
  expect(tint).not.toBe('')
  const px = await pixelsAt(
    front,
    [0.1, 0.3, 0.45, 0.7, 0.9].map((f) => ({
      x: fb.width * f,
      y: fb.height * 0.5,
    })),
  )
  // the photo, not the tint: every probe is 88's picture (its e2e stand-in's dominant colour, half way down)
  const [dr = 0, dg = 0, db = 0] = [1, 3, 5].map((i) =>
    parseInt(photoOf('88').dominant.slice(i, i + 2), 16),
  )
  expect(
    px.every((p) =>
      [dr, dg, db].every((v, i) => Math.abs((p[i] ?? 0) - v) <= 6),
    ),
    `endpaper photo pixels ${JSON.stringify(px)} vs tint ${tint}`,
  ).toBe(true)

  // off: they leave in 240 ms (a copy fades where each stood) while the others close up
  await openPop(page)
  await switchRow(page, 'Endpapers').click()
  const motion = await cellMotion(page)
  expect(motion.length).toBeGreaterThan(0)
  expect(motion.every((d) => d === 240)).toBe(true)
  await expect(endCells(page)).toHaveCount(0)
  await expect.poll(() => cellMotion(page)).toEqual([])
  await expect(page.locator('.pk-fp-cell[data-leaving]')).toHaveCount(0)
  // paint: the front endpaper's place now shows pages 1–2
  await closePop(page)
  const first = cells(page).nth(1)
  await expect(first).toHaveAccessibleName(/^Pages 1–2/)
  const fp = await box(first.locator('.pk-fp-paper'))
  near(fp.x, fb.x, 'pages 1–2 in the endpaper’s place x')
  near(fp.y, fb.y, 'pages 1–2 in the endpaper’s place y')
  const hit = await page.evaluate(
    ({ x, y }) =>
      document
        .elementFromPoint(x, y)
        ?.closest('.pk-fp-cell')
        ?.getAttribute('aria-label') ?? '',
    { x: fb.x + fb.width / 2, y: fb.y + fb.height / 2 },
  )
  expect(hit).toMatch(/^Pages 1–2/)

  // on again: the photo is still there
  await openPop(page)
  await switchRow(page, 'Endpapers').click()
  await expect(endCells(page)).toHaveCount(2)
  await expect(endCells(page).first().locator('.pk-fp-paper img')).toHaveCount(
    1,
  )
})

test('BS07, C13: Show off: the four rows are off and keep their values; on again they work', async ({
  page,
}) => {
  await open(page, 'Page numbers off')
  await settled(pop(page))
  await expect(show(page)).not.toBeChecked()

  const position = pop(page).getByRole('radiogroup', { name: 'Position' })
  const format = pop(page).getByRole('radiogroup', { name: 'Format' })
  const skip = pop(page).getByRole('switch', { name: 'Skip first page' })
  for (const r of await position.getByRole('radio').all())
    await expect(r).toBeDisabled()
  for (const r of await format.getByRole('radio').all())
    await expect(r).toBeDisabled()
  await expect(startAt(page)).toBeDisabled()
  await expect(skip).toBeDisabled()
  // values kept
  await expect(position.getByRole('radio', { name: 'Outer' })).toBeChecked()
  await expect(format.getByRole('radio', { name: '1 2 3' })).toBeChecked()
  await expect(startAt(page)).toHaveValue('1')
  await expect(skip).toBeChecked()

  // the rows' words at --ink-3; Show's own word stays ink-2's row look
  const label = (name: string) =>
    pop(page).locator('.pk-label, .pk-bs-label, .pk-switch-label', {
      hasText: new RegExp(`^${name}$`),
    })
  for (const name of ['Position', 'Start at', 'Format', 'Skip first page'])
    expect(await css(label(name), 'color'), `${name} word`).toBe(INK_3)
  expect(await css(label('Show'), 'color')).not.toBe(INK_3)
  // the rows stand where C11 put them
  await expectBox(
    startAt(page).locator('xpath=..'),
    { x: 404, y: 429, width: 204, height: 28 },
    'Start at',
  )
  // the switch off: its track at 38 %
  expect(
    await css(
      switchRow(page, 'Skip first page').locator('.pk-switch-track'),
      'opacity',
    ),
  ).toBe('0.38')

  // Show on: the rows work with the kept values
  await switchRow(page, 'Show').click()
  await expect(startAt(page)).toBeEnabled()
  await expect(skip).toBeEnabled()
  await expect(position.getByRole('radio', { name: 'Outer' })).toBeChecked()
  expect(await css(label('Position'), 'color')).toBe(INK_2)
  expect(await css(label('Start at'), 'color')).toBe(INK_2)
  await position.getByRole('radio', { name: 'Inner' }).click()
  await expect(position.getByRole('radio', { name: 'Inner' })).toBeChecked()
})

test('C13: Start at takes 1 to 999: a wrong number, its line under the row; Esc brings the number back', async ({
  page,
}) => {
  await open(page, 'Book settings')
  await settled(pop(page))
  await typeInto(startAt(page), '0')
  await expect(startAt(page)).toHaveAttribute('aria-invalid', 'true')
  const line = pop(page).locator('.pk-bs-start .pk-msg')
  await expect(line).toHaveText('Start at a number from 1 to 999')
  // in the control column (112 px in), under the field; 12 / 500 ink, the 13 px triangle
  const f = await box(startAt(page).locator('xpath=..'))
  const l = await box(line)
  near(l.x, 404 + DX, 'line x')
  expect(l.y).toBeGreaterThanOrEqual(f.y + f.height)
  expect(await css(line, 'font-size')).toBe('12px')
  expect(await css(line, 'font-weight')).toBe('500')
  expect(await css(line, 'color')).toBe(INK)
  await expectBox(line.locator('svg'), { width: 13, height: 13 }, 'triangle')
  // the field points at the line
  const desc = await startAt(page).getAttribute('aria-describedby')
  expect(desc).toBeTruthy()
  // paint: the line's words show over the popover
  expect((await topAt(line)).length).toBeGreaterThan(0)
  const lb = await box(line)
  const ink = await pixelsAt(
    line,
    Array.from({ length: 30 }, (_, i) => ({
      x: 20 + (i * (lb.width - 30)) / 30,
      y: lb.height / 2,
    })),
  )
  expect(ink.some((p) => p.slice(0, 3).every((c) => c < 90))).toBe(true)

  // 1000: wrong too; 12: kept
  await typeInto(startAt(page), '1000')
  await expect(line).toBeVisible()
  await typeInto(startAt(page), '12')
  await expect(startAt(page)).not.toHaveAttribute('aria-invalid', 'true')
  await expect(line).toHaveCount(0)

  // a wrong one again, then Esc: 12 back, no line, the popover stays and the field keeps the focus
  await typeInto(startAt(page), '0')
  await expect(line).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(startAt(page)).toHaveValue('12')
  await expect(line).toHaveCount(0)
  await expect(pop(page)).toBeVisible()
  await expect(startAt(page)).toBeFocused()
})

test('BS05: with the endpapers off the arrows walk the cells as drawn', async ({
  page,
}) => {
  await open(page, '120 pages, endpapers off')
  await settled(pop(page))
  await closePop(page)
  const cover = book(page).getByRole('listitem', { name: 'Cover', exact: true })
  await cover.focus()
  await page.keyboard.press('ArrowRight')
  await expect(cells(page).nth(1)).toBeFocused()
  await expect(cells(page).nth(1)).toHaveAccessibleName(/^Pages 1–2/)
  await page.keyboard.press('ArrowLeft')
  await expect(cover).toBeFocused()
  // five columns at 1440: under the cover stands pages 9–10
  await page.keyboard.press('ArrowDown')
  await expect(
    book(page).getByRole('listitem', { name: /^Pages 9–10/ }),
  ).toBeFocused()
})
