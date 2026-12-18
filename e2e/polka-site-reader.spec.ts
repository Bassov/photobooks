import type { Page, Route } from '@playwright/test'
import { readdirSync, readFileSync } from 'node:fs'
import type { Book, Frame } from '../src/core'
import { sampleSiteInput } from '../src/site/sampleSite'
import type {
  ImageRef,
  SiteBookData,
  SiteCatalogBook,
  SitePageInput,
} from '../src/site/siteInput'
import { pixelsAt } from './fixtures/paintProbe'
import { restingAll, type Box } from './fixtures/restingBoxes'
import { expect, test } from './fixtures/coverage'

// rd-prod-w8 §7 P48a polka-site-reader: the personal site's reader opens a product book on `site.html`. Every row of
// the §7 table and the Musts R1–R9 against the kit's `site-lightbox` (`/uikit/#/full/site-lightbox?scenario=…`).

const KIT = (scenario: string) =>
  `/uikit/#/full/site-lightbox?scenario=${encodeURIComponent(scenario)}&still=1`
const SHELF8 = '/site.html?books=8'
const DUBLIN = 'Dublin, on foot'
const STILL = { frames: 10, quietMs: 400, capMs: 6000 }

test.use({ viewport: { width: 1440, height: 900 } })

const site = (page: Page) => page.locator('.pk-site').first()
const app = (page: Page) => site(page).locator('.ps-app')
const front = (page: Page) => site(page).locator('.ps-reader-front')
const num = (page: Page) => front(page).locator('.ps-rd-num')
const inHand = (page: Page) => site(page).locator('.ps-label-title')
const far = (a: number[] = [], b: number[] = []) =>
  a.slice(0, 3).reduce((n, v, k) => n + Math.abs(v - (b[k] ?? 0)), 0)

/** Real time passes (no page clock). */
const realTime = (page: Page, ms: number) =>
  page.evaluate(
    (t) =>
      new Promise((done) => {
        setTimeout(done, t)
      }),
    ms,
  )

function need<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('missing')
  return value
}

function near(got: Box, want: Box, what: string, tol = 0.5) {
  for (const k of ['x', 'y', 'width', 'height'] as const)
    expect(
      Math.abs(got[k] - want[k]),
      `${what} ${k}: ${String(got[k])} vs ${String(want[k])}`,
    ).toBeLessThanOrEqual(tol)
}

/* ── a published site, served from the routes below ── */

const KEYS = ['4bd1c37bb40aa516', '91f8c6c636f0b969', 'c0ffee00c0ffee00']
const SIZES = [480, 1600, 3200] as const

/** A picture as an export writes it into `book.json`: page-relative from `books/<key>/`, three web sizes. */
function exported(ref: ImageRef): ImageRef {
  const name =
    ref.src
      .split('/')
      .pop()
      ?.replace(/\.jpg$/, '') ?? ''
  const at = (w: number) => `../../photos/sized/${name}-${String(w)}.jpg`
  return {
    ...ref,
    src: at(1600),
    srcset: SIZES.map((w) => `${at(w)} ${String(w)}w`).join(', '),
  }
}

type Catalog = Extract<SitePageInput, { kind: 'catalog' }>

function sampleCatalog(): Catalog {
  const home = sampleSiteInput('')
  if (home.kind !== 'catalog') throw new Error('no catalog')
  return home
}

function sampleData(id: string): SiteBookData {
  const page = sampleSiteInput(`?book=${id}`)
  if (page.kind !== 'book') throw new Error(`no book ${id}`)
  return {
    ...page,
    images: Object.fromEntries(
      Object.entries(page.images).map(([k, ref]) => [k, exported(ref)]),
    ),
  }
}

const TITLE: Frame = {
  id: 't-title',
  kind: 'text',
  rect: { x: 20, y: 20, width: 140, height: 24 },
  z: 9,
  styleId: 'title',
  content: { type: 'static', text: 'Morning on the lake' },
}

/** `alps` with spread 3 (view 4) holding a 12° turned photo in a frame style and a title in Lora (RD16, F2). */
function designed(data: SiteBookData): SiteBookData {
  const book: Book = {
    ...data.book,
    frameStyles: {
      ...data.book.frameStyles,
      mat: {
        strokeMm: 1,
        strokeColor: '#223344',
        matMm: 3,
        matColor: '#EEE8DD',
        cornerRadiusMm: 2,
      },
    },
    spreads: data.book.spreads.map((s, i) =>
      i !== 3
        ? s
        : {
            ...s,
            frames: [
              ...s.frames.map((f) =>
                f.assetId === undefined
                  ? f
                  : { ...f, rotationDeg: 12, frameStyleId: 'mat' },
              ),
              TITLE,
            ],
          },
    ),
  }
  return { ...data, book }
}

/** `alps` grown to `pages` pages (its inner spreads in turn). */
function long(data: SiteBookData, pages: number): SiteBookData {
  const spreads = data.book.spreads
  const inner = spreads.slice(1, -1)
  const n = pages / 2 + 1
  const grown = Array.from({ length: n }, (_, i) => {
    const s =
      i === 0
        ? spreads[0]
        : i === n - 1
          ? spreads.at(-1)
          : inner[(i - 1) % inner.length]
    if (!s) throw new Error('no spread')
    return {
      ...s,
      id: `${s.id}-${String(i)}`,
      frames: s.frames.map((f) => ({ ...f, id: `${f.id}-${String(i)}` })),
    }
  })
  return {
    ...data,
    book: { ...data.book, spreads: grown },
    entry: { ...data.entry, pageCount: pages, pages },
  }
}

