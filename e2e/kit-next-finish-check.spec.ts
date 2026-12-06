import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's check list in the PDF card (redesign stage rd-finish, item N2): Designer spec `rd-finish` 3
// (CheckList), 4.2, 5 (PE01, PE02, PE04, PE05) and its N2 check line. Numbers are the Studio's board `45` and the
// case `long-1440x900` as measured in `shared/design/rd-finish/out/measure.json`, moved into the sheet of screen 13:
// a list on the board stands at 626, 111 and the sheet's at 654, 297.81 (+28, +186.81). Sizes ≤ 0.5 px, colours
// exact.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const INK_3 = 'rgb(142, 146, 139)'
const DX = 28
const DY = 186.81
/** The sheet's first row, its top edge. */
const ROW_Y = 111 + DY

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

const css = (loc: Locator, props: readonly string[], pseudo?: string) =>
  loc.evaluate(
    (el, [ps, pe]) =>
      Object.fromEntries(
        ps.map((p) => [p, getComputedStyle(el, pe).getPropertyValue(p)]),
      ),
    [props, pseudo ?? null] as const,
  )

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
const pdf = (page: Page) => sheet(page).locator('.pk-out').nth(0)
const list = (page: Page) => pdf(page).getByRole('list', { name: 'Check' })
const rows = (page: Page) => list(page).locator('li')
const frame = (page: Page) => page.locator('.pk-frame')

const WORD = {
  refuse: 'A print shop may refuse:',
  look: 'To look at:',
  told: 'Note:',
} as const

/** Board `45` fig 4 (the right column), in the list's order: the kind, the sentence, its width, its weight and
 *  colour, the pages' words. */
const REFUSE = [
  [
    'refuse',
    'Lulu Photo book prints 24 pages or more. This book has 20.',
    379,
    '',
  ],
  [
    'refuse',
    '2 photos are missing and print as empty frames',
    305,
    'pages 3, 12',
  ],
  ['refuse', '1 photo under 100 ppi', 133, 'page 9'],
  ['look', '3 photos under 150 ppi', 142, 'pages 2, 7, 15'],
  ['look', '2 photos are not sRGB, their colours may shift', 293, 'pages 5, 6'],
  ['look', 'The cover’s title font did not load', 210, ''],
  ['look', 'The spine text is longer than the spine and is cut', 306, ''],
  ['told', '1 empty text frame', 120, 'page 12'],
  [
    'told',
    'The front cover has no photo and prints in the cover’s colour',
    387,
    '',
  ],
] as const
const ROWS = REFUSE.map(([kind, text, width, pages], i) => ({
  i,
  kind,
  text,
  width,
  // the hidden word, the sentence, the pages, Show
  all: `${WORD[kind]} ${text}${pages}Show`,
  weight: kind === 'refuse' ? '600' : '500',
  color: kind === 'told' ? INK_2 : INK,
}))
/** The rows with pages: their index, x and width on the board. */
const PAGES = [
  [1, 1044, 59],
  [2, 1067, 36],
  [3, 1034, 69],
  [4, 1048, 55],
  [7, 1063, 40],
] as const

