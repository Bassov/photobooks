import { fileURLToPath } from 'node:url'
import type {
  Browser,
  BrowserContext,
  Locator,
  Page,
  Route,
} from '@playwright/test'
import { createServer } from 'vite'
import type { sampleShelf as SampleShelf } from '../src/shelf/model/sampleShelf'
import type { sampleSiteInput as SampleSiteInput } from '../src/site/sampleSite'
import type { SitePageAssets, SitePageInput } from '../src/site/siteInput'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Item P47b polka-site-head (rd-prod-w8 §6 P47b, rd-prod-w8-1 §4): the written site with scripts off. The pages are
// written by `renderSitePage` here (as the export's worker will write them after P49b), linked to the shelf's own
// built stylesheets (`shelf.html`, which hold the kit's `noscript.css`), and served under `/written/<n>/`. Each is
// read in a browser context with `javaScriptEnabled: false` against the kit's `No script` scenarios read in the same
// run and against rd-prod-w8-1 §2.4.

const NEXT = '/uikit/'
const MADE_WITH = 'https://polka.example'
const NO_SCRIPT =
  'The books on this shelf are stood up by a script, and scripts are turned off in this browser.'
const NO_SCRIPT_BOOK =
  'This book is opened by a script, and scripts are turned off in this browser.'
const NO_BOOKS = 'No books on this shelf yet.'
const INK = 'rgb(18, 19, 17)'
const WIDE = { width: 1440, height: 900 }
const PHONE = { width: 390, height: 844 }

interface Box {
  x: number
  y: number
  w: number
  h: number
}
type Size = typeof WIDE

/** The parts H1 reads, by selector inside the no-script root. */
const PARTS = [
  '.ps-top',
  '.ps-ns-line',
  '.ps-ns-list',
  '.ps-ns-list li >> nth=0',
  '.ps-ns-list a >> nth=0',
  '.ps-ns-y >> nth=0',
  '.ps-foot',
] as const

// rd-prod-w8-1 §2.4, eight books (Ruby's page 21 of the tallest 28); the tick as drawn (`tickAt`)
const SPEC: Record<'wide' | 'phone', Record<string, Partial<Box>>> = {
  wide: {
    '.ps-top': { x: 0, y: 0, w: 1440, h: 71.1 },
    '.ps-ns-line': { x: 28, y: 360, w: 1384, h: 21.8 },
    '.ps-ns-list': { x: 28, y: 399.8, w: 640, h: 288 },
    '.ps-ns-list li >> nth=0': { x: 28, y: 399.8, h: 36 },
    '.ps-ns-list a >> nth=0': { x: 44, y: 406.8, w: 40.3, h: 21 },
    '.ps-ns-y >> nth=0': { x: 98.3, y: 411.8, w: 32, h: 15 },
    '.ps-foot': { x: 0, y: 837, w: 1440, h: 63 },
    tick: { x: 28, y: 410.8, w: 4, h: 14 },
  },
  phone: {
    '.ps-top': { x: 0, y: 0, w: 390, h: 34 },
    '.ps-ns-line': { x: 18, y: 337.6, w: 354, h: 43.5 },
    '.ps-ns-list': { x: 18, y: 395.1, w: 354, h: 352 },
    '.ps-ns-list li >> nth=0': { x: 18, y: 395.1, h: 44 },
    '.ps-ns-list a >> nth=0': { x: 34, y: 407.1, w: 39.4, h: 20 },
    '.ps-ns-y >> nth=0': { x: 87.4, y: 411.1 },
    '.ps-foot': { x: 0, y: 793, w: 390, h: 51 },
    tick: { x: 18, y: 409.1, w: 4, h: 14 },
  },
}

// ---- the written site -------------------------------------------------------------------------------------------

/** `src/site/renderSitePage.tsx` (a `.tsx` the e2e project does not type: no JSX here). */
type RenderSitePage = (input: SitePageInput, assets: SitePageAssets) => string
interface Writer {
  renderSitePage: RenderSitePage
  sampleShelf: typeof SampleShelf
  sampleSiteInput: typeof SampleSiteInput
}
let writer: Writer
let assets: SitePageAssets

