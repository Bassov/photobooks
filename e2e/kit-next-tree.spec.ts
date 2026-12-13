import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { SAMPLE_ORIGIN } from './fixtures/samplePhotos'

// The new kit's tree (redesign stage rd-foundation, item F1; spec section 7 `kit-next-tree`):
// `uikit/next/` built into dist/uikit/ (switch SW3); the frozen old kit sits in dist/uikit/archive/,
// dist/uikit/next only forwards. The web server's `pnpm build` runs `uikit:build:deploy`.

const NEXT = '/uikit/'
const DIST = resolve('dist/uikit')

test.use({ viewport: { width: 1440, height: 900 } })

/** Every request the page makes, from the first navigation on. */
function watchRequests(page: Page) {
  const urls: string[] = []
  page.on('request', (r) => urls.push(r.url()))
  return urls
}

// Spec section 1, the token file's sources, values as written there (core/tokens.css; --hair and
// --fill from kit.css's top :root; kit.css's Foundation :root).
const TOKENS: Record<string, string> = {
  '--paper': '#f3f4f2',
  '--table': '#e8eae6',
  '--page': '#ffffff',
  '--surface': '#fafbf8',
  '--on-ink': '#f4f5f1',
  '--ink': '#121311',
  '--ink-2': '#5b5f59',
  '--ink-3': '#8e928b',
  '--line': 'rgba(18, 19, 17, 0.1)',
  '--yellow': '#ffd400',
  '--c': '#00a3e0',
  '--m': '#e5007e',
  '--y': '#ffd400',
  '--k': '#121311',
  '--book': '#5b6b73',
  '--font-ui':
    '"Schibsted Grotesk", system-ui, -apple-system, "Segoe UI", sans-serif',
  '--font-mono':
    '"Schibsted Grotesk", system-ui, -apple-system, "Segoe UI", sans-serif',
  '--font-code': '"Geist Mono", ui-monospace, "SF Mono", Menlo, monospace',
  '--font-book': '"Newsreader", Georgia, "Times New Roman", serif',
  '--r-paper': '2px',
  '--r-menu': '8px',
  '--r-pill': '999px',
  '--r-ctl': '10px',
  '--r-sm': '8px',
  '--r-in': '6px',
  '--edge': 'rgba(18, 19, 17, 0.16)',
  '--tint': 'rgba(18, 19, 17, 0.07)',
  '--tint-hover': 'rgba(18, 19, 17, 0.11)',
  '--tint-on': 'rgba(18, 19, 17, 0.1)',
  '--shadow-contact': '0 1px 1px rgba(18, 19, 17, 0.18)',
  '--shadow-object':
    '0 1px 1px rgba(18, 19, 17, 0.16), 0 14px 28px -10px rgba(18, 19, 17, 0.28)',
  '--shadow-lifted':
    '0 2px 2px rgba(18, 19, 17, 0.14), 0 30px 50px -16px rgba(18, 19, 17, 0.36)',
  '--t-state': '120ms',
  '--t-move': '240ms',
  '--t-page': '520ms',
  '--t-open': '700ms',
  '--ease-out': 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  '--ease-spring':
    'linear(0, 0.19 5%, 0.56 12%, 0.86 20%, 1.02 28%, 1.07 35%, 1.06 43%, 1.02 55%, 1 70%, 1)',
  '--hair': 'rgba(18, 19, 17, 0.1)',
  '--fill': 'rgba(18, 19, 17, 0.055)',
  '--tint-press': 'rgba(18, 19, 17, 0.15)',
  '--edge-hover': 'rgba(18, 19, 17, 0.3)',
  '--off': 'rgba(18, 19, 17, 0.035)',
  '--yellow-hover': '#ffdb26',
  '--yellow-press': '#f2c900',
  '--yellow-off': 'color-mix(in srgb, var(--yellow) 36%, var(--surface))',
  '--r-float': '12px',
  '--r-bar': '14px',
  '--shadow-float':
    '0 0 0 1px var(--hair), 0 18px 40px -14px rgba(18, 19, 17, 0.36), var(--shadow-contact)',
  '--shadow-dialog':
    '0 0 0 1px var(--hair), 0 40px 80px -30px rgba(18, 19, 17, 0.45)',
}

