import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's master texts (redesign stage rd-masters, item M11): Designer spec `rd-masters` 3 (`TextSection` on a
// master: `Insert` offers `Title` 41 and `Spread` 55, no `From photo`, 213 tall; `Frame` 274 with `layer 1 of 2`),
// 4.4 (a text on its own master: selected, typed, drawn with the Text tool; the live part `Spread`; a `#` chip takes
// no pointer and no hover line), 5 (ME04, ME06–ME08), 6 (M11) as the addendum `rd-masters-1` 5, 6 changes it (ME04
// and ME08 `sides`: four handles 6.5 px out of the middles of the head's sides, none meeting its box; new ME10 at
// 260 %: `line`, eight); Studio `10c`, `10e`, `53` row 3. 1440 × 900, ≤ 0.5 px.

const NEXT = '/uikit/'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/parent-spreads?scenario=${encodeURIComponent(scenario)}`,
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
    `${what}: ${String(got)} vs ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

const surface = (page: Page) => page.locator('.pk-master-edit')
const frame = (page: Page, id: string) =>
  page.locator(`.pk-design-frame[data-frame="${id}"]`)
const picked = (page: Page) => page.locator('.pk-design-frame[data-selected]')
const handleSet = (page: Page) => page.locator('.pk-handles')
const handles = (page: Page) => page.locator('.pk-handle')
const selectedLine = (page: Page) =>
  page.locator('.pk-frame-outline[data-state="selected"]')
const hoverLine = (page: Page) =>
  page.locator('.pk-frame-outline[data-state="hover"]')
const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const header = (page: Page) => panel(page).locator('.pk-insp-h')
const insert = (page: Page) =>
  panel(page).getByRole('group', { name: 'Insert' }).getByRole('button')
const section = (page: Page, title: string) =>
  panel(page)
    .locator('.pk-sec')
    .filter({ has: page.getByRole('heading', { name: title, exact: true }) })
const texts = (page: Page) => surface(page).locator('.pk-text-frame')
const chips = (page: Page) => page.locator('.pk-mo-chip')
const table = (page: Page) => page.locator('.pk-design-table')
const rowPaper = (page: Page, letter: string) =>
  page.locator(`.pk-mrow .pk-mcell[data-letter="${letter}"] .pk-master-paper`)

/** The `line` set: the eight on the frame's edge, in their order (rd-design `HANDLES`). */
const LINE: readonly (readonly [string, number, number])[] = [
  ['nw', 0, 0],
  ['n', 0.5, 0],
  ['ne', 1, 0],
  ['w', 0, 0.5],
  ['e', 1, 0.5],
  ['sw', 0, 1],
  ['s', 0.5, 1],
  ['se', 1, 1],
]

/** The handles' ids and centres from the frame's left top. */
async function handleCentres(page: Page, of: { x: number; y: number }) {
  return handles(page).evaluateAll(
    (els, o) =>
      els.map((el) => {
        const r = el.getBoundingClientRect()
        return {
          id: (el as HTMLElement).dataset.handle ?? '',
          x: r.x + r.width / 2 - o.x,
          y: r.y + r.height / 2 - o.y,
          w: r.width,
          h: r.height,
        }
      }),
    of,
  )
}

/** ME04 / ME08: four handles of the `sides` set, 6.5 px out of the middles of the head's sides; each one's 12 × 12
 *  (with its ring) begins 0.5 px outside the head's box; painted: the hit stack at its centre is its own hit, its
 *  middle `--surface`, its ring ink. */