/** The writer's modules, loaded through Vite in Node (no DOM; the kit's stylesheets come in as nothing). */
async function loadWriter(): Promise<Writer> {
  const server = await createServer({
    configFile: false,
    logLevel: 'silent',
    root: fileURLToPath(new URL('..', import.meta.url)),
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  try {
    const load = (file: string) => server.ssrLoadModule(`/${file}`)
    const [page, shelf, sample] = await Promise.all([
      load('src/site/renderSitePage.tsx'),
      load('src/shelf/model/sampleShelf.ts'),
      load('src/site/sampleSite.ts'),
    ])
    return {
      renderSitePage: page.renderSitePage as RenderSitePage,
      sampleShelf: shelf.sampleShelf as typeof SampleShelf,
      sampleSiteInput: sample.sampleSiteInput as typeof SampleSiteInput,
    }
  } finally {
    await server.close()
  }
}

/** The shelf's built stylesheets and script, as `shelf.html` links them. */
function assetsOf(html: string): SitePageAssets {
  const attr = (tag: string, name: string) =>
    new RegExp(`\\b${name}="([^"]+)"`).exec(tag)?.[1] ?? ''
  const tags = (re: RegExp) => [...html.matchAll(re)].map(([tag]) => tag)
  const css = tags(/<link\b[^>]*>/g)
    .filter((tag) => attr(tag, 'rel') === 'stylesheet')
    .map((tag) => attr(tag, 'href'))
  const js = tags(/<script\b[^>]*type="module"[^>]*>/g)
    .map((tag) => attr(tag, 'src'))
    .find((src) => src !== '')
  return js === undefined ? { css } : { css, js }
}

test.beforeAll(async ({ request }) => {
  writer = await loadWriter()
  assets = assetsOf(await (await request.get('/shelf.html')).text())
  expect(assets.css.length).toBeGreaterThan(0)
})

/** The page at `/written/<n>/` (the shelf of the kit's first `n` books) or `/written/<n>/books/<id>/`. */
function pageAt(pathname: string): string | null {
  const m = /\/written\/(\d+)\/(?:books\/([^/]+)\/)?$/.exec(pathname)
  if (m === null) return null
  const shelf = writer.sampleShelf(Number(m[1]), MADE_WITH)
  if (shelf.kind !== 'catalog') return null
  const books = shelf.books.map((b) => ({ ...b, href: `books/${b.id}/` }))
  const id = m[2]
  if (id === undefined)
    return writer.renderSitePage({ ...shelf, books }, assets)
  const entry = books.find((b) => b.id === id)
  const sample = writer.sampleSiteInput('?book=sea')
  if (entry === undefined || sample.kind !== 'book') return null
  const input: SitePageInput = {
    ...sample,
    site: shelf.site,
    path: `books/${id}/`,
    catalogHref: '../../',
    entry,
    book: { ...sample.book, title: entry.title },
  }
  // the assets are written from the site's root: `/assets/…` reads the same from a book's page
  return writer.renderSitePage(input, assets)
}

async function serve(route: Route) {
  const html = pageAt(new URL(route.request().url()).pathname)
  if (html === null) return route.fulfill({ status: 404, body: 'no page' })
  return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html })
}

/** A browser context with scripts off at `size`, the written site routed. */
async function scriptsOff(
  browser: Browser,
  baseURL: string | undefined,
  size: Size,
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    ...(baseURL === undefined ? {} : { baseURL }),
    viewport: size,
    javaScriptEnabled: false,
  })
  await context.route('**/written/**', serve)
  return { context, page: await context.newPage() }
}

// ---- reading boxes ------------------------------------------------------------------------------------------------

/** The no-script page's root in the product; the site's root in the kit. */
const docRoot = (page: Page) => page.locator('noscript > .pk-site.is-doc')
const kitRoot = (page: Page) => page.locator('.pk-site')