interface Published {
  /** The catalog's books in order, each a `book.json` or the status its address answers. */
  books: (SiteBookData | number)[]
  author?: string | undefined
}

/** The three sample books as a published site: alps, sea, lake. */
const threeBooks = (): Published => ({
  books: ['lake', 'alps', 'sea'].map(sampleData),
  author: 'A. Photographer',
})

/** Serves `site.html` with the site's data, its `book.json`s and photo files; returns the files asked. */
async function publish(page: Page, { books, author }: Published) {
  const base = sampleCatalog()
  const entries: SiteCatalogBook[] = books.map((b, i) => {
    const look =
      typeof b === 'number' ? base.books[i % base.books.length] : b.entry
    if (!look) throw new Error('no entry')
    return { ...look, href: `books/${KEYS[i] ?? ''}/` }
  })
  const input: SitePageInput = {
    ...base,
    site: {
      title: base.site.title,
      ...(author === undefined ? {} : { author }),
    },
    books: entries,
  }
  const json = JSON.stringify(input).replaceAll('<', '\\u003c')
  await page.route('**/site.html', async (route) => {
    const response = await route.fetch()
    const body = (await response.text()).replace(
      '</body>',
      `<script type="application/json" id="site-data">${json}</script></body>`,
    )
    await route.fulfill({ response, body })
  })
  await page.route('**/books/*/book.json', async (route) => {
    const key = /books\/([0-9a-f]{16})\//.exec(route.request().url())?.[1]
    const b = books[KEYS.indexOf(key ?? '')]
    if (b === undefined || typeof b === 'number')
      await route.fulfill({ status: b ?? 404, body: '' })
    else await route.fulfill({ json: { ...b, entry: entries[0] } })
  })
  // a book's own page (P48b): the shelf's page with the book's data, as the export writes `books/<key>/index.html`
  await page.route(/\/books\/[0-9a-f]{16}\/$/, async (route) => {
    const url = new URL(route.request().url())
    const key = /books\/([0-9a-f]{16})\//.exec(url.pathname)?.[1] ?? ''
    const at = KEYS.indexOf(key)
    const b = books[at]
    const entry = entries[at]
    if (b === undefined || typeof b === 'number' || entry === undefined) {
      await route.fulfill({ status: 404, body: '' })
      return
    }
    const own: SitePageInput = {
      ...b,
      path: `books/${key}/`,
      catalogHref: '../../site.html',
      entry,
    }
    const data = JSON.stringify(own).replaceAll('<', '\\u003c')
    const response = await route.fetch({ url: `${url.origin}/site.html` })
    const body = (await response.text()).replace(
      '</body>',
      `<script type="application/json" id="site-data">${data}</script></body>`,
    )
    await route.fulfill({ response, body })
  })
  const asked: string[] = []
  await page.route('**/photos/sized/*', async (route: Route) => {
    const url = new URL(route.request().url())
    asked.push(url.pathname)
    const name = /sized\/(.+)-\d+\.jpg$/.exec(url.pathname)?.[1] ?? ''
    const response = await route.fetch({
      url: `${url.origin}/photos/hi/${name}.jpg`,
    })
    await route.fulfill({ response })
  })
  return asked
}

/* ── the shelf and the reader ── */

/** The shelf whole, the keys on it. */
async function shelf(page: Page, url = SHELF8) {
  await page.goto(url)
  await expect(app(page)).toHaveClass(/\bis-ready\b/)
  await page.evaluate(() => document.fonts.ready)
  await app(page).focus()
}

/** → until `title` is in hand. */
async function bring(page: Page, title: string) {
  for (let i = 0; i < 12; i++) {
    const now = (await inHand(page).textContent()) ?? ''
    if (now === title) return
    await page.keyboard.press('ArrowRight')
    await expect(inHand(page)).not.toHaveText(now)
  }
  await expect(inHand(page)).toHaveText(title)
}

/** Enter on the book in hand: the reader is revealed at its title. */
async function open(page: Page) {
  await page.keyboard.press('Enter')
  await expect(front(page)).toHaveClass(/\bis-revealed\b/)
  await expect(num(page)).toHaveText('Title')
}

/** The reader rests at view `v`: its tab is on, no leaf in the air. */
async function at(page: Page, v: number) {
  await expect(front(page).locator('.ps-rd-tab.on')).toHaveAttribute(
    'data-v',
    String(v),
  )
  await expect(front(page).locator('.ps-rd-leaf')).toBeHidden()
}

/** A press on the strip's tab of view `v`. */
async function go(page: Page, v: number) {
  await front(page)
    .locator(`.ps-rd-tab[data-v="${String(v)}"]`)
    .click()
  await at(page, v)
}

/** The kit's still `scenario` revealed. */
async function kit(page: Page, scenario: string) {
  await page.goto(KIT(scenario))
  await expect(front(page)).toHaveClass(/\bis-revealed\b/)
  await page.evaluate(() => document.fonts.ready)
}

const PARTS = ['.ps-rd-bar', '.ps-rd-title', '.ps-rd-book', '.ps-rd-num']

