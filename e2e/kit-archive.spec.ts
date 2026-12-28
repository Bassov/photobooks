import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The frozen old kit (switch-archive-freeze, Spec switch §3 SW1.4): the static copy under
// uikit/public/archive/ opens at /uikit/archive/ (SW3) as it did at /uikit/, with no response >= 400
// and no page error. It is the one archive spec (old-kit-archive-slim): the frozen build is guarded
// by scripts/kit-archive.test.mjs (checksums), the new kit's #/archive page links to it (f).

test.use({ viewport: { width: 1440, height: 900 } })

const ARCHIVE = '/uikit/archive/'

/** every response >= 400 and every page error, as text */
function collectFailures(page: Page): string[] {
  const failures: string[] = []
  page.on('response', (r) => {
    if (r.status() >= 400) failures.push(`${String(r.status())} ${r.url()}`)
  })
  page.on('pageerror', (e) => failures.push(`pageerror ${e.message}`))
  return failures
}

/** distinct colours in a screenshot of `el` (decoded in the page, so no PNG library is needed) */
async function coloursOf(page: Page, png: Buffer): Promise<number> {
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.naturalWidth
    c.height = img.naturalHeight
    const g = c.getContext('2d')
    if (!g) throw new Error('no 2d context')
    g.drawImage(img, 0, 0)
    const d = g.getImageData(0, 0, c.width, c.height).data
    const seen = new Set<number>()
    for (let i = 0; i < d.length; i += 4)
      seen.add(((d[i] ?? 0) << 16) | ((d[i + 1] ?? 0) << 8) | (d[i + 2] ?? 0))
    return seen.size
  }, png.toString('base64'))
}

test("f: the kit's #/archive links to the archive; it opens, draws and its pages switch, with no console error", async ({
  page,
  context,
}) => {
  await page.goto('/uikit/#/archive')
  await expect(page.locator('main')).toHaveAttribute('data-page', 'archive')
  const door = page.locator('main a[href="./archive/index.html#/"]').first()
  await expect(door).toBeVisible()

  const [old] = await Promise.all([context.waitForEvent('page'), door.click()])
  const failures = collectFailures(old)
  old.on('console', (m) => {
    if (m.type() === 'error') failures.push(`console ${m.text()}`)
  })
  await old.waitForLoadState()
  expect(new URL(old.url()).pathname).toBe('/uikit/archive/index.html')

  // the index draws: its heading is what the page shows at its centre
  const h1 = old.locator('h1')
  await expect(h1).toHaveText('UI kit')
  await expect(old).toHaveTitle('Photobooks UI kit')
  expect(
    await h1.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const hit = document.elementFromPoint(
        r.x + r.width / 2,
        r.y + r.height / 2,
      )
      return hit !== null && el.contains(hit)
    }),
  ).toBe(true)

  // its pages switch: the walkthrough, then a feature page that paints its canvas
  await old.evaluate(() => {
    location.hash = '#/guide'
  })
  await expect(old).toHaveTitle('Walkthrough · Photobooks UI kit')
  await old.evaluate(() => {
    location.hash = '#/feature/personal-site'
  })
  const canvas = old.locator('canvas')
  await expect(canvas).toHaveCount(1)
  await expect
    .poll(async () => coloursOf(old, await canvas.screenshot()), {
      timeout: 15_000,
    })
    .toBeGreaterThan(8)

  expect(failures).toEqual([])
})

test('a: the archive index opens: h1 "UI kit", title "Photobooks UI kit"', async ({
  page,
}) => {
  const failures = collectFailures(page)
  await page.goto(`${ARCHIVE}index.html#/`)
  await expect(page.locator('h1')).toHaveText('UI kit')
  await expect(page).toHaveTitle('Photobooks UI kit')
  expect(failures).toEqual([])
})

test('b: #/demo exposes window.__demo', async ({ page }) => {
  const failures = collectFailures(page)
  await page.goto(`${ARCHIVE}index.html#/demo`)
  await expect
    .poll(() =>
      page.evaluate(() => typeof (window as { __demo?: unknown }).__demo),
    )
    .toBe('object')
  expect(failures).toEqual([])
})

test('c: #/feature/personal-site draws one canvas', async ({ page }) => {
  const failures = collectFailures(page)
  await page.goto(`${ARCHIVE}index.html#/feature/personal-site`)
  await expect(page.locator('canvas')).toHaveCount(1)
  expect(failures).toEqual([])
})

test('d: #/guide is the walkthrough', async ({ page }) => {
  const failures = collectFailures(page)
  await page.goto(`${ARCHIVE}index.html#/guide`)
  await expect(page).toHaveTitle('Walkthrough · Photobooks UI kit')
  expect(failures).toEqual([])
})

test('e: the folder address without index.html opens the same index', async ({
  page,
}) => {
  const failures = collectFailures(page)
  await page.goto(ARCHIVE)
  await expect(page.locator('h1')).toHaveText('UI kit')
  await expect(page).toHaveTitle('Photobooks UI kit')
  expect(failures).toEqual([])
})