async function boxIn(base: Locator, loc: Locator): Promise<Box> {
  const s = await base.boundingBox()
  const b = await loc.boundingBox()
  if (s === null || b === null) throw new Error(`no box: ${loc.toString()}`)
  return { x: b.x - s.x, y: b.y - s.y, w: b.width, h: b.height }
}
function near(got: Partial<Box>, want: Partial<Box>, what: string) {
  for (const k of ['x', 'y', 'w', 'h'] as const) {
    const [g, v] = [got[k], want[k]]
    if (g === undefined || v === undefined) continue
    expect(Math.abs(g - v), `${what} ${k}: ${String(g)}`).toBeLessThanOrEqual(
      0.5,
    )
  }
}
/** The drawn tick of row `i`: its 18-tall mark's box, moved down to the rect inside it. */
async function tickAt(base: Locator, i: number): Promise<Box> {
  const mark = base.locator('.ps-ns-tick').nth(i)
  const b = await boxIn(base, mark)
  const rect = mark.locator('rect')
  const [y, h] = await Promise.all([
    rect.getAttribute('y'),
    rect.getAttribute('height'),
  ])
  return { x: b.x, y: b.y + Number(y), w: b.w, h: Number(h) }
}
async function partsOf(base: Locator): Promise<Record<string, Box>> {
  const boxes: Record<string, Box> = {}
  for (const sel of PARTS) boxes[sel] = await boxIn(base, base.locator(sel))
  boxes.tick = await tickAt(base, 0)
  return boxes
}

async function openKit(page: Page, scenario: string, size: Size) {
  await page.setViewportSize(size)
  await page.goto(
    `${NEXT}#/full/personal-site?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(kitRoot(page)).toHaveClass(/\bis-doc\b/)
  await page.evaluate(() => document.fonts.ready)
}
async function openWritten(page: Page, path: string) {
  await page.goto(path)
  await expect(docRoot(page)).toBeVisible()
  // no script waits for the fonts here: their faces are in once a title stops moving
  await expect
    .poll(async () => (await docRoot(page).boundingBox())?.height ?? 0)
    .toBeGreaterThan(0)
  await page.waitForLoadState('load')
}

// ---- H1 -----------------------------------------------------------------------------------------------------------

for (const [form, size, scenario] of [
  ['wide', WIDE, 'No script'],
  ['phone', PHONE, 'No script, phone'],
] as const) {
  test(`H1 eight books, scripts off, ${String(size.width)} × ${String(size.height)}: the kit's ${scenario}`, async ({
    page,
    browser,
    baseURL,
  }) => {
    await openKit(page, scenario, form === 'phone' ? WIDE : size)
    const kit = await partsOf(kitRoot(page))

    const off = await scriptsOff(browser, baseURL, size)
    await openWritten(off.page, '/written/8/')
    const base = docRoot(off.page)
    expect(await base.boundingBox()).toMatchObject({ x: 0, y: 0 })
    await expect(base.locator('.ps-ns-line')).toHaveText(NO_SCRIPT)
    await expect(
      base.getByRole('list', { name: 'Books' }).getByRole('listitem'),
    ).toHaveCount(8)
    await expect(base.locator('.ps-who-name')).toHaveText('Nora Vale')
    const got = await partsOf(base)

    for (const [part, box] of Object.entries(got)) {
      near(box, kit[part] ?? {}, `${part} against the kit`)
      near(box, SPEC[form][part] ?? {}, `${part} against §2.4`)
    }
    // painted, not only laid out: the first tick in Ruby's cloth, the line's ink on the paper
    const tick = need(got.tick, 'tick')
    const [cloth] = await pixelsAt(base, [
      { x: tick.x + 2, y: tick.y + tick.h / 2 },
    ])
    const ruby = await base
      .locator('.ps-ns-tick rect')
      .first()
      .getAttribute('fill')
    expect(cloth?.slice(0, 3)).toEqual(hex(ruby ?? ''))
    const line = await boxIn(base, base.locator('.ps-ns-line'))
    const strip = Array.from({ length: 60 }, (_, i) => ({
      // the first line's middle (two lines on a phone)
      x: line.x + 2 + i * 3,
      y: line.y + 11,
    }))
    const inked = (await pixelsAt(base, strip)).filter(([r = 255]) => r < 160)
    expect(inked.length).toBeGreaterThan(3)
    await off.context.close()
  })
}

