import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// rd-cover Round 65 (Designer parity 2026-12-08, M205, M206, M209): the cover's front and the endpaper drawn from
// the photos' full-size files, the front title's box as the Studio's (`.pb-cover-low` with its empty year line), and
// rd-cover-2 5 CV37–CV43 on `cover-editor`. 1440 × 900, colours exact, sizes ≤ 0.5 px.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const ON_INK = 'rgb(244, 245, 241)'
const YELLOW = 'rgb(255, 212, 0)'
/** The sample book's host (Designer Spec rd-demo-book 1.2): the cover's photo is 91, the endpaper's 88. */
const HOST =
  'https://polka-demo-photos.photobooks-bassov.workers.dev/4a13e4286770/'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, feature: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${feature}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const near = (got: number, want: number, what: string) => {
  expect(
    Math.abs(got - want),
    `${what}: ${String(got)} vs ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

const top = (loc: Locator) => loc.evaluate((el) => el.getBoundingClientRect().y)
const height = (loc: Locator) =>
  loc.evaluate((el) => el.getBoundingClientRect().height)
const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const front = (page: Page) =>
  page.locator('.pk-coverset-face[data-face="front"] .pk-cover')
const frontImg = (page: Page) => front(page).locator('img').first()
const endImg = (page: Page) =>
  page.locator('.pk-endsheet-paper .pk-endphoto img')
const place = (page: Page, which: 'title' | 'back') =>
  page.locator(`.pk-coverset .pk-covertext[data-place="${which}"]`)
const mark = (loc: Locator) => loc.locator('.pk-covertext-box')

/** The image's decoded file, once loaded. */
async function natural(img: Locator) {
  await expect
    .poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0)
  return img.evaluate((el) => {
    const i = el as HTMLImageElement
    return { w: i.naturalWidth, h: i.naturalHeight, src: i.currentSrc }
  })
}

/** Detail painted across a row of the image's box: the mean step between neighbouring pixels (a 160 px tile blown
 *  up to the face is smooth). */
async function detail(img: Locator, row: number) {
  const r = await img.evaluate((el) => {
    const b = el.getBoundingClientRect()
    return { w: b.width, h: b.height }
  })
  const pts = Array.from({ length: 240 }, (_, i) => ({
    x: r.w * 0.2 + i,
    y: r.h * row,
  }))
  const px = await pixelsAt(img, pts)
  let sum = 0
  for (let i = 1; i < px.length; i++)
    for (let c = 0; c < 3; c++)
      sum += Math.abs((px[i]?.[c] ?? 0) - (px[i - 1]?.[c] ?? 0))
  return sum / (px.length - 1)
}

/** The image drawn now, then the same box with the tray's tile swapped in: the full file paints more detail, read
 *  on a row of the box (35 % down; 70 % for 88, whose flat dusk sky lies at 35 % and its boats lower). */
async function expectSharperThanTile(img: Locator, tile: string, row = 0.35) {
  const full = await detail(img, row)
  await img.evaluate((el, src) => {
    const i = el as HTMLImageElement
    i.src = src
    return i.decode()
  }, tile)
  const blurred = await detail(img, row)
  expect(
    full,
    `detail full ${String(full)} vs tile ${String(blurred)}`,
  ).toBeGreaterThan(blurred * 1.3)
}

/** Every Cover-view scenario of `cover-editor` whose front draws the sample's photo. */
const COVER_VIEWS = [
  'Cover',
  'Title font list',
  '120 pages',
  'Photo selected',
  'Replace',
  'Text under the pointer',
  'Title typed',
  'Back text typed',
  'Empty text places',
  'Spine typed',
  'Window 1024',
  'Short window',
  'Font added',
  'Dark colour: text typed',
  'Dark colour: the blue, text typed',
  'Dark colour: title typed on the cloth',
  'Dark colour: title typed on the band',
  'Dark colour: text under the pointer',
  'Dark colour: empty text places',
  'Dark colour: keyboard focus on a text',
  'Dark colour: spine under the pointer',
  'Dark colour: spine typed',
  'Dark colour: photo selected',
]

test.describe('M205: the full-size files', () => {
  for (const name of COVER_VIEWS)
    test(`cover-editor ${name}: the front draws photo 91 at 1600`, async ({
      page,
    }) => {
      await open(page, 'cover-editor', name)
      const got = await natural(frontImg(page))
      expect(got.w, got.src).toBeGreaterThanOrEqual(1600)
      expect(got.src).toBe(`${HOST}91-1600.webp`)
    })

  test('cover-editor 120 pages by paint: the front is sharper than the tile', async ({
    page,
  }) => {
    await open(page, 'cover-editor', '120 pages')
    await natural(frontImg(page))
    await expectSharperThanTile(frontImg(page), `${HOST}91-160.webp`)
  })

  test('cover-editor CV39: the white-title photo (91) on the front at 1600', async ({
    page,
  }) => {
    await open(page, 'cover-editor', 'Dark colour: title typed on a photograph')
    const got = await natural(frontImg(page))
    expect(got.w).toBeGreaterThanOrEqual(1600)
    expect(got.src).toBe(`${HOST}91-1600.webp`)
  })

  test('a photo dropped by Replace keeps the full size', async ({ page }) => {
    await open(page, 'cover-editor', 'Replace')
    await page
      .getByRole('region', { name: 'Photos' })
      .getByRole('row')
      .nth(3)
      .click()
    await expect
      .poll(async () => (await natural(frontImg(page))).src)
      .toContain('-1600.webp')
    // a file's number is its long side (an upright photo is 1600 high)
    const got = await natural(frontImg(page))
    expect(Math.max(got.w, got.h)).toBeGreaterThanOrEqual(1600)
  })

  for (const name of ['With a photo', 'With a photo, selected'])
    test(`endpapers ${name}: the sheet draws photo 88 at 1600, sharper than the tile`, async ({
      page,
    }) => {
      await open(page, 'endpapers', name)
      const got = await natural(endImg(page))
      expect(got.w, got.src).toBeGreaterThanOrEqual(1600)
      expect(got.src).toBe(`${HOST}88-1600.webp`)
      await expectSharperThanTile(endImg(page), `${HOST}88-160.webp`, 0.7)
    })
})

test.describe('M206: the front title`s box', () => {
  test('120 pages: the title top 530.52, the box 37.19 tall', async ({
    page,
  }) => {
    await open(page, 'cover-editor', '120 pages')
    const low = front(page).locator('.pk-cover-low')
    await expect(low).toBeVisible()
    near(await height(low), 37.19, 'cover-low height')
    near(await top(front(page).locator('.pk-cover-title')), 530.52, 'title top')
  })

  test('the whole book`s Cover cell behind Book settings (`12`): the title top 221.11', async ({
    page,
  }) => {
    await open(page, 'book-settings', 'Book settings')
    const cell = page
      .getByRole('region', { name: 'Whole book' })
      .getByRole('listitem', { name: 'Cover', exact: true })
    const title = cell.locator('.pk-cover-title')
    await expect(title).toBeVisible()
    // parity measured the title at 221.11 (Studio) vs 222.97 (kit) with the cell's face at 139.01 (222.97 less the
    // kit's 99.75 − 7.5cqw − 5.81 line); the wall now starts the face at 140, so the title is pinned on the face:
    // 221.11 − 139.01 = 82.10 under its top
    const face = cell.locator('.pk-cover[data-face="front"]')
    near(await height(face), 99.75, 'cell face height')
    near(
      (await top(title)) - (await top(face)),
      221.11 - 139.01,
      'cell title under the face`s top',
    )
    near(
      await height(cell.locator('.pk-cover-low')),
      5.81 + 1.4 * 1.33,
      'cell cover-low height',
    )
  })
})

