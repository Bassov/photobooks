import type { Page } from '@playwright/test'
import { sampleSiteInput } from '../src/site/sampleSite'
import type {
  SiteBookData,
  SiteCatalogBook,
  SitePageInput,
} from '../src/site/siteInput'
import { expect, test } from './fixtures/coverage'

// design-r99-site-reader (rd-prod-w8 p1, M295, M296): the personal site's reader against the kit's live
// `personal-site`. M295: the reader's title is set in Newsreader (the face is loaded and the glyphs are its width,
// not the system serif's). M296: on an upright phone the reader brings a page whose picture sits inside wide margins
// closer, as the kit does: page, strip and label where the kit has them, the camera scaled down from the largest page.

const KIT = (scenario: string) =>
  `/uikit/#/full/personal-site?scenario=${encodeURIComponent(scenario)}`
const SHELF8 = '/site.html?books=8'

const KEY = '4bd1c37bb40aa516'

const site = (page: Page) => page.locator('.pk-site').first()
const front = (page: Page) => site(page).locator('.ps-reader-front')

/** The shelf ready, fonts in, `Open` pressed on the book in hand, the reader shown. */
async function openBook(page: Page, url: string, title = 'Ruby') {
  await page.goto(url)
  await expect(site(page).locator('.ps-app')).toHaveClass(/\bis-ready\b/)
  await page.evaluate(() => document.fonts.ready)
  await expect(site(page).locator('.ps-label-title')).toHaveText(title)
  await site(page).locator('.ps-open').first().click()
  await expect(front(page)).toHaveClass(/\bis-revealed\b/)
  await expect(front(page).locator('.ps-rd-title')).toHaveText(title)
  await page.evaluate(() => document.fonts.ready)
}

/**
 * The sample `lake` (21 × 21 cm, as the kit's Ruby) with each page's photo `frac` of the page wide, centred: the
 * kit brings Ruby closer by its narrowest picture, so this book stands as Ruby does when `frac` is that picture's.
 */
function narrowLake(frac: number): SiteBookData {
  const data = sampleSiteInput('?book=lake')
  if (data.kind !== 'book') throw new Error('no lake')
  const w = data.book.settings.trim.widthMm
  const width = frac * w
  const spreads = data.book.spreads.map((spread) => ({
    ...spread,
    frames: spread.frames.map((f) => {
      if (f.rect.width > w) return f
      const start = f.rect.x < w ? 0 : w
      return { ...f, rect: { ...f.rect, x: start + (w - width) / 2, width } }
    }),
  }))
  return { ...data, book: { ...data.book, spreads } }
}

/** Serves `site.html` as a written site of one book (`data`) and its `book.json`. */
async function publishOne(page: Page, data: SiteBookData) {
  const home = sampleSiteInput('')
  if (home.kind !== 'catalog') throw new Error('no catalog')
  const entry: SiteCatalogBook = { ...data.entry, href: `books/${KEY}/` }
  const input: SitePageInput = { ...home, books: [entry] }
  const json = JSON.stringify(input).replaceAll('<', '\\u003c')
  await page.route('**/site.html', async (route) => {
    const response = await route.fetch()
    const body = (await response.text()).replace(
      '</body>',
      `<script type="application/json" id="site-data">${json}</script></body>`,
    )
    await route.fulfill({ response, body })
  })
  await page.route('**/books/*/book.json', (route) =>
    route.fulfill({ json: { ...data, entry } }),
  )
}

interface Reading {
  pageTop: number
  strip: number
  label: number
  scale: number
  title: { x: number; w: number }
  tools: number
  newsreader: boolean
}

