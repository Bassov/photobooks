import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Item polka-only: `/` is Polka. `?ui=…` is ignored, and the choice the old
// switch remembered (localStorage['photobooks.ui.tree.v1']) is removed at start.
// S4–S10 came from polka-ui-switch: what Polka's root holds once mounted.

const TREE_KEY = 'photobooks.ui.tree.v1'
const SCALE_KEY = 'photobooks.ui.scale.v1'

/** An address bookmarked while the old switch read `?ui=<tree>`. */
const oldBookmark = (tree: string) => `/?ui=${tree}`

/** Every custom property declared in the kit's token file. */
const KIT_TOKENS = [
  ...new Set(
    [
      ...readFileSync('uikit/src/styles/tokens.css', 'utf8').matchAll(
        /(--[\w-]+)\s*:/g,
      ),
    ].map((m) => m[1] ?? ''),
  ),
]

test.use({ viewport: { width: 1440, height: 900 } })

const stored = (page: Page, key: string) =>
  page.evaluate((k) => localStorage.getItem(k), key)

const rootVar = (page: Page, name: string) =>
  page.evaluate(
    (n) => getComputedStyle(document.documentElement).getPropertyValue(n),
    name,
  )

const rootZoom = (page: Page) =>
  page.evaluate(() => {
    const root = document.getElementById('root')
    if (!root) throw new Error('no #root')
    return getComputedStyle(root).zoom
  })

/** Polka's Start, painted: the window's middle hits its root, nothing old. */
async function expectStart(page: Page): Promise<void> {
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'welcome',
  )
  const hit = await page.evaluate(() =>
    document
      .elementFromPoint(innerWidth / 2, innerHeight / 2)
      ?.closest('main.po-root[data-surface="welcome"]')
      ? 'start'
      : 'other',
  )
  expect(hit).toBe('start')
  await expect(page.getByTestId('home-screen')).toHaveCount(0)
  await expect(page.getByTestId('welcome-screen')).toHaveCount(0)
}

async function openPolka(page: Page, path = '/'): Promise<void> {
  await page.goto(path)
  // `welcome` is Start (polka-start-first-run): the editor surface is
  // reached without a book.
  await expect(page.locator('main.po-root')).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (
            window.__photobooksProject?.getSnapshot() as
              { restorePending: boolean } | undefined
          )?.restorePending,
      ),
    )
    .toBe(false)
  await page.evaluate(() => {
    window.__photobooksProject?.startSessionEditor()
  })
  await expect(page.locator('header.pk-topbar')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** Each token resolved through a probe element, as the page paints it. */
const resolvedTokens = (page: Page) =>
  page.evaluate((names) => {
    const property = (name: string): string => {
      if (name.startsWith('--font-')) return 'font-family'
      if (name.startsWith('--r-')) return 'border-radius'
      if (name.startsWith('--shadow-')) return 'box-shadow'
      if (name.startsWith('--t-')) return 'transition-duration'
      if (name.startsWith('--ease-')) return 'transition-timing-function'
      return 'color'
    }
    const probe = document.body.appendChild(document.createElement('div'))
    const out: Record<string, string> = {}
    for (const name of names) {
      const prop = property(name)
      probe.removeAttribute('style')
      probe.style.setProperty(prop, `var(${name})`)
      out[name] = `${prop}: ${getComputedStyle(probe).getPropertyValue(prop)}`
    }
    probe.remove()
    return out
  }, KIT_TOKENS)

async function barBox(page: Page) {
  const box = await page.locator('header.pk-topbar').boundingBox()
  if (!box) throw new Error('no editor bar')
  return box
}

test('R1 a clean profile opens Polka’s Start at /', async ({ page }) => {
  await page.goto('/')

  await expectStart(page)
  expect(await stored(page, TREE_KEY)).toBeNull()
  await expect(page.locator('html')).not.toHaveAttribute('data-ui')
})

test('R2 a profile that remembered old opens Polka and forgets it', async ({
  page,
}) => {
  // The old switch's value, there before the first load only.
  await page.addInitScript((k) => {
    if (sessionStorage.getItem('seeded') === null) {
      sessionStorage.setItem('seeded', '1')
      localStorage.setItem(k, 'old')
    }
  }, TREE_KEY)

  await page.goto('/')

  await expectStart(page)
  expect(await stored(page, TREE_KEY)).toBeNull()

  await page.evaluate((k) => {
    localStorage.setItem(k, 'old')
  }, TREE_KEY)
  await page.goto(oldBookmark('old'))

  await expectStart(page)
  expect(await stored(page, TREE_KEY)).toBeNull()
})

test('R3 ?ui in an old bookmark is ignored', async ({ page }) => {
  for (const tree of ['old', 'polka', 'nonsense']) {
    await page.goto(oldBookmark(tree))
    await expectStart(page)
    expect(await stored(page, TREE_KEY)).toBeNull()
  }
})

test('S4 the product resolves every kit token as the kit does', async ({
  page,
}) => {
  const fontFiles: string[] = []
  page.on('response', (response) => {
    if (/schibsted/i.test(response.url()) && response.ok()) {
      fontFiles.push(new URL(response.url()).pathname)
    }
  })
  await openPolka(page)
  const product = await resolvedTokens(page)
  const body = await page.evaluate(
    () => getComputedStyle(document.body).fontFamily,
  )
  const fontUi = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('div'))
    probe.style.fontFamily = 'var(--font-ui)'
    const value = getComputedStyle(probe).fontFamily
    probe.remove()
    return value
  })
  expect(body).toBe(fontUi)
  expect(
    await page.evaluate(() =>
      document.fonts.check('600 16px "Schibsted Grotesk"'),
    ),
  ).toBe(true)
  expect(fontFiles.length).toBeGreaterThan(0)
  for (const file of fontFiles) {
    expect(file).toMatch(/^\/assets\//)
  }

  await page.goto('/uikit/#/')
  await page.waitForFunction(
    () =>
      getComputedStyle(document.documentElement).getPropertyValue('--paper') !==
      '',
  )
  const kit = await resolvedTokens(page)

  expect(Object.keys(product)).toHaveLength(KIT_TOKENS.length)
  expect(product).toEqual(kit)
})

