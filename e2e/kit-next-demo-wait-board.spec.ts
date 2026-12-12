import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// L6 demo-wait-board: the components page's section `A picture on its way` (Designer Spec rd-demo-book-1 7, last
// row; the Studio's board `78`). Static specimens of the real places: a picture held back waits in its colour, one
// half faded in stands at 0.5, one there is there. 1440 × 900 with the fade on; colours exact.

const NEXT = '/uikit/next/'
const TONE_05 = 'rgb(181, 158, 128)'
const TONE_03 = 'rgb(69, 66, 50)'
const TONE_90 = 'rgb(73, 76, 52)'
/** Picture 91's tone, the cover's photograph. */
const TONE_91 = 'rgb(30, 37, 38)'
/** `--table` (Spec 3: a tile with no tone). */
const TABLE = 'rgb(232, 234, 230)'
const TEXTS = [
  'Photos did not load',
  'Each place keeps its photo’s colour until the photo arrives. Nothing in the book has changed.',
  'Try again',
]

test.use({ viewport: { width: 1440, height: 900 }, pictureFade: true })

async function open(page: Page) {
  await page.goto(`${NEXT}#/components/picture-wait`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const board = (page: Page) => page.locator('#card-picture-wait')
const spec = (page: Page, label: string) =>
  board(page).locator(`.pk-cell[data-label="${label}"]`)

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

/** The ground of a picture: its nearest ancestor with a colour of its own. */
const groundOf = (img: Locator) =>
  img.evaluate((el) => {
    let at = el.parentElement
    while (at) {
      const s = getComputedStyle(at)
      if (s.backgroundColor !== 'rgba(0, 0, 0, 0)')
        return {
          color: s.backgroundColor,
          image: s.backgroundImage,
          shadow: s.boxShadow,
          outline: s.outlineStyle,
          cls: at.className,
        }
      at = at.parentElement
    }
    return null
  })

const rgb = ([r = -1, g = -1, b = -1]: number[]) =>
  `rgb(${String(r)}, ${String(g)}, ${String(b)})`

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

test('the section stands once, after Photo tiles, with no sideways scroll at 1440 and 1280', async ({
  page,
}) => {
  await open(page)
  await expect(board(page)).toHaveCount(1)
  // no specimen shows a narrower file under its picture: each is the state it names
  await expect(board(page).locator('.pk-pic-under')).toHaveCount(0)
  await expect(board(page).locator('.pk-card-h > span').first()).toHaveText(
    'A picture on its way',
  )
  const order = await page
    .locator('.pk-cmp-cards > .pk-card')
    .evaluateAll((cards) => cards.map((c) => c.id))
  expect(order.indexOf('card-picture-wait')).toBe(
    order.indexOf('card-photo-tiles') + 1,
  )
  for (const width of [1440, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    const { sw, cw } = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      cw: document.documentElement.clientWidth,
    }))
    expect(sw, String(width)).toBeLessThanOrEqual(cw)
    const card = await board(page).evaluate((el) => ({
      sw: el.scrollWidth,
      cw: el.clientWidth,
    }))
    expect(card.sw, String(width)).toBeLessThanOrEqual(card.cw)
  }
})

test('the cells of the whole book: waiting, arriving, there, Black paper, the Cover cell', async ({
  page,
}) => {
  await open(page)

  // waiting: every frame holds its picture's colour; 05 is its tone, painted
  const waiting = spec(page, 'Waiting')
  await waiting.scrollIntoViewIfNeeded()
  const imgs = waiting.locator('.pk-slot img.pk-pic')
  expect(await imgs.count()).toBeGreaterThan(0)
  const colours: string[] = []
  for (const img of await imgs.all()) {
    await expect(img).toHaveAttribute('data-pic', 'wait')
    await expect(img).toHaveCSS('opacity', '0')
    expect(await img.getAttribute('src')).toBeNull()
    const g = await groundOf(img)
    expect(g?.image).toBe('none')
    expect(g?.shadow).toBe('none')
    colours.push(g?.color ?? '')
  }
  expect(colours).toContain(TONE_05)
  const slot05 = waiting.locator('.pk-slot').nth(colours.indexOf(TONE_05))
  const b = await box(slot05)
  // paint: the slot's middle is the tone, nothing over it
  expect(
    rgb(
      (await pixelsAt(slot05, [{ x: b.width / 2, y: b.height / 2 }]))[0] ?? [],
    ),
  ).toBe(TONE_05)

  // arriving: half faded in, held there
  const mid = spec(page, 'Arriving').locator('img.pk-pic')
  expect(await mid.count()).toBeGreaterThan(0)
  for (const img of await mid.all()) {
    await expect(img).toHaveAttribute('data-force', 'mid')
    const o = Number(await css(img, 'opacity'))
    expect(o).toBeGreaterThan(0)
    expect(o).toBeLessThan(1)
  }

  // there: every picture arrived and stands at 1
  const there = spec(page, 'There').locator('img.pk-pic')
  for (const img of await there.all()) {
    await expect(img).toHaveAttribute('data-pic', 'there')
    await expect.poll(() => css(img, 'opacity')).toBe('1')
  }

  // Black paper: the same rule on the dark page
  const black = spec(page, 'Black paper')
  await expect(black.locator('.pk-spread')).toHaveCSS(
    'background-color',
    'rgb(17, 17, 17)',
  )
  for (const img of await black.locator('img.pk-pic').all()) {
    await expect(img).toHaveAttribute('data-pic', 'wait')
    expect((await groundOf(img))?.image).toBe('none')
  }

  // the Cover cell: the photograph's place in 91's tone, the title drawn at once
  const cover = spec(page, 'The Cover cell')
  const pic = cover.locator('img.pk-pic')
  await expect(pic).toHaveAttribute('data-pic', 'wait')
  expect((await groundOf(pic))?.color).toBe(TONE_91)
  expect((await groundOf(pic))?.image).toBe('none')
  await expect(cover.locator('.pk-fp-paper')).toContainText('Thailand')
})

