import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's Finish sheet at rest (redesign stage rd-finish, item N1): Designer spec `rd-finish` 3 (FinishSheet,
// BookSide, OutcomeCard, ResultFoot), 4.1 (the box at rest), 5 (four pages) and its N1 check line. Numbers are the
// Studio's screen 13 and 25 as measured in `shared/design/rd-finish/out/measure.json`, sizes ≤ 0.5 px, colours exact.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const SURFACE = 'rgb(250, 251, 248)'
const PAPER = 'rgb(243, 244, 242)'
const SCRIM = 'rgba(232, 234, 230, 0.86)'
const DIALOG =
  'rgba(18, 19, 17, 0.1) 0px 0px 0px 1px, rgba(18, 19, 17, 0.45) 0px 40px 80px -30px'
const LIFTED =
  'rgba(18, 19, 17, 0.14) 0px 2px 2px 0px, rgba(18, 19, 17, 0.36) 0px 30px 50px -16px'
const EDGE = 'rgba(18, 19, 17, 0.16) 0px 0px 0px 1px'
const FONT = '"Schibsted Grotesk"'

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(sheet(page)).toBeVisible()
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

const css = (loc: Locator, props: readonly string[]) =>
  loc.evaluate(
    (el, ps) =>
      Object.fromEntries(
        ps.map((p) => [p, getComputedStyle(el).getPropertyValue(p)]),
      ),
    props,
  )

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
const cards = (page: Page) => sheet(page).locator('.pk-out')
const finishButton = (page: Page) =>
  page.locator('.pk-topbar').getByRole('button', { name: 'Finish' })