async function sides(
  page: Page,
  head: { x: number; y: number; width: number; height: number },
) {
  await expect(handleSet(page)).toHaveAttribute('data-handles', 'sides')
  await expect(handles(page)).toHaveCount(4)
  const got = await handleCentres(page, head)
  const want: Record<string, [number, number]> = {
    n: [head.width / 2, -6.5],
    e: [head.width + 6.5, head.height / 2],
    s: [head.width / 2, head.height + 6.5],
    w: [-6.5, head.height / 2],
  }
  expect(got.map((h) => h.id)).toEqual(['n', 'e', 's', 'w'])
  for (const h of got) {
    const [x, y] = want[h.id] ?? [0, 0]
    near(h.x, x, `${h.id} x`)
    near(h.y, y, `${h.id} y`)
    near(h.w, 9, `${h.id} w`)
    // none meets the head's box: its ring's 12 px stand 0.5 px clear
    const clear =
      h.x + 6 <= 0 ||
      h.x - 6 >= head.width ||
      h.y + 6 <= 0 ||
      h.y - 6 >= head.height
    expect(clear, `${h.id} clear of the head`).toBe(true)
  }
  // painted on top, as drawn
  const hits = await page.evaluate(
    (pts) =>
      pts.map(([x, y]) => {
        const el = document.elementFromPoint(x, y)
        return (
          el?.closest<HTMLElement>('[data-hit]')?.dataset.hit ??
          el?.className ??
          ''
        )
      }),
    got.map((h) => [head.x + h.x, head.y + h.y] as const),
  )
  expect(hits).toEqual(['n', 'e', 's', 'w'])
  const n = got[0] ?? { x: 0, y: 0 }
  const shot = surface(page)
  const s = await box(shot)
  // the 1.5 px ring at a sub-pixel place is shared by two pixel columns: the darkest of the samples across it, on
  // both sides of the handle
  const [mid = [], ...rings] = await pixelsAt(shot, [
    { x: head.x - s.x + n.x, y: head.y - s.y + n.y },
    ...[-5.7, -5.2, -4.7, 4.2, 4.7, 5.2, 5.7].map((dx) => ({
      x: head.x - s.x + n.x + dx,
      y: head.y - s.y + n.y,
    })),
  ])
  expect(
    Math.min(mid[0] ?? 0, mid[1] ?? 0, mid[2] ?? 0),
    'handle ground',
  ).toBeGreaterThan(235)
  expect(
    Math.min(
      ...rings.map((ring) =>
        Math.max(ring[0] ?? 255, ring[1] ?? 255, ring[2] ?? 255),
      ),
    ),
    'handle ring',
  ).toBeLessThan(90)
}

/** The panel of master A's left head (`10c`, `10e`). */
async function headPanel(page: Page) {
  await expect(header(page)).toContainText('Text')
  await expect(header(page)).toContainText('Master A, left page')
  await expect(insert(page)).toHaveText(['Title', 'Spread'])
  near((await box(insert(page).nth(0))).width, 41, 'Title token')
  near((await box(insert(page).nth(1))).width, 55, 'Spread token')
  await expect(
    panel(page).getByRole('button', { name: /From photo/ }),
  ).toHaveCount(0)
  await expect(panel(page)).toContainText('layer 1 of 2')
  near((await box(section(page, 'Text'))).height, 213, 'Text section')
  near((await box(section(page, 'Frame'))).height, 274, 'Frame section')
}

test('ME08: the left running head selected at Fit: sides, four handles outside its line, its panel', async ({
  page,
}) => {
  await open(page, 'Item selected at Fit')
  const head = await box(frame(page, 'head-l'))
  near(head.x, 75.94, 'head x')
  near(head.y, 271.52, 'head y')
  // as wide as the page's type area, 244 of 560 mm (M279, Round 93 hand-off C4; `10e`'s 150.17 cut the title)
  near(head.width, 460.11, 'head w')
  near(head.height, 16.23, 'head h')
  await expect(frame(page, 'head-l')).toHaveAttribute('data-selected', '')
  await expect(selectedLine(page)).toHaveCount(1)
  // the 2 px line: ink 2 px outside the box's left edge, in its middle
  const line = await box(selectedLine(page))
  near(line.width, head.width, 'line w')
  await sides(page, head)
  await headPanel(page)
  // the head says the book's title, in the running head's type
  await expect(texts(page).first()).toHaveText('Thailand, summer 2026')
  await expect(texts(page).first().locator('.pk-text-frame-box')).toHaveCSS(
    'text-transform',
    'uppercase',
  )
})

