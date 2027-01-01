import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { dirname, extname, join, normalize } from 'node:path'
import type { Locator, Page, Route } from '@playwright/test'
import type { SiteCatalogBook, SitePageInput } from '../src/site/siteInput'
import { expect, test } from './fixtures/coverage'
import { atKitYear } from './fixtures/kitYear'
import { pixelsAt } from './fixtures/paintProbe'
import {
  near,
  nearAll,
  shelfRead,
  type ShelfRead,
} from './fixtures/shelfMeasure'
import {
  openPolkaFixture,
  polkaExportToDone,
  polkaPublishToDone,
  useOpfsFolder,
} from './fixtures/siteExport'

// rd-prod-w8 §8 P49b polka-site-swap: every export and publish writes the new shelf viewer (`site.html` →
// `src/shelf/main.ts`). X1 an exported site, served, is the shelf: SH01's parts, a book opens, turns, zooms; X2 no
// three.js and no `siteSystem` CSS in the written tree; X3 a publish uploads the same tree and deletes only the old
// viewer's files the last manifest lists; X4 a site written before, published again, shows the shelf and a book with
// no `design` draws `designOf`'s default; X5 a cropped frame asks a file as wide as its crop draws it.

const PAPER = [243, 244, 242]
const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}

test.use({ viewport: { width: 1440, height: 900 } })

function need<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`)
  return value
}

/* ── the written tree: an OPFS folder's `dist/`, on disk, served ── */

/** `dist/` of the OPFS folder `name`: path → bytes. */
async function readDist(
  page: Page,
  name: string,
): Promise<Map<string, Buffer>> {
  const files = await page.evaluate(async (name) => {
    const out: Record<string, string> = {}
    const base64 = (buffer: ArrayBuffer) => {
      let text = ''
      for (const byte of new Uint8Array(buffer))
        text += String.fromCharCode(byte)
      return btoa(text)
    }
    const walk = async (dir: FileSystemDirectoryHandle, prefix: string) => {
      for await (const entry of (
        dir as unknown as {
          values: () => AsyncIterable<
            FileSystemDirectoryHandle | FileSystemFileHandle
          >
        }
      ).values()) {
        if (entry.kind === 'directory') {
          await walk(entry, `${prefix}${entry.name}/`)
        } else {
          out[`${prefix}${entry.name}`] = base64(
            await (await entry.getFile()).arrayBuffer(),
          )
        }
      }
    }
    const root = await navigator.storage.getDirectory()
    const folder = await root.getDirectoryHandle(name)
    await walk(await folder.getDirectoryHandle('dist'), '')
    return out
  }, name)
  return new Map(
    Object.entries(files).map(([path, b64]) => [
      path,
      Buffer.from(b64, 'base64'),
    ]),
  )
}

/** Writes `files` under the test's output dir `name`; returns that dir. */
async function writeTree(
  files: Map<string, Buffer>,
  name: string,
): Promise<string> {
  const root = test.info().outputPath(name)
  for (const [path, bytes] of files) {
    const file = join(root, path)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, bytes)
  }
  return root
}

/** Plain static file server over `root` (`dir/` → `dir/index.html`). */
async function serveStatic(
  root: string,
): Promise<{ server: Server; url: string }> {
  const server = createServer((request, response) => {
    const pathname = decodeURIComponent(
      new URL(request.url ?? '/', 'http://x').pathname,
    )
    const file = normalize(
      join(root, pathname.endsWith('/') ? `${pathname}index.html` : pathname),
    )
    const inside = file.startsWith(`${normalize(root)}/`)
    ;(inside ? readFile(file) : Promise.reject(new Error('outside'))).then(
      (bytes) => {
        response.writeHead(200, {
          'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
        })
        response.end(bytes)
      },
      () => {
        response.writeHead(404)
        response.end()
      },
    )
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  return { server, url: `http://127.0.0.1:${String(port)}/` }
}

/** The page's `#site-data`. */
function siteData(html: Buffer | undefined): SitePageInput {
  const text = /<script[^>]*id="site-data"[^>]*>([\s\S]*?)<\/script>/.exec(
    html?.toString('utf8') ?? '',
  )?.[1]
  return JSON.parse(need(text, '#site-data')) as SitePageInput
}

