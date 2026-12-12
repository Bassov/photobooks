import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// The new kit's PDF run, results and failure (redesign stage rd-finish, item N5): Designer spec `rd-finish` 3
// (RunBlock, FailBlock, ResultFoot), 4.4, 5 (PE10–PE15) and its N5 check line. Numbers are the Studio's as
// measured in `shared/design/rd-finish/out/measure.json`: `13c` (running) and `13e` (done) in the sheet of screen
// 13 at 1440 × 900 (the PDF card at 636, 248.81), and board `46` figs 1–3 (booklet done, photos not read, failed),
// moved to that card's place. Sizes ≤ 0.5 px, colours exact; clocks with `page.clock`.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const YELLOW = 'rgb(255, 212, 0)'
/** The PDF card's box in the sheet of screen 13. */
const CARD = { x: 636, y: 248.81 }
/** Its block's left edge (padding 18) and its first block's top (padding 16, the 21 px title, 12 px). */
const IN = CARD.x + 18
const BLOCK = CARD.y + 16 + 21 + 12

const NOTE =
  'You can close this and keep editing. Changes from now on are not in this PDF.'
const WHY =
  'Polka cannot write to “Polka”. Allow access to the folder and try again.'
const FOLD_2 =
  'Saved in Polka/exports. Print on both sides and flip on the short edge. Stack the sheets in order, fold them in half and staple on the fold.'

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

/** The page's clock, stood still before the page loads: the runs move only with `runFor`. */
async function pausedClock(page: Page) {
  const t0 = new Date('2026-12-06T10:00:00Z')
  await page.clock.install({ time: t0 })
  await page.clock.pauseAt(new Date(t0.getTime() + 1000))
}

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/pdf-export?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(sheet(page)).toBeVisible()
}

