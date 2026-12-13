import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The editor's frame at rest in the new kit (redesign stage rd-frame, item R1): spec `rd-frame` 3 (EditorFrame,
// TopBar, BackButton, BookTitle, SizeButton, ModeSwitch, SpreadBar; the table holds what the view names), 5 (scenarios A01–A03)
// and its R1 check line. Numbers are the Studio's measured mock-ups (`out-measure.txt` 30, 03, 05), ≤ 0.5 px;
// colours exact (computed). The pager's "7–8 / 110" draws the Studio's wide dash between digits (`ui/NumRange`,
// kit.css `.k-nd`); on the Studio's "7–8 / 26" its label was 58.38 and the bar 650.38 / 491.38 (rd-frame-digit-dash,
// M175). The book `Thailand, summer 2026` (rd-demo-book) has 110 pages: the label is 59.38 and the bar 651.38 /
// 492.38, measured.

const NEXT = '/uikit/'
const SLUG = 'editor-chrome-toolbar'
const SURFACE = 'rgb(250, 251, 248)'
const YELLOW = 'rgb(255, 212, 0)'
const TINT_ON = 'rgba(18, 19, 17, 0.1)'
const BAR_ARRANGE = 651.38
const BAR_DESIGN = 492.38

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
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
const modeSwitch = (page: Page) =>
  page.getByRole('radiogroup', { name: 'Mode' })
const table = (page: Page) => page.getByRole('main', { name: 'Table' })
const inspector = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const tray = (page: Page) => page.getByRole('region', { name: 'Photos' })
const spreadBar = (page: Page) => page.getByRole('toolbar', { name: 'Spread' })

/** The top bar's right side and its 56 px row, the same in every scenario (spec 3 `TopBar`). */
async function expectTopBarRight(page: Page) {
  await expectBox(bar(page), { x: 0, y: 0, width: 1440, height: 56 })
  expect(await css(bar(page), 'background-color')).toBe(SURFACE)
  for (const [name, x] of [
    ['Undo', 1136],
    ['Redo', 1176],
    ['More', 1216],
  ] as const)
    await expectBox(btn(page, name), { x, y: 11, width: 34, height: 34 })
  await expectBox(btn(page, 'Preview'), {
    x: 1262,
    y: 11,
    width: 85,
    height: 34,
  })
  await expectBox(btn(page, 'Finish'), {
    x: 1355,
    y: 11,
    width: 69,
    height: 34,
  })
  expect(await css(btn(page, 'Finish'), 'background-color')).toBe(YELLOW)
  expect(await css(btn(page, 'Redo'), 'opacity')).toBe('0.28')
}

test('A01 Whole book: Books, the title at 100, the switch on Arrange, the full tray, no bar under the spread', async ({
  page,
}) => {
  await open(page, 'Whole book')
  await expectTopBarRight(page)
  await expectBox(btn(page, 'Books'), { x: 16, width: 74 })
  await expectBox(btn(page, 'Thailand, summer 2026'), { x: 100, height: 35 })
  await expectBox(bar(page).getByRole('button', { name: /28 × 21 cm/ }), {
    height: 30,
    y: 13,
  })
  await expectBox(modeSwitch(page), { x: 639, y: 11, width: 162, height: 34 })
  const arrange = modeSwitch(page).getByRole('radio', { name: 'Arrange' })
  await expect(arrange).toBeChecked()
  expect(await css(arrange, 'background-color')).toBe(TINT_ON)
  // rows: bar 56, table, tray 98
  await expectBox(table(page), { x: 0, y: 56, width: 1440, height: 746 })
  await expectBox(tray(page), { x: 0, y: 802, width: 1440, height: 98 })
  expect(await css(tray(page), 'background-color')).toBe(SURFACE)
  await expect(inspector(page)).toHaveCount(0)
  await expect(spreadBar(page)).toHaveCount(0)
  // the table holds the whole book as spread-list-panel / Book draws it (switch-accept C3)
  await expect(
    table(page).getByRole('region', { name: 'Whole book' }),
  ).toBeVisible()
  await expect(table(page)).not.toContainText('stage rd-book')
})

test('A02 Spread: Whole book, the title at 136, the bar under the spread in Arrange', async ({
  page,
}) => {
  await open(page, 'Spread')
  await expectTopBarRight(page)
  await expectBox(btn(page, 'Whole book'), { x: 16, width: 110 })
  await expectBox(btn(page, 'Thailand, summer 2026'), { x: 136 })
  await expectBox(modeSwitch(page), { x: 639, width: 162, height: 34 })
  await expectBox(table(page), { x: 0, y: 56, width: 1440, height: 746 })
  await expectBox(tray(page), { y: 802, height: 98 })
  // 48 tall, centred, 16 px above the table's lower edge (802)
  await expectBox(spreadBar(page), {
    x: (1440 - BAR_ARRANGE) / 2,
    y: 738,
    width: BAR_ARRANGE,
    height: 48,
  })
  await expectBox(spreadBar(page).locator('.pk-pager-label'), {
    width: 59.38,
  })
  // the Studio's parts: the layouts 283 (3 × 85, gaps 8, padding 6)
  await expectBox(
    spreadBar(page).locator('[aria-label="Layouts for this spread"]'),
    { width: 283, height: 32 },
  )
  await expect(
    spreadBar(page).getByRole('button', { name: 'Shuffle' }),
  ).toBeVisible()
  await expect(spreadBar(page)).toContainText('7–8 / 110')
  expect(await css(spreadBar(page), 'background-color')).toBe(SURFACE)
  // pages 7–8 on the table as pasteboard-workspace / Spread draws them (switch-accept C3)
  await expect(page.locator('.pk-ontable-paper')).toBeVisible()
})

