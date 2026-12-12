import type { Locator, Page } from '@playwright/test'
import { LAYOUTS, layoutsFor } from '../uikit/next/src/book/demo/layouts'
import { photoOf } from '../uikit/next/src/sample/photos'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's spread on the table (redesign stage rd-book, item B1): Designer spec `rd-book` 3 (SpreadPaper,
// SpreadOnTable), 5 (eight features) and its B1 check line; scenario PW01 on `#/full/pasteboard-workspace`.
// Numbers are the Studio's (`03`, `04-layouts.js`, core/engine.css, kit.css), sizes ≤ 0.5 px, colours exact.

const NEXT = '/uikit/next/'
const SLUG = 'pasteboard-workspace'
const PAGE = 'rgb(255, 255, 255)'
const INK_2 = 'rgb(91, 95, 89)'
const EMPTY = [238, 240, 236]
const LIFTED =
  'rgba(18, 19, 17, 0.14) 0px 2px 2px 0px, rgba(18, 19, 17, 0.36) 0px 30px 50px -16px'
const GUTTER =
  'linear-gradient(90deg, rgba(255, 255, 255, 0) 51%, rgba(255, 255, 255, 0.12) 56%, rgba(255, 255, 255, 0.04) 72%, rgba(255, 255, 255, 0) 92%), linear-gradient(90deg, rgba(18, 19, 17, 0) 0%, rgba(18, 19, 17, 0.05) 38%, rgba(18, 19, 17, 0.16) 49.6%, rgba(18, 19, 17, 0.22) 50%, rgba(18, 19, 17, 0.07) 53%, rgba(18, 19, 17, 0) 70%)'

/** Pages 7–8 in millimetres of the 560 × 210 spread (kit.js `F`: hero, s1, s2, tall, the empty frame). */
const PAGES_7_8_MM = [
  { x: 100, y: 18, w: 159, h: 84.5 },
  { x: 100, y: 107.5, w: 77, h: 84.5 },
  { x: 182, y: 107.5, w: 77, h: 84.5 },
  { x: 424, y: 18, w: 118, h: 174 },
  { x: 301, y: 107.5, w: 77, h: 84.5 },
]

/** The Studio's `04-layouts.js` LAYOUTS as it writes them: on the left page, the right page, or across. */
const L = (x: number, y: number, w: number, h: number) => ({
  x: x / 2,
  y,
  w: w / 2,
  h,
})
const R = (x: number, y: number, w: number, h: number) => ({
  x: 0.5 + x / 2,
  y,
  w: w / 2,
  h,
})
const S = (x: number, y: number, w: number, h: number) => ({ x, y, w, h })
const mm = (f: { x: number; y: number; w: number; h: number }) => ({
  x: f.x / 560,
  y: f.y / 210,
  w: f.w / 560,
  h: f.h / 210,
})
const STUDIO: readonly (readonly [
  string,
  readonly { x: number; y: number; w: number; h: number }[],
])[] = [
  ['Full bleed', [S(0, 0, 1, 1)]],
  ['One per page', [L(0.12, 0.16, 0.76, 0.68), R(0.12, 0.16, 0.76, 0.68)]],
  [
    'Hero + two',
    [L(0.08, 0.1, 0.84, 0.8), R(0.2, 0.1, 0.6, 0.37), R(0.2, 0.53, 0.6, 0.37)],
  ],
  ['Hero + grid', PAGES_7_8_MM.map(mm)],
  ['Panorama', [S(0.05, 0.26, 0.9, 0.48)]],
  [
    'Three across',
    [
      S(0.06, 0.24, 0.27, 0.52),
      S(0.365, 0.24, 0.27, 0.52),
      S(0.67, 0.24, 0.27, 0.52),
    ],
  ],
  ['Framed single', [R(0.26, 0.26, 0.48, 0.48)]],
  ['Offset pair', [L(0.12, 0.12, 0.62, 0.48), R(0.26, 0.4, 0.62, 0.48)]],
  ['Two portraits', [L(0.27, 0.12, 0.46, 0.76), R(0.27, 0.12, 0.46, 0.76)]],
  [
    'Landscape + two portraits',
    [
      L(0.1, 0.22, 0.8, 0.56),
      R(0.12, 0.14, 0.34, 0.72),
      R(0.54, 0.14, 0.34, 0.72),
    ],
  ],
]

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

const css = (loc: Locator, prop: string, pseudo: string | null = null) =>
  loc.evaluate((el, [p, ps]) => getComputedStyle(el, ps).getPropertyValue(p), [
    prop,
    pseudo,
  ] as const)