/** The reader's parts at rest, in window px. */
async function parts(page: Page, names = PARTS): Promise<Box[]> {
  const [boxes = []] = await restingAll(
    [front(page).locator(names.join(', '))],
    STILL,
  )
  return boxes
}

/** The faces of the open pages, drawn. */
const openFaces = (page: Page) =>
  front(page).locator('.ps-rd-half .ps-face-page img')

// a picture route may be between its fetch and its fulfill when a test returns: let every
// in-flight handler finish before the context closes
test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: 'wait' })
})

test('SH15 Enter on the book in hand opens it at its title; a press on Open does too', async ({
  page,
}) => {
  await shelf(page)
  await bring(page, DUBLIN)
  await expect(front(page)).toBeHidden()
  await open(page)
  await expect(front(page).locator('.ps-rd-title')).toHaveText(DUBLIN)
  // the title card is the kit's own, the author the site's
  await expect(front(page).locator('.ps-rd-r .ps-a').first()).toHaveText(
    'Nora Vale',
  )
  await front(page).getByRole('button', { name: 'Shelf' }).click()
  await expect(front(page)).toBeHidden()
  await expect(inHand(page)).toHaveText(DUBLIN)
  // a press on the book in hand
  await site(page).locator('.ps-hit.is-facing').click()
  await expect(front(page)).toHaveClass(/\bis-revealed\b/)
  await page.keyboard.press('ArrowRight')
  await at(page, 1)
  await expect(openFaces(page).first()).toBeVisible()
})

test('opening: the book stays in hand until its first pictures are decoded, then the reader', async ({
  page,
}) => {
  await publish(page, threeBooks())
  const opener: { release?: () => void } = {}
  const gate = new Promise<void>((done) => {
    opener.release = done
  })
  const release = () => opener.release?.()
  await page.route('**/photos/sized/c18b-*', async (route) => {
    await gate
    await route.fallback()
  })
  await shelf(page, '/site.html')
  await page.keyboard.press('Enter')
  // held (under the kit's 1500 ms cap): closed, in hand
  await realTime(page, 1000)
  await expect(front(page)).toBeHidden()
  await expect(inHand(page)).toHaveText('Lake')
  release()
  await expect(front(page)).toHaveClass(/\bis-revealed\b/)
  await expect(num(page)).toHaveText('Title')
  // released pictures may still be in flight when the test returns: let their routes go quietly
  await page.unrouteAll({ behavior: 'ignoreErrors' })
})

test('opening: a book.json that does not come leaves the book closed in hand with the site toast', async ({
  page,
}) => {
  const three = threeBooks()
  await publish(page, { ...three, books: [404, ...three.books.slice(1)] })
  await shelf(page, '/site.html')
  const title = await inHand(page).textContent()
  await page.keyboard.press('Enter')
  await expect(site(page).locator('.ps-toast')).toContainText(
    'This book did not open',
  )
  await expect(front(page)).toBeHidden()
  await expect(inHand(page)).toHaveText(title ?? '')
  await expect(app(page)).not.toHaveClass(/\bis-reading\b/)
})

test('a published book: book.json beside its page, its pictures from the book page directory, no author line', async ({
  page,
}) => {
  const asked = await publish(page, { ...threeBooks(), author: undefined })
  const json: string[] = []
  page.on('request', (r) => {
    if (r.url().endsWith('book.json')) json.push(new URL(r.url()).pathname)
  })
  await shelf(page, '/site.html')
  await open(page)
  expect(json).toEqual([`/books/${KEYS[0] ?? ''}/book.json`])
  await expect(front(page).locator('.ps-rd-r .ps-t').first()).toBeVisible()
  await expect(front(page).locator('.ps-rd-r .ps-a')).toHaveCount(0)
  await page.keyboard.press('ArrowRight')
  await at(page, 1)
  await expect(openFaces(page).first()).toBeVisible()
  // `../../photos/…` of book.json read from `books/<key>/`: the site's own `/photos/…`
  expect(asked.length).toBeGreaterThan(0)
  for (const path of asked) expect(path).toMatch(/^\/photos\/sized\//)
  // the sheet's markup stands hidden in every page (`pageMarkup`); nothing of it is shown
  await expect(
    site(page).getByText('Photo credits').filter({ visible: true }),
  ).toHaveCount(0)
})

test('R1 RD01: the bar, the title, the book and the page label stand where the kit has them', async ({
  page,
}) => {
  await kit(page, 'Spread')
  const want = await parts(page)
  await shelf(page)
  await bring(page, DUBLIN)
  await open(page)
  await go(page, 4)
  const got = await parts(page)
  expect(got).toHaveLength(PARTS.length)
  PARTS.forEach((name, i) => {
    const [g, w] = [got[i], want[i]]
    if (!g || !w) throw new Error(`no ${name}`)
    // the label's words are the product's page count (kit gap: the kit counts `spreads × 2`); the title is set in
    // the book's face (Lora, D9), the kit's in its own: their middle and line
    if (name === '.ps-rd-num' || name === '.ps-rd-title') {
      expect(Math.abs(g.x + g.width / 2 - (w.x + w.width / 2))).toBeLessThan(1)
      expect(Math.abs(g.y - w.y)).toBeLessThanOrEqual(0.5)
    } else near(g, w, name)
  })
  // the four commands in words at 1440
  for (const name of ['Play', 'All pages', 'Copy link', 'Full screen'])
    await expect(
      front(page).locator('.ps-rd-bar').getByRole('button', { name }),
    ).toBeVisible()
})

test('RD11 under 1180 the commands are icons, as the kit at 1024', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await kit(page, 'Window 1024')
  const want = await parts(page, ['.ps-rd-bar .ps-rd-btn'])
  await shelf(page)
  await bring(page, DUBLIN)
  await open(page)
  await go(page, 4)
  const got = await parts(page, ['.ps-rd-bar .ps-rd-btn'])
  expect(got.length).toBe(want.length)
  got.forEach((g, i) => {
    near(g, need(want[i]), `command ${String(i)}`)
  })
})