test('ME04: the head selected at 160 %: sides, four handles 6.5 px out', async ({
  page,
}) => {
  await open(page, 'Item selected')
  const head = frame(page, 'head-l')
  await expect.poll(async () => Math.round((await box(head)).width)).toBe(856)
  const b = await box(head)
  near(b.x, 159.13, 'head x')
  near(b.y, 157.69, 'head y')
  near(b.width, 856, 'head w')
  near(b.height, 30.23, 'head h')
  await expect(page.locator('.pk-spreadbar')).toContainText('160 %')
  await sides(page, b)
  await headPanel(page)
})

test('ME10: the head selected at 260 %: line, eight handles on its edge', async ({
  page,
}) => {
  await open(page, 'Item selected at 260 %')
  const head = frame(page, 'head-l')
  await expect.poll(async () => Math.round((await box(head)).width)).toBe(1387)
  const b = await box(head)
  near(b.x, 159.13, 'head x')
  near(b.y, 157.69, 'head y')
  near(b.width, 1387, 'head w')
  near(b.height, 48.9, 'head h')
  expect(b.height).toBeGreaterThanOrEqual(48)
  await expect(handleSet(page)).toHaveAttribute('data-handles', 'line')
  await expect(handles(page)).toHaveCount(8)
  const got = await handleCentres(page, b)
  expect(got.map((h) => h.id)).toEqual(LINE.map(([id]) => id))
  for (const [k, [id, fx, fy]] of LINE.entries()) {
    near(got[k]?.x ?? -99, fx * b.width, `${id} x`)
    near(got[k]?.y ?? -99, fy * b.height, `${id} y`)
  }
})

test('the # chips are not frames: no pointer, no hover line, a click selects nothing', async ({
  page,
}) => {
  await open(page, 'Item selected at Fit')
  await expect(chips(page)).toHaveCount(2)
  const chip = await box(chips(page).first())
  const cx = chip.x + chip.width / 2
  const cy = chip.y + chip.height / 2
  // painted: the chip's ink and ground stand there
  const s = await box(surface(page))
  const across = await pixelsAt(
    surface(page),
    Array.from({ length: Math.floor(chip.width) - 2 }, (_, k) => ({
      x: chip.x - s.x + 1 + k,
      y: cy - s.y,
    })),
  )
  expect(Math.min(...across.map((p) => p[0] ?? 255)), 'the # ink').toBeLessThan(
    120,
  )
  // the pointer meets the page under it, not the chip and no frame
  const hit = await page.evaluate(
    ([x, y]) =>
      document.elementsFromPoint(x, y).map((el) => ({
        chip: el.classList.contains('pk-mo-chip'),
        frame: el.closest('[data-frame]') !== null,
      })),
    [cx, cy] as const,
  )
  expect(hit.some((h) => h.chip || h.frame)).toBe(false)
  await page.mouse.move(cx, cy)
  await expect(hoverLine(page)).toHaveCount(0)
  await page.mouse.click(cx, cy)
  await expect(picked(page)).toHaveCount(0)
  await expect(handles(page)).toHaveCount(0)
  await expect(header(page)).toContainText('Master A')
  await expect(header(page)).not.toContainText('left page')
})