/** A computed custom property has its var() references substituted; whitespace is not significant. */
function expectedToken(name: string): string {
  return (TOKENS[name] ?? `missing ${name}`)
    .replace(/var\((--[\w-]+)\)/g, (_, ref: string) => expectedToken(ref))
    .replace(/\s+/g, ' ')
}

const FONT_FILES = readdirSync(join('uikit', 'next', 'public', 'fonts'))
  .filter((f) => f.endsWith('.woff2'))
  .sort()

test('the kit builds at the root, the archive under it', () => {
  const index = readFileSync(join(DIST, 'index.html'), 'utf8')
  expect(index).toContain('<title>Polka UI kit</title>')
  expect(index).toContain('src="./assets/kit.js"')
  expect(index).toContain('href="./fonts/fonts.css"')
  for (const f of ['assets/kit.js', 'fonts/fonts.css'])
    expect(existsSync(join(DIST, f)), f).toBe(true)
  // the old kit is no longer built: its photos live only in the frozen copy
  expect(existsSync(join(DIST, 'photos'))).toBe(false)
  expect(existsSync(join(DIST, 'archive', 'photos'))).toBe(true)
  // sha256 of the old kit's index.html built on main 245e212c (frozen byte for byte, D2)
  const old = readFileSync(join(DIST, 'archive', 'index.html'))
  expect(createHash('sha256').update(old).digest('hex')).toBe(
    'bdbc215eb888584a89bafda34932832640e8ffd712c887126cbf7430a4259e0b',
  )
  // the old new-kit address only forwards
  expect(existsSync(join(DIST, 'next', 'index.html'))).toBe(true)
  expect(existsSync(join(DIST, 'next', 'assets'))).toBe(false)
})

test('/uikit/next/ forwards to /uikit/ with the same query and hash', async ({
  page,
}) => {
  await page.goto('/uikit/next/#/feature/kit-sample?scenario=x')
  await page.waitForURL('**/uikit/index.html#/feature/kit-sample?scenario=x')
  expect(new URL(page.url()).pathname).toBe('/uikit/index.html')
  expect(new URL(page.url()).hash).toBe('#/feature/kit-sample?scenario=x')
  await expect(page).toHaveTitle(/Polka UI kit/)
})

test('/uikit/next/#/archive ends on the Archive page', async ({ page }) => {
  await page.goto('/uikit/next/#/archive')
  await page.waitForURL('**/uikit/index.html#/archive')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Archive')
})