async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(b[k as keyof typeof b] - v),
      `${loc.toString()} ${k} = ${String(b[k as keyof typeof b])}, want ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, props: readonly string[]) =>
  loc.evaluate(
    (el, ps) =>
      Object.fromEntries(
        ps.map((p) => [p, getComputedStyle(el).getPropertyValue(p)]),
      ),
    props,
  )

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
const pdf = (page: Page) => sheet(page).locator('.pk-out').nth(0)
const foot = (page: Page) => pdf(page).locator('.pk-out-foot')
const bar = (page: Page) =>
  pdf(page).getByRole('progressbar', { name: 'Print-ready PDF' })
const status = (page: Page) => pdf(page).getByRole('status')
const files = (page: Page) =>
  pdf(page).getByRole('list', { name: 'Files' }).locator('li')
const note = (page: Page) => pdf(page).locator('.pk-run-note')

/** The row cards under the PDF card, at rest. */
async function expectRowCards(page: Page, pdfHeight: number) {
  const cards = sheet(page).locator('.pk-out')
  await expectBox(cards.nth(1), {
    y: CARD.y + pdfHeight + 10,
    height: 73.5,
  })
  await expectBox(cards.nth(2), {
    y: CARD.y + pdfHeight + 10 + 73.5 + 10,
    height: 73.5,
  })
}

test.describe('kit next: the PDF run, results and failure (rd-finish N5)', () => {
  test('PE10 Saving: the run block, the busy yellow button, the progress bar', async ({
    page,
  }) => {
    await pausedClock(page)
    await open(page, 'Saving')
    await expectBox(pdf(page), { ...CARD, width: 568, height: 169.02 })
    await expectRowCards(page, 169.02)
    await expectBox(pdf(page).locator('.pk-run'), {
      x: IN,
      y: BLOCK,
      width: 532,
      height: 56.02,
    })
    // the step 13.5 / 500 ink, the percent 12 / 400 ink at the right, the 3 px line, the note 12.5 / 1.45
    const head = pdf(page).locator('.pk-run .pk-prog-h')
    await expect(head.locator('span').first()).toHaveText('Page 59 of 110')
    await expectBox(head, { x: IN, y: BLOCK, width: 532, height: 18.89 })
    expect(
      await css(head, ['font-size', 'font-weight', 'color', 'min-height']),
    ).toEqual({
      'font-size': '13.5px',
      'font-weight': '500',
      color: INK,
      'min-height': '18px',
    })
    const pct = head.locator('.pk-prog-count')
    await expect(pct).toHaveText('46 %')
    await expect(pct).toHaveAttribute('aria-hidden', 'true')
    await expectBox(pct, { y: 301.25, height: 12 })
    const pb = await pct.boundingBox()
    expect(
      Math.abs((pb?.x ?? 0) + (pb?.width ?? 0) - (IN + 532)),
    ).toBeLessThanOrEqual(0.5)
    expect(await css(pct, ['font-size', 'font-weight', 'color'])).toEqual({
      'font-size': '12px',
      'font-weight': '400',
      color: INK,
    })
    expect((await css(pct, ['font-family']))['font-family']).toContain(
      'Schibsted Grotesk',
    )
    await expectBox(bar(page), { x: IN, y: 323.7, width: 532, height: 3 })
    await expect(note(page)).toHaveText(NOTE)
    await expectBox(note(page), { x: IN, y: 335.7, width: 532, height: 18.13 })
    expect(
      await css(note(page), ['font-size', 'line-height', 'color']),
    ).toEqual({
      'font-size': '12.5px',
      'line-height': '18.125px',
      color: INK_2,
    })

    // the progress bar: named by the card's title, its value text the step and the percent
    await expect(bar(page)).toHaveAttribute('aria-valuenow', '46')
    await expect(bar(page)).toHaveAttribute(
      'aria-valuetext',
      'Page 59 of 110, 46 %',
    )
    await expect(status(page)).toHaveText('Saving the PDF')

    // the same yellow button, busy: focused, pending, takes no press; the check and Options are gone
    const busy = foot(page).getByRole('button', { name: /Saving PDF…/ })
    await expectBox(busy, { x: IN, y: 367.83, width: 132, height: 34 })
    await expect(busy).toHaveAttribute('data-pending', 'true')
    await expect(busy).toBeFocused()
    expect(await css(busy, ['background-color'])).toEqual({
      'background-color': YELLOW,
    })
    await busy.press('Enter')
    await busy.click({ force: true })
    await expect(bar(page)).toHaveAttribute('aria-valuenow', '46')
    await expect(pdf(page).getByRole('list', { name: 'Check' })).toHaveCount(0)
    await expect(pdf(page).locator('.pk-finish-opts')).toHaveCount(0)

    // it stands 3 s at its drawn moment, then runs on: 120 ms a percent; `Cover` at 86, done at 100
    await page.clock.runFor(2900)
    await expect(bar(page)).toHaveAttribute('aria-valuenow', '46')
    await page.clock.runFor(100)
    await expect(bar(page)).toHaveAttribute('aria-valuenow', '47')
    await page.clock.runFor(39 * 120)
    await expect(bar(page)).toHaveAttribute('aria-valuetext', 'Cover, 86 %')
    await page.clock.runFor(8 * 120)
    await expect(bar(page)).toHaveAttribute(
      'aria-valuetext',
      'Saving the files, 94 %',
    )
    await page.clock.runFor(6 * 120)
    await expect(
      foot(page).getByRole('button', { name: 'Open pages' }),
    ).toBeFocused()
    await expect(status(page)).toHaveText('The PDF is ready')
  })

  test('PE11 Imposing: a booklet, Sheet 10 of 28 at 72 %', async ({ page }) => {
    await pausedClock(page)
    await open(page, 'Imposing')
    await expectBox(pdf(page), { height: 169.02 })
    await expect(pdf(page).locator('.pk-prog-h span').first()).toHaveText(
      'Sheet 10 of 28',
    )
    await expect(pdf(page).locator('.pk-prog-count')).toHaveText('72 %')
    await expect(bar(page)).toHaveAttribute(
      'aria-valuetext',
      'Sheet 10 of 28, 72 %',
    )
    // the stand ends on 73; 22 steps more
    await page.clock.runFor(3000 + 22 * 120)
    await expect(bar(page)).toHaveAttribute(
      'aria-valuetext',
      'Saving the file, 95 %',
    )
    await page.clock.runFor(5 * 120)
    await expect(
      foot(page).getByRole('button', { name: 'Open PDF' }),
    ).toBeFocused()
    await expect(files(page)).toHaveText([
      'Fine: thailand-summer-2026-booklet.pdf110 pages on 28 sheets, 51.4 MB',
    ])
  })

  test('PE12 PDF ready: two files, where they are, Open pages and Open cover', async ({
    page,
  }) => {
    await open(page, 'PDF ready')
    await expectBox(pdf(page), { ...CARD, width: 568, height: 202.13 })
    await expectRowCards(page, 202.13)
    await expectBox(pdf(page).getByRole('list', { name: 'Files' }), {
      x: IN,
      y: BLOCK,
      width: 532,
      height: 61,
    })
    await expectBox(files(page).nth(0), { y: 297.81, height: 30 })
    await expectBox(files(page).nth(1), { y: 327.81, height: 30 })
    const code = files(page).locator('code')
    await expect(code).toHaveText([
      'thailand-summer-2026.pdf',
      'thailand-summer-2026-cover.pdf',
    ])
    await expectBox(code.nth(0), { x: 678, width: 192 })
    await expectBox(code.nth(1), { x: 678, width: 240 })
    expect(
      await css(code.nth(0), ['font-size', 'font-weight', 'color']),
    ).toEqual({
      'font-size': '12.5px',
      'font-weight': '400',
      color: INK,
    })
    expect((await css(code.nth(0), ['font-family']))['font-family']).toContain(
      'Geist Mono',
    )
    const facts = files(page).locator('.pk-finish-check-pages')
    await expect(facts).toHaveText(['110 pages, 49.9 MB', 'cover, 2.9 MB'])
    await expectBox(facts.nth(0), { x: 1086, width: 100 })
    await expectBox(facts.nth(1), { x: 1113, width: 73 })
    expect(await css(facts.nth(0), ['font-size', 'color'])).toEqual({
      'font-size': '11.5px',
      color: INK_2,
    })
    // the hairline under the last row
    expect(
      await css(pdf(page).getByRole('list', { name: 'Files' }), [
        'border-bottom-width',
      ]),
    ).toEqual({ 'border-bottom-width': '1px' })
    await expect(note(page)).toHaveText('Saved in Polka/exports.')
    await expectBox(note(page), { x: IN, y: 368.81, height: 18.13 })
    const pages = foot(page).getByRole('button', { name: 'Open pages' })
    const cover = foot(page).getByRole('button', { name: 'Open cover' })
    await expectBox(pages, { x: IN, y: 400.94, width: 106, height: 34 })
    await expectBox(cover, { x: 768, y: 400.94, width: 105, height: 34 })
    // no yellow: two commands; focus on the card's first button
    for (const b of [pages, cover])
      expect(await css(b, ['background-color'])).not.toEqual({
        'background-color': YELLOW,
      })
    await expect(pages).toBeFocused()
    await expect(bar(page)).toHaveCount(0)
    // the commands take the press and change nothing
    await pages.click()
    await cover.click()
    await expect(files(page)).toHaveCount(2)
  })

  test('PE13 Booklet ready: one file, how to print and fold, Open PDF', async ({
    page,
  }) => {
    await open(page, 'Booklet ready')
    // board 46 fig 1 moved to the PDF card's place: 62 → 248.81
    const dy = CARD.y - 62
    await expectBox(pdf(page), { ...CARD, height: 190.25 })
    await expectRowCards(page, 190.25)
    await expectBox(pdf(page).getByRole('list', { name: 'Files' }), {
      y: 111 + dy,
      height: 31,
    })
    await expect(files(page).locator('code')).toHaveText(
      'thailand-summer-2026-booklet.pdf',
    )
    await expectBox(files(page).locator('code'), { x: 678, width: 256 })
    const fact = files(page).locator('.pk-finish-check-pages')
    await expect(fact).toHaveText('110 pages on 28 sheets, 51.4 MB')
    await expectBox(fact, { x: 1015, width: 171 })
    await expect(note(page)).toHaveText(FOLD_2)
    await expectBox(note(page), { x: IN, y: 152 + dy, height: 36.25 })
    const openPdf = foot(page).getByRole('button', { name: 'Open PDF' })
    await expect(foot(page).getByRole('button')).toHaveCount(1)
    await expectBox(openPdf, { x: IN, y: 202.25 + dy, width: 94, height: 34 })
    await expect(openPdf).toBeFocused()
  })

  test('PE14 Ready, photos not read: two files and the triangle row', async ({
    page,
  }) => {
    await open(page, 'Ready, photos not read')
    // board 46 fig 2 moved to the PDF card's place: 305.63 → 248.81
    const dy = CARD.y - 305.63
    await expectBox(pdf(page), { ...CARD, height: 232.13 })
    await expectRowCards(page, 232.13)
    await expectBox(pdf(page).getByRole('list', { name: 'Files' }), {
      y: 354.63 + dy,
      height: 91,
    })
    const row = files(page).nth(2)
    await expect(row).toHaveAttribute('data-kind', 'look')
    await expect(row.locator('.pk-finish-check-word')).toHaveText(
      'To look at: ',
    )
    await expect(row.locator('.pk-finish-check-t')).toHaveText(
      '2 photos could not be read and print as empty frames',
    )
    await expectBox(row.locator('svg'), { x: IN, y: 423.13 + dy, width: 14 })
    await expectBox(row.locator('.pk-finish-check-t'), { x: 678, width: 341 })
    const fact = row.locator('.pk-finish-check-pages')
    await expect(fact).toHaveText('pages 3, 12')
    await expectBox(fact, { x: 1127, width: 59 })
    await expect(note(page)).toHaveText('Saved in Polka/exports.')
    await expectBox(note(page), { y: 455.63 + dy })
    await expectBox(foot(page).getByRole('button', { name: 'Open pages' }), {
      x: IN,
      y: 487.75 + dy,
      width: 106,
    })
    await expectBox(foot(page).getByRole('button', { name: 'Open cover' }), {
      x: 768,
      y: 487.75 + dy,
      width: 105,
    })
  })

  test('PE15 Failed: what did not happen, why, the yellow Try again runs again', async ({
    page,
  }) => {
    await pausedClock(page)
    await open(page, 'Failed')
    // board 46 fig 3 moved to the PDF card's place: 591.13 → 248.81
    const dy = CARD.y - 591.13
    await expectBox(pdf(page), { ...CARD, height: 150.13 })
    await expectRowCards(page, 150.13)
    const fail = pdf(page).getByRole('alert')
    await expect(fail).toHaveText(`The PDF was not saved${WHY}`)
    await expectBox(fail, { x: IN, y: 638.13 + dy, width: 532, height: 39.13 })
    await expectBox(fail.locator('svg'), {
      x: IN,
      y: 640.13 + dy,
      width: 14,
      height: 14,
    })
    const head = fail.locator('.pk-fail-h')
    await expectBox(head, { x: 678, y: 638.13 + dy, width: 508, height: 18 })
    expect(
      await css(head, ['font-size', 'font-weight', 'line-height', 'color']),
    ).toEqual({
      'font-size': '13.5px',
      'font-weight': '600',
      'line-height': '18px',
      color: INK,
    })
    const why = fail.locator('.pk-fail-r')
    await expectBox(why, { x: 678, y: 659.13 + dy, width: 508, height: 18.13 })
    expect(await css(why, ['font-size', 'color'])).toEqual({
      'font-size': '12.5px',
      color: INK_2,
    })
    const again = foot(page).getByRole('button', { name: 'Try again' })
    await expectBox(again, { x: IN, y: 691.25 + dy, width: 91, height: 34 })
    await expect(again).toBeFocused()
    expect(await css(again, ['background-color', 'color'])).toEqual({
      'background-color': YELLOW,
      color: INK,
    })
    await expect(status(page)).toHaveText('')

    // paint: the button's yellow beside its word, as the page shows it
    await page.mouse.move(0, 0)
    const [left, right] = await pixelsAt(again, [
      { x: 4, y: 17 },
      { x: 87, y: 17 },
    ])
    expect(left?.slice(0, 3)).toEqual([255, 212, 0])
    expect(right?.slice(0, 3)).toEqual([255, 212, 0])

    // Try again: the run starts at 0, the same button busy keeps the focus
    await again.click()
    await expect(bar(page)).toHaveAttribute(
      'aria-valuetext',
      'Page 1 of 110, 0 %',
    )
    const busy = foot(page).getByRole('button', { name: /Saving PDF…/ })
    await expect(busy).toBeFocused()
    await expect(busy).toHaveAttribute('data-pending', 'true')
    await expect(pdf(page).getByRole('alert')).toHaveCount(0)
  })

  test('Save PDF runs to Done in 12 s; the focus follows the card', async ({
    page,
  }) => {
    await pausedClock(page)
    await open(page, 'To look at')
    const save = foot(page).getByRole('button', { name: 'Save PDF' })
    await expect(save).toBeFocused()
    await save.press('Enter')
    await expect(bar(page)).toHaveAttribute('aria-valuenow', '0')
    await expect(status(page)).toHaveText('Saving the PDF')
    await expect(
      foot(page).getByRole('button', { name: /Saving PDF…/ }),
    ).toBeFocused()
    await expectBox(pdf(page), { height: 169.02 })
    // 12 s: no stand from Save PDF
    await page.clock.runFor(99 * 120)
    await expect(bar(page)).toHaveAttribute('aria-valuenow', '99')
    await page.clock.runFor(120)
    await expect(bar(page)).toHaveCount(0)
    await expect(
      foot(page).getByRole('button', { name: 'Open pages' }),
    ).toBeFocused()
    await expectBox(pdf(page), { height: 202.13 })
    await expect(status(page)).toHaveText('The PDF is ready')
    // Esc closes the sheet in every state (opening it again is N7's Finish button)
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toHaveCount(0)
  })
})