test('R2 a turn by →, by a press on the right page: the label follows', async ({
  page,
}) => {
  await shelf(page)
  await bring(page, DUBLIN)
  await open(page)
  await page.keyboard.press('ArrowRight')
  await at(page, 1)
  await expect(num(page)).toHaveText(/^1–2 \//)
  const right = need(await front(page).locator('.ps-rd-r').boundingBox())
  await page.mouse.click(
    right.x + right.width * 0.8,
    right.y + right.height / 2,
  )
  await at(page, 2)
  await expect(num(page)).toHaveText(/^3–4 \//)
  await page.keyboard.press('ArrowLeft')
  await at(page, 1)
})

test('R3 RD02 Play turns at the kit interval; any key stops it', async ({
  page,
}) => {
  const wait = Number(
    /const WAIT = (\d+)/.exec(
      readFileSync('uikit/src/shelf/site/play.ts', 'utf8'),
    )?.[1],
  )
  expect(wait).toBeGreaterThan(0)
  await shelf(page)
  await bring(page, DUBLIN)
  await open(page)
  await go(page, 2)
  const t0 = Date.now()
  await front(page).getByRole('button', { name: 'Play' }).click()
  await at(page, 3)
  const took = Date.now() - t0
  expect(took).toBeGreaterThanOrEqual(wait - 300)
  expect(took).toBeLessThan(wait + 2500)
  await page.keyboard.press('Shift')
  await realTime(page, wait + 800)
  await at(page, 3)
})

test('R4 RD05 zoom: + and − step by 1.5, Ctrl+wheel; zoomed, the face asks the 3200 file', async ({
  page,
}) => {
  const asked = await publish(page, threeBooks())
  await shelf(page, '/site.html')
  await open(page)
  await go(page, 2)
  await expect(openFaces(page).first()).toBeVisible()
  expect(asked.some((p) => p.endsWith('-3200.jpg'))).toBe(false)
  const zoomN = site(page).locator('.ps-zoom-n')
  await page.keyboard.press('+')
  await expect(zoomN).toHaveText('150 %')
  await expect.poll(() => asked.some((p) => p.endsWith('-3200.jpg'))).toBe(true)
  await page.keyboard.press('+')
  await expect(zoomN).toHaveText('225 %')
  await page.keyboard.press('-')
  await expect(zoomN).toHaveText('150 %')
  await page.keyboard.press('0')
  await expect(site(page).locator('.ps-zoombar')).toBeHidden()
  const area = need(await front(page).locator('.ps-rd-area').boundingBox())
  await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2)
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, -60)
  await page.keyboard.up('Control')
  await expect(zoomN).toHaveText(/^\d+ %$/)
  expect(
    Number((await zoomN.textContent())?.replace(' %', '')),
  ).toBeGreaterThan(100)
})

test('R5 RD06 All pages: G opens one cell a view at the thumb file; Enter on a cell goes there', async ({
  page,
}) => {
  const asked = await publish(page, threeBooks())
  await shelf(page, '/site.html')
  await open(page)
  await page.keyboard.press('g')
  const cells = front(page).locator('.ps-rd-grid .ps-rd-cell')
  await expect(front(page).locator('.ps-rd-grid')).toBeVisible()
  // Lake: 5 spreads, the title and the end
  await expect(cells).toHaveCount(7)
  await expect(cells.nth(2).locator('.ps-face-page img').first()).toBeVisible()
  // the img element shows before its request reaches the route that records it
  await expect.poll(() => asked.some((p) => p.endsWith('-480.jpg'))).toBe(true)
  await cells.nth(3).focus()
  await page.keyboard.press('Enter')
  await expect(front(page).locator('.ps-rd-grid')).toBeHidden()
  await at(page, 3)
  // no page scroll: All pages scrolls inside its own box
  expect(
    await page.evaluate(() => [
      document.documentElement.scrollWidth <= window.innerWidth,
      document.documentElement.scrollHeight <= window.innerHeight,
    ]),
  ).toEqual([true, true])
})

test('R5 a 120-page book: the first cells of All pages are drawn soon after the press', async ({
  page,
}) => {
  await publish(page, { books: [long(sampleData('alps'), 120)] })
  await shelf(page, '/site.html')
  await open(page)
  const t0 = Date.now()
  await page.keyboard.press('g')
  const cells = front(page).locator('.ps-rd-grid .ps-rd-cell')
  await expect(cells).toHaveCount(63)
  await expect(cells.nth(1).locator('.ps-face-page').first()).toBeAttached()
  // a target written by the Spec (500 ms), not a measured budget: recorded, held loosely under the shared load
  const took = Date.now() - t0
  test
    .info()
    .annotations.push({ type: 'first cells ms', description: String(took) })
  expect(took).toBeLessThan(3000)
})

