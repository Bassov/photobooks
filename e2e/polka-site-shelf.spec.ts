import type { Page } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import { build, type Manifest, type Rolldown } from 'vite'
import { pixelsAt } from './fixtures/paintProbe'
import { restingAll, type Box } from './fixtures/restingBoxes'
import { expect, test } from './fixtures/coverage'

// rd-prod-w8 §5 P46c polka-site-mount: `shelf.html`, the site's own bundle mounting the kit's shelf. M1 the shelf of
// `?books=8` stands where the kit's `8 books` (SH01) stands, rects and computed type within 0.5 px; M2 the bundle holds
// none of the app; M3 cover titles in the book's faces, the chrome in the kit's; M4 a saved interface size changes
// nothing (D8).

const KIT = `/uikit/#/full/personal-site?scenario=${encodeURIComponent('8 books')}&still=1`
const SHELF = '/shelf.html?books=8'
// arrival: each book lowered from a timer on Book3D's rAF spring, unseen by getAnimations() (kit-next-shelf-row)
const ARRIVED = { frames: 12, quietMs: 600, capMs: 8000 }
const PAPER = [243, 244, 242]
/** The parts M1 names (the label's note is the kit's own words: its box is not compared). */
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

test.use({ viewport: { width: 1440, height: 900 } })

const site = (page: Page) => page.locator('.pk-site').first()

interface Measure {
  root: Box
  parts: Record<string, Box>
  type: Record<string, string>
  books: Box[]
  label: string
  count: string
}

async function settle(page: Page, books: number): Promise<Box[]> {
  await expect(site(page).locator('.ps-b3d')).toHaveCount(books)
  await expect(site(page).locator('.ps-app')).toHaveClass(/\bis-ready\b/)
  await page.evaluate(() => document.fonts.ready)
  const [boxes] = await restingAll([site(page).locator('.ps-b3d')], ARRIVED)
  return boxes ?? []
}

/** The parts' rects in the site root's px, their computed type, the books at rest. */
async function measure(page: Page, books = 8): Promise<Measure> {
  const rested = await settle(page, books)
  const read = await site(page).evaluate(
    (root, [parts, typed]) => {
      const r = root.getBoundingClientRect()
      const at = (el: Element) => {
        const b = el.getBoundingClientRect()
        return { x: b.x - r.x, y: b.y - r.y, width: b.width, height: b.height }
      }
      const one = (sel: string) => {
        const el = root.querySelector(sel)
        if (!el) throw new Error(`no ${sel}`)
        return el
      }
      const type = (el: Element) => {
        const s = getComputedStyle(el)
        return [
          s.fontFamily,
          s.fontSize,
          s.fontWeight,
          s.fontStyle,
          s.lineHeight,
          s.letterSpacing,
        ].join(' | ')
      }
      return {
        root: { x: r.x, y: r.y, width: r.width, height: r.height },
        parts: Object.fromEntries(parts.map((s) => [s, at(one(s))])),
        type: Object.fromEntries(typed.map((s) => [s, type(one(s))])),
        label: one('.ps-label-meta').textContent,
        count: one('.ps-count').textContent,
      }
    },
    [PARTS, TYPED] as const,
  )
  const inRoot = rested.map((b) => ({
    ...b,
    x: b.x - read.root.x,
    y: b.y - read.root.y,
  }))
  return { ...read, books: inRoot }
}

function near(got: Box, want: Box, what: string) {
  for (const k of ['x', 'y', 'width', 'height'] as const)
    expect(
      Math.abs(got[k] - want[k]),
      `${what} ${k}: ${String(got[k])} vs ${String(want[k])}`,
    ).toBeLessThanOrEqual(0.5)
}

function nearAll(
  got: (Box | undefined)[],
  want: (Box | undefined)[],
  what: readonly string[],
) {
  expect(got.length).toBe(want.length)
  what.forEach((name, i) => {
    const [g, w] = [got[i], want[i]]
    if (!g || !w) throw new Error(`no ${name}`)
    near(g, w, name)
  })
}