const table = (page: Page) => page.getByRole('main', { name: 'Table' })
const paper = (page: Page) => page.locator('.pk-ontable-paper')
const spread = (page: Page) => page.getByRole('group', { name: 'Pages 7–8' })
const slots = (page: Page) => spread(page).locator('.pk-slot')

test('the ten layouts: the Studio frames, by layoutsFor and its chips', () => {
  expect(LAYOUTS.map((l) => l.name)).toEqual(STUDIO.map(([name]) => name))
  for (const [i, [name, frames]] of STUDIO.entries()) {
    const got = LAYOUTS[i]?.frames ?? []
    expect(got, name).toHaveLength(frames.length)
    // ≤ 0.5 px at the spread on the table (1384 × 519)
    for (const [k, f] of frames.entries()) {
      const g = got[k] ?? { x: NaN, y: NaN, w: NaN, h: NaN }
      for (const [key, scale] of [
        ['x', 1384],
        ['w', 1384],
        ['y', 519],
        ['h', 519],
      ] as const)
        expect(
          Math.abs(g[key] - f[key]) * scale,
          `${name} frame ${String(k)} ${key}`,
        ).toBeLessThanOrEqual(0.5)
    }
  }
  const names = (n: number | null) => layoutsFor(n).map((l) => l.name)
  expect(names(null)).toHaveLength(10)
  expect(names(1)).toEqual(['Full bleed', 'Panorama', 'Framed single'])
  expect(names(2)).toEqual(['One per page', 'Offset pair', 'Two portraits'])
  expect(names(3)).toEqual([
    'Hero + two',
    'Three across',
    'Landscape + two portraits',
  ])
  expect(names(4)).toEqual(['Hero + grid'])
  expect(names(5)).toEqual(['Hero + grid'])
})

test('PW01 Spread: pages 7–8 on the table, 1384 × 519 at 28, 77 under the table, lifted, with the fold', async ({
  page,
}) => {
  await open(page, 'Spread')
  await expectBox(table(page), { x: 0, y: 56, width: 1440, height: 746 })
  await expectBox(paper(page), { x: 28, y: 56 + 77, width: 1384, height: 519 })
  await expectBox(spread(page), { x: 28, y: 133, width: 1384, height: 519 })
  expect(await css(paper(page), 'box-shadow')).toBe(LIFTED)
  expect(await css(paper(page), 'border-radius')).toBe('2px')
  expect(await css(paper(page), 'background-color')).toBe(PAGE)
  expect(await css(spread(page), 'background-color')).toBe(PAGE)
  expect(await css(spread(page), 'border-radius')).toBe('2px')
  const gutter = spread(page).locator('.pk-spread-gutter')
  await expectBox(gutter, {
    x: 28 + 0.46 * 1384,
    y: 133,
    width: 0.08 * 1384,
    height: 519,
  })
  expect(await css(gutter, 'background-image')).toBe(GUTTER)
  // the bar under the spread keeps rd-frame's place, the spread stands above its zone
  const bar = page.getByRole('toolbar', { name: 'Spread' })
  await expect(bar).toContainText('7–8 / 110')
  expect((await box(paper(page))).y + 519).toBeLessThan((await box(bar)).y)
  // no page-level scroll
  const scroll = await page.evaluate(() => {
    const d = document.scrollingElement ?? document.documentElement
    return [d.scrollWidth - d.clientWidth, d.scrollHeight - d.clientHeight]
  })
  expect(scroll).toEqual([0, 0])
})

test('PW01 Spread: the frames of Hero + grid by layoutsFor, four photos and one empty frame', async ({
  page,
}) => {
  await open(page, 'Spread')
  await expect(spread(page)).toHaveAttribute('data-layout', 'hero-grid')
  const [hero] = layoutsFor(4)
  expect(hero?.name).toBe('Hero + grid')
  await expect(slots(page)).toHaveCount(5)
  for (const [i, f] of (hero?.frames ?? []).entries()) {
    const want = PAGES_7_8_MM[i] ?? { x: NaN, y: NaN, w: NaN, h: NaN }
    const k = 1384 / 560
    await expectBox(slots(page).nth(i), {
      x: 28 + f.x * 1384,
      y: 133 + f.y * 519,
      width: f.w * 1384,
      height: f.h * 519,
    })
    await expectBox(slots(page).nth(i), {
      x: 28 + want.x * k,
      y: 133 + want.y * k,
      width: want.w * k,
      height: want.h * k,
    })
  }
  // photos cover their frames from their focus points
  const photos = spread(page).locator('.pk-slot[data-kind="photo"]')
  await expect(photos).toHaveCount(4)
  await expect(photos.locator('img')).toHaveCount(4)
  for (const img of await photos.locator('img').all()) {
    await expect(img).toHaveJSProperty('complete', true)
    expect(
      await img.evaluate((el: HTMLImageElement) => el.naturalWidth),
    ).toBeGreaterThan(0)
    expect(await css(img, 'object-fit')).toBe('cover')
    await expectBox(img, await box(img.locator('..')))
  }
  // R2 `Hero + grid` (rd-demo-book 4): the hero is 05, centred
  expect(await css(photos.first().locator('img'), 'object-position')).toBe(
    '50% 50%',
  )
  await expect(photos.first().locator('img')).toHaveAttribute(
    'alt',
    photoOf('05').alt,
  )
  // the empty frame on the table (kit.css `.k-cv .pb-slot.is-empty`)
  const empty = spread(page).locator('.pk-slot[data-kind="empty"]')
  await expect(empty).toHaveCount(1)
  expect(await css(empty, 'background-color')).toBe(`rgb(${EMPTY.join(', ')})`)
  expect(await css(empty, 'box-shadow')).toBe(
    'rgba(18, 19, 17, 0.18) 0px 0px 0px 1px inset',
  )
  expect(await css(empty, 'content', '::after')).toBe('"Drop a photo"')
  expect(await css(empty, 'font-size', '::after')).toBe('11px')
  expect(await css(empty, 'color', '::after')).toBe(INK_2)
})