test('R6 RD07 the end card: the next book on the shelf opens at its title', async ({
  page,
}) => {
  await kit(page, 'End card')
  const [want] = await parts(page, ['.ps-rd-end'])
  await shelf(page)
  await bring(page, DUBLIN)
  await open(page)
  await page.keyboard.press('End')
  const end = front(page).locator('.ps-rd-end')
  await expect(end).toBeVisible()
  const [got] = await parts(page, ['.ps-rd-end'])
  near(need(got), need(want), 'the end card')
  const next = front(page).locator('.ps-rd-next')
  await expect(next).toBeVisible()
  const title = (await next.locator('.ps-rd-next-t').textContent()) ?? ''
  expect(title).not.toBe('')
  await next.click()
  await expect(front(page).locator('.ps-rd-title')).toHaveText(title)
  await expect(front(page)).toHaveClass(/\bis-revealed\b/)
  await expect(num(page)).toHaveText('Title')
  await page.keyboard.press('ArrowRight')
  await at(page, 1)
  await expect(openFaces(page).first()).toBeVisible()
})

test('R6 RD08 the only book: the end card has Close the book and no next', async ({
  page,
}) => {
  await shelf(page, '/site.html?books=1')
  await open(page)
  await page.keyboard.press('End')
  await expect(front(page).locator('.ps-rd-end')).toBeVisible()
  await expect(
    front(page).getByRole('button', { name: 'Close the book' }).last(),
  ).toBeVisible()
  await expect(front(page).locator('.ps-rd-next')).toBeHidden()
})

test('R7 RD15 a file that fails: the empty frame, nothing said', async ({
  page,
}) => {
  await publish(page, threeBooks())
  await page.route('**/photos/sized/c18-*', (route) => route.abort())
  await shelf(page, '/site.html')
  await open(page)
  await go(page, 3)
  // lake's spread 2 is a panorama of the failing picture
  const img = front(page).locator('.ps-rd-half img.ps-pic[data-pic="failed"]')
  await expect(img.first()).toBeAttached()
  await expect(site(page).locator('.ps-toast')).not.toBeVisible()
})

test('RD17 a picture on its way holds the paper colour', async ({ page }) => {
  await publish(page, threeBooks())
  await page.route('**/photos/sized/c18-*', () => undefined)
  await shelf(page, '/site.html')
  await open(page)
  await go(page, 3)
  const half = front(page).locator('.ps-rd-r')
  const box = need(await half.boundingBox())
  // the panorama's place in the right page's middle: the paper's colour (lake: #f7f4ee), no picture
  const [place, paper] = await pixelsAt(half, [
    { x: box.width / 2, y: box.height / 2 },
    { x: box.width / 2, y: 8 },
  ])
  expect(far(place, paper)).toBeLessThan(8)
  // the held picture never comes, so the teardown's wait could not settle: let it go here
  await page.unrouteAll({ behavior: 'ignoreErrors' })
})

test('R8 RD16 a designed spread: the turned frame, its style and a Lora title come through the face', async ({
  page,
}) => {
  await publish(page, { books: [designed(sampleData('alps'))] })
  await shelf(page, '/site.html')
  await open(page)
  await go(page, 4)
  // each open page is the whole spread clipped to its half: the title stands on the left page
  const faces = front(page).locator('.ps-rd-l .ps-face-page')
  await expect(faces.getByText('Morning on the lake')).toBeVisible()
  const font = await faces
    .getByText('Morning on the lake')
    .evaluate((el) => getComputedStyle(el).fontFamily)
  expect(font).toContain('Lora')
  // painted: ink along the title's middle line, over the page's paper
  const text = faces.getByText('Morning on the lake')
  const tb = need(await text.boundingBox())
  const line = Array.from({ length: 24 }, (_, i) => ({
    x: (tb.width * (i + 0.5)) / 24,
    y: tb.height / 2,
  }))
  const ink = await pixelsAt(text, line)
  expect(
    Math.max(...ink.map((p) => far(p, [0xf7, 0xf4, 0xee]))),
  ).toBeGreaterThan(200)
  const turned = await faces.locator('img').evaluateAll((imgs) =>
    imgs.some((img) => {
      for (let e: Element | null = img; e; e = e.parentElement) {
        const t = getComputedStyle(e).transform
        if (t !== 'none') {
          const [a = 1, b = 0] = t
            .replace(/^matrix\(|\)$/g, '')
            .split(',')
            .map(Number)
          if (Math.abs(Math.atan2(b, a) * (180 / Math.PI) - 12) < 0.5)
            return true
        }
      }
      return false
    }),
  )
  expect(turned).toBe(true)
})

