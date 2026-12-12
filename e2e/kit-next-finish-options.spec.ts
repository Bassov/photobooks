import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's PDF Options (redesign stage rd-finish, item N3): Designer spec `rd-finish` 3 (PdfOptions), 4.3,
// 5 (PE06–PE09) and its N3 check line. Numbers are the Studio's `13b` as measured in
// `shared/design/rd-finish/out/measure.json` (the sheet of screen 13 at 1440 × 900: Options at 654, 417.81) and
// board `45` figs 3 and 5 (the two-line body, the switch off). Sizes ≤ 0.5 px, colours exact.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
/** The Options row's top edge (its hairline) in the sheet of screen 13. */
const TOP = 417.81
/** The body's top edge: the hairline, the 32 px head. */
const BODY = TOP + 33

const SENTENCE = {
  none: '110 pages in one file. The cover in another, 62 × 24 cm with its spine.',
  trim: '110 pages in one file, at the trim size. The cover in another, 62 × 24 cm with its spine.',
  two: 'For a printer that prints both sides: 110 pages on 28 sheets, to fold and staple. No cover file.',
  four: 'For a printer that prints both sides: 110 pages on 14 sheets, to cut, fold and staple. No cover file.',
} as const

const SUMMARY = {
  none: 'Pages and cover, crop marks, no booklet',
  trim: 'Pages and cover, no marks, no booklet',
  two: 'Booklet of 2 pages a side, crop marks, no cover',
  four: 'Booklet of 4 pages a side, no marks, no cover',
} as const

/** The cover's rows of PE04 (May refuse). */
const COVER_ROWS = [
  'The cover’s title font did not load',
  'The spine text is longer than the spine and is cut',
  'The front cover has no photo and prints in the cover’s colour',
] as const

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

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
const opts = (page: Page) => pdf(page).locator('.pk-finish-opts')
const head = (page: Page) =>
  opts(page).getByRole('button', { name: /^Options/ })
const body = (page: Page) => opts(page).locator('.pk-disc-b')
const booklet = (page: Page) =>
  opts(page).getByRole('radiogroup', { name: 'Booklet' })
const bleed = (page: Page) =>
  opts(page).getByRole('switch', { name: 'Bleed and crop marks' })
const note = (page: Page) => opts(page).locator('.pk-finish-optnote')
const value = (page: Page) => opts(page).locator('.pk-finish-opts-v')
const rows = (page: Page) =>
  pdf(page).getByRole('list', { name: 'Check' }).locator('li')

