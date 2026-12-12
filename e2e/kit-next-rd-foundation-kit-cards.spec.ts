import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Round 51 of the redesign stage rd-foundation (parity 2026-12-07, Musts M169, M171, M172, M173):
// the new kit's bar entry under the pointer, the Typefaces card, the popover with words and the
// Credits photograph rows, at the Studio's numbers (hand-offs rd-foundation, rd-foundation-1;
// Studio kit.css 811, .ks-facts, .k-pop.is-info, .ks-cred .ks-cover). Geometry within 0.5 px,
// colours exact; the marks (the ink words, the hairline, the cover) checked by paint too.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, hash: string) {
  await page.goto(`${NEXT}#/${hash}`)
  await expect(page.locator('.pk-kit')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

const near = (got: number, want: number) => {
  expect(
    Math.abs(got - want),
    `${String(got)} vs ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

/** A CSS value as the browser computes it (so tokens compare exactly). */
async function resolved(page: Page, prop: string, value: string) {
  return page.evaluate(
    ([p, v]) => {
      const probe = document.createElement('div')
      probe.style.setProperty(p, v)
      document.querySelector('.pk-kit')?.append(probe)
      const out = getComputedStyle(probe).getPropertyValue(p)
      probe.remove()
      return out
    },
    [prop, value] as const,
  )
}

/** Colour and ground once the 120 ms transition has run. */
async function settledLook(loc: Locator) {
  const read = () =>
    loc.evaluate((el) => {
      const s = getComputedStyle(el)
      return `${s.color}|${s.backgroundColor}`
    })
  let last = ''
  await expect
    .poll(async () => {
      const now = await read()
      const same = now === last
      last = now
      return same
    })
    .toBe(true)
  const [color, background] = last.split('|')
  return { color, background }
}

/** The darkest channel mean painted in the locator's box: the words' ink, as painted. */
async function darkest(page: Page, loc: Locator) {
  const png = (await loc.screenshot()).toString('base64')
  return page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
    const bmp = await createImageBitmap(
      new Blob([bytes], { type: 'image/png' }),
    )
    const ctx = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d')
    if (!ctx) throw new Error('no 2d')
    ctx.drawImage(bmp, 0, 0)
    const d = ctx.getImageData(0, 0, bmp.width, bmp.height).data
    let min = 255
    for (let i = 0; i < d.length; i += 4)
      min = Math.min(
        min,
        ((d.at(i) ?? 0) + (d.at(i + 1) ?? 0) + (d.at(i + 2) ?? 0)) / 3,
      )
    return min
  }, png)
}

const lum = (px: number[] | undefined) =>
  ((px?.at(0) ?? 0) + (px?.at(1) ?? 0) + (px?.at(2) ?? 0)) / 3

test('M169: a bar entry under the pointer is --tint with words in --ink, live and in the card', async ({
  page,
}) => {
  await open(page, 'components')
  const ink = await resolved(page, 'color', 'var(--ink)')
  const tint = await resolved(page, 'background-color', 'var(--tint)')
  const live = page
    .locator('.pk-kitbar .pk-kitbar-nav .pk-kitbar-link')
    .filter({ hasText: 'Screens' })
  const rest = await settledLook(live)
  expect(rest.color).toBe(await resolved(page, 'color', 'var(--ink-2)'))
  const restInk = await darkest(page, live)
  await live.hover()
  expect(await settledLook(live)).toEqual({ color: ink, background: tint })
  // painted: the words go from --ink-2 (91, 95, 89) to --ink (18, 19, 17)
  const hoverInk = await darkest(page, live)
  expect(hoverInk).toBeLessThan(60)
  expect(restInk).toBeGreaterThan(75)
  await page.mouse.move(0, 0)

  const card = page.locator('#card-bar-ends')
  const entry = card
    .locator('.pk-kitbar-link')
    .filter({ hasText: 'Components' })
  await entry.scrollIntoViewIfNeeded()
  expect(await settledLook(entry)).toEqual({ color: ink, background: tint })
  expect(await darkest(page, entry)).toBeLessThan(60)
})

test('M171: Typefaces, each column ends with a hairline, lines 16.5 apart, card 128.09', async ({
  page,
}) => {
  await open(page, 'components')
  const card = page.locator('#card-typefaces')
  await card.scrollIntoViewIfNeeded()
  near((await box(card)).height, 128.09)
  const faces = card.locator('.pk-face')
  await expect(faces).toHaveCount(3)
  const hair = await resolved(page, 'border-bottom-color', 'var(--hair)')
  const BORDERS = [
    `1px solid ${hair}`,
    `1px solid ${hair}`,
    '0px none rgb(18, 19, 17)',
  ]
  const drops: number[] = []
  for (let i = 0; i < 3; i++) {
    const face = faces.nth(i)
    const f = await box(face)
    near(f.height, 70.09)
    near((await box(face.locator('b'))).height, 19.6)
    const spans = face.locator('span')
    await expect(spans).toHaveCount(3)
    const [y0, y1, y2] = await Promise.all(
      [0, 1, 2].map(async (k) => (await box(spans.nth(k))).y),
    )
    near((y1 ?? 0) - (y0 ?? 0), 16.5)
    near((y2 ?? 0) - (y1 ?? 0), 16.5)
    const border = await face.evaluate((el) => {
      const s = getComputedStyle(el)
      return `${s.borderBottomWidth} ${s.borderBottomStyle} ${s.borderBottomColor}`
    })
    // Studio .ks-facts .k-li:last-child has none
    expect(border).toBe(BORDERS[i])
    // painted: the last pixel row against the card's ground 3 px above it, right of the words
    const [line, ground] = await pixelsAt(face, [
      // pixelsAt rounds: the last whole pixel row inside the box
      { x: f.width - 2, y: f.height - 1.2 },
      { x: f.width - 2, y: f.height - 3.5 },
    ])
    drops.push(lum(ground) - lum(line))
  }
  // a hairline under the first two columns; none under the last (Studio .ks-facts .k-li:last-child)
  expect(drops[0]).toBeGreaterThan(8)
  expect(drops[1]).toBeGreaterThan(8)
  expect(Math.abs(drops[2] ?? 99)).toBeLessThan(2)
})

test('M172: the popover with words stands 264 × 87.14, its words on two lines', async ({
  page,
}) => {
  await open(page, 'components')
  const cell = page.locator(
    '#card-popover .pk-cell[data-label="A popover with words"]',
  )
  const pop = cell.locator('.pk-pop')
  await pop.scrollIntoViewIfNeeded()
  const b = await box(pop)
  near(b.width, 264)
  near(b.height, 87.14)
  const lines = await pop.locator('.pk-pop-text').evaluate((el) => {
    const r = document.createRange()
    r.selectNodeContents(el)
    return new Set([...r.getClientRects()].map((q) => Math.round(q.y))).size
  })
  expect(lines).toBe(2)
  // it stays inside the card: past its cell, into the card's 18 px padding at most
  const card = await box(page.locator('#card-popover'))
  expect(b.x + b.width).toBeLessThanOrEqual(card.x + card.width + 0.5)
})

// Studio 23 (`23-kit-credits.js`, 1440): each series' book, its front cover 44 wide at its own shape
const COVERS: [slug: string, h: number][] = [
  ['thailand-summer-2026', 33],
  ['tokyo-in-the-rain', 58.66],
  ['ruby-the-spaniel', 44],
  ['red-rock-road', 33],
  ['tyrol-in-march', 58.66],
  ['iceland-by-defender', 33],
  ['the-garden-year', 58.66],
  ['october-by-the-lake', 44],
  ['dublin-black-and-white', 33],
]

test("M173: Credits, the books' covers 44 wide at their shape, rows 52 / 59.66, the lines where Studio sets them", async ({
  page,
}) => {
  await open(page, 'credits')
  const photos = page.getByRole('region', {
    name: 'Photographs, from Wikimedia Commons',
  })
  const rows = photos.getByRole('listitem')
  await expect(rows).toHaveCount(9)
  await expect(photos.locator('.pk-cred-cover .ps-pb-cover')).toHaveCount(9)
  await expect
    .poll(() =>
      photos
        .locator('.pk-cred-cover img')
        .evaluateAll((imgs) =>
          imgs.every((i) => (i as HTMLImageElement).complete),
        ),
    )
    .toBe(true)
  for (const [i, [slug, h]] of COVERS.entries()) {
    const row = rows.nth(i)
    const cover = row.locator('.pk-cred-cover')
    await expect(cover).toHaveAttribute('data-book', slug)
    const [r, c] = [await box(row), await box(cover)]
    near(c.width, 44)
    near(c.height, h)
    near(r.height, Math.max(52, h + 1))
    // clear of the hairlines: inside the row above its own hairline, centred
    expect(c.y).toBeGreaterThanOrEqual(r.y - 0.5)
    expect(c.y + c.height).toBeLessThanOrEqual(r.y + r.height - 1 + 0.5)
    near(c.y - r.y, (r.height - 1 - c.height) / 2)
    expect(
      await cover.evaluate((el) => getComputedStyle(el).borderRadius),
    ).toBe('2px')
    near(
      (await box(row.locator('.pk-li-name'))).y - r.y,
      (r.height - 1 - 36.09) / 2,
    )
    near(
      (await box(row.locator('.pk-li-facts'))).y - r.y,
      (r.height - 1 - 36.09) / 2 + 24.59,
    )
  }
  // painted: the cover is a picture, not the row's ground; under a landscape cover the hairline
  // runs on as under the words
  const first = rows.first()
  const fr = await box(first)
  const fc = await box(first.locator('.pk-cred-cover'))
  const [mid, ground, lineUnder, lineAtWords] = await pixelsAt(first, [
    { x: fc.x - fr.x + 22, y: fc.y - fr.y + fc.height / 2 },
    { x: fr.width - 120, y: 3 },
    { x: fc.x - fr.x + 22, y: fr.height - 1.2 },
    { x: fr.width - 120, y: fr.height - 1.2 },
  ])
  expect(Math.abs(lum(mid) - lum(ground))).toBeGreaterThan(10)
  expect(Math.abs(lum(lineUnder) - lum(lineAtWords))).toBeLessThan(2)
  // the hairline is painted (darker than the ground), under the cover as under the words
  expect(lum(ground) - lum(lineAtWords)).toBeGreaterThan(8)

  // the typeface rows: name 19.6 tall, the second line 11.5 tall and 5 under it, centred in 52
  const faces = page
    .getByRole('region', { name: 'Typefaces' })
    .getByRole('listitem')
  for (let i = 0; i < 4; i++) {
    const row = faces.nth(i)
    const r = await box(row)
    near(r.height, 52)
    const name = await box(row.locator('.pk-li-name'))
    const facts = await box(row.locator('.pk-li-facts'))
    near(name.height, 19.6)
    near(facts.height, 11.5)
    near(name.y - r.y, 7.45)
    near(facts.y - r.y, 32.04)
  }
})