test('PE04 May refuse: three kinds in order, the pages at the right, Show, the line under the list', async ({
  page,
}) => {
  await open(page, 'May refuse')
  const r = rows(page)
  await expect(r).toHaveText(ROWS.map((x) => x.all))
  // the card: 463.25 tall as on the board (nine rows, the line, Options, Save PDF)
  await expectBox(pdf(page), { x: 636, height: 463.25 })
  for (const { i, kind, text, width, weight, color } of ROWS) {
    const row = r.nth(i)
    await expect(row).toHaveAttribute('data-kind', kind)
    await expectBox(row, { x: 654, y: ROW_Y + 30 * i, width: 532, height: 30 })
    const t = row.locator('.pk-finish-check-t')
    await expectBox(t, { x: 650 + DX, y: ROW_Y + 6.05 + 30 * i, width })
    expect(
      await css(t, ['font-size', 'font-weight', 'line-height', 'color']),
    ).toEqual({
      'font-size': '13.5px',
      'font-weight': weight,
      'line-height': '18.9px',
      color,
    })
    await expectBox(row.getByRole('link', { name: `Show: ${text}` }), {
      x: 1125 + DX,
      y: ROW_Y + 6.75 + 30 * i,
      width: 33,
      height: 17.5,
    })
  }
  for (const [i, x, width] of PAGES) {
    const p = r.nth(i).locator('.pk-finish-check-pages')
    await expectBox(p, { x: x + DX, y: ROW_Y + 7.45 + 30 * i, width })
    expect(await css(p, ['font-size', 'font-weight', 'color'])).toEqual({
      'font-size': '11.5px',
      'font-weight': '400',
      color: INK_2,
    })
  }
  // the marks: the triangle on seven rows, the 4 px --ink-3 dot in the mark's 14 px place on the two told
  for (let i = 0; i < 7; i++) {
    await expect(r.nth(i).locator('svg')).toHaveAttribute('data-icon', 'tri')
    await expectBox(r.nth(i).locator('svg'), {
      x: 654,
      y: ROW_Y + 8.5 + 30 * i,
      width: 14,
    })
  }
  for (const i of [7, 8]) {
    const dot = r.nth(i).locator('.pk-finish-check-dot')
    await expect(r.nth(i).locator('svg')).toHaveCount(0)
    await expectBox(dot, {
      x: 654,
      y: ROW_Y + 8.5 + 30 * i,
      width: 14,
      height: 14,
    })
    expect(
      await css(
        dot,
        ['width', 'height', 'background-color', 'border-radius'],
        '::before',
      ),
    ).toEqual({
      width: '4px',
      height: '4px',
      'background-color': INK_3,
      'border-radius': '50%',
    })
  }
  // the line under the list: 24 in, 12.5 / 1.45 --ink-2, two lines, then the Options row
  const note = pdf(page).locator('.pk-finish-checknote')
  await expect(note).toHaveText(
    'A print shop may refuse the PDF until the rows in bold are fixed. It can still be saved, as a proof.',
  )
  await expectBox(note, { x: 654, y: 381 + DY, width: 532, height: 48.25 })
  expect(
    await css(note, [
      'font-size',
      'font-weight',
      'line-height',
      'color',
      'padding',
    ]),
  ).toEqual({
    'font-size': '12.5px',
    'font-weight': '400',
    'line-height': '18.125px',
    color: INK_2,
    padding: '2px 0px 10px 24px',
  })
  await expectBox(pdf(page).locator('.pk-finish-opts'), { y: 381 + DY + 48.25 })
})

test('PE04 May refuse: the rows are painted, the dot in --ink-3, the hidden words are not', async ({
  page,
}) => {
  await open(page, 'May refuse')
  const ul = list(page)
  // points of the list's box: a 3 × 3 patch on the dot's middle on rows 7 and 8 (its closest pixel is the dot's
  // own, the rest are its antialiased edge); the 10 px between the mark and the sentence on every row (where a
  // painted hidden word would show); the triangle's lower half on rows 0 and 3
  const patch = (i: number) =>
    [-1, 0, 1].flatMap((dy) =>
      [-1, 0, 1].map((dx) => ({ x: 7 + dx, y: 30 * i + 15.5 + dy })),
    )
  const dotPx = await pixelsAt(ul, [...patch(7), ...patch(8)])
  const off = (c: number[]) =>
    Math.max(...[142, 146, 139].map((v, k) => Math.abs((c[k] ?? 0) - v)))
  for (const row of [dotPx.slice(0, 9), dotPx.slice(9)])
    expect(Math.min(...row.map(off))).toBeLessThanOrEqual(2)
  const gaps = ROWS.map(({ i }) => ({ x: 19, y: 30 * i + 15.5 }))
  const tris = [0, 3].map((i) => ({ x: 7, y: 30 * i + 19 }))
  const px = await pixelsAt(ul, [...gaps, ...tris])
  for (const c of px.slice(0, ROWS.length))
    expect(c.slice(0, 3)).toEqual([250, 251, 248])
  // the triangles are filled in ink, darker than the dot
  for (const c of px.slice(ROWS.length))
    for (const v of c.slice(0, 3)) expect(v).toBeLessThan(120)
  // the words are there for a screen reader: 1 × 1, clipped, out of the row's flow
  const words = ul.locator('.pk-finish-check-word')
  await expect(words).toHaveText(ROWS.map((x) => `${WORD[x.kind]} `))
  await expectBox(words.nth(0), { width: 1, height: 1 })
  expect(await css(words.nth(0), ['clip-path', 'position'])).toEqual({
    'clip-path': 'inset(50%)',
    position: 'absolute',
  })
})

test('PE01 Checking: the one row with the ring, --ink-2, a status', async ({
  page,
}) => {
  await open(page, 'Checking')
  const r = rows(page)
  await expect(r).toHaveCount(1)
  const row = r.nth(0)
  await expect(row).toHaveAttribute('role', 'status')
  await expect(row).toHaveText('Checking the book…')
  await expectBox(row, { x: 654, y: ROW_Y, width: 532, height: 30 })
  await expectBox(row.locator('.pk-finish-check-t'), {
    x: 678,
    y: ROW_Y + 6.05,
    width: 130,
  })
  expect(await css(row, ['color', 'font-weight'])).toEqual({
    color: INK_2,
    'font-weight': '500',
  })
  // the 12 px ring centred in the mark's 14 px place (under reduced motion it stands turned 40°, so its box is
  // wider than 12: the centre and the computed size are checked)
  const ring = row.locator('.pk-spinner')
  expect(await css(ring, ['width', 'height'])).toEqual({
    width: '12px',
    height: '12px',
  })
  const rb = await ring.boundingBox()
  expect(Math.abs((rb?.x ?? 0) + (rb?.width ?? 0) / 2 - 661)).toBeLessThan(0.5)
  expect(
    Math.abs((rb?.y ?? 0) + (rb?.height ?? 0) / 2 - (ROW_Y + 15.5)),
  ).toBeLessThan(0.5)
  await expect(row.getByRole('link')).toHaveCount(0)
  await expect(pdf(page).locator('.pk-finish-checknote')).toHaveCount(0)
  // board `45` fig 1: the card 175 tall
  await expectBox(pdf(page), { height: 175 })
})