test('PW01 Spread: the spread is painted: paper, photos, the empty frame, the fold', async ({
  page,
}) => {
  await open(page, 'Spread')
  await expect(spread(page).locator('img').first()).toHaveJSProperty(
    'complete',
    true,
  )
  const k = 1384 / 560
  const [white, emptyGround, fold, heroMid] = await pixelsAt(paper(page), [
    { x: 10, y: 10 }, // paper outside every frame
    { x: 378 * k - 8, y: 192 * k - 8 }, // the empty frame's lower right, clear of its edge and words
    { x: 692, y: 5 }, // the fold at the spread's middle, above the frames
    { x: 179.5 * k, y: 60 * k }, // the hero photo
  ])
  expect(white?.slice(0, 3)).toEqual([255, 255, 255])
  expect(emptyGround?.slice(0, 3)).toEqual(EMPTY)
  // the fold darkens the paper (ink at 22 % on white at its middle)
  for (const c of fold?.slice(0, 3) ?? []) expect(c).toBeLessThan(215)
  expect(heroMid?.slice(0, 3)).not.toEqual([255, 255, 255])
  expect(heroMid?.slice(0, 3)).not.toEqual(EMPTY)
})

test('PW01 Spread: Design keeps the spread, placed in the narrower table; Back is the whole book', async ({
  page,
}) => {
  await open(page, 'Spread')
  await page
    .getByRole('radiogroup', { name: 'Mode' })
    .getByRole('radio', { name: 'Design' })
    .click()
  await expectBox(table(page), { width: 1140, height: 804 })
  // the same rule in 1140 × 804: 1084 wide, centred, then on even pixels (29, 162)
  await expectBox(paper(page), {
    x: 29,
    y: 56 + 162,
    width: 1084,
    height: 406.5,
  })
  await page
    .getByRole('radiogroup', { name: 'Mode' })
    .getByRole('radio', { name: 'Arrange' })
    .click()
  await expectBox(paper(page), { x: 28, y: 133, width: 1384, height: 519 })
  await page
    .locator('header.pk-topbar')
    .getByRole('button', { name: 'Whole book', exact: true })
    .click()
  await expect(paper(page)).toHaveCount(0)
  await expect(
    table(page).getByText('The whole book: stage rd-book'),
  ).toBeVisible()
})

test('the manifest: nine features on the index, Spread on the table built; an unbuilt one keeps its page', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/`)
  await expect(page.locator('main')).toHaveAttribute('data-page', 'index')
  const group = page.locator('main section.pk-idx-g:not(.is-arch)').filter({
    has: page.locator('.pk-idx-g-name', {
      hasText: 'Whole book and spreads',
    }),
  })
  await expect(group.locator('.pk-idx-row')).toHaveCount(9)
  await expect(group.locator('.pk-idx-row-name')).toHaveText([
    'Whole book',
    'The book is made',
    'Place and replace photos',
    'Crop in the frame',
    'Spread on the table',
    'Layouts and Shuffle',
    'Missing files',
    'Remove photos and folder access',
    'A spread made in Design',
  ])
  // later items of the stage build more features (B8: Place and replace photos, Crop in the frame; B19: The
  // book is made; B13: Missing files, by its scenario file alone; rd-demo-1 P2: A spread made in Design)
  for (const name of [
    'Spread on the table',
    'Missing files',
    'A spread made in Design',
  ])
    await expect(
      group.locator('.pk-idx-row[data-built="true"] .pk-idx-row-name', {
        hasText: name,
      }),
    ).toHaveCount(1)
})