test.describe('M209: CV37–CV43', () => {
  test('the seven stand between 36 and 44 in order', async ({ page }) => {
    await page.goto(`${NEXT}#/feature/cover-editor`)
    // the switch's probe holds every scenario in the page's order (a select when they do not fit)
    const radios = page.locator('.pk-pg-switch .pk-pg-probe [role="radio"]')
    await expect(radios.first()).toBeAttached()
    const names = await radios.allTextContents()
    const want = [
      'Dark colour: text typed',
      'Dark colour: the blue, text typed',
      'Dark colour: title typed on the cloth',
      'Dark colour: title typed on a photograph',
      'Dark colour: title typed on the band',
      'Dark colour: text under the pointer',
      'Dark colour: empty text places',
      'Dark colour: keyboard focus on a text',
      'Dark colour: spine under the pointer',
    ]
    const at = want.map((n) => names.findIndex((x) => x.trim() === n))
    expect(
      at.every((i) => i >= 0),
      `${JSON.stringify(at)} in ${JSON.stringify(names)}`,
    ).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
  })

  test('CV39: the white title on the photograph (91), a light box', async ({
    page,
  }) => {
    await open(page, 'cover-editor', 'Dark colour: title typed on a photograph')
    const title = place(page, 'title')
    await expect(title).toHaveAttribute('data-state', 'typed')
    expect(await css(title, 'color')).toBe('rgb(255, 255, 255)')
    expect(await css(mark(title), 'box-shadow')).toBe(
      `${ON_INK} 0px 0px 0px 2px`,
    )
  })

  test('CV40: the title on the white band, an ink box', async ({ page }) => {
    await open(page, 'cover-editor', 'Dark colour: title typed on the band')
    const title = place(page, 'title')
    await expect(title).toHaveAttribute('data-state', 'typed')
    expect(await css(mark(title), 'box-shadow')).toBe(`${INK} 0px 0px 0px 2px`)
  })

  test('CV43: by Tab, the yellow ring on the back`s text, painted', async ({
    page,
  }) => {
    await open(page, 'cover-editor', 'Dark colour: keyboard focus on a text')
    const back = place(page, 'back')
    await expect(back).toBeFocused()
    // the keyboard's own way: off to the spine and back
    await page.keyboard.press('Tab')
    await page.keyboard.press('Shift+Tab')
    await expect(back).toBeFocused()
    expect(await css(back, 'outline-color')).toBe(YELLOW)
    expect(await css(back, 'outline-style')).toBe('solid')
    expect(await css(back, 'outline-width')).toBe('2px')
    expect(await css(back, 'outline-offset')).toBe('2px')
    // paint: the ring 3 px out of the text's box (2 px away, 2 px wide) is yellow
    const face = page.locator('.pk-coverset-face[data-face="back"]')
    const f = await face.evaluate(
      (el) => el.getBoundingClientRect().toJSON() as DOMRect,
    )
    const b = await back.evaluate(
      (el) => el.getBoundingClientRect().toJSON() as DOMRect,
    )
    const [left = [], below = []] = await pixelsAt(face, [
      { x: b.x - 3 - f.x, y: b.y + b.height / 2 - f.y },
      { x: b.x + b.width / 2 - f.x, y: b.y + b.height + 3 - f.y },
    ])
    for (const [p, what] of [
      [left, 'left'],
      [below, 'below'],
    ] as const) {
      expect(p[0], `${what} ${String(p)}`).toBeGreaterThan(230)
      expect(p[1], `${what} ${String(p)}`).toBeGreaterThan(190)
      expect(p[2], `${what} ${String(p)}`).toBeLessThan(60)
    }
  })
})