function need<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`no ${what}`)
  return value
}

function hex(colour: string): number[] {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(colour)
  if (m === null) throw new Error(`not #rrggbb: ${colour}`)
  return [m[1], m[2], m[3]].map((h) => parseInt(h ?? '0', 16))
}

// ---- H5 -----------------------------------------------------------------------------------------------------------

test('H5 a hundred books, scripts off: four columns of 25, the window scrolls; 19 one column, 20 columns', async ({
  browser,
  baseURL,
}) => {
  const off = await scriptsOff(browser, baseURL, WIDE)
  const { page } = off
  await openWritten(page, '/written/100/')
  const base = docRoot(page)
  const list = base.locator('ol.ps-ns-list')
  await expect(list).toHaveClass(/\bis-long\b/)
  const rows = list.locator('li')
  await expect(rows).toHaveCount(100)
  for (const [k, x] of [28, 381, 734, 1087].entries()) {
    const first = await boxIn(base, rows.nth(k * 25))
    const last = await boxIn(base, rows.nth(k * 25 + 24))
    near(first, { x, w: 325 }, `column ${String(k + 1)} row 1`)
    near(last, { x, w: 325 }, `column ${String(k + 1)} row 25`)
    expect(last.y).toBeGreaterThan(first.y)
  }
  near(await boxIn(base, base.locator('.ps-foot')), { y: 1355.8 }, 'footer')
  const height = await page.evaluate(
    () => document.scrollingElement?.scrollHeight ?? 0,
  )
  expect(Math.abs(height - 1419)).toBeLessThanOrEqual(0.5)
  // a wheel turn over the list (the scripted root's fixed layer lies under it) scrolls the window
  await page.mouse.move(700, 450)
  await page.mouse.wheel(0, 400)
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(0)

  await openWritten(page, '/written/19/')
  await expect(list).not.toHaveClass(/\bis-long\b/)
  near(await boxIn(base, list), { x: 28, w: 640 }, '19 books: one column')
  await openWritten(page, '/written/20/')
  await expect(list).toHaveClass(/\bis-long\b/)
  near(await boxIn(base, rows.nth(5)), { x: 381, w: 325 }, '20 books: row 6')
  await off.context.close()
})

// ---- H6 -----------------------------------------------------------------------------------------------------------

const BOOK: Record<'wide' | 'phone', Record<string, Partial<Box>>> = {
  wide: {
    '.ps-ns-title': { x: 28, y: 360, w: 624, h: 43.2 },
    '.ps-label-meta': { x: 28, y: 413.2, h: 16.8 },
    '.ps-ns-line': { x: 28, y: 448 },
    '.ps-ns-back': { x: 28, y: 493.7, w: 100.6, h: 44 },
  },
  phone: {
    '.ps-ns-title': { x: 18, y: 337.6, w: 354, h: 31.2 },
    '.ps-label-meta': { y: 375.8, h: 15.4 },
    '.ps-ns-line': { y: 405.1 },
    '.ps-ns-back': { x: 18, y: 468.6, w: 100.6, h: 42 },
  },
}

for (const [form, size] of [
  ['wide', WIDE],
  ['phone', PHONE],
] as const) {
  test(`H6 a book's own address, scripts off, ${String(size.width)} × ${String(size.height)}: §2.4's boxes; Shelf goes back`, async ({
    browser,
    baseURL,
  }) => {
    const off = await scriptsOff(browser, baseURL, size)
    const { page } = off
    await openWritten(page, '/written/8/books/dublin-on-foot/')
    const base = docRoot(page)
    await expect(base.locator('.ps-ns-title')).toHaveText('Dublin, on foot')
    await expect(base.locator('.ps-label-meta span')).toHaveText([
      '2023',
      '28 × 21 cm',
      '16 pages',
    ])
    await expect(base.locator('.ps-ns-line')).toHaveText(NO_SCRIPT_BOOK)
    await expect(base.locator('ol')).toHaveCount(0)
    for (const [sel, box] of Object.entries(BOOK[form]))
      near(await boxIn(base, base.locator(sel)), box, sel)

    await base.getByRole('link', { name: 'Shelf' }).click()
    await expect(page).toHaveURL(/\/written\/8\/$/)
    await expect(docRoot(page).locator('.ps-ns-line')).toHaveText(NO_SCRIPT)
    await off.context.close()
  })
}

