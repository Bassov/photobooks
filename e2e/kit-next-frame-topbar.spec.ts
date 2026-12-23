import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The top bar's states in the new kit (redesign stage rd-frame, item R2): spec `rd-frame` 3 (SavingWord, Undo /
// Redo, BookTitle rename, TopBar states), 4.3, 5 (scenarios A04–A09) and its R2 check line. Numbers are the
// Studio's measured board `30` (`out-measure.txt`), ≤ 0.5 px; colours exact (computed). The demo's timers run on
// Playwright's clock.

const NEXT = '/uikit/'
const SLUG = 'editor-chrome-toolbar'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const SURFACE = 'rgb(250, 251, 248)'
const TITLE = 'Thailand, summer 2026'
/** The title before the history's rename step: the folder's name. */
const FIRST_TITLE = 'Thailand 2026'
const LONG =
  'Grandmother Vera’s ninetieth birthday at Lake Garda, September 2025'

test.use({ viewport: { width: 1440, height: 900 } })

/** The demo's timers move only with `runFor` (a loaded machine would let them run out first). Under the paused
 *  clock a pointer press after `runFor` does not reach React Aria: presses after it are keys. */
async function open(page: Page, scenario: string) {
  await page.clock.install()
  await page.clock.pauseAt(Date.now() + 60_000)
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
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
    expect(
      Math.abs(b[k as keyof typeof b] - v),
      `${loc.toString()} ${k} = ${String(b[k as keyof typeof b])}, want ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const bar = (page: Page) => page.locator('header.pk-topbar')
const btn = (page: Page, name: string) =>
  bar(page).getByRole('button', { name, exact: true })
const word = (page: Page) => bar(page).locator('.pk-saved')
const notSaved = (page: Page) => btn(page, 'Not saved')
const field = (page: Page) =>
  bar(page).getByRole('textbox', { name: 'Book title' })
const modeSwitch = (page: Page) =>
  page.getByRole('radiogroup', { name: 'Mode' })
const tip = (page: Page) => page.getByRole('tooltip')
const toast = (page: Page, text: string) =>
  page.locator('.pk-toast').filter({ hasText: text })

/** A real pointer over the control, until its tooltip stands. */
async function hover(page: Page, loc: Locator) {
  const b = await box(loc)
  // React Aria shows a tooltip only after it has seen the pointer move
  await page.mouse.move(700, 400)
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 2 })
  // the 300 ms delay runs on the installed clock
  await page.clock.runFor(400)
  await expect(tip(page)).toBeVisible()
}

/** The saving word stands 8 px after the size button (the left side's gap 6 + margin 8 ... from the size's end). */
async function expectWordAfterSize(page: Page, text: string) {
  await expect(word(page)).toHaveText(text)
  const size = await box(bar(page).locator('.pk-size'))
  await expectBox(word(page), { x: size.x + size.width + 6 + 8, height: 12 })
  // --font-mono: the kit's figures face (the size button's)
  expect(await css(word(page), 'font-family')).toBe(
    await css(bar(page).locator('.pk-size'), 'font-family'),
  )
  expect(await css(word(page), 'font-size')).toBe('12px')
  // --ink-2: readable (4.5:1) on the bar, still quieter than the ink (kit-a11y-findings)
  expect(await css(word(page), 'color')).toBe(INK_2)
  await expect(word(page)).toHaveAttribute('role', 'status')
}

test('A04 Making the book: no saving word, five controls off; after 6 s the whole book at rest and the toast', async ({
  page,
}) => {
  await open(page, 'Making the book')
  await expect(word(page)).toHaveCount(0)
  await expect(notSaved(page)).toHaveCount(0)
  for (const r of ['Arrange', 'Design'])
    await expect(
      modeSwitch(page).getByRole('radio', { name: r }),
    ).toBeDisabled()
  for (const n of ['Undo', 'Redo']) {
    await expect(btn(page, n)).toHaveAttribute('aria-disabled', 'true')
    expect(await css(btn(page, n), 'opacity')).toBe('0.28')
  }
  await expect(btn(page, 'Preview')).toBeDisabled()
  await expect(btn(page, 'Finish')).toBeDisabled()
  // More, the title and the size stay live
  await expect(btn(page, 'More')).toBeEnabled()
  await expect(btn(page, TITLE)).toBeEnabled()
  await expect(bar(page).locator('.pk-size')).toBeEnabled()
  // the off Undo keeps its tooltip: the plain word and the key
  await hover(page, btn(page, 'Undo'))
  await expect(tip(page)).toHaveText('UndoCtrl Z')
  // pressing it does nothing
  await btn(page, 'Undo').focus()
  await page.keyboard.press('Enter')
  await expect(word(page)).toHaveCount(0)
  await expect(btn(page, 'Redo')).toHaveAttribute('aria-disabled', 'true')

  await page.clock.runFor(6000)
  await expectWordAfterSize(page, 'Saved')
  await expect(btn(page, 'Preview')).toBeEnabled()
  await expect(btn(page, 'Finish')).toBeEnabled()
  await expect(
    modeSwitch(page).getByRole('radio', { name: 'Design' }),
  ).toBeEnabled()
  await expect(toast(page, '91 photos from Thailand 2026')).toBeVisible()
})

test('A05 Unsaved changes: the word, Undo names the step 12 px under, Redo off; then Saving… and Saved', async ({
  page,
}) => {
  await open(page, 'Unsaved changes')
  await expectWordAfterSize(page, 'Unsaved changes')
  // the Studio's row 2: title 136 after Whole book, the word at 485.16
  await expectBox(btn(page, TITLE), { x: 136 })
  await expect(btn(page, 'Redo')).toHaveAttribute('aria-disabled', 'true')
  await expect(btn(page, 'Undo')).not.toHaveAttribute('aria-disabled')
  expect(await css(btn(page, 'Undo'), 'opacity')).toBe('1')

  await hover(page, btn(page, 'Undo'))
  await expect(tip(page)).toHaveText('Undo Shuffle on pages 7–8Ctrl Z')
  await expect(tip(page).locator('kbd')).toHaveText('Ctrl Z')
  const u = await box(btn(page, 'Undo'))
  await expectBox(tip(page), { y: u.y + u.height + 12 })
  await page.mouse.move(700, 400)

  await page.clock.runFor(1500)
  await expectWordAfterSize(page, 'Saving…')
  await page.clock.runFor(1000)
  await expectWordAfterSize(page, 'Saved')
})

test('A06 Saving: Design, Saving… held, Redo live and named', async ({
  page,
}) => {
  await open(page, 'Saving')
  await expect(
    modeSwitch(page).getByRole('radio', { name: 'Design' }),
  ).toBeChecked()
  await page.clock.runFor(5000)
  await expectWordAfterSize(page, 'Saving…')
  await expect(btn(page, 'Redo')).not.toHaveAttribute('aria-disabled')
  expect(await css(btn(page, 'Redo'), 'opacity')).toBe('1')
  await hover(page, btn(page, 'Redo'))
  await expect(tip(page)).toHaveText('Redo Shuffle on pages 7–8Ctrl Shift Z')
  const r = await box(btn(page, 'Redo'))
  await expectBox(tip(page), { y: r.y + r.height + 12 })
})

test('A07 Not saved: the button; pressing it brings the toast, Allow access saves', async ({
  page,
}) => {
  await open(page, 'Not saved')
  await expect(word(page)).toHaveCount(0)
  // the Studio's row 4: 26 tall at x 445.16 (size 276.16 + 159, gap 6, margin 4) after `Oahu, February 2026`;
  // the title `Thailand, summer 2026` (rd-demo-book) is 15.7 wider: 460.86, measured
  await expectBox(notSaved(page), { x: 460.86, y: 15, height: 26 })
  expect(await css(notSaved(page), 'font-weight')).toBe('600')
  expect(await css(notSaved(page), 'font-size')).toBe('12.5px')
  expect(await css(notSaved(page), 'color')).toBe(INK)
  await expectBox(notSaved(page).locator('svg'), { width: 13, height: 13 })
  await notSaved(page).hover()
  await expect
    .poll(() => css(notSaved(page), 'background-color'))
    .toBe('rgba(18, 19, 17, 0.07)')

  await notSaved(page).click()
  const t = toast(page, 'Polka lost the library folder')
  await expect(t).toBeVisible()
  await expect(t).toHaveAttribute('role', 'alert')
  // a change keeps the word: the library is still lost
  await page.keyboard.press('Control+z')
  await expect(notSaved(page)).toBeVisible()

  await t.getByRole('button', { name: 'Allow access' }).press('Enter')
  await expectWordAfterSize(page, 'Saving…')
  await page.clock.runFor(1000)
  await expectWordAfterSize(page, 'Saved')
})

test('Undo and Redo walk the sample history; the rename step puts the old title back; Ctrl Z and Ctrl Shift Z', async ({
  page,
}) => {
  await open(page, 'Whole book')
  await expectWordAfterSize(page, 'Saved')
  await expect(btn(page, 'Redo')).toHaveAttribute('aria-disabled', 'true')
  for (let i = 0; i < 4; i++) await btn(page, 'Undo').click()
  await expectWordAfterSize(page, 'Unsaved changes')
  await expect(btn(page, FIRST_TITLE)).toBeVisible()
  await btn(page, 'Undo').click()
  await expect(btn(page, 'Undo')).toHaveAttribute('aria-disabled', 'true')
  await hover(page, btn(page, 'Undo'))
  await expect(tip(page)).toHaveText('UndoCtrl Z')
  await hover(page, btn(page, 'Redo'))
  await expect(tip(page)).toHaveText('Redo Place 88 photosCtrl Shift Z')
  await page.mouse.move(700, 400)
  // the off Undo stays in the Tab order and does nothing
  await btn(page, 'Undo').focus()
  await page.keyboard.press('Enter')
  await expect(btn(page, 'Undo')).toHaveAttribute('aria-disabled', 'true')

  await page.keyboard.press('Control+Shift+z')
  await page.keyboard.press('Control+Shift+z')
  await expect(btn(page, TITLE)).toBeVisible()
  await page.keyboard.press('Control+z')
  await expect(btn(page, FIRST_TITLE)).toBeVisible()
})

test('A08 Rename: the field 232 × 30 at x 101 with the title selected; Enter keeps, focus on the title', async ({
  page,
}) => {
  await open(page, 'Rename')
  await expect(field(page)).toBeFocused()
  await expect(field(page)).toHaveValue(TITLE)
  expect(
    await field(page).evaluate((el: HTMLInputElement) => [
      el.selectionStart,
      el.selectionEnd,
    ]),
  ).toEqual([0, TITLE.length])
  await expectBox(field(page), { x: 101, y: 13, width: 232, height: 30 })
  expect(await css(field(page), 'background-color')).toBe(SURFACE)
  expect(await css(field(page), 'box-shadow')).toBe(
    `${INK} 0px 0px 0px 1.5px inset`,
  )
  expect(await css(field(page), 'border-radius')).toBe('8px')
  expect(await css(field(page), 'font-weight')).toBe('600')
  expect(await css(field(page), 'font-size')).toBe('15px')
  // the size button follows the field (the Studio's row 5: 340)
  await expectBox(bar(page).locator('.pk-size'), { x: 340 })

  await page.keyboard.type('Maui')
  await page.keyboard.press('Enter')
  await expect(field(page)).toHaveCount(0)
  await expect(btn(page, 'Maui')).toBeFocused()
  // the focused title shows its own tooltip; Esc closes it
  await page.keyboard.press('Escape')
  await expect(tip(page)).toHaveCount(0)
  await expectWordAfterSize(page, 'Unsaved changes')
  await hover(page, btn(page, 'Undo'))
  await expect(tip(page)).toHaveText('Undo Rename the bookCtrl Z')
  await btn(page, 'Undo').focus()
  await page.keyboard.press('Enter')
  await expect(btn(page, TITLE)).toBeVisible()
})

test('Rename: Esc and an empty field leave the old title; blur keeps; F2 opens', async ({
  page,
}) => {
  await open(page, 'Whole book')
  await btn(page, TITLE).click()
  await expect(field(page)).toBeFocused()
  await page.keyboard.type('Kauai')
  await page.keyboard.press('Escape')
  await expect(btn(page, TITLE)).toBeFocused()
  await expectWordAfterSize(page, 'Saved')

  await page.keyboard.press('F2')
  await expect(field(page)).toBeFocused()
  await page.keyboard.press('Delete')
  await expect(field(page)).toHaveValue('')
  await page.keyboard.press('Enter')
  await expect(btn(page, TITLE)).toBeFocused()
  await expectWordAfterSize(page, 'Saved')

  await page.keyboard.press('Enter')
  await page.keyboard.type('Big Island')
  await page.mouse.click(700, 400)
  await expect(field(page)).toHaveCount(0)
  await expect(btn(page, 'Big Island')).toBeVisible()
  await expectWordAfterSize(page, 'Unsaved changes')
  // the title's tooltip: Rename while the title is whole
  await hover(page, btn(page, 'Big Island'))
  await expect(tip(page)).toHaveText('Rename')
})

test('A09 Long title: an ellipsis, the left side ends 16 px before the switch, the whole title in the tooltip', async ({
  page,
}) => {
  await open(page, 'Long title')
  const title = btn(page, LONG)
  await expectBox(title, { x: 100 })
  expect(await css(title, 'text-overflow')).toBe('ellipsis')
  expect(await title.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(
    true,
  )
  await expect(bar(page).locator('.pk-size')).toContainText('30 × 30 cm')
  await expect(bar(page).locator('.pk-size')).toContainText('64 pages')
  await expect(word(page)).toHaveText('Saved')
  const sw = await box(modeSwitch(page))
  await expectBox(modeSwitch(page), { x: 639 })
  const w = await box(word(page))
  // the Studio's row 6: the word ends at 623, 16 px before the switch
  expect(Math.abs(w.x + w.width - (sw.x - 16))).toBeLessThanOrEqual(0.5)
  // the size button and the word are never cut
  expect(
    await bar(page)
      .locator('.pk-size, .pk-saved')
      .evaluateAll((els) =>
        els.every((el) => el.scrollWidth <= el.clientWidth),
      ),
  ).toBe(true)

  // paint: the word is drawn, the 16 px before the switch are the bar's surface
  const at = await box(bar(page))
  const pts = [
    ...[1, 5, 9, 13, 15].map((d) => ({ x: sw.x - 16 + d - at.x, y: 28 })),
    ...Array.from({ length: Math.floor(w.width) }, (_, i) => ({
      x: w.x - at.x + i,
      y: w.y - at.y + 6,
    })),
  ]
  const px = await pixelsAt(bar(page), pts)
  for (const p of px.slice(0, 5)) expect(p.slice(0, 3)).toEqual([250, 251, 248])
  expect(px.slice(5).some((p) => (p[0] ?? 255) < 200)).toBe(true)

  await hover(page, title)
  await expect(tip(page)).toHaveText(LONG)
})