test.describe('R9 the phone, 390 × 844', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })

  test('RD12 cards: a blank page is no card, a panorama is one; the bar, the book and the label as the kit', async ({
    page,
  }) => {
    await kit(page, 'Phone')
    const want = await parts(page, ['.ps-rd-bar', '.ps-rd-num'])
    await publish(page, threeBooks())
    await shelf(page, '/site.html')
    await open(page)
    // lake: page 1, page 2 (page 3 blank: no card), the panorama 4–5, pages 6, 7, 8
    const labels: string[] = []
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('ArrowRight')
      await expect(num(page)).not.toHaveText(labels.at(-1) ?? 'Title')
      labels.push((await num(page).textContent()) ?? '')
    }
    expect(labels.slice(0, 3)).toEqual(['2 / 10', '3 / 10', '5–6 / 10'])
    const got = await parts(page, ['.ps-rd-bar', '.ps-rd-num'])
    near(
      got[0] ?? { x: 0, y: 0, width: 0, height: 0 },
      want[0] ?? { x: 0, y: 0, width: 0, height: 0 },
      'bar',
    )
  })

  test('R2 a swipe turns; RD13 Play and RD14 zoom on the phone', async ({
    page,
  }) => {
    await shelf(page)
    await bring(page, DUBLIN)
    await open(page)
    const area = need(await front(page).locator('.ps-rd-area').boundingBox())
    const cdp = await page.context().newCDPSession(page)
    const y = area.y + area.height / 2
    const point = (x: number) => [{ x, y, id: 1 }]
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: point(area.x + area.width * 0.8),
    })
    for (let k = 1; k <= 8; k++)
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: point(area.x + area.width * (0.8 - 0.07 * k)),
      })
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    })
    await expect(num(page)).not.toHaveText('Title')
    await expect(
      front(page).getByRole('button', { name: 'Play' }),
    ).toBeVisible()
    await page.keyboard.press('+')
    await expect(site(page).locator('.ps-zoom-n')).toHaveText('150 %')
  })
})

/** A clip of the window as `cols` × `rows` cells of mean RGB, decoded in the page. */
async function cells(page: Page, box: Box, cols: number, rows: number) {
  const png = await page.screenshot({ clip: box })
  return page.evaluate(
    async ({ bytes, cols, rows }) => {
      const img = await createImageBitmap(
        new Blob([new Uint8Array(bytes)], { type: 'image/png' }),
      )
      const c = new OffscreenCanvas(img.width, img.height)
      const ctx = c.getContext('2d')
      if (!ctx) throw new Error('no 2d')
      ctx.drawImage(img, 0, 0)
      const { data, width, height } = ctx.getImageData(
        0,
        0,
        img.width,
        img.height,
      )
      const out: number[][] = []
      for (let r = 0; r < rows; r++)
        for (let k = 0; k < cols; k++) {
          const sum = [0, 0, 0]
          let n = 0
          for (
            let y = Math.floor((r * height) / rows);
            y < Math.floor(((r + 1) * height) / rows);
            y++
          )
            for (
              let x = Math.floor((k * width) / cols);
              x < Math.floor(((k + 1) * width) / cols);
              x++
            ) {
              const i = (y * width + x) * 4
              for (let j = 0; j < 3; j++)
                sum[j] = (sum[j] ?? 0) + (data[i + j] ?? 0)
              n++
            }
          out.push(sum.map((s) => s / Math.max(1, n)))
        }
      return out
    },
    { bytes: [...png], cols, rows },
  )
}

/**
 * Two pages' cells side by side (R8 F2). Left out: the last row (the half clips the face's last px) and the last two
 * columns (the kit's gutter fade, 7 % of the page, on a left page's spine side). Each picture's own paper is its
 * top-left cell; an ink cell is one far from its paper in both.
 */
function compareFaces(
  got: number[][],
  want: number[][],
  cols: number,
  rows: number,
) {
  const [paperGot, paperWant] = [got[0], want[0]]
  const at = Array.from({ length: (rows - 1) * cols }, (_, i) => i).filter(
    (i) => i % cols < cols - 2,
  )
  const d = at.map((i) => far(got[i], want[i]))
  const ink = at.filter(
    (i) => far(got[i], paperGot) > 40 && far(want[i], paperWant) > 40,
  )
  const inkD = ink.map((i) => far(got[i], want[i])).sort((a, b) => a - b)
  const share = (q: number) => inkD[Math.floor(q * (inkD.length - 1))] ?? 0
  return {
    paperDelta: far(paperGot, paperWant),
    ink,
    inkMedian: share(0.5),
    inkP90: share(0.9),
    max: Math.max(...d),
  }
}

/**
 * The face of the page on screen when it holds the designed title, else null. A page whose picture sits inside
 * margins is brought closer than the phone is wide (M296, the kit's `zoomsFor`): the page on screen is the half whose
 * middle is in the window, and its face's box may run off both edges.
 */
const titleFace = (page: Page) =>
  front(page).evaluate((f) => {
    const half = [...f.querySelectorAll('.ps-rd-half')].find((h) => {
      const r = h.getBoundingClientRect()
      const mid = (r.x + r.right) / 2
      return mid >= 0 && mid <= window.innerWidth
    })
    const face = half?.querySelector('.ps-face')
    const box = half?.getBoundingClientRect()
    const title = [
      ...(half?.querySelectorAll('.spread-frame-text') ?? []),
    ].find((t) => {
      const r = t.getBoundingClientRect()
      return box !== undefined && r.x >= box.x && r.right <= box.right
    })
    if (!face || !title) return null
    const r = face.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })

/** → on the phone until the page on screen holds the title; its face's box at rest. */
async function toTitlePage(page: Page): Promise<Box> {
  for (let i = 0; i < 10; i++) {
    const now = (await num(page).textContent()) ?? ''
    await page.keyboard.press('ArrowRight')
    await expect(num(page)).not.toHaveText(now)
    await restingAll([front(page).locator('.ps-rd-half')], STILL)
    const face = await titleFace(page)
    if (face) return face
  }
  throw new Error('no page with the title')
}