test('fonts: the twelve files load from ./fonts/, six families, licences beside them', async ({
  page,
  request,
}) => {
  const urls = watchRequests(page)
  await page.goto(`${NEXT}#/`)
  await expect(page.getByRole('heading', { name: 'UI kit' })).toBeVisible()
  const faces = await page.evaluate(async () => {
    const all = [...document.fonts]
    await Promise.all(all.map((f) => f.load()))
    return all.map((f) => ({ family: f.family, status: f.status }))
  })
  expect(new Set(faces.map((f) => f.family.replace(/"/g, '')))).toEqual(
    // Lora, Fraunces and Inter: the Title font list's `More fonts` (rd-cover r65, M207)
    new Set([
      'Schibsted Grotesk',
      'Newsreader',
      'Geist Mono',
      'Lora',
      'Fraunces',
      'Inter',
    ]),
  )
  expect(faces.filter((f) => f.status !== 'loaded')).toEqual([])

  const fonts = [...new Set(urls.filter((u) => u.endsWith('.woff2')))]
  const origin = new URL(page.url()).origin
  expect(fonts.sort()).toEqual(
    FONT_FILES.map((f) => `${origin}${NEXT}fonts/${f}`),
  )
  expect(FONT_FILES).toHaveLength(12)
  for (const f of [
    'OFL-SchibstedGrotesk.txt',
    'OFL-Newsreader.txt',
    'OFL-GeistMono.txt',
    'OFL-Lora.txt',
    'OFL-Fraunces.txt',
    'OFL-Inter.txt',
    'LICENCES.md',
  ]) {
    const r = await request.get(`${NEXT}fonts/${f}`)
    expect(r.status(), f).toBe(200)
    expect(await r.text(), f).toMatch(/SIL|OFL/)
  }
})

test('no request leaves the origin on any kit page', async ({ page }) => {
  const urls = watchRequests(page)
  for (const hash of [
    '#/',
    '#/components',
    '#/credits',
    '#/feature/nope',
    '#/full/nope',
  ]) {
    await page.goto(`${NEXT}${hash}`)
    await expect(page.locator('main')).toBeVisible()
  }
  await page.evaluate(() =>
    Promise.all([...document.fonts].map((f) => f.load())),
  )
  // The sample book's host (rd-demo-book 2) is answered inside the context by the
  // `sampleHost` fixture (rd-demo-book 3), which fails on any address it cannot answer.
  const origin = new URL(page.url()).origin
  const off = urls.filter(
    (u) =>
      !/^(data|blob):/.test(u) &&
      ![origin, SAMPLE_ORIGIN].includes(new URL(u).origin),
  )
  expect(urls.length).toBeGreaterThan(5)
  expect(off).toEqual([])
})

test('favicon links are relative and resolve, with the manifest icons', async ({
  page,
  request,
}) => {
  await page.goto(`${NEXT}#/`)
  const links = await page
    .locator(
      'link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]',
    )
    .evaluateAll((ls) =>
      ls.map((l) => ({
        raw: l.getAttribute('href') ?? '',
        url: (l as HTMLLinkElement).href,
        rel: l.getAttribute('rel'),
      })),
    )
  expect(links.map((l) => l.rel).sort()).toEqual(
    ['apple-touch-icon', 'icon', 'icon', 'manifest'].sort(),
  )
  for (const l of links) {
    expect(l.raw, l.raw).toMatch(/^\.\//)
    expect((await request.get(l.url)).status(), l.url).toBe(200)
  }
  const manifest = links.find((l) => l.rel === 'manifest')?.url ?? ''
  const icons = (
    (await (await request.get(manifest)).json()) as {
      icons: { src: string }[]
    }
  ).icons
  expect(icons).toHaveLength(2)
  for (const i of icons) {
    const url = new URL(i.src, manifest).href
    expect((await request.get(url)).status(), url).toBe(200)
  }
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
    'content',
    '#121311',
  )
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})

test('tab titles, the routes of the old grammar and ?scenario= reach the page', async ({
  page,
}) => {
  const bar = page.locator('header')
  const main = page.locator('main')
  const pages: [string, string, string][] = [
    ['#/', 'Polka UI kit', 'index'],
    ['#/components', 'Components, Polka UI kit', 'components'],
    ['#/components/colour', 'Components, Polka UI kit', 'components'],
    ['#/credits', 'Credits, Polka UI kit', 'credits'],
    ['#/archive', 'Archive, Polka UI kit', 'archive'],
    ['#/feature/nope', 'No page, Polka UI kit', 'feature'],
    ['#/f/nope', 'No page, Polka UI kit', 'feature'],
    ['#/screen/nope', 'No page, Polka UI kit', 'screen'],
    ['#/somewhere/else', 'No page, Polka UI kit', 'unknown'],
  ]
  for (const [hash, title, name] of pages) {
    await page.goto(`${NEXT}${hash}`)
    await expect(page, hash).toHaveTitle(title)
    await expect(main, hash).toHaveAttribute('data-page', name)
    await expect(bar, hash).toBeVisible()
  }

  await page.goto(`${NEXT}#/feature/nope?scenario=Two`)
  await expect(main).toHaveAttribute('data-scenario', 'Two')
  await expect(
    page.getByRole('heading', { level: 1, name: 'No page for nope' }),
  ).toBeVisible()
  await expect(
    page.getByText('The address names a page the kit does not have.'),
  ).toBeVisible()
  await page.getByRole('link', { name: 'All screens' }).click()
  await expect(main).toHaveAttribute('data-page', 'index')

  // full view: no kit chrome, the unknown-page block alone
  await page.goto(`${NEXT}#/full/nope?scenario=One`)
  await expect(main).toHaveAttribute('data-page', 'full')
  await expect(main).toHaveAttribute('data-scenario', 'One')
  await expect(bar).toHaveCount(0)
  await expect(page).toHaveTitle('No page, Polka UI kit')
  await expect(
    page.getByRole('heading', { level: 1, name: 'No page for nope' }),
  ).toBeVisible()
})

test('the bar: logo and UI kit, three entries, Archive opens the Archive page', async ({
  page,
  request,
}) => {
  await page.goto(`${NEXT}#/components`)
  const bar = page.locator('header')
  await expect(bar.getByRole('img', { name: 'Polka' })).toBeVisible()
  await expect(bar.getByRole('link', { name: 'Polka UI kit' })).toBeVisible()
  const nav = bar.getByRole('navigation', { name: 'Kit' })
  await expect(nav.getByRole('link')).toHaveText([
    'Screens',
    'Components',
    'Archive',
  ])
  await expect(nav.getByRole('link', { name: 'Components' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  const box = await bar.boundingBox()
  expect(box?.height).toBe(56)
  // No Walkthrough in phase K (Owner D10): no entry, no link to the old kit's #/guide.
  await expect(page.locator('a[href*="#/guide"]')).toHaveCount(0)
  // Archive opens the kit's Archive page (spec switch-1 3.1); its doors lead into the frozen kit
  await expect(nav.getByRole('link', { name: 'Archive' })).toHaveAttribute(
    'href',
    '#/archive',
  )
  expect((await request.get('/uikit/archive/index.html')).status()).toBe(200)
  await page.goto('/uikit/archive/#/')
  await expect(page).toHaveTitle('Photobooks UI kit')
})

test('tokens read from :root equal spec section 1', async ({ page }) => {
  await page.goto(`${NEXT}#/`)
  const names = Object.keys(TOKENS)
  const got = await page.evaluate((ns) => {
    const s = getComputedStyle(document.documentElement)
    return Object.fromEntries(
      ns.map((n) => [n, s.getPropertyValue(n).trim().replace(/\s+/g, ' ')]),
    )
  }, names)
  expect(got).toEqual(
    Object.fromEntries(names.map((n) => [n, expectedToken(n)])),
  )
  // the chrome sets in the UI face
  await expect(page.locator('body')).toHaveCSS(
    'font-family',
    expectedToken('--font-ui'),
  )
})

test('opens from file:// (dist/uikit/index.html)', async ({ page }) => {
  const urls = watchRequests(page)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(
    `${pathToFileURL(join(DIST, 'index.html')).href}#/feature/nope`,
  )
  await expect(
    page.getByRole('heading', { level: 1, name: 'No page for nope' }),
  ).toBeVisible()
  await expect(page.locator('header')).toBeVisible()
  await expect(page).toHaveTitle('No page, Polka UI kit')
  const faces = await page.evaluate(async () => {
    const all = [...document.fonts]
    await Promise.allSettled(all.map((f) => f.load()))
    return all.map((f) => f.status)
  })
  expect(faces).toEqual(Array(12).fill('loaded'))
  expect(errors).toEqual([])
  expect(urls.filter((u) => !/^(file|data|blob):/.test(u))).toEqual([])
})

// ── no import crosses the two trees ──
const OLD_SRC = resolve('uikit/src')
const NEW_SRC = resolve('uikit/next/src')
const BANNED =
  /^(lucide-react|class-variance-authority|tailwind-merge|tailwindcss|@tailwindcss\/|tw-animate-css)/

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) return files(p)
    return /\.(tsx?|jsx?|mjs|css)$/.test(n) ? [p] : []
  })
}

function specifiers(file: string): string[] {
  const text = readFileSync(file, 'utf8')
  const re =
    /\bfrom\s*["']([^"']+)["']|\bimport\s*\(\s*["']([^"']+)["']|\bimport\s+["']([^"']+)["']|import\.meta\.glob(?:<[^>]*>)?\(\s*["']([^"']+)["']|@import\s+(?:url\()?["']([^"']+)["']/g
  return [...text.matchAll(re)].map((m) => m.slice(1).find(Boolean) ?? '')
}

/** Where a specifier lands on disk (relative paths and the old tree's `@/` alias), or null for a package. */
function target(file: string, spec: string): string | null {
  if (spec.startsWith('@/')) return join(OLD_SRC, spec.slice(2))
  if (spec.startsWith('.')) return resolve(dirname(file), spec)
  return null
}

const inside = (p: string, dir: string) => p === dir || p.startsWith(dir + sep)

/** Every import in `from` as "file → specifier", with where it lands on disk (null for a package). */
function imports(from: string) {
  return files(from).flatMap((f) =>
    specifiers(f).map((s) => ({
      at: `${relative('.', f)} → ${s}`,
      spec: s,
      to: target(f, s),
    })),
  )
}

const crossing = (from: string, other: string) =>
  imports(from)
    .filter((i) => i.to !== null && inside(i.to, other))
    .map((i) => i.at)

test('no import crosses uikit/src and uikit/next/src, both ways', () => {
  expect(imports(NEW_SRC).length).toBeGreaterThan(10)
  expect(imports(OLD_SRC).length).toBeGreaterThan(10)
  expect(crossing(NEW_SRC, OLD_SRC)).toEqual([])
  expect(crossing(OLD_SRC, resolve('uikit/next'))).toEqual([])
  // no Tailwind, cva, tailwind-merge or lucide in the new tree
  expect(
    imports(NEW_SRC)
      .filter((i) => i.to === null && BANNED.test(i.spec))
      .map((i) => i.at),
  ).toEqual([])
  // the scanner sees a known import of each kind it checks
  expect(specifiers(join(NEW_SRC, 'kit', 'App.tsx'))).toContain('./router')
  expect(specifiers(join(NEW_SRC, 'components-page', 'sections.ts'))).toContain(
    './sections/*.tsx',
  )
})

/** Card files whose `<nnn>` prefix another card file also uses, grouped by prefix. */
function sharedPrefixes(names: string[]): string[] {
  const byPrefix = new Map<string, string[]>()
  for (const n of names) {
    const prefix = /^(\d+)-.+\.tsx$/.exec(n)?.[1]
    if (prefix !== undefined)
      byPrefix.set(prefix, [...(byPrefix.get(prefix) ?? []), n])
  }
  return [...byPrefix.values()]
    .filter((g) => g.length > 1)
    .map((g) => g.join(' + '))
}

test('every Components page card file has its own number prefix', () => {
  const names = readdirSync(join(NEW_SRC, 'components-page', 'sections'))
  // the check sees the cards, and it catches a collision (rd-card-order-fix: 255 twice)
  expect(names.filter((n) => /^\d+-.+\.tsx$/.test(n)).length).toBeGreaterThan(
    20,
  )
  expect(
    sharedPrefixes([
      '255-index-shot.tsx',
      '255-photo-bar.tsx',
      '257-bar-ends.tsx',
    ]),
  ).toEqual(['255-index-shot.tsx + 255-photo-bar.tsx'])
  expect(sharedPrefixes(names)).toEqual([])
})