test('screen finish lists four pages in the manifest order; N1 builds FS01, PE03, IP02, SE01', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/`)
  const g = page
    .locator('.pk-idx-g')
    .filter({ has: page.locator('.pk-idx-g-name', { hasText: /^Finish$/ }) })
  await expect(g.locator('.pk-idx-row-slug')).toHaveText([
    'finish-sheet',
    'pdf-export',
    'in-app-publish',
    'static-export',
  ])
  await expect(g.locator('.pk-idx-row-name')).toHaveText([
    'The Finish sheet',
    'Print-ready PDF',
    'Publish online',
    'Save website to a folder',
  ])
  await expect(g.locator('.pk-idx-row[data-built="true"]')).toHaveCount(4)
  for (const [slug, scenario] of [
    ['pdf-export', 'To look at'],
    ['in-app-publish', 'At rest'],
    ['static-export', 'No folder'],
  ] as const) {
    await open(page, slug, scenario)
    await expectBox(sheet(page), { x: 200, y: 140, width: 1040, height: 620 })
    await expect(cards(page)).toHaveCount(3)
  }
})

test('FS01 At rest: the sheet, its title, the book, the cross at 1440 × 900 (13)', async ({
  page,
}) => {
  await open(page, 'finish-sheet', 'At rest')
  const scrim = page.locator('.pk-finish-scrim')
  await expectBox(scrim, { x: 0, y: 0, width: 1440, height: 900 })
  expect(await css(scrim, ['background-color'])).toEqual({
    'background-color': SCRIM,
  })
  await expect(sheet(page)).toHaveAttribute('aria-modal', 'true')
  await expect(sheet(page)).toHaveAccessibleDescription('Thailand, summer 2026')
  await expectBox(sheet(page), { x: 200, y: 140, width: 1040, height: 620 })
  expect(
    await css(sheet(page), ['background-color', 'border-radius', 'box-shadow']),
  ).toEqual({
    'background-color': SURFACE,
    'border-radius': '8px',
    'box-shadow': DIALOG,
  })
  // the right side: padding 36 36 28; Finish 800 26 / 26.52; the title line 14.5 / 400 --ink-2
  const h2 = sheet(page).getByRole('heading', { name: 'Finish', level: 2 })
  await expectBox(h2, { x: 636, y: 176, width: 568, height: 26.52 })
  expect(
    await css(h2, [
      'font-size',
      'font-weight',
      'line-height',
      'letter-spacing',
      'color',
      'font-family',
    ]),
  ).toMatchObject({
    'font-size': '26px',
    'font-weight': '800',
    'line-height': '26.52px',
    'letter-spacing': '-0.78px',
    color: INK,
  })
  expect((await css(h2, ['font-family']))['font-family']).toContain(FONT)
  const lede = sheet(page).locator('.pk-finish-lede')
  await expect(lede).toHaveText('Thailand, summer 2026')
  await expectBox(lede, { x: 636, y: 208.52, width: 568, height: 20.3 })
  expect(
    await css(lede, ['font-size', 'font-weight', 'line-height', 'color']),
  ).toEqual({
    'font-size': '14.5px',
    'font-weight': '400',
    'line-height': '20.3px',
    color: INK_2,
  })
  // the book's side: 400, --paper, radius 8 0 0 8; the book 300 × 225 lifted, centred in the first 620
  const side = sheet(page).locator('.pk-finish-book')
  await expectBox(side, { x: 200, y: 140, width: 400, height: 620 })
  expect(await css(side, ['background-color', 'border-radius'])).toEqual({
    'background-color': PAPER,
    'border-radius': '8px 0px 0px 8px',
  })
  const cover = side.locator('.pk-finish-book-cover')
  await expectBox(cover, { x: 250, y: 314.75, width: 300, height: 225 })
  expect((await css(cover, ['box-shadow']))['box-shadow']).toBe(LIFTED)
  await expect(side.locator('.pk-finish-crops > i')).toHaveCount(8)
  const facts = side.locator('.pk-finish-book-facts')
  await expect(facts.locator('span')).toHaveText([
    '28 × 21 cm',
    '110 pages',
    'Generic print shop',
  ])
  await expectBox(facts, { y: 314.75 + 225 + 34, height: 11.5 })
  expect(
    await css(facts, ['font-size', 'font-weight', 'color', 'column-gap']),
  ).toEqual({
    'font-size': '11.5px',
    'font-weight': '400',
    color: INK_2,
    'column-gap': '16px',
  })
  // the cross: 34 × 34 at 12, 12 from the top right
  await expectBox(sheet(page).getByRole('button', { name: 'Close' }), {
    x: 1194,
    y: 152,
    width: 34,
    height: 34,
  })
})

test('FS01 At rest: three cards with the rows of 13; IP02 and SE01 copy', async ({
  page,
}) => {
  await open(page, 'finish-sheet', 'At rest')
  await expect(cards(page)).toHaveCount(3)
  // the PDF card holds the sample's two rows (Designer Spec rd-demo-book 4): 60 shorter than the four of 13
  const want = [
    { y: 248.81, height: 205, title: 'Print-ready PDF', tw: 532 },
    { y: 463.81, height: 73.5, title: 'Publish online', tw: 440 },
    { y: 547.31, height: 73.5, title: 'Save website to a folder', tw: 388 },
  ]
  for (const [i, w] of want.entries()) {
    const card = cards(page).nth(i)
    await expectBox(card, { x: 636, y: w.y, width: 568, height: w.height })
    expect(await css(card, ['padding', 'border-radius', 'box-shadow'])).toEqual(
      { padding: '16px 18px', 'border-radius': '12px', 'box-shadow': EDGE },
    )
    const title = card.getByRole('heading', { level: 3 })
    await expect(title).toHaveText(w.title)
    await expect(card).toHaveAccessibleName(w.title)
    await expectBox(title, { x: 654, y: w.y + 16, width: w.tw, height: 21 })
    expect(
      await css(title, ['font-size', 'font-weight', 'line-height', 'color']),
    ).toEqual({
      'font-size': '15px',
      'font-weight': '600',
      'line-height': '21px',
      color: INK,
    })
  }
  // the PDF card: the four rows of 13, 30 each under a hairline; Show at the right
  const pdf = cards(page).nth(0)
  const rows = pdf.getByRole('list', { name: 'Check' }).locator('li')
  // each row starts with its hidden word (N2 rd-finish-check)
  await expect(rows).toHaveText([
    "Fine: 110 pages, within Generic's 20–120",
    /^To look at: 1 photo under 150 ppi\s*Show$/,
  ])
  for (let i = 0; i < 2; i++) {
    const row = rows.nth(i)
    await expectBox(row, { x: 654, y: 297.81 + 30 * i, width: 532, height: 30 })
    expect(
      await css(row, ['font-size', 'font-weight', 'line-height', 'border-top']),
    ).toEqual({
      'font-size': '13.5px',
      'font-weight': '500',
      'line-height': '18.9px',
      'border-top': '1px solid rgba(18, 19, 17, 0.1)',
    })
    await expectBox(row.locator('svg'), {
      x: 654,
      y: 306.31 + 30 * i,
      width: 14,
      height: 14,
    })
    await expectBox(row.locator('.pk-finish-check-t'), {
      x: 678,
      y: 303.86 + 30 * i,
    })
  }
  await expect(rows.nth(0).locator('svg')).toHaveAttribute('data-icon', 'tick')
  await expect(rows.nth(1).locator('svg')).toHaveAttribute('data-icon', 'tri')
  for (let i = 1; i < 2; i++)
    await expectBox(rows.nth(i).getByRole('link', { name: /^Show: / }), {
      x: 1153,
      y: 304.56 + 30 * i,
      width: 33,
      height: 17.5,
    })
  // Options closed: 32 between the hairlines, its summary at the right
  const opts = pdf.locator('.pk-finish-opts')
  await expectBox(opts, { x: 654, y: 357.81, width: 532, height: 32 })
  const sum = opts.locator('.pk-disc-sum')
  await expect(sum).toHaveText('Pages and cover, crop marks, no booklet')
  await expectBox(sum, { x: 967, y: 368.06, width: 219, height: 11.5 })
  expect(await css(sum, ['font-size', 'color'])).toEqual({
    'font-size': '11.5px',
    color: INK_2,
  })
  // Save PDF: the sheet's one yellow button, 14 under Options
  const save = pdf.getByRole('button', { name: 'Save PDF' })
  await expectBox(save, { x: 654, y: 403.81, width: 93, height: 34 })
  await expect(save).toHaveAttribute('data-form', 'main')
  await expect(sheet(page).locator('[data-form="main"]')).toHaveCount(1)
  // IP02 and SE01: the line 3 under the title, the button centred at the right
  const lines = [
    {
      card: cards(page).nth(1),
      text: '“Thailand, summer 2026” goes to photos.example.com',
      y: 503.81,
      w: 440,
      button: 'Publish',
      b: { x: 1108, y: 483.56, width: 78, height: 34 },
    },
    {
      card: cards(page).nth(2),
      text: 'Nothing is uploaded.',
      y: 587.31,
      w: 388,
      button: 'Choose folder…',
      b: { x: 1056, y: 567.06, width: 130, height: 34 },
    },
  ]
  for (const l of lines) {
    const line = l.card.locator('.pk-out-line')
    await expect(line).toHaveText(l.text)
    await expectBox(line, { x: 654, y: l.y, width: l.w, height: 17.5 })
    expect(
      await css(line, ['font-size', 'font-weight', 'line-height', 'color']),
    ).toEqual({
      'font-size': '12.5px',
      'font-weight': '400',
      'line-height': '17.5px',
      color: INK_2,
    })
    const b = l.card.getByRole('button', { name: l.button })
    await expectBox(b, l.b)
    await expect(b).toHaveAttribute('data-form', 'command')
  }
})

test('FS01 At rest: the cards are painted over the scrim', async ({ page }) => {
  await open(page, 'finish-sheet', 'At rest')
  await expect(sheet(page).locator('img')).toHaveJSProperty('complete', true)
  // points of the sheet (its own box): the book's side, the right side's ground, Save PDF's yellow beside its
  // word, a card's ring, the cover's photograph
  const [paper, ground, yellow, ring, photo] = await pixelsAt(sheet(page), [
    { x: 20, y: 600 },
    { x: 420, y: 600 },
    { x: 654 - 200 + 4, y: 403.81 - 140 + 17 },
    { x: 635 - 200, y: 560 - 140 },
    { x: 200, y: 314.75 - 140 + 100 },
  ])
  expect(paper?.slice(0, 3)).toEqual([243, 244, 242])
  expect(ground?.slice(0, 3)).toEqual([250, 251, 248])
  expect(yellow?.slice(0, 3)).toEqual([255, 212, 0])
  // the ring (ink 16 %) is darker than the surface beside it
  for (const c of ring?.slice(0, 3) ?? []) expect(c).toBeLessThan(240)
  expect(photo?.slice(0, 3)).not.toEqual([243, 244, 242])
})

test('the top edge stands at max(16, H / 2 − 310): 1440 × 700 and the short window of 25', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 700 })
  await open(page, 'finish-sheet', 'At rest')
  await expectBox(sheet(page), { x: 200, y: 40, width: 1040, height: 620 })
  await page.setViewportSize({ width: 1440, height: 560 })
  await expectBox(sheet(page), { x: 200, y: 16, width: 1040, height: 528 })
  await expectBox(sheet(page).locator('.pk-finish-book-cover'), {
    x: 250,
    y: 144.75,
  })
  await expectBox(cards(page).nth(0), { x: 636, y: 124.81, height: 205 })
})

test('focus on opening, the frame inert; Esc, the cross and the scrim close and focus returns to Finish', async ({
  page,
}) => {
  await open(page, 'finish-sheet', 'At rest')
  await expect(
    cards(page).nth(0).getByRole('button', { name: 'Save PDF' }),
  ).toBeFocused()
  await expect(page.locator('.pk-finish-under')).toHaveAttribute('inert', '')
  await page.keyboard.press('Escape')
  await expect(sheet(page)).toHaveCount(0)
  await expect(page.locator('.pk-finish-under')).not.toHaveAttribute('inert')
  await expect(finishButton(page)).toBeFocused()

  await page.reload()
  await expect(sheet(page)).toBeVisible()
  await sheet(page).getByRole('button', { name: 'Close' }).click()
  await expect(sheet(page)).toHaveCount(0)
  await expect(finishButton(page)).toBeFocused()

  await page.reload()
  await expect(sheet(page)).toBeVisible()
  // a press on the sheet itself does not close it; one on the scrim does
  await sheet(page).click({ position: { x: 420, y: 600 } })
  await expect(sheet(page)).toBeVisible()
  await page.mouse.click(100, 450)
  await expect(sheet(page)).toHaveCount(0)
  await expect(finishButton(page)).toBeFocused()
})