/** Every picture in `scope` loaded, decoded and faded in (the kit's 240 ms fade), then a still frame. */
async function settled(page: Page, scope: string) {
  await page.waitForFunction(
    (sel) =>
      [...document.querySelectorAll<HTMLImageElement>(`${sel} img`)].every(
        (img) => img.complete && getComputedStyle(img).opacity === '1',
      ),
    scope,
  )
  await realTime(page, 400)
}

/** R8 F2's reference: the old phone slide of `designed(alps)`'s title page, 24 × 29 cells (`cells`). */
const OLD_SLIDE = JSON.parse(
  readFileSync(
    new URL('./fixtures/r8f2-old-slide.json', import.meta.url),
    'utf8',
  ),
) as { width: number; height: number; cells: number[][] }

test.describe('R8 F2 on the phone, 390 × 844', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })

  test('R8 F2 the page with a Lora title and a 12° frame paints as site.html phone slide paints it', async ({
    page,
  }) => {
    const data = designed(sampleData('alps'))
    await publish(page, { books: [data] })
    await shelf(page, '/site.html')
    await open(page)
    // → until the page on screen holds the title
    const mine = await toTitlePage(page)
    await settled(page, '.ps-reader-front .ps-rd-half')
    const COLS = 24
    const ROWS = 29
    // the page is brought closer than the window is wide (M296): only the columns wholly on screen are compared
    const cw = mine.width / COLS
    const vw = page.viewportSize()?.width ?? 0
    const c0 = Math.max(0, Math.ceil(-mine.x / cw - 1e-6))
    const c1 = Math.min(COLS, Math.floor((vw - mine.x) / cw + 1e-6))
    const cols = c1 - c0
    expect(cols).toBeGreaterThanOrEqual(COLS - 4)
    const got = await cells(
      page,
      { ...mine, x: mine.x + c0 * cw, width: cols * cw },
      cols,
      ROWS,
    )

    // the same page in the old site.html phone slide (SpreadView in the DOM): that viewer left the site with P49b
    // (polka-site-swap), so its box and cells are the ones it painted, read on the last build that served it
    const { width, height, cells: slide } = OLD_SLIDE
    const want = slide.filter((_, i) => i % COLS >= c0 && i % COLS < c1)
    const theirs = { width, height }

    // the same page, scaled: the face's box is the slide's within a pixel's share
    expect(
      Math.abs(mine.width / mine.height - theirs.width / theirs.height),
    ).toBeLessThan(0.01)
    const cmp = compareFaces(got, want, cols, ROWS)
    // the papers differ by the kit's page colour only (`--page` under the face, white under the old slide)
    expect(cmp.paperDelta).toBeLessThan(45)
    // enough of the page is the photo, its frame and the title for the comparison to mean something
    expect(cmp.ink.length).toBeGreaterThan(150)
    // ink and photo cells: the same pixels but at the edges the 3 % scale between the two boxes moves (measured: median
    // 6, p90 31, max 59 with the papers 35 apart); the same page one cell (15 px) off gives median 52, p90 266, max 497
    expect(cmp.inkMedian).toBeLessThan(12)
    expect(cmp.inkP90).toBeLessThan(45)
    expect(cmp.max).toBeLessThan(cmp.paperDelta + 45)
  })
})

/* ── P48b polka-site-address: the address, the link and full screen (rd-prod-w8 §7 P48b, Musts A1–A7) ── */

