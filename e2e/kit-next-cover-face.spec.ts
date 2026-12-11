import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'
import { STAND_IN_CORNER } from './fixtures/samplePhotos'
import { photoOf } from '../uikit/next/src/sample/photos'

/** A `#rrggbb` as [r, g, b]. */
const rgbOf = (h: string) =>
  [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
import {
  COVER,
  DESIGNS,
  coverOf,
  stampOn,
  titleColour,
  titleSize,
} from '../uikit/next/src/cover/demo/cover'

// The cover's face (redesign stage rd-cover, item C1): spec rd-cover 3 (`CoverFace`, the cells of the whole
// book), 5 (the manifest) and its C1 check line (CV19). 1440 × 900, colours exact, sizes ≤ 0.5 px.

const NEXT = '/uikit/next/'
/** The sample book's cover (Designer Spec rd-demo-book 1.3): a white title on photo 91, the cloth `#324249`. */
const WHITE = 'rgb(255, 255, 255)'
const STAMP = 'rgb(225, 231, 234)'
const CLOTH = 'rgb(50, 66, 73)'
const HOVER =
  'rgba(18, 19, 17, 0.42) 0px 0px 0px 1px, rgba(18, 19, 17, 0.16) 0px 3px 6px 0px, rgba(18, 19, 17, 0.5) 0px 22px 36px -12px'
const LIFT = 'matrix(1, 0, 0, 1, 0, -4)'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page) {
  await page.goto(
    `${NEXT}#/full/cover-editor?scenario=${encodeURIComponent('Whole book: back cover')}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(cell(page, 'Cover')).toBeVisible()
}

const grid = (page: Page) =>
  page.getByRole('region', { name: 'Whole book' }).getByRole('list')
const cell = (page: Page, name: string) =>
  grid(page).getByRole('listitem', { name, exact: true })
const paperOf = (c: Locator) => c.locator('.pk-fp-paper')

async function box(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const near = (got: number, want: number, what: string) => {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

const hex = (rgb: string) =>
  '#' +
  (rgb.match(/\d+/g) ?? [])
    .slice(0, 3)
    .map((v) => Number(v).toString(16).padStart(2, '0'))
    .join('')

test('the four designs` fronts at 320 × 240: title size and colour of each', () => {
  // spec rd-cover 3 (`CoverFace`), measured on the Studio's board `35` row 2 and the bar's designs of `11`
  const want = {
    // A: white on the book's photo 91; B, C: stamped on its cloth `#324249`
    A: { size: 11.2, colour: '#ffffff' },
    B: { size: 22.857, colour: '#e1e7ea' },
    C: { size: 55.104, colour: '#e1e7ea' },
    D: { size: 16.64, colour: '#121311' },
  } as const
  expect(DESIGNS.map((d) => d.name)).toEqual([
    'Photo all over',
    'Cloth with a photo',
    'Type only',
    'Photo with a title band',
  ])
  for (const { id } of DESIGNS) {
    const cover = coverOf(id)
    near(titleSize(id, cover.title, 320, 240), want[id].size, `${id} title`)
    expect(titleColour(cover), id).toBe(want[id].colour)
  }
  // the stamped type of the book's colour, and of rd-cover-2's two dark colours
  expect(stampOn('#324249')).toBe('#e1e7ea')
  expect(stampOn('#1d1d1f')).toBe('#e5e5e6')
  expect(stampOn('#1f5a73')).toBe('#dde9ee')
})

test('CV19: the Cover and Back cover cells draw CoverFace; the back`s text 4.2 px', async ({
  page,
}) => {
  await open(page)
  const cover = paperOf(cell(page, 'Cover'))
  const front = cover.locator('.pk-cover')
  await expect(front).toHaveAttribute('data-face', 'front')
  await expect(front).toHaveAttribute('data-design', COVER.design)
  const pb = await box(cover)
  near(pb.width, 133, 'cover width')
  near(pb.height, 99.75, 'cover height')
  const title = front.locator('.pk-cover-title')
  await expect(title).toHaveText('Thailand, summer 2026')
  expect(await css(title, 'color')).toBe(WHITE)
  expect(await css(title, 'text-transform')).toBe('uppercase')
  expect(await css(title, 'font-weight')).toBe('600')
  near(parseFloat(await css(title, 'font-size')), 4.655, 'cell title size')
  // the title low left: 8.5 % in from the face's left (board `35` 3.1: 160.3 on a face at 149)
  near((await box(title)).x - pb.x, 11.305, 'title x')
  // the same face at 320 × 240 sets the title as the design's rule does
  await front.evaluate((el) => {
    el.style.width = '320px'
    el.style.height = '240px'
  })
  near(parseFloat(await css(title, 'font-size')), 11.2, 'title size at 320')
  await front.evaluate((el) => {
    el.style.width = ''
    el.style.height = ''
  })

  const back = paperOf(cell(page, 'Back cover'))
  const face = back.locator('.pk-cover')
  await expect(face).toHaveAttribute('data-face', 'back')
  expect(await css(face, 'background-color')).toBe(CLOTH)
  const text = face.locator('.pk-cover-backtext')
  await expect(text).toHaveText('Bangkok, Koh Samui, Ayutthaya and the north')
  near(parseFloat(await css(text, 'font-size')), 4.2, 'back text size')
  expect(await css(text, 'font-style')).toBe('italic')
  expect(await css(text, 'font-family')).toContain('Newsreader')
  expect(await css(text, 'color')).toBe(STAMP)
  const bb = await box(back)
  const tb = await box(text)
  near(tb.x - bb.x, 0.16 * 133, 'back text left')
  near(tb.y - bb.y, 0.42 * 99.75, 'back text top')
  near(tb.width, 0.68 * 133, 'back text width')
})