/** A catalog page's books. */
function catalogOf(input: SitePageInput): SiteCatalogBook[] {
  if (input.kind !== 'catalog') throw new Error('not a catalog page')
  return input.books
}

/** A served site's page in a new tab, with its console errors and failed requests. */
async function visit(page: Page, url: string) {
  const viewer = await page.context().newPage()
  await viewer.setViewportSize({ width: 1440, height: 900 })
  const errors: string[] = []
  const failed: string[] = []
  viewer.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  viewer.on('pageerror', (e) => errors.push(e.message))
  viewer.on('response', (r) => {
    if (r.status() >= 400) failed.push(r.url())
  })
  viewer.on('requestfailed', (r) => failed.push(r.url()))
  await viewer.goto(url)
  return { viewer, errors, failed }
}

const siteOf = (page: Page) => page.locator('.pk-site').first()
const appOf = (page: Page) => siteOf(page).locator('.ps-app')
const frontOf = (page: Page) => siteOf(page).locator('.ps-reader-front')

/** The shelf is up: its books arrived, the fonts in. */
async function shelfUp(page: Page): Promise<Locator> {
  await expect(siteOf(page).locator('.ps-b3d').first()).toBeVisible()
  await expect(appOf(page)).toHaveClass(/\bis-ready\b/)
  await page.evaluate(() => document.fonts.ready)
  return siteOf(page)
}

/** SH01's parts (M1) and the ones whose type it names. */
const PARTS = [
  '.ps-top',
  '.ps-who-name',
  '.ps-count',
  '.ps-room',
  '.ps-label-in',
  '.ps-label-title',
  '.ps-label-meta',
  '.ps-foot',
] as const
const TYPED = [
  '.ps-who-name',
  '.ps-count',
  '.ps-label-title',
  '.ps-label-meta',
  '.ps-foot',
] as const