function centre(box: Box | undefined) {
  if (!box) throw new Error('no box')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

async function kitSH01(page: Page): Promise<Measure> {
  await page.goto(KIT)
  await expect(page.locator('main[data-page]')).toBeVisible()
  const m = await measure(page)
  // the kit's full view fills the window: the same box the product's site has
  expect(m.root).toEqual({ x: 0, y: 0, width: 1440, height: 900 })
  return m
}

test('M1 SH01: header, the eight boxes, label, count and footer stand where the kit has them', async ({
  page,
}) => {
  const kit = await kitSH01(page)
  await page.goto(SHELF)
  const ours = await measure(page)
  expect(ours.root).toEqual({ x: 0, y: 0, width: 1440, height: 900 })
  nearAll(
    PARTS.map((s) => ours.parts[s]),
    PARTS.map((s) => kit.parts[s]),
    PARTS,
  )
  expect(ours.books).toHaveLength(8)
  nearAll(
    ours.books,
    kit.books,
    kit.books.map((_, i) => `book ${String(i)}`),
  )
  expect(ours.type).toEqual(kit.type)
  expect(ours.label).toBe(kit.label)
  expect(ours.count).toBe(kit.count)
  expect(ours.count).toMatch(/^8 books/)
  // the footer's words: `Make your own` as the kit's (the sample's origin over https)
  await expect(site(page).locator('.ps-make')).toBeVisible()
  // the book in hand is painted, not the paper
  const [mid] = await pixelsAt(site(page), [centre(ours.books[0])])
  expect(mid?.slice(0, 3)).not.toEqual(PAPER)
})

test('M1: the root is the window; no page scroll; → brings the next book to hand', async ({
  page,
}) => {
  await page.goto(SHELF)
  await settle(page, 8)
  const root = await site(page).evaluate((el) => ({
    position: getComputedStyle(el).position,
    scroll: [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
    ],
  }))
  expect(root).toEqual({ position: 'fixed', scroll: [1440, 900] })
  const title = site(page).locator('.ps-label-title')
  await expect(title).toHaveText('Ruby')
  await site(page).locator('.ps-app').focus()
  await page.keyboard.press('ArrowRight')
  await expect(title).toHaveText('The garden year')
  // no reader until P48a: Open does nothing
  await site(page).locator('.ps-open').click()
  await expect(site(page).locator('.ps-app')).not.toHaveClass(/\bis-reading\b/)
})

test('M3: cover titles compute Inter Variable or Lora Variable; header and footer the chrome face', async ({
  page,
}) => {
  await page.goto(SHELF)
  await settle(page, 8)
  const faces = await site(page).evaluate((root) => ({
    covers: [...root.querySelectorAll('.ps-pb-cover-title')].map(
      (el) => getComputedStyle(el).fontFamily,
    ),
    chrome: ['.ps-who-name', '.ps-foot'].map(
      (s) => getComputedStyle(root.querySelector(s) ?? root).fontFamily,
    ),
  }))
  expect(faces.covers.length).toBeGreaterThan(0)
  for (const face of faces.covers)
    expect(face).toMatch(/^"?(Inter Variable|Lora Variable)"?,/)
  for (const face of faces.chrome)
    expect(face).toMatch(/^"?Schibsted Grotesk"?,/)
  expect(
    await page.evaluate(() =>
      document.fonts.check('600 17px "Schibsted Grotesk"'),
    ),
  ).toBe(true)
})

test('M4: a saved interface size of 150 % changes nothing', async ({
  page,
}) => {
  await page.goto(SHELF)
  const plain = await measure(page)
  await page.addInitScript(() => {
    localStorage.setItem('photobooks.ui.scale.v1', '150')
  })
  await page.reload()
  const scaled = await measure(page)
  expect(scaled.parts).toEqual(plain.parts)
  expect(scaled.books).toEqual(plain.books)
  expect(
    await page.evaluate(() => document.documentElement.dataset.uiScale ?? ''),
  ).toBe('')
})

test('the sample: the product sample site without a query, the empty shelf at ?books=0', async ({
  page,
}) => {
  await page.goto('/shelf.html')
  await expect(site(page).locator('.ps-b3d').first()).toBeVisible()
  await expect(site(page).locator('.ps-who-name')).toHaveText('A. Photographer')
  await page.goto('/shelf.html?books=0')
  await expect(site(page).locator('.ps-empty')).toHaveText(
    'No books on this shelf yet.',
  )
  await expect(site(page).locator('.ps-b3d')).toHaveCount(0)
})

/* ───────── M2: the shelf.html bundle, from the real build's manifest ───────── */

const root = fileURLToPath(new URL('..', import.meta.url))
const APP = /\/src\/(?:polka|ui|editor)\//
const REACT =
  /\/node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?(?:react|react-dom|scheduler)\//
const THREE =
  /\/three(?:\.module)?(?:\.min)?\.js$|\/node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?three\//
const FACES = '/src/shelf/faces/'

/** `vite.config.ts` reads these at load: no Istanbul (e2e coverage), no Codecov bundle upload */
async function withCleanEnv<T>(run: () => Promise<T>): Promise<T> {
  const saved = {
    VITE_COVERAGE: process.env.VITE_COVERAGE,
    CODECOV_TOKEN: process.env.CODECOV_TOKEN,
  }
  process.env.VITE_COVERAGE = '0'
  delete process.env.CODECOV_TOKEN
  try {
    return await run()
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) Reflect.deleteProperty(process.env, key)
      else process.env[key] = value
    }
  }
}