test('CV19 by paint: the cover`s photo and title in the Cover cell, the cloth in the Back cover cell', async ({
  page,
}) => {
  await open(page)
  await expect
    .poll(() =>
      paperOf(cell(page, 'Cover'))
        .locator('img')
        .evaluate((el) => (el as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0)
  const cover = paperOf(cell(page, 'Cover'))
  const pts = Array.from({ length: 6 }, (_, i) => ({ x: 20 + i * 18, y: 30 }))
  const px = await pixelsAt(cover, pts)
  // the photo: neither the paper's white nor the cloth, but 91's picture (its e2e stand-in: the dominant colour, the
  // stand-in's dark corner at the top left)
  expect(px.every((p) => p.slice(0, 3).join() !== '255,255,255')).toBe(true)
  const picture = [photoOf('91').dominant, STAND_IN_CORNER].map(rgbOf)
  expect(
    px.every((p) =>
      picture.some((c) => c.every((v, i) => Math.abs((p[i] ?? 0) - v) <= 6)),
    ),
    `cover cell ${JSON.stringify(px)}`,
  ).toBe(true)
  // the title paints white inside its box: its line is far lighter than the photo's line 4 px above it
  const t = await box(cover.locator('.pk-cover-title'))
  const c = await box(cover)
  const lightest = async (dy: number) => {
    const px = await pixelsAt(
      cover,
      Array.from({ length: 160 }, (_, i) => ({
        x: t.x - c.x + i * (t.width / 160),
        y: t.y - c.y + dy,
      })),
    )
    return Math.max(...px.map((p) => (p[0] ?? 0) + (p[1] ?? 0) + (p[2] ?? 0)))
  }
  const onTitle = await lightest(t.height / 2)
  const above = await lightest(-4)
  expect(onTitle).toBeGreaterThan(above + 150)
  // the back: the cloth's own colour away from the text and the dot
  const [b] = await pixelsAt(paperOf(cell(page, 'Back cover')), [
    { x: 10, y: 10 },
  ])
  expect(hex(`rgb(${(b ?? []).slice(0, 3).join(',')})`)).toBe('#324249')
})

test('CV19: the cover, the endpapers and the back cover lift under the pointer, no Shuffle and no "…"', async ({
  page,
}) => {
  await open(page)
  for (const at of [
    cell(page, 'Cover'),
    grid(page).getByRole('listitem', { name: 'Endpaper', exact: true }).first(),
    grid(page).getByRole('listitem', { name: 'Endpaper', exact: true }).last(),
    cell(page, 'Back cover'),
  ]) {
    const paper = paperOf(at)
    // the 110-page book's whole book scrolls: the back cover's cell lies below the first screen
    await paper.scrollIntoViewIfNeeded()
    const b = await box(paper)
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
    await expect.poll(() => css(paper, 'transform')).toBe(LIFT)
    await expect.poll(() => css(paper, 'box-shadow')).toBe(HOVER)
    await expect(at.getByRole('button')).toHaveCount(0)
    await expect(at.locator('.pk-fp-end')).toHaveCount(0)
    await expect(at).not.toContainText('Shuffle')
    await expect(at).not.toContainText('…')
  }
  await page.mouse.move(5, 895)
  await expect
    .poll(() => css(paperOf(cell(page, 'Back cover')), 'transform'))
    .toBe('none')
})

test('the manifest: Cover and Book settings with three features, cover-editor built from CV19', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/screen/cover`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  const rows = page.locator('.pk-idx-rows .pk-idx-row')
  await expect(rows).toHaveCount(3)
  await expect(rows.locator('.pk-idx-row-slug')).toHaveText([
    'cover-editor',
    'endpapers',
    'book-settings',
  ])
  await expect(rows.first()).toHaveAttribute('data-built', 'true')
  // endpapers: built by C9 rd-cover-endpaper (its scenario file)
  await expect(rows.nth(1)).toHaveAttribute('data-built', 'true')
  // book-settings is built from C11's BS01 (rd-cover-settings)
  await expect(rows.nth(2)).toHaveAttribute('data-built', 'true')
})