test('ME08: Insert Spread reads the first spread that takes the master; Esc lets go, then leaves', async ({
  page,
}) => {
  await open(page, 'Item selected at Fit')
  await insert(page).nth(1).click()
  await expect(texts(page).first()).toHaveText('Thailand, summer 2026Pages 3–4')
  await table(page).focus()
  await page.keyboard.press('Escape')
  await expect(picked(page)).toHaveCount(0)
  await expect(page.locator('.pk-band')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.pk-band')).toHaveCount(0)
  // the row's picture of A says it too
  await expect(
    rowPaper(page, 'A').locator('.pk-text-frame').first(),
  ).toHaveText('Thailand, summer 2026Pages 3–4')
})

test('ME06: Chapter title typed in: typing changes B on the page and its picture in the row', async ({
  page,
}) => {
  await open(page, 'Chapter title typed in')
  await expect(frame(page, 'title')).toHaveAttribute('data-selected', '')
  await expect(surface(page).locator('.pk-text-caret')).toHaveCount(1)
  await expect(header(page)).toContainText('Master B, left page')
  // the title fits its box: no `+` of text left out
  await expect(surface(page).locator('.pk-text-over')).toHaveCount(0)
  await expect(insert(page)).toHaveText(['Title', 'Spread'])
  await page.keyboard.type(' one')
  await expect(texts(page).first()).toHaveText('Chapter title one')
  // Spread on B reads 1–2
  await insert(page).nth(1).click()
  await expect(texts(page).first()).toContainText('Pages 1–2')
  await table(page).focus()
  await page.keyboard.press('Escape')
  await expect(surface(page).locator('.pk-text-caret')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(picked(page)).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.locator('.pk-band')).toHaveCount(0)
  const title = rowPaper(page, 'B').locator('.pk-text-frame')
  await expect(title).toHaveText('Chapter title onePages 1–2')
  // painted: the title's ink in the row
  const paper = rowPaper(page, 'B')
  const t = await box(title)
  const p = await box(paper)
  const across = await pixelsAt(
    paper,
    Array.from({ length: 30 }, (_, k) => ({
      x: t.x - p.x + 2 + k,
      y: t.y - p.y + t.height / 2,
    })),
  )
  expect(
    Math.min(...across.map((px) => px[0] ?? 255)),
    'B title ink',
  ).toBeLessThan(180)
})

test('ME07: a text drawn on a master; the Text tool draws one with a drag and with a click', async ({
  page,
}) => {
  await open(page, 'A text drawn on a master')
  await expect(frame(page, 'drawn')).toHaveAttribute('data-selected', '')
  await expect(header(page)).toContainText('Master A, right page')
  await expect(panel(page)).toContainText('layer 3 of 3')
  await expect(
    surface(page).locator('.pk-text-frame[data-style="body"]'),
  ).toHaveText('Day one')

  await open(page, 'Master A')
  await expect(texts(page)).toHaveCount(2)
  await table(page).focus()
  await page.keyboard.press('t')
  await expect(table(page)).toHaveAttribute('data-tool', 'text')
  await page.mouse.move(700, 380)
  await page.mouse.down()
  await page.mouse.move(760, 400)
  await page.mouse.move(820, 430)
  await page.mouse.up()
  await expect(texts(page)).toHaveCount(3)
  await expect(table(page)).not.toHaveAttribute('data-tool', 'text')
  await page.keyboard.type('Hi')
  await expect(
    surface(page).locator('.pk-text-frame[data-style="body"]'),
  ).toHaveText('Hi')
  await expect(header(page)).toContainText('Master A, right page')
  // the bar's Text tool, a click: a 60 × 14 mm frame
  await page.keyboard.press('Escape')
  await page
    .locator('.pk-spreadbar')
    .getByRole('radio', { name: 'Text', exact: true })
    .click()
  await page.mouse.click(200, 500)
  await expect(texts(page)).toHaveCount(4)
  const made = await box(page.locator('.pk-design-frame[data-selected]'))
  near(made.width, (60 / 560) * 1056, 'click frame w')
  near(made.height, (14 / 210) * 396, 'click frame h')
})

test('a master just made has no text; the Text tool draws its first', async ({
  page,
}) => {
  await open(page, 'New master')
  await expect(texts(page)).toHaveCount(0)
  await table(page).focus()
  await page.keyboard.press('t')
  await page.mouse.click(300, 400)
  await expect(texts(page)).toHaveCount(1)
  await expect(header(page)).toContainText('Master C, left page')
  await expect(panel(page)).toContainText('layer 1 of 1')
})