test("H6 scripts off: a title leads to its book's address; Tab goes through the titles, then Make your own, with the ring", async ({
  browser,
  baseURL,
}) => {
  const off = await scriptsOff(browser, baseURL, WIDE)
  const { page } = off
  await openWritten(page, '/written/8/')
  const base = docRoot(page)
  const titles = base.locator('.ps-ns-list a')
  const names = await titles.allTextContents()
  expect(names).toHaveLength(8)

  const stops = [
    ...names.map((name) => base.getByRole('link', { name, exact: true })),
    base.getByRole('link', { name: 'Make your own' }),
  ]
  for (const stop of stops) {
    await page.keyboard.press('Tab')
    await expect(stop).toBeFocused()
    await expect(stop).toHaveCSS('outline-style', 'solid')
    await expect(stop).toHaveCSS('outline-width', '2px')
    await expect(stop).toHaveCSS('outline-color', INK)
    await expect(stop).toHaveCSS('outline-offset', '3px')
  }

  await titles.nth(1).click()
  await expect(page).toHaveURL(/\/written\/8\/books\/the-garden-year\/$/)
  await expect(docRoot(page).locator('.ps-ns-title')).toHaveText(
    'The garden year',
  )
  await off.context.close()
})

// ---- H7 -----------------------------------------------------------------------------------------------------------

test('H7 no books, scripts off: one line where the shelf has it, no list', async ({
  browser,
  baseURL,
}) => {
  const off = await scriptsOff(browser, baseURL, WIDE)
  const { page } = off
  await openWritten(page, '/written/0/')
  const base = docRoot(page)
  const block = base.locator('.ps-ns > *')
  await expect(block).toHaveCount(1)
  await expect(base.locator('.ps-ns > p.ps-ns-line')).toHaveText(NO_BOOKS)
  near(
    await boxIn(base, base.locator('.ps-ns-line')),
    { x: 28, y: 360 },
    'the line',
  )
  await expect(base.locator('ol')).toHaveCount(0)
  await expect(base.getByText(NO_SCRIPT)).toHaveCount(0)
  await off.context.close()
})

// ---- H9, H4 -------------------------------------------------------------------------------------------------------

test('H9 scripts on: the no-script page is text; the header and the footer stand still while the viewer starts (H4)', async ({
  page,
}) => {
  await page.setViewportSize(WIDE)
  await page.context().route('**/written/**', serve)
  const js = need(assets.js, "shelf.html's module script")
  // hold the viewer until the written page is measured
  let release: () => void = () => undefined
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(`**${js}`, async (route) => {
    await held
    await route.continue()
  })
  // a held module script holds DOMContentLoaded too: the page is read once its stylesheets lay it out
  await page.goto('/written/8/', { waitUntil: 'commit' })
  const root = page.locator('#site-root')
  await expect
    .poll(async () => (await root.locator('.ps-foot').boundingBox())?.y ?? 0)
    .toBeGreaterThan(800)
  const before = {
    top: await boxIn(root, root.locator('.ps-top')),
    foot: await boxIn(root, root.locator('.ps-foot')),
  }
  await expect(page.locator('.ps-ns')).toHaveCount(0)
  release()

  await expect(root.locator('.ps-app.is-ready')).toBeAttached({
    timeout: 15_000,
  })
  await expect(page.locator('.ps-ns')).toHaveCount(0)
  near(await boxIn(root, root.locator('.ps-top')), before.top, 'header')
  near(await boxIn(root, root.locator('.ps-foot')), before.foot, 'footer')
})