async function shelfBundle() {
  const result = await withCleanEnv(() =>
    build({
      root,
      logLevel: 'silent',
      plugins: [
        {
          name: 'shelf-bundle-probe',
          config(config) {
            config.build ??= {}
            config.build.rolldownOptions = {
              ...config.build.rolldownOptions,
              input: { site: 'site.html', shelf: 'shelf.html' },
            }
          },
        },
      ],
      build: { write: false, manifest: true },
    }),
  )
  const outputs = (Array.isArray(result) ? result : [result]).flatMap((r) =>
    'output' in r ? r.output : [],
  )
  const manifestAsset = outputs.find(
    (o): o is Rolldown.OutputAsset =>
      o.type === 'asset' && o.fileName === '.vite/manifest.json',
  )
  const manifest = JSON.parse(String(manifestAsset?.source)) as Manifest
  const chunks = new Map(
    outputs.flatMap((o) => (o.type === 'chunk' ? [[o.fileName, o]] : [])),
  )
  const modulesOf = (key: string) =>
    chunks.get(manifest[key]?.file ?? '')?.moduleIds ?? []
  /** manifest keys reachable from `key` through static (and with `lazy`, dynamic) imports */
  const walk = (key: string, lazy: boolean, seen = new Set<string>()) => {
    if (seen.has(key)) return seen
    seen.add(key)
    const m = manifest[key]
    for (const k of [
      ...(m?.imports ?? []),
      ...(lazy ? (m?.dynamicImports ?? []) : []),
    ])
      walk(k, lazy, seen)
    return seen
  }
  return { manifest, modulesOf, walk }
}

test('M2: the shelf.html bundle holds none of the app, React only under the faces, no three.js', async () => {
  test.setTimeout(240_000)
  const { manifest, modulesOf, walk } = await shelfBundle()
  expect(manifest['shelf.html']).toBeDefined()
  const all = [...walk('shelf.html', true)]
  const upFront = walk('shelf.html', false)
  const ids = all.flatMap(modulesOf)
  expect(ids.some((id) => id.includes('/src/shelf/mountSite.ts'))).toBe(true)
  expect(ids.filter((id) => APP.test(id))).toEqual([])
  expect(ids.filter((id) => THREE.test(id))).toEqual([])
  // React: in no chunk loaded up front, and in a lazy one only when the faces' chunk leads there
  expect(
    [...upFront].flatMap(modulesOf).filter((id) => REACT.test(id)),
  ).toEqual([])
  const underFaces = new Set(
    all
      .filter((k) => modulesOf(k).some((id) => id.includes(FACES)))
      .flatMap((k) => [...walk(k, true)]),
  )
  const withReact = all.filter((k) => modulesOf(k).some((id) => REACT.test(id)))
  expect(withReact.filter((k) => !underFaces.has(k))).toEqual([])
})
