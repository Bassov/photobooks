import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The top bar's "…" menu and its narrow rules in the new kit (redesign stage rd-frame, item R3): spec `rd-frame` 3
// (MoreMenu, the top bar), 4.4, 4.5, 5 (scenarios A10–A12) and its R3 check line. Numbers are the Studio's
// measured mock-ups (`out-measure.txt` `02c`, `03b`, `30` rows 7 and 8), ≤ 0.5 px, read against the frame's own
// box (A10 and A11 stand the frame 1024 or 880 wide in the middle of the 1440 × 900 stage); colours exact.

const NEXT = '/uikit/next/'
const SLUG = 'editor-chrome-toolbar'
const SURFACE = 'rgb(250, 251, 248)'
const TINT_ON = 'rgba(18, 19, 17, 0.1)'
const FILL = 'rgba(18, 19, 17, 0.055)'

test.use({ viewport: { width: 1440, height: 900 } })

/** The demo's timers stand still (the saving word stays as a change leaves it). */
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

type Box = Awaited<ReturnType<typeof box>>

/** Box against expected values, relative to `origin` (the frame), each ≤ 0.5 px. */
async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
  origin: { x: number; y: number } = { x: 0, y: 0 },
) {
  const b = await box(loc)
  const got = {
    x: b.x - origin.x,
    y: b.y - origin.y,
    width: b.width,
    height: b.height,
  }
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(got[k as keyof typeof got] - v),
      `${loc.toString()} ${k} = ${String(got[k as keyof typeof got])}, want ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const frame = (page: Page) => page.locator('.pk-frame')
const bar = (page: Page) => page.locator('header.pk-topbar')
const btn = (page: Page, name: string) =>
  bar(page).getByRole('button', { name, exact: true })
const more = (page: Page) => btn(page, 'More')
const menu = (page: Page) => page.getByRole('menu')
const rows = (page: Page) => menu(page).getByRole('menuitem')
const modeSwitch = (page: Page) =>
  page.getByRole('radiogroup', { name: 'Mode' })
const tip = (page: Page) => page.getByRole('tooltip')

/** A real pointer over the control, until its tooltip stands. */
async function hover(page: Page, loc: Locator) {
  const b = await box(loc)
  await page.mouse.move(700, 400)
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 2 })
  await page.clock.runFor(400)
  await expect(tip(page)).toBeVisible()
}

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width - 0.5 &&
  b.x < a.x + a.width - 0.5 &&
  a.y < b.y + b.height - 0.5 &&
  b.y < a.y + a.height - 0.5

/** The menu of 02c: 188 wide, 8 px under the button, right edges in line; rows 28 tall inside 6 px. */
async function expectMenuUnder(page: Page, labels: string[]) {
  const m = await box(more(page))
  await expect(menu(page)).toBeVisible()
  await expectBox(menu(page), {
    x: m.x + m.width - 188,
    y: m.y + m.height + 8,
    width: 188,
  })
  await expect(rows(page).locator('.pk-mi-label')).toHaveText(labels)
  expect(await css(menu(page), 'background-color')).toBe(SURFACE)
  // the tint settles after its transition
  await expect.poll(() => css(more(page), 'background-color')).toBe(TINT_ON)
  await expect(more(page)).toHaveAttribute('aria-expanded', 'true')
}

test('A12 More menu: the box and rows of 02c, the button tinted while open', async ({
  page,
}) => {
  await open(page, 'More menu')
  await expectMenuUnder(page, ['Shortcuts', 'Settings'])
  // out-measure 02c: the menu 1062, 53, 188 × 68; rows 1068, 59 / 87, 176 × 28
  await expectBox(menu(page), { x: 1062, y: 53, width: 188, height: 68 })
  await expectBox(rows(page).nth(0), { x: 1068, y: 59, width: 176, height: 28 })
  await expectBox(rows(page).nth(1), { x: 1068, y: 87, width: 176, height: 28 })
  await expect(rows(page).nth(0).locator('kbd')).toHaveText('?')
  expect(await css(rows(page).nth(0), 'font-size')).toBe('13px')
  // under the pointer a row is --fill
  const r = await box(rows(page).nth(1))
  await page.mouse.move(r.x + 40, r.y + 14, { steps: 2 })
  await expect.poll(() => css(rows(page).nth(1), 'background-color')).toBe(FILL)
  // Esc closes
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)
  await expect(more(page)).not.toHaveAttribute('aria-expanded', 'true')
})

test('A01: the pointer opens the menu under its button; Preview stays in the bar at 1440', async ({
  page,
}) => {
  await open(page, 'Whole book')
  await expect(btn(page, 'Preview')).toBeVisible()
  await more(page).click()
  await expectMenuUnder(page, ['Shortcuts', 'Settings'])
  await expectBox(menu(page), { x: 1062, y: 53 })
  // paint: the menu is drawn on top at its rows (not under the table)
  const px = await pixelsAt(page.locator('body'), [
    { x: 1066, y: 73 },
    { x: 1246, y: 101 },
  ])
  for (const p of px) expect(p.slice(0, 3)).toEqual([250, 251, 248])
  // Esc closes; focus goes back to the button (React Aria restores it in a frame after the menu leaves: the
  // paused clock runs one)
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)
  await page.clock.runFor(100)
  await expect(more(page)).toBeFocused()
})

test('A10 Window 1024: the numbers of 4.4, the size alone, no Saved', async ({
  page,
}) => {
  await open(page, 'Window 1024')
  const f = await box(frame(page))
  expect(f.width).toBe(1024)
  expect(f.height).toBe(768)
  // centred on the 1440 × 900 stage
  expect(f.x).toBe(208)
  expect(f.y).toBe(66)
  // out-measure 03b / 30 row 7
  await expectBox(bar(page), { x: 0, y: 0, width: 1024, height: 56 }, f)
  await expectBox(btn(page, 'Whole book'), { x: 16, width: 110 }, f)
  await expectBox(bar(page).locator('.pk-title'), { x: 136 }, f)
  await expectBox(bar(page).locator('.pk-size'), { width: 98, height: 30 }, f)
  // the pages are not drawn (innerText leaves out what is not shown)
  expect(
    await bar(page)
      .locator('.pk-size')
      .evaluate((el) => (el as HTMLElement).innerText),
  ).toBe('28 × 21 cm')
  await expectBox(modeSwitch(page), { x: 431, width: 162 }, f)
  const right = bar(page).locator('.pk-topbar-r > button')
  await expect(right).toHaveCount(5)
  for (const [i, x] of [720, 760, 800, 846, 939].entries())
    await expectBox(right.nth(i), { x, y: 11 }, f)
  await expectBox(btn(page, 'Finish'), { width: 69 }, f)
  // `Saved` is not shown under 1100
  await expect(bar(page).locator('.pk-saved')).toBeHidden()
  // the pages are in the size button's tooltip
  await hover(page, bar(page).locator('.pk-size'))
  await expect(tip(page)).toHaveText('28 × 21 cm, 110 pages. Book settings')
  // the menu has its two rows (Preview is in the bar)
  // after the clock has run, presses are keys (see the R2 spec)
  await page.mouse.move(700, 400)
  await more(page).focus()
  await page.keyboard.press('Enter')
  await expectMenuUnder(page, ['Shortcuts', 'Settings'])
})

test('A10 Window 1024 with Unsaved changes: the title is cut, nothing overlaps', async ({
  page,
}) => {
  await open(page, 'Window 1024')
  await btn(page, 'Undo').click()
  const word = bar(page).locator('.pk-saved')
  await expect(word).toHaveText('Unsaved changes')
  await expect(word).toBeVisible()
  const title = bar(page).locator('.pk-title')
  expect(await title.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(
    true,
  )
  const parts = [
    btn(page, 'Whole book'),
    title,
    bar(page).locator('.pk-size'),
    word,
    modeSwitch(page),
    ...Array.from({ length: 5 }, (_, i) =>
      bar(page).locator('.pk-topbar-r > button').nth(i),
    ),
  ]
  const boxes = await Promise.all(parts.map(box))
  boxes.forEach((a, i) => {
    boxes.slice(i + 1).forEach((b, j) => {
      expect(
        overlaps(a, b),
        `parts ${String(i)} and ${String(i + 1 + j)}`,
      ).toBe(false)
    })
  })
  const w = await box(word)
  const sw = await box(modeSwitch(page))
  // the left side ends 16 px before the switch; the word is whole
  expect(Math.abs(w.x + w.width - (sw.x - 16))).toBeLessThanOrEqual(0.5)
  expect(await word.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  )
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
})

test('A10 Window 1024: the rename field is not wider than the title had room for', async ({
  page,
}) => {
  await open(page, 'Window 1024')
  const sw = await box(modeSwitch(page))
  const size = bar(page).locator('.pk-size')
  const title = bar(page).locator('.pk-title')
  const t = await box(title)
  const s = await box(size)
  // the title's room: from its start to the left side's limit (16 px before the switch), less the size button
  const room = sw.x - 16 - t.x - (s.x - (t.x + t.width)) - s.width
  await title.click()
  const field = bar(page).getByRole('textbox', { name: 'Book title' })
  await expect(field).toBeFocused()
  const fl = await box(field)
  expect(fl.width).toBeLessThanOrEqual(232)
  expect(fl.width + 2).toBeLessThanOrEqual(room + 0.5)
  expect(fl.height).toBe(30)
  // the size button keeps its place inside the limit
  const s2 = await box(size)
  expect(s2.x + s2.width).toBeLessThanOrEqual(sw.x - 16 + 0.5)
})

test('A11 Window 880: the back arrow, the numbers of 4.4, Preview first in the menu', async ({
  page,
}) => {
  await open(page, 'Window 880')
  const f = await box(frame(page))
  expect(f.width).toBe(880)
  expect(f.x).toBe(280)
  // out-measure 30 row 8
  const back = btn(page, 'Whole book')
  await expectBox(back, { x: 16, y: 13, width: 30, height: 30 }, f)
  await expectBox(bar(page).locator('.pk-title'), { x: 56 }, f)
  // after the title `Thailand, summer 2026` (rd-demo-book; the Studio's 232.16 was after `Oahu, February 2026`)
  await expectBox(bar(page).locator('.pk-size'), { x: 245, width: 98 }, f)
  await expectBox(modeSwitch(page), { x: 359 }, f)
  const right = bar(page).locator('.pk-topbar-r > button:visible')
  await expect(right).toHaveCount(4)
  for (const [i, x] of [669, 709, 749, 795].entries())
    await expectBox(right.nth(i), { x, y: 11 }, f)
  await expect(btn(page, 'Preview')).toBeHidden()
  // the way back's word is its tooltip
  await hover(page, back)
  await expect(tip(page)).toHaveText('Whole book')
  // Preview is the menu's first row, above a rule
  // after the clock has run, presses are keys (see the R2 spec)
  await page.mouse.move(700, 400)
  await more(page).focus()
  await page.keyboard.press('Enter')
  await expectMenuUnder(page, ['Preview', 'Shortcuts', 'Settings'])
  await expect(rows(page).first()).toHaveText('Preview')
  const rule = menu(page).getByRole('separator')
  const r0 = await box(rows(page).nth(0))
  const hr = await box(rule)
  const r1 = await box(rows(page).nth(1))
  expect(hr.y).toBeGreaterThanOrEqual(r0.y + r0.height)
  expect(hr.y + hr.height).toBeLessThanOrEqual(r1.y)
  await expectBox(menu(page), { height: 6 + 28 + 11 + 28 + 28 + 6 })
})