test('S5 no present-tree styles and one React', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))

  await openPolka(page)

  expect(await rootVar(page, '--background')).toBe('')
  expect(await rootVar(page, '--ui-scale')).toBe('')
  expect(await rootVar(page, '--spacing')).toBe('')
  expect(await rootZoom(page)).toBe('1')
  expect(errors).toEqual([])
})

test.describe('S6 a saved interface size', () => {
  test.use({ viewport: { width: 1920, height: 1080 } })

  test('leaves Polka at one size and stays saved', async ({
    page,
    browser,
  }) => {
    await page.addInitScript((k) => {
      localStorage.setItem(k, '150')
    }, SCALE_KEY)

    await openPolka(page)
    expect(await rootZoom(page)).toBe('1')
    await expect(page.locator('html')).not.toHaveAttribute('data-ui-scale')
    const held = await barBox(page)
    expect(held).toEqual({ x: 0, y: 0, width: 1920, height: 56 })
    expect(await stored(page, SCALE_KEY)).toBe('150')

    const plain = await browser.newPage({
      viewport: { width: 1920, height: 1080 },
    })
    await openPolka(plain, `${new URL(page.url()).origin}/`)
    expect(await barBox(plain)).toEqual(held)
    await plain.close()
  })
})

test('S7 book faces stay the product’s, kit Inter/Lora stay unloaded', async ({
  page,
}) => {
  await openPolka(page)

  const faces = await page.evaluate(() =>
    [...document.fonts].map((f) => ({
      family: f.family.replaceAll('"', ''),
      weight: f.weight,
      status: f.status,
    })),
  )
  const families = new Set(faces.map((f) => f.family))
  expect(families.has('Inter Variable')).toBe(true)
  expect(families.has('Lora Variable')).toBe(true)
  const kitBookFaces = faces.filter(
    (f) => (f.family === 'Inter' || f.family === 'Lora') && f.weight === '400',
  )
  expect(kitBookFaces.length).toBeGreaterThan(0)
  for (const face of kitBookFaces) {
    expect(face.status).toBe('unloaded')
  }
  for (const file of [
    '/fonts/inter-cyrillic-wght-normal.woff2',
    '/fonts/lora-cyrillic-wght-normal.woff2',
  ]) {
    expect((await page.request.get(file)).status()).toBe(200)
  }
})

test('S8 the editor fills the window, no stand-in padding', async ({
  page,
}) => {
  await openPolka(page)

  const frame = await page.locator('.pk-frame').boundingBox()
  expect(frame).toEqual({ x: 0, y: 0, width: 1440, height: 900 })
  // Paint: the window's corners are the frame's (the bar, the tray), not the root's ground.
  const corners = await page.evaluate(() =>
    [
      [1, 1],
      [1438, 898],
    ].map(([x = 0, y = 0]) =>
      document.elementFromPoint(x, y)?.closest('.pk-frame') ? 'frame' : 'root',
    ),
  )
  expect(corners).toEqual(['frame', 'frame'])
  await expect(page.locator('.pk-empty')).toHaveCount(0)
})

test('S10 surfaces follow the session', async ({ page }) => {
  // `?testLibrary` adopts the session into a book (editor), leaving it shows
  // the library.
  await page.goto('/?testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await page.evaluate(async () => {
    await window.__photobooksProject?.leaveEditorForLibrary()
  })
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'library',
  )

  await page.goto('/?fixture=painter')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
})