test('A03 Design: the inspector slot 300, table 1140 × 804, the one-line tray, the bar under the spread in Design', async ({
  page,
}) => {
  await open(page, 'Design')
  await expectTopBarRight(page)
  await expectBox(btn(page, 'Whole book'), { x: 16 })
  await expectBox(btn(page, 'Thailand, summer 2026'), { x: 136 })
  // Design (600) is a pixel wider than Arrange: the Studio's row 3 reads 163 at 638.5
  await expectBox(modeSwitch(page), { x: 638.5, width: 163, height: 34 })
  await expect(
    modeSwitch(page).getByRole('radio', { name: 'Design' }),
  ).toBeChecked()
  await expectBox(table(page), { x: 0, y: 56, width: 1140, height: 804 })
  await expectBox(inspector(page), { x: 1140, y: 56, width: 300, height: 804 })
  expect(await css(inspector(page), 'background-color')).toBe(SURFACE)
  await expectBox(tray(page), { x: 0, y: 860, width: 1440, height: 40 })
  await expectBox(spreadBar(page), {
    x: (1140 - BAR_DESIGN) / 2,
    y: 796,
    width: BAR_DESIGN,
    height: 48,
  })
  // the Studio's parts (05b): tools 100, view 134, zoom 68 × 32 at 8 from the bar's end
  const b = await box(spreadBar(page))
  await expectBox(spreadBar(page).locator('[aria-label="Tools"]'), {
    width: 100,
  })
  await expectBox(spreadBar(page).locator('[aria-label="View"]'), {
    width: 134,
  })
  await expectBox(spreadBar(page).getByRole('button', { name: 'Zoom, 86 %' }), {
    x: b.x + b.width - 8 - 68,
    width: 68,
    height: 32,
  })
  await expect(
    spreadBar(page).getByRole('button', { name: 'Zoom, 86 %' }),
  ).toBeVisible()
})

test('the switch changes the mode and the layout; Back goes to the whole book', async ({
  page,
}) => {
  await open(page, 'Whole book')
  await modeSwitch(page).getByRole('radio', { name: 'Design' }).click()
  await expect(
    modeSwitch(page).getByRole('radio', { name: 'Design' }),
  ).toBeChecked()
  await expectBox(inspector(page), { x: 1140, width: 300 })
  await expectBox(table(page), { width: 1140, height: 804 })
  await expectBox(tray(page), { y: 860, height: 40 })
  await expectBox(spreadBar(page), { width: BAR_DESIGN, height: 48, y: 796 })
  await expect(btn(page, 'Whole book')).toBeVisible()

  await modeSwitch(page).getByRole('radio', { name: 'Arrange' }).click()
  await expect(inspector(page)).toHaveCount(0)
  await expectBox(table(page), { width: 1440, height: 746 })
  await expectBox(tray(page), { y: 802, height: 98 })
  await expectBox(spreadBar(page), { width: BAR_ARRANGE, y: 738 })

  await btn(page, 'Whole book').click()
  await expect(btn(page, 'Books')).toBeVisible()
  await expect(spreadBar(page)).toHaveCount(0)
  await expectBox(btn(page, 'Thailand, summer 2026'), { x: 100 })
})

test('the frame in the demo card is painted: the top bar, Finish, the tray', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/feature/${SLUG}?scenario=Spread`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const stage = page.locator('.pk-pg-stage')
  const finish = btn(page, 'Finish')
  await expect(finish).toBeVisible()
  const s = await box(stage)
  const f = await box(finish)
  const t = await box(tray(page))
  const [barPx, finishPx, trayPx] = await pixelsAt(stage, [
    { x: s.width / 2 - 300, y: 4 },
    { x: f.x - s.x + 4, y: f.y - s.y + f.height / 2 },
    { x: t.x - s.x + 8, y: t.y - s.y + t.height / 2 },
  ])
  expect(barPx?.slice(0, 3)).toEqual([250, 251, 248])
  expect(finishPx?.slice(0, 3)).toEqual([255, 212, 0])
  expect(trayPx?.slice(0, 3)).toEqual([250, 251, 248])
})

test('the registry: Top bar and Preview built with its three scenarios, the tray built, the photo bar row (R8)', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/`)
  const g = page.locator('.pk-idx-g[data-screen="frame"]')
  await expect(g.locator('.pk-idx-row')).toHaveCount(3)
  const built = g.locator(`.pk-idx-row[href="#/feature/${SLUG}"]`)
  await expect(built).toHaveAttribute('data-built', 'true')
  // R2 adds A04–A09, R3 A10–A12, R4 A13, R7 adds the zoom menu and the status line, R9 the Preview
  await expect(built.locator('.pk-idx-row-cell')).toHaveText('16 scenarios')
  expect(await css(built.locator('.pk-idx-row-name'), 'color')).toBe(
    'rgb(18, 19, 17)',
  )
  // the tray's row: built by item R5 (its scenarios are checked by kit-next-frame-tray)
  await expect(
    g.locator('.pk-idx-row[href="#/feature/editor-shell-filmstrip"]'),
  ).toHaveAttribute('data-built', 'true')
  // the feature page's scenario switch: the files, in their order (nine fold the switch into a select; its
  // measuring probe keeps the list)
  await page.goto(`${NEXT}#/feature/${SLUG}`)
  await expect(page.locator('.pk-pg-place')).toHaveText('1 of 16')
  await expect(page.locator('.pk-pg-probe [role="radio"]')).toHaveText([
    'Whole book',
    'Spread',
    'Design',
    'Making the book',
    'Unsaved changes',
    'Saving',
    'Not saved',
    'Rename',
    'Long title',
    'Window 1024',
    'Window 880',
    'More menu',
    'Shortcuts',
    'Zoom menu',
    'Status line',
    'Preview',
  ])
})