test('PE06 Options open: the body 106.13, its rows, the segmented control, the switch, the line', async ({
  page,
}) => {
  await open(page, 'Options open')
  await expect(head(page)).toHaveAttribute('aria-expanded', 'true')
  // the head is 32 open (30 closed), the body under it, the hairline under the body
  await expectBox(head(page), { x: 654, y: TOP + 1, width: 532, height: 32 })
  await expectBox(body(page), { x: 654, y: BODY, width: 532, height: 106.13 })
  expect(await css(body(page), ['padding'])).toEqual({
    padding: '4px 0px 12px 19px',
  })
  await expectBox(opts(page).locator('.pk-disc'), { y: TOP, height: 140.13 })
  expect(
    await css(opts(page).locator('.pk-disc'), [
      'border-top-width',
      'border-bottom-width',
    ]),
  ).toEqual({ 'border-top-width': '1px', 'border-bottom-width': '1px' })
  // the card: 265 closed, 373.13 open with one line; the sheet grows to 676.94
  await expectBox(pdf(page), { x: 636, y: 248.81, height: 373.13 })
  await expectBox(sheet(page), { y: 140, height: 676.94 })

  // Booklet: the label in 136, the segmented control 369 × 30 filling the row; None picked
  const r = opts(page).locator('.pk-finish-opts-r')
  await expectBox(r.nth(0), { x: 673, y: BODY + 4, width: 513, height: 30 })
  await expectBox(r.nth(1), { x: 673, y: BODY + 40, width: 513, height: 28 })
  const label = opts(page).locator('.pk-finish-opts-l')
  await expect(label).toHaveText('Booklet')
  await expectBox(label, { x: 673, y: BODY + 10.25, width: 136, height: 17.5 })
  expect(
    await css(label, ['font-size', 'font-weight', 'line-height', 'color']),
  ).toEqual({
    'font-size': '12.5px',
    'font-weight': '400',
    'line-height': '17.5px',
    color: INK_2,
  })
  await expectBox(booklet(page), {
    x: 817,
    y: BODY + 4,
    width: 369,
    height: 30,
  })
  const items = booklet(page).getByRole('radio')
  await expect(items).toHaveText(['None', '2 pages a side', '4 pages a side'])
  await expect(items.nth(0)).toHaveAttribute('aria-checked', 'true')

  // Bleed and crop marks: the switch 30 × 18 on, then the shop's bleed 4 px past the gap
  await expect(bleed(page)).toBeChecked()
  const swLabel = opts(page).locator('.pk-finish-opts-sw .pk-switch-label')
  await expectBox(swLabel, {
    x: 673,
    y: BODY + 45.25,
    width: 136,
    height: 17.5,
  })
  expect(await css(swLabel, ['font-size', 'font-weight', 'color'])).toEqual({
    'font-size': '12.5px',
    'font-weight': '400',
    color: INK_2,
  })
  const track = opts(page).locator('.pk-switch-track')
  await expectBox(track, { x: 817, y: BODY + 45, width: 30, height: 18 })
  expect(await css(track, ['background-color', 'border-radius'])).toEqual({
    'background-color': INK,
    'border-radius': '9px',
  })
  await expect(value(page)).toHaveText('3 mm, from Generic')
  await expectBox(value(page), {
    x: 859,
    y: BODY + 48.25,
    width: 108,
    height: 11.5,
  })
  expect(await css(value(page), ['font-size', 'font-weight', 'color'])).toEqual(
    {
      'font-size': '11.5px',
      'font-weight': '400',
      color: INK_2,
    },
  )

  // the line that says what is made: 12.5 / 1.45, 2 above
  await expect(note(page)).toHaveText(SENTENCE.none)
  await expectBox(note(page), {
    x: 673,
    y: BODY + 76,
    width: 513,
    height: 18.13,
  })
  expect(
    await css(note(page), ['font-size', 'font-weight', 'line-height', 'color']),
  ).toEqual({
    'font-size': '12.5px',
    'font-weight': '400',
    'line-height': '18.125px',
    color: INK_2,
  })

  // no radio input and no tick box in the card (D10.1): the switch is react-aria's `role="switch"`
  await expect(pdf(page).locator('input[type=radio]')).toHaveCount(0)
  await expect(pdf(page).getByRole('checkbox')).toHaveCount(0)
  await expect(
    pdf(page).locator('input[type=checkbox]:not([role=switch])'),
  ).toHaveCount(0)
})

test('PE07–PE09: the switch off, the booklets, the line in one and two lines', async ({
  page,
}) => {
  await open(page, 'No bleed')
  await expect(bleed(page)).not.toBeChecked()
  await expect(value(page)).toHaveText('Trim size, no marks')
  await expectBox(value(page), { x: 859, width: 105 })
  expect(
    await css(opts(page).locator('.pk-switch-track'), ['background-color']),
  ).toEqual({
    'background-color': 'rgba(18, 19, 17, 0.22)',
  })
  await expect(note(page)).toHaveText(SENTENCE.trim)
  await expectBox(body(page), { y: BODY, height: 106.13 })

  await open(page, 'Booklet, 2 a side')
  await expect(
    booklet(page).getByRole('radio', { name: '2 pages a side' }),
  ).toHaveAttribute('aria-checked', 'true')
  await expect(bleed(page)).toBeChecked()
  await expect(note(page)).toHaveText(SENTENCE.two)
  await expectBox(body(page), { y: BODY, height: 106.13 })
  await expectBox(note(page), { y: BODY + 76, height: 18.13 })
  await expectBox(pdf(page), { height: 373.13 })

  await open(page, 'Booklet, 4 a side, no bleed')
  await expect(
    booklet(page).getByRole('radio', { name: '4 pages a side' }),
  ).toHaveAttribute('aria-checked', 'true')
  await expect(bleed(page)).not.toBeChecked()
  await expect(note(page)).toHaveText(SENTENCE.four)
  await expectBox(body(page), { y: BODY, height: 124.25 })
  await expectBox(note(page), {
    x: 673,
    y: BODY + 76,
    width: 513,
    height: 36.25,
  })
  await expectBox(pdf(page), { height: 391.25 })
})