test('PE02 No problems: two ticks, no Show, no line under the list', async ({
  page,
}) => {
  await open(page, 'No problems')
  const r = rows(page)
  await expect(r).toHaveText([
    "Fine: 26 pages, within Generic's 20–120",
    'Fine: Nothing to look at in the photos, the text and the cover',
  ])
  for (const i of [0, 1]) {
    await expect(r.nth(i)).toHaveAttribute('data-kind', 'fine')
    await expect(r.nth(i).locator('svg')).toHaveAttribute('data-icon', 'tick')
    await expectBox(r.nth(i), { y: ROW_Y + 30 * i, height: 30 })
  }
  await expectBox(r.nth(1).locator('.pk-finish-check-t'), {
    x: 678,
    width: 347,
  })
  await expect(list(page).getByRole('link')).toHaveCount(0)
  await expect(pdf(page).locator('.pk-finish-checknote')).toHaveCount(0)
  // board `45` fig 2: the card 205 tall
  await expectBox(pdf(page), { height: 205 })
})

test('PE05 Long list: fifteen rows, 30 and 38.8, +4, the card 652', async ({
  page,
}) => {
  await open(page, 'Long list')
  const r = rows(page)
  expect(
    await r.evaluateAll((els) => els.map((e) => e.getAttribute('data-kind'))),
  ).toEqual([
    ...Array<string>(4).fill('refuse'),
    ...Array<string>(9).fill('look'),
    'told',
    'told',
  ])
  const long = r.nth(9)
  await expect(long.locator('.pk-finish-check-t')).toHaveText(
    '9 photos under 150 ppi in a book with a very long sentence here',
  )
  await expect(long.locator('.pk-finish-check-pages')).toHaveText(
    'pages 2, 7, 15, 16, 21 +4',
  )
  // the case's row heights: 30, and 38.8 for the sentence of two lines; the pages and Show stay on one line
  const heights = await r.evaluateAll((els) =>
    els.map((e) => Math.round(e.getBoundingClientRect().height * 10) / 10),
  )
  expect(heights).toEqual([
    ...Array<number>(9).fill(30),
    38.8,
    ...Array<number>(5).fill(30),
  ])
  await expectBox(long.locator('.pk-finish-check-pages'), { height: 16.09 })
  await expectBox(long.getByRole('link'), { x: 1153, height: 17.5 })
  // the case `long-1440x900`: the card 652 (the sheet's growth and scrolling are N4's)
  await expectBox(pdf(page), { height: 652 })
})

// Where Show goes (spec 4.2): the sheet closes, the frame's view is a spread for one place and the whole book for
// several, the target is written on the frame's root.
const SHOWN = [
  [
    'May refuse',
    'Lulu Photo book prints 24 pages or more. This book has 20.',
    'settings',
    'book',
  ],
  [
    'May refuse',
    '2 photos are missing and print as empty frames',
    'missing',
    'book',
  ],
  ['May refuse', '1 photo under 100 ppi', 'spread:9', 'spread'],
  ['May refuse', '3 photos under 150 ppi', 'book:2', 'book'],
  ['May refuse', 'The cover’s title font did not load', 'font', 'book'],
  [
    'May refuse',
    'The spine text is longer than the spine and is cut',
    'cover',
    'book',
  ],
  ['May refuse', '1 empty text frame', 'spread:12', 'spread'],
  ['To look at', 'Text overflows on page 8', 'spread:8', 'spread'],
] as const

for (const [scenario, text, shown, view] of SHOWN)
  test(`Show on “${text}”: data-shown ${shown}, the ${view} view`, async ({
    page,
  }) => {
    await open(page, scenario)
    await expect(frame(page)).not.toHaveAttribute('data-shown')
    await sheet(page)
      .getByRole('link', { name: `Show: ${text}` })
      .click()
    await expect(sheet(page)).toHaveCount(0)
    await expect(frame(page)).toHaveAttribute('data-shown', shown)
    await expect(frame(page)).toHaveAttribute('data-view', view)
  })