/** One measure for both sides: the first shown page, the strip, the label, the camera's scale, the title's ink. */
function read(page: Page): Promise<Reading> {
  return page.evaluate(() => {
    const root = document.querySelector('.pk-site .ps-reader-front')
    if (!root) throw new Error('no reader')
    const shown = (sel: string) => {
      const el = [...root.querySelectorAll(sel)].find(
        (e) =>
          e.getClientRects().length > 0 &&
          e.checkVisibility({
            visibilityProperty: true,
            opacityProperty: true,
          }),
      )
      if (!el) throw new Error(`no ${sel}`)
      return el
    }
    const box = (sel: string) => shown(sel).getBoundingClientRect()
    const cam = getComputedStyle(shown('.ps-rd-cam')).transform
    const scale = cam === 'none' ? 1 : new DOMMatrixReadOnly(cam).a
    const range = document.createRange()
    range.selectNodeContents(shown('.ps-rd-title'))
    const ink = range.getBoundingClientRect()
    return {
      pageTop: box('.ps-rd-pg').y,
      strip: box('.ps-rd-strip').y,
      label: box('.ps-rd-num').y,
      scale,
      title: { x: ink.x, w: ink.width },
      tools: box('.ps-rd-tools').x,
      newsreader: [...document.fonts].some(
        (f) =>
          f.family.replace(/["']/g, '') === 'Newsreader' &&
          f.style === 'italic' &&
          f.status === 'loaded',
      ),
    }
  })
}

test.describe('M296 the phone reader, 390 × 844', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })

  test('a written book with Ruby’s margins: page, strip, label and camera scale stand as the kit’s Ruby', async ({
    page,
  }) => {
    await openBook(page, KIT('Phone, 8 books'))
    const kit = await read(page)
    // the Designer's probe (rd-prod-w8 p1): kit page top 211.2, strip 686.4, label 740.4, scale 0.6685
    expect(Math.abs(kit.pageTop - 211.2)).toBeLessThanOrEqual(1)
    expect(Math.abs(kit.strip - 686.4)).toBeLessThanOrEqual(1)
    expect(Math.abs(kit.label - 740.4)).toBeLessThanOrEqual(1)
    expect(Math.abs(kit.scale - 0.6685)).toBeLessThanOrEqual(0.005)
    // Newsreader's italic `Ruby` at 17 px is 34 wide; the system serif's is 41.6
    expect(kit.newsreader).toBe(true)
    expect(Math.abs(kit.title.w - 34)).toBeLessThanOrEqual(0.5)

    // the kit's narrowest picture, from its scale: z = 390 / ((picture + 2 × 0.045) × 374), the title at 1 / z
    const frac = (390 * kit.scale) / 374 - 0.09
    const data = narrowLake(frac)
    await publishOne(page, data)
    await openBook(page, '/site.html', data.entry.title)
    const prod = await read(page)
    expect(Math.abs(prod.pageTop - kit.pageTop)).toBeLessThanOrEqual(1)
    expect(Math.abs(prod.strip - kit.strip)).toBeLessThanOrEqual(1)
    expect(Math.abs(prod.label - kit.label)).toBeLessThanOrEqual(1)
    expect(Math.abs(prod.scale - kit.scale)).toBeLessThanOrEqual(0.005)
    expect(prod.newsreader).toBe(true)
  })

  test('the sample shelf’s Ruby is brought closer by its pictures (scale under 1) and titled in Newsreader', async ({
    page,
  }) => {
    await openBook(page, SHELF8)
    const prod = await read(page)
    // its pages hold 0.84-wide photos: z = 390 / (0.93 × 374), the title at 1 / z (it stood at 1 before M296)
    expect(Math.abs(prod.scale - (0.93 * 374) / 390)).toBeLessThanOrEqual(0.005)
    expect(prod.label - prod.strip).toBeCloseTo(54, 0)
    expect(prod.newsreader).toBe(true)
    expect(Math.abs(prod.title.w - 34)).toBeLessThanOrEqual(0.5)
  })
})

test.describe('M295 the reader’s title at 1440 × 900', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('Ruby is set in Newsreader: 36 wide at 702, the commands at 750, as the kit', async ({
    page,
  }) => {
    await openBook(page, KIT('8 books'))
    const kit = await read(page)
    await openBook(page, SHELF8)
    const prod = await read(page)
    for (const got of [kit, prod]) {
      expect(got.newsreader).toBe(true)
      expect(Math.abs(got.title.w - 36)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(got.title.x - 702)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(got.tools - 750)).toBeLessThanOrEqual(0.5)
      // a wide window keeps the spread at fit: no camera scale
      expect(got.scale).toBe(1)
    }
    expect(prod.pageTop).toBeCloseTo(kit.pageTop, 0)
    expect(prod.strip).toBeCloseTo(kit.strip, 0)
  })
})