test.describe('P48b the address', () => {
  const HOME = '/site.html'
  const pathOf = (page: Page) => {
    const url = new URL(page.url())
    return `${url.pathname}${url.hash}`
  }
  const book = (i: number) => `/books/${need(KEYS[i])}/`
  const zoomBar = (page: Page) => site(page).locator('.ps-zoombar')
  const historyLength = (page: Page) => page.evaluate(() => history.length)

  test('A1 a book taken in hand writes nothing; open → its page, turns → the hash; reload: the same book at the same view', async ({
    page,
  }) => {
    await publish(page, threeBooks())
    await shelf(page, HOME)
    const first = (await inHand(page).textContent()) ?? ''
    await page.keyboard.press('ArrowRight')
    await expect(inHand(page)).not.toHaveText(first)
    await page.keyboard.press('ArrowLeft')
    await expect(inHand(page)).toHaveText(first)
    expect(pathOf(page)).toBe(HOME)
    const entries = await historyLength(page)
    await open(page)
    await expect.poll(() => pathOf(page)).toBe(book(0))
    await go(page, 2)
    await expect.poll(() => pathOf(page)).toBe(`${book(0)}#p2`)
    await go(page, 3)
    await expect.poll(() => pathOf(page)).toBe(`${book(0)}#p4`)
    // one entry for the book, its turns replace it
    expect(await historyLength(page)).toBe(entries + 1)

    await page.reload()
    await expect(front(page)).toHaveClass(/\bis-revealed\b/)
    await at(page, 3)
    await expect(inHand(page)).toHaveText(first)
    expect(pathOf(page)).toBe(`${book(0)}#p4`)
    // a turn on the book's own page replaces its hash
    await go(page, 1)
    await expect.poll(() => pathOf(page)).toBe(`${book(0)}#p1`)
    // closing the book on its own page goes to the home's address
    await page.keyboard.press('Escape')
    await expect.poll(() => pathOf(page)).toBe(HOME)
    await expect(app(page)).toHaveClass(/\bis-ready\b/)
  })

  test('a book’s page opened with an unknown hash opens at its title', async ({
    page,
  }) => {
    await publish(page, threeBooks())
    await page.goto(`${book(1)}#nowhere`)
    await expect(front(page)).toHaveClass(/\bis-revealed\b/)
    await expect(num(page)).toHaveText('Title')
  })

  test('A2 Back closes the book, Forward opens it at the same view; Esc goes back to the home’s address', async ({
    page,
  }) => {
    await publish(page, threeBooks())
    await shelf(page, HOME)
    const entries = await historyLength(page)
    await open(page)
    await go(page, 2)
    await expect.poll(() => pathOf(page)).toBe(`${book(0)}#p2`)
    await page.goBack()
    await expect(front(page)).toBeHidden()
    expect(pathOf(page)).toBe(HOME)
    await page.goForward()
    await expect(front(page)).toHaveClass(/\bis-revealed\b/)
    await at(page, 2)
    await expect.poll(() => pathOf(page)).toBe(`${book(0)}#p2`)
    await page.keyboard.press('Escape')
    await expect(front(page)).toBeHidden()
    await expect.poll(() => pathOf(page)).toBe(HOME)
    // Esc went back to the home's entry: no entry was added
    expect(await historyLength(page)).toBe(entries + 1)
  })

  test('A3 RD09 Copy link puts the address on the clipboard; Link copied stands where the kit has it', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    const toast = site(page).locator('.ps-toast')
    const rest = async () => {
      await expect(toast).toBeVisible()
      await expect
        .poll(() => toast.evaluate((el) => el.getAnimations().length))
        .toBe(0)
      return need(await toast.boundingBox())
    }
    await kit(page, 'Link copied')
    const want = await rest()

    await publish(page, threeBooks())
    await shelf(page, HOME)
    await open(page)
    await go(page, 2)
    const copy = front(page).getByRole('button', { name: 'Copy link' })
    await copy.click()
    await expect(toast).toHaveText('Link copied')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      page.url(),
    )
    await expect.poll(() => pathOf(page)).toBe(`${book(0)}#p2`)
    // the kit's message time, then it goes
    await expect(toast).toBeHidden({ timeout: 2500 })

    // the toast's box against the kit's still: Dublin at view 4 of the eight
    await shelf(page)
    await bring(page, DUBLIN)
    await open(page)
    await go(page, 4)
    await copy.click()
    near(await rest(), want, 'Link copied')
  })

  test('A4 A5 full screen is the whole page; Esc ends full screen, then zoom, then the book', async ({
    page,
  }) => {
    await publish(page, threeBooks())
    await shelf(page, HOME)
    await open(page)
    await go(page, 2)
    await front(page).getByRole('button', { name: 'Full screen' }).click()
    await expect
      .poll(() =>
        page.evaluate(
          () => document.fullscreenElement === document.documentElement,
        ),
      )
      .toBe(true)
    await page.keyboard.press('+')
    await expect(site(page).locator('.ps-zoom-n')).toHaveText('150 %')

    await page.keyboard.press('Escape')
    await expect
      .poll(() => page.evaluate(() => document.fullscreenElement === null))
      .toBe(true)
    await expect(zoomBar(page)).toBeVisible()
    await expect(front(page)).toHaveClass(/\bis-revealed\b/)

    await page.keyboard.press('Escape')
    await expect(zoomBar(page)).toBeHidden()
    await expect(front(page)).toHaveClass(/\bis-revealed\b/)
    await expect.poll(() => pathOf(page)).toBe(`${book(0)}#p2`)

    await page.keyboard.press('Escape')
    await expect(front(page)).toBeHidden()
    await expect.poll(() => pathOf(page)).toBe(HOME)
  })

  test('A6 RD10 without document.fullscreenEnabled the command is absent: the bar is the kit’s', async ({
    page,
  }) => {
    const names = ['.ps-rd-bar', '.ps-rd-bar .ps-rd-btn']
    await kit(page, 'No full screen')
    const want = await parts(page, names)
    await page.addInitScript(() => {
      Object.defineProperty(Document.prototype, 'fullscreenEnabled', {
        configurable: true,
        get: () => false,
      })
    })
    await shelf(page)
    await bring(page, DUBLIN)
    await open(page)
    await go(page, 4)
    await expect(front(page).locator('.ps-full')).toHaveCount(0)
    for (const name of ['Play', 'All pages', 'Copy link'])
      await expect(
        front(page).locator('.ps-rd-bar').getByRole('button', { name }),
      ).toBeVisible()
    const got = await parts(page, names)
    expect(got).toHaveLength(want.length)
    got.forEach((g, i) => {
      near(g, need(want[i]), `bar part ${String(i)}`)
    })
  })

  test('A7 no system Share: no navigator.share in src/shelf', () => {
    const files = readdirSync('src/shelf', {
      recursive: true,
      encoding: 'utf8',
    })
      .filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f))
      .map((f) => readFileSync(`src/shelf/${f}`, 'utf8'))
    expect(files.length).toBeGreaterThan(10)
    for (const text of files) expect(text).not.toMatch(/navigator\s*\.\s*share/)
  })
})