test('tiles: waiting, arriving, there, placed; the Books tile; no colour known', async ({
  page,
}) => {
  await open(page)
  const tile = (label: string) => spec(page, label).locator('.pk-tile')
  await tile('Tile waiting').scrollIntoViewIfNeeded()

  // waiting: its tone, its shadow, opacity 1
  await expect(tile('Tile waiting').locator('img')).toHaveAttribute(
    'data-pic',
    'wait',
  )
  await expect(tile('Tile waiting')).toHaveCSS('background-color', TONE_90)
  await expect(tile('Tile waiting')).toHaveCSS('background-image', 'none')
  await expect(tile('Tile waiting')).toHaveCSS('opacity', '1')
  await expect(tile('Tile waiting')).toHaveCSS(
    'box-shadow',
    'rgba(18, 19, 17, 0.18) 0px 1px 1px 0px',
  )

  // arriving: half way
  const mid = tile('Tile arriving').locator('img')
  await expect(mid).toHaveAttribute('data-force', 'mid')
  const o = Number(await css(mid, 'opacity'))
  expect(o).toBeGreaterThan(0)
  expect(o).toBeLessThan(1)

  // there
  await expect(tile('Tile there').locator('img')).toHaveAttribute(
    'data-pic',
    'there',
  )
  await expect
    .poll(() => css(tile('Tile there').locator('img'), 'opacity'))
    .toBe('1')

  // placed, waiting: its tone at 0.38 and the 14 px tick
  const placed = tile('Placed, waiting')
  await expect(placed.locator('img')).toHaveAttribute('data-pic', 'wait')
  await expect(placed).toHaveCSS('background-color', TONE_03)
  await expect(placed).toHaveCSS('background-image', 'none')
  await expect(placed).toHaveCSS('opacity', '0.38')
  const tick = await placed.locator('.pk-tile-mark').boundingBox()
  expect(tick?.width).toBeCloseTo(14, 1)
  expect(tick?.height).toBeCloseTo(14, 1)
  await expect(tile('Placed, there')).toHaveCSS('opacity', '0.38')
  await expect(tile('Placed, there').locator('img')).toHaveAttribute(
    'data-pic',
    'there',
  )

  // no colour known: the table's colour, no shadow
  const none = tile('No colour known')
  await expect(none.locator('img')).toHaveAttribute('data-pic', 'wait')
  await expect(none).toHaveCSS('background-color', TABLE)
  await expect(none).toHaveCSS('background-image', 'none')
  await expect(none).toHaveCSS('box-shadow', 'none')

  // the Books tile of this book: its front in 91's tone with the title
  const books = spec(page, 'The Books tile')
  const pic = books.locator('.pk-book-cover img.pk-pic')
  await expect(pic).toHaveAttribute('data-pic', 'wait')
  expect((await groundOf(pic))?.color).toBe(TONE_91)
  expect((await groundOf(pic))?.image).toBe('none')
  await expect(books.locator('.pk-book-cover')).toContainText('Thailand')
})

test('a spread on the table, the cover’s front, the toast', async ({
  page,
}) => {
  await open(page)

  // the spread: 05 waits in its tone, its neighbour is there
  const spread = spec(page, 'A spread on the table')
  await spread.scrollIntoViewIfNeeded()
  const imgs = spread.locator('.pk-slot img.pk-pic')
  const held = spread.locator('.pk-slot img.pk-pic:not([src])')
  await expect(held).toHaveCount(1)
  await expect(held).toHaveAttribute('data-pic', 'wait')
  const g05 = await groundOf(held)
  expect(g05?.color).toBe(TONE_05)
  expect(g05?.image).toBe('none')
  expect(g05?.shadow).toBe('none')
  await expect(
    spread.locator('.pk-slot img.pk-pic[data-pic="there"]'),
  ).toHaveCount((await imgs.count()) - 1)

  // the cover's front, Photo all over: the face in 91's tone, the title white on it
  const front = spec(page, 'The cover’s front')
  const pic = front.locator('img.pk-pic')
  await expect(pic).toHaveAttribute('data-pic', 'wait')
  const g = await groundOf(pic)
  expect(g?.color).toBe(TONE_91)
  expect(g?.image).toBe('none')
  expect(g?.shadow).toBe('none')
  await expect(front).toContainText('Thailand')

  // the toast: the L4 object as it stands, 380 wide, the three texts, painted
  const toast = spec(page, 'Photos did not load').locator('.pk-toast')
  await expect(toast).toHaveCount(1)
  for (const t of TEXTS) await expect(toast).toContainText(t)
  const tb = await toast.boundingBox()
  expect(tb?.width).toBeCloseTo(380, 0)
  await expect(toast).toHaveCSS('background-color', 'rgb(18, 19, 17)')
  // paint: the toast's ground at its left end, inside its radius
  expect(
    rgb((await pixelsAt(toast, [{ x: 8, y: (tb?.height ?? 0) / 2 }]))[0] ?? []),
  ).toBe('rgb(18, 19, 17)')
})