test('the four summaries: closed, the row says the setting at the right', async ({
  page,
}) => {
  const cases = [
    ['Options open', SUMMARY.none],
    ['No bleed', SUMMARY.trim],
    ['Booklet, 2 a side', SUMMARY.two],
    ['Booklet, 4 a side, no bleed', SUMMARY.four],
  ] as const
  for (const [scenario, words] of cases) {
    await open(page, scenario)
    await head(page).click()
    await expect(head(page)).toHaveAttribute('aria-expanded', 'false')
    await expect(body(page)).toBeHidden()
    // closed: 32 between the hairlines, the card back to 265
    await expectBox(opts(page), { x: 654, y: TOP, width: 532, height: 32 })
    await expectBox(pdf(page), { height: 265 })
    const sum = opts(page).locator('.pk-disc-sum')
    await expect(sum).toHaveText(words)
    const b = await sum.boundingBox()
    expect(Math.abs((b?.x ?? 0) + (b?.width ?? 0) - 1186)).toBeLessThanOrEqual(
      0.5,
    )
    await expectBox(sum, { y: 428.06, height: 11.5 })
    expect(await css(sum, ['font-size', 'color'])).toEqual({
      'font-size': '11.5px',
      color: INK_2,
    })
  }
})

test('picking: the summary and the line follow at once, the setting is kept through closing', async ({
  page,
}) => {
  await open(page, 'To look at')
  await expect(opts(page).locator('.pk-disc-sum')).toHaveText(SUMMARY.none)
  await head(page).click()
  await expect(body(page)).toBeVisible()
  // the list at rest is the sample's two rows, 60 shorter than the four of `13b`
  await expectBox(body(page), { y: BODY - 60, height: 106.13 })

  await booklet(page).getByRole('radio', { name: '4 pages a side' }).click()
  await opts(page).getByText('Bleed and crop marks').click()
  await expect(bleed(page)).not.toBeChecked()
  await expect(value(page)).toHaveText('Trim size, no marks')
  await expect(note(page)).toHaveText(SENTENCE.four)
  await expectBox(body(page), { height: 124.25 })

  // the keyboard: the switch takes Space, the segmented control the arrows
  await bleed(page).focus()
  await page.keyboard.press('Space')
  await expect(bleed(page)).toBeChecked()
  await booklet(page).getByRole('radio', { name: '4 pages a side' }).focus()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Enter')
  await expect(note(page)).toHaveText(SENTENCE.two)

  await head(page).click()
  await expect(opts(page).locator('.pk-disc-sum')).toHaveText(SUMMARY.two)
  await head(page).click()
  await expect(
    booklet(page).getByRole('radio', { name: '2 pages a side' }),
  ).toHaveAttribute('aria-checked', 'true')
  await expect(bleed(page)).toBeChecked()
})

test('the cover’s rows leave the list with a booklet, painted gone, and come back with None', async ({
  page,
}) => {
  await open(page, 'May refuse')
  await expect(rows(page)).toHaveCount(9)
  const list = pdf(page).getByRole('list', { name: 'Check' })
  for (const t of COVER_ROWS) await expect(list).toContainText(t)
  // where the cover's sentences are painted now
  const at = await Promise.all(
    COVER_ROWS.map(async (t) => {
      const b = await list
        .locator('.pk-finish-check-t', { hasText: t })
        .boundingBox()
      if (b === null) throw new Error(`no box: ${t}`)
      return { x: b.x + 8, y: b.y + b.height / 2 }
    }),
  )

  await head(page).click()
  await booklet(page).getByRole('radio', { name: '2 pages a side' }).click()
  await expect(rows(page)).toHaveCount(6)
  for (const t of COVER_ROWS) await expect(list).not.toContainText(t)
  // paint: what stands at those points now is not a cover's sentence
  const painted = await page.evaluate(
    (pts) =>
      pts.map((p) =>
        document
          .elementsFromPoint(p.x, p.y)
          .map((el) => el.closest('li')?.textContent ?? '')
          .join('|'),
      ),
    at,
  )
  for (const words of painted)
    for (const t of COVER_ROWS) expect(words).not.toContain(t)
  // the line under the list stays: rows that may refuse are left
  await expect(pdf(page).locator('.pk-finish-checknote')).toBeVisible()

  await booklet(page).getByRole('radio', { name: 'None' }).click()
  await expect(rows(page)).toHaveCount(9)
  for (const t of COVER_ROWS) await expect(list).toContainText(t)
})