/** The kit's shelf of `books` books (its `personal-site` scenario), read in `page` at 1440 × 900. */
async function kitShelf(page: Page, books: number): Promise<ShelfRead> {
  const scenario = `${String(books)} book${books === 1 ? '' : 's'}`
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(
    `/uikit/#/full/personal-site?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(page.locator('.pk-site .ps-b3d')).toHaveCount(books)
  return shelfRead(page, PARTS, TYPED)
}

/**
 * The dev server's `site.html` (the shelf, pinned to the kit by `polka-site-shelf` M1/S1) given the written page's own
 * `#site-data`, read in `page` at 1440 × 900.
 */
async function devShelf(
  page: Page,
  html: Buffer | undefined,
  books: number,
): Promise<ShelfRead> {
  const data = need(
    /<script[^>]*id="site-data"[^>]*>[\s\S]*?<\/script>/.exec(
      html?.toString('utf8') ?? '',
    )?.[0],
    '#site-data',
  )
  await page.route('**/site.html', async (route) => {
    const response = await route.fetch()
    const body = (await response.text()).replace('</body>', `${data}</body>`)
    await route.fulfill({ response, body })
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/site.html')
  await expect(page.locator('.pk-site .ps-b3d')).toHaveCount(books)
  const read = await shelfRead(page, PARTS, TYPED)
  await page.unroute('**/site.html')
  return read
}

/** The written home stands as the dev shelf of the same data: every part and book within 0.5 px, the same type. */
function sameShelf(ours: ShelfRead, dev: ShelfRead) {
  expect(ours.root).toEqual(dev.root)
  for (const sel of PARTS)
    near(need(ours.parts[sel], sel), need(dev.parts[sel], sel), sel)
  nearAll(
    ours.books,
    dev.books,
    dev.books.map((_, i) => `book ${String(i)}`),
  )
  expect(ours.type).toEqual(dev.type)
  expect(ours.count).toBe(dev.count)
}

/**
 * The written home beside the kit's scenario of the same count: the same type and count; the header row, the name's
 * line, the count and the footer's place, which no site's words move (the kit's sample has an intro under the name
 * and `Make your own` in the footer, its books another trim).
 */
function asTheKit(ours: ShelfRead, kit: ShelfRead) {
  expect(ours.root).toEqual(kit.root)
  expect(ours.type).toEqual(kit.type)
  expect(ours.count).toBe(kit.count)
  const part = (r: ShelfRead, sel: string) => need(r.parts[sel], sel)
  near(part(ours, '.ps-top'), part(kit, '.ps-top'), '.ps-top', [
    'x',
    'y',
    'width',
  ])
  near(part(ours, '.ps-who-name'), part(kit, '.ps-who-name'), '.ps-who-name', [
    'x',
    'y',
    'height',
  ])
  near(part(ours, '.ps-count'), part(kit, '.ps-count'), '.ps-count')
  const foot = (r: ShelfRead) => {
    const b = part(r, '.ps-foot')
    return { ...b, y: b.y + b.height }
  }
  near(foot(ours), foot(kit), '.ps-foot bottom', ['x', 'y', 'width'])
  near(part(ours, '.ps-label-in'), part(kit, '.ps-label-in'), '.ps-label-in', [
    'width',
    'height',
  ])
}

/* ── X1, X2: Save website from Polka's Finish sheet ── */

test('X1 X2: an exported site, served, is the shelf; a book opens, turns and zooms; no three.js, no siteSystem CSS', async ({
  page,
}) => {
  test.setTimeout(180_000)
  // the count's year is the export's (`Date.now()`); the kit's scenario beside it (`asTheKit`) is of KIT_YEAR
  await atKitYear(page)
  await openPolkaFixture(page)
  await useOpfsFolder(page, 'served')
  await polkaExportToDone(page, true)
  const files = await readDist(page, 'served')

  // X2: the written viewer is the shelf's bundle, with no three.js chunk and no `siteSystem` stylesheet
  const site = JSON.parse(
    need(files.get('site.json'), 'site.json').toString('utf8'),
  ) as { viewer: string; books: { path: string }[] }
  expect(site.viewer).toMatch(/^viewer\/assets\/site-[\w-]+\.js$/)
  const paths = [...files.keys()]
  expect(paths.filter((p) => /three/i.test(p))).toEqual([])
  const css = paths.filter((p) => p.endsWith('.css'))
  expect(css.length).toBeGreaterThan(0)
  for (const path of css) {
    const text = files.get(path)?.toString('utf8') ?? ''
    expect(text, path).not.toContain('Site Inter Display')
    expect(text, path).not.toMatch(/\.ss[{ :,]/)
  }
  const js = paths
    .filter((p) => p.endsWith('.js'))
    .map((p) => files.get(p)?.toString('utf8') ?? '')
  expect(js.some((t) => t.includes('ps-site') || t.includes('pk-site'))).toBe(
    true,
  )
  expect(js.filter((t) => /\bWebGLRenderer\b/.test(t))).toEqual([])

  const { server, url } = await serveStatic(await writeTree(files, 'dist'))
  try {
    // X1: SH01's parts on the written home
    const { viewer, errors, failed } = await visit(page, url)
    const shelf = await shelfUp(viewer)
    const root = await shelf.evaluate((el) => ({
      box: el.getBoundingClientRect().toJSON() as Record<string, number>,
      position: getComputedStyle(el).position,
      scroll: [
        document.documentElement.scrollWidth,
        document.documentElement.scrollHeight,
      ],
    }))
    expect(root.position).toBe('fixed')
    expect(root.scroll).toEqual([1440, 900])
    expect([root.box.width, root.box.height]).toEqual([1440, 900])
    for (const part of [
      '.ps-top',
      '.ps-who-name',
      '.ps-count',
      '.ps-label-title',
      '.ps-label-meta',
      '.ps-foot',
    ])
      await expect(shelf.locator(part).first(), part).toBeVisible()
    await expect(shelf.locator('.ps-count')).toHaveText(/^\d+ books?/)
    expect(
      await shelf
        .locator('.ps-who-name')
        .evaluate((el) => getComputedStyle(el).fontFamily),
    ).toMatch(/^"?Schibsted Grotesk"?,/)
    // SH01's Musts (M1): the written home stands and sets as the dev shelf of the same data within 0.5 px (its fonts,
    // its CSS urls), and as the kit's scenario of the same count where no site's words move a part
    const ours = await shelfRead(viewer, PARTS, TYPED)
    const books = ours.books.length
    sameShelf(ours, await devShelf(page, files.get('index.html'), books))
    asTheKit(ours, await kitShelf(page, books))
    // the book in hand is painted, not the paper
    const book = need(
      await shelf.locator('.ps-b3d').first().boundingBox(),
      'book',
    )
    const rootBox = need(await shelf.boundingBox(), 'root')
    const [mid] = await pixelsAt(shelf, [
      {
        x: book.x - rootBox.x + book.width / 2,
        y: book.y - rootBox.y + book.height / 2,
      },
    ])
    expect(mid?.slice(0, 3)).not.toEqual(PAPER)

    // a book opens at its title, turns, zooms
    await appOf(viewer).focus()
    await viewer.keyboard.press('Enter')
    const front = frontOf(viewer)
    await expect(front).toHaveClass(/\bis-revealed\b/)
    const num = front.locator('.ps-rd-num')
    await expect(num).toHaveText('Title')
    await viewer.keyboard.press('ArrowRight')
    await expect(front.locator('.ps-rd-tab.on')).toHaveAttribute('data-v', '1')
    await expect(num).not.toHaveText('Title')
    await expect(
      front.locator('.ps-rd-half .ps-face-page img').first(),
    ).toBeVisible()
    await viewer.keyboard.press('+')
    await expect(siteOf(viewer).locator('.ps-zoom-n')).toHaveText('150 %')
    await viewer.waitForLoadState('networkidle')
    expect(failed, 'failed requests').toEqual([])
    expect(errors, 'console errors').toEqual([])
    await viewer.close()

    // a book's own page opens its book
    const own = await visit(page, `${url}${site.books[0]?.path ?? ''}`)
    await expect(frontOf(own.viewer)).toHaveClass(/\bis-revealed\b/)
    await own.viewer.waitForLoadState('networkidle')
    expect(own.errors, 'book page console errors').toEqual([])
    expect(own.failed, 'book page failed requests').toEqual([])
    await own.viewer.close()
  } finally {
    server.close()
  }
})

/* ── X3, X4: Publish against the fake R2 of the publish tests ── */

const ACCOUNT = '0f3a9c0f3a9c0f3a9c0f3a9c0f3a9c0f'
const KEY = '0000000000000000000000000000' + '9f2c'
const SECRET = '0'.repeat(60) + 'beef'
const R2 = 'https://*.r2.cloudflarestorage.com/**'
const MANIFEST = '_photobooks/publish-manifest.json'
const FOREIGN = 'notes/mine.txt'
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, HEAD, PUT, DELETE',
  'access-control-allow-headers': '*',
  'access-control-expose-headers': 'ETag',
}
/** The old viewer's files a site published before this item lists in its manifest. */
const OLD_VIEWER = [
  'viewer/assets/site-0ld0ld00.js',
  'viewer/assets/site-0ld0ld00.css',
  'viewer/assets/three.module.min-0ld0ld00.js',
]

interface FakeR2 {
  objects: Map<string, Buffer>
  puts: string[]
  deletes: string[]
}

/** An in-memory bucket behind the R2 endpoint (path style: /bucket/key), holding `objects`. */
async function routeR2(
  page: Page,
  objects: Map<string, Buffer>,
): Promise<FakeR2> {
  // Playwright aborts every routed `/favicon.ico`: the publish specs drop the ICO from the viewer bundle
  await page.route('**/site-viewer.json', async (route) => {
    const response = await route.fetch()
    const manifest = (await response.json()) as { files: string[] }
    await route.fulfill({
      response,
      json: {
        ...manifest,
        files: manifest.files.filter((file) => !file.endsWith('.ico')),
      },
    })
  })
  const r2: FakeR2 = { objects, puts: [], deletes: [] }
  const answer = (route: Route, status: number, body: string | Buffer = '') =>
    route.fulfill({ status, headers: CORS, body })
  await page.route(R2, async (route) => {
    const request = route.request()
    const method = request.method()
    if (method === 'OPTIONS') return answer(route, 204)
    const path = decodeURIComponent(new URL(request.url()).pathname)
    const key = path.split('/').slice(2).join('/')
    if (method === 'PUT') {
      r2.puts.push(key)
      r2.objects.set(key, request.postDataBuffer() ?? Buffer.alloc(0))
      return answer(route, 200)
    }
    if (method === 'DELETE') {
      r2.deletes.push(key)
      r2.objects.delete(key)
      return answer(route, 204)
    }
    const body = r2.objects.get(key)
    return body === undefined
      ? answer(
          route,
          404,
          '<?xml version="1.0" encoding="UTF-8"?><Error><Code>NoSuchKey</Code></Error>',
        )
      : answer(route, 200, body)
  })
  return r2
}

interface SettingsWindow {
  __polkaSettings?: {
    open: (section: string, back: string) => void
    close: () => void
  }
}

/** Connect the fake bucket in Polka's Settings › Hosting (keys entered by hand), then back to the book. */
async function connect(page: Page): Promise<void> {
  const settings = page.locator('.po-settings')
  await page.evaluate(() => {
    ;(window as unknown as SettingsWindow).__polkaSettings?.open(
      'Hosting',
      'book',
    )
  })
  await settings
    .getByRole('link', {
      name: 'Already have a bucket? Enter its keys yourself',
    })
    .click()
  const field = (label: string) =>
    settings.getByRole('textbox', { name: label, exact: true })
  await field('Account ID').fill(ACCOUNT)
  await field('Bucket').fill('my-books')
  await field('Access key ID').fill(KEY)
  await settings.getByLabel('Secret access key').fill(SECRET)
  await field('Site address').fill('https://books.example.com')
  await field('Site address').press('Tab')
  await settings.getByRole('button', { name: 'Connect' }).click()
  await expect(settings.locator('.pk-set-state')).toBeVisible()
  await page.evaluate(() => {
    ;(window as unknown as SettingsWindow).__polkaSettings?.close()
  })
  await expect(settings).toHaveCount(0)
}

/** A page's `#site-data` (and a `book.json`) as a site written before P49a's `design` has it. */
function withoutDesign(text: string): string {
  return text
    .replace(/,"design":"[a-z-]+"/g, '')
    .replace(/"design":"[a-z-]+",?/g, '')
}

test('X3 X4: a site published before, published again: the same tree goes up, only the old viewer files go; it shows the shelf, a book with no design at designOf’s default', async ({
  page,
}) => {
  test.setTimeout(240_000)
  // the bucket of a site published before this item: its old viewer, its home, a file of the owner's own
  const old = Buffer.from('old')
  const bucket = new Map<string, Buffer>([
    [FOREIGN, Buffer.from('mine')],
    ['index.html', old],
    ...OLD_VIEWER.map((key): [string, Buffer] => [key, old]),
  ])
  bucket.set(
    MANIFEST,
    Buffer.from(
      JSON.stringify({
        v: 1,
        files: Object.fromEntries(
          ['index.html', ...OLD_VIEWER].map((key) => [key, '0'.repeat(64)]),
        ),
      }),
    ),
  )
  const r2 = await routeR2(page, bucket)
  await openPolkaFixture(page)
  await useOpfsFolder(page, 'served')
  await polkaExportToDone(page, true)
  const tree = await readDist(page, 'served')
  await connect(page)
  r2.puts = []
  await polkaPublishToDone(page)

  // X3: the exported tree is what goes up (the ICO aside, see `routeR2`); only the old viewer's listed files go
  const written = [...tree.keys()].filter((key) => !key.endsWith('.ico'))
  const sent = r2.puts.filter((key) => key !== MANIFEST)
  expect([...new Set(sent)].sort()).toEqual(written.sort())
  for (const key of written.filter((k) => k.startsWith('viewer/')))
    expect(r2.objects.get(key)?.equals(need(tree.get(key), key)), key).toBe(
      true,
    )
  // (the connect's own probe under `_photobooks/` aside)
  const removed = r2.deletes.filter((key) => !key.startsWith('_photobooks/'))
  expect(removed.sort()).toEqual([...OLD_VIEWER].sort())
  expect(r2.objects.get(FOREIGN)?.toString()).toBe('mine')
  const manifest = JSON.parse(
    need(r2.objects.get(MANIFEST), 'manifest').toString('utf8'),
  ) as { files: Record<string, string> }
  expect(Object.keys(manifest.files).sort()).toEqual(written.sort())

  // X4: the republished bucket, its books' `design` taken out as a site written before it, shows the shelf
  const entry = need(
    catalogOf(siteData(r2.objects.get('index.html')))[0],
    'a book',
  )
  expect(entry.design).toBeDefined()
  const served = new Map(
    [...r2.objects].flatMap(([key, bytes]): [string, Buffer][] =>
      key === FOREIGN || key.startsWith('_photobooks/')
        ? []
        : [
            [
              key,
              /\.(html|json)$/.test(key)
                ? Buffer.from(withoutDesign(bytes.toString('utf8')))
                : bytes,
            ],
          ],
    ),
  )
  expect(
    catalogOf(siteData(served.get('index.html'))).map((b) => b.design),
  ).toEqual(catalogOf(siteData(served.get('index.html'))).map(() => undefined))
  const { server, url } = await serveStatic(await writeTree(served, 'bucket'))
  try {
    const { viewer, errors } = await visit(page, url)
    const shelf = await shelfUp(viewer)
    await expect(shelf.locator('.ps-label-title')).toHaveText(entry.title)
    // `designOf` of a book saved with none: `photo` (A) with a cover picture, `type` (C) without
    const front = shelf
      .locator('.ps-b3d')
      .first()
      .locator('.ps-pb-cover[data-face="front"]')
    await expect(front).toHaveAttribute(
      'data-design',
      entry.cover === null ? 'C' : 'A',
    )
    const box = need(await front.boundingBox(), 'front cover')
    const rootBox = need(await shelf.boundingBox(), 'root')
    const [mid] = await pixelsAt(shelf, [
      {
        x: box.x - rootBox.x + box.width / 2,
        y: box.y - rootBox.y + box.height / 2,
      },
    ])
    expect(mid?.slice(0, 3)).not.toEqual(PAPER)
    expect(errors, 'console errors').toEqual([])
    await viewer.close()
  } finally {
    server.close()
  }
})

/* ── X5: site-crop-srcset's case on the new reader ── */

test('X5: a cropped frame asks a file at least as wide as its crop draws it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  // `sampleSite`'s unlisted `crop` book: a 3:2 photo filling a portrait frame, its own page opening it at page 1
  await page.goto('/site.html?book=crop#p1')
  const front = frontOf(page)
  await expect(front).toHaveClass(/\bis-revealed\b/)
  const img = front.getByTestId('spread-frame-image').first()
  await expect(img).toBeVisible()
  await expect
    .poll(() => img.evaluate((el: HTMLImageElement) => el.complete))
    .toBe(true)
  // the sample has one file per photo: offer the export's widths (same bytes) so the browser's pick shows the
  // width the face's `sizes` asks for
  await img.evaluate((el: HTMLImageElement) => {
    const src = el.getAttribute('src') ?? ''
    el.srcset = [480, 960, 1600, 2400, 3200]
      .map((w) => `${src}?w=${String(w)} ${String(w)}w`)
      .join(', ')
  })
  const picked = () =>
    img.evaluate((el: HTMLImageElement) =>
      Number(/[?&]w=(\d+)/.exec(el.currentSrc)?.[1] ?? 0),
    )
  await expect.poll(picked).toBeGreaterThan(0)
  const drawn = await img.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const frame = el.closest('[data-testid="spread-frame"]') ?? el
    const f = frame.getBoundingClientRect()
    const hit = document.elementsFromPoint(
      f.x + f.width / 2,
      f.y + f.height / 2,
    )
    return { width: r.width, frame: f.width, painted: hit.includes(el) }
  })
  // cropped: the photo is drawn wider than its frame, and the frame shows it
  expect(drawn.width).toBeGreaterThan(drawn.frame * 1.5)
  expect(drawn.painted).toBe(true)
  // no upscale at DPR 1: the picked file covers the crop's drawn width
  expect(await picked()).toBeGreaterThanOrEqual(drawn.width)
})
