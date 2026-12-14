import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Designer rd-prod-w0 §4 (item polka-ui-switch): `?ui=polka|old` picks one
// interface tree per load, remembered as localStorage['photobooks.ui.tree.v1'];
// the new tree shows the kit's EmptyState stand-in on every surface.

const TREE_KEY = 'photobooks.ui.tree.v1'
const SCALE_KEY = 'photobooks.ui.scale.v1'
const TITLE = 'This screen is not rebuilt yet'
const TEXT = 'The new interface does not have it so far. The present one does.'
const LINK = 'Open the present interface'
const INK = 'rgb(18, 19, 17)'
const PAPER = 'rgb(243, 244, 242)'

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

async function openPolka(page: Page, path = '/?ui=polka'): Promise<void> {
  await page.goto(path)
  await expect(page.locator('html')).toHaveAttribute('data-ui', 'polka')
  // `welcome` is Start now (polka-start-first-run): the stand-in stays on the
  // editor surface, reached without a book.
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
  await expect(page.getByText(TITLE)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function expectOld(page: Page): Promise<void> {
  await expect(page.locator('html')).toHaveAttribute('data-ui', 'old')
  await expect(page.getByTestId('home-screen')).toBeVisible()
  await expect(page.locator('.po-root')).toHaveCount(0)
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

async function blockBox(page: Page) {
  const box = await page.locator('.pk-empty').boundingBox()
  if (!box) throw new Error('no stand-in block')
  return box
}

test('S1 the present tree by default, with no kit fonts', async ({ page }) => {
  const kitFonts: string[] = []
  page.on('request', (request) => {
    if (/schibsted|geist/i.test(request.url())) kitFonts.push(request.url())
  })

  await page.goto('/')

  await expectOld(page)
  expect(await rootVar(page, '--surface')).toBe('')
  await page.evaluate(() => document.fonts.ready)
  expect(kitFonts).toEqual([])
})

test('S2 the address switches and is remembered', async ({ page }) => {
  await page.goto('/?ui=polka')
  await expect(page.locator('main.po-root')).toBeVisible()
  expect(await stored(page, TREE_KEY)).toBe('polka')

  await page.goto('/')
  await expect(page.locator('main.po-root')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-ui', 'polka')

  await page.goto('/?ui=old')
  await expectOld(page)
  expect(await stored(page, TREE_KEY)).toBe('old')

  await page.goto('/')
  await expectOld(page)
})

test('S3 other values are ignored', async ({ page, browser }) => {
  await page.addInitScript((k) => {
    localStorage.setItem(k, 'polka')
  }, TREE_KEY)
  await page.goto('/?ui=nonsense')
  await expect(page.locator('main.po-root')).toBeVisible()
  expect(await stored(page, TREE_KEY)).toBe('polka')

  const clean = await browser.newPage()
  await clean.goto(`${new URL(page.url()).origin}/?ui=nonsense`)
  await expectOld(clean)
  expect(await stored(clean, TREE_KEY)).toBeNull()
  await clean.close()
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

  test('zooms the present tree only and stays saved', async ({
    page,
    browser,
  }) => {
    await page.addInitScript((k) => {
      localStorage.setItem(k, '150')
    }, SCALE_KEY)
    await page.goto('/?ui=old')
    await expectOld(page)
    expect(await rootZoom(page)).toBe('1.5')

    await openPolka(page)
    expect(await rootZoom(page)).toBe('1')
    await expect(page.locator('html')).not.toHaveAttribute('data-ui-scale')
    const held = await blockBox(page)
    await expect(page.getByText(TITLE)).toHaveCSS('font-size', '16px')
    expect(await stored(page, SCALE_KEY)).toBe('150')

    const plain = await browser.newPage({
      viewport: { width: 1920, height: 1080 },
    })
    await openPolka(plain, `${new URL(page.url()).origin}/?ui=polka`)
    expect(await blockBox(plain)).toEqual(held)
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

test('S8 the stand-in stands in the middle with the Spec values', async ({
  page,
}) => {
  await openPolka(page)

  const box = await blockBox(page)
  expect(Math.abs(box.x - (1440 - box.x - box.width))).toBeLessThanOrEqual(0.5)
  expect(Math.abs(box.y - (900 - box.y - box.height))).toBeLessThanOrEqual(0.5)
  expect(Math.abs(box.height - 77.45)).toBeLessThanOrEqual(0.5)

  const title = page.getByText(TITLE)
  await expect(title).toHaveCSS('font-size', '16px')
  await expect(title).toHaveCSS('font-weight', '600')
  await expect(title).toHaveCSS('letter-spacing', '-0.16px')
  await expect(title).toHaveCSS('color', INK)
  const text = page.getByText(TEXT)
  await expect(text).toHaveCSS('font-size', '13.5px')
  await expect(text).toHaveCSS('line-height', '19.575px')
  await expect(text).toHaveCSS('color', 'rgb(91, 95, 89)')
  const link = page.getByRole('link', { name: LINK })
  await expect(link).toHaveCSS('font-size', '12.5px')
  await expect(link).toHaveCSS('font-weight', '500')
  await expect(page.locator('main.po-root')).toHaveCSS(
    'background-color',
    PAPER,
  )
  await expect(link).not.toBeFocused()

  // Paint: the title is what the eye meets at its centre, on the paper ground.
  const hit = await title.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    const corner = document.elementFromPoint(2, 2)
    return {
      title: top === el,
      ground: corner ? getComputedStyle(corner).backgroundColor : '',
    }
  })
  expect(hit).toEqual({ title: true, ground: PAPER })

  await page.setViewportSize({ width: 390, height: 700 })
  const narrow = await blockBox(page)
  expect(Math.abs(narrow.x - 24)).toBeLessThanOrEqual(0.5)
  expect(
    Math.abs(narrow.y - (700 - narrow.y - narrow.height)),
  ).toBeLessThanOrEqual(0.5)
  const textBox = await text.boundingBox()
  expect(Math.round((textBox?.height ?? 0) / 19.575)).toBe(2)
})

test('S9 the link opens the present interface by keyboard', async ({
  page,
}) => {
  await openPolka(page, '/?ui=polka#here')

  await page.keyboard.press('Tab')
  const link = page.getByRole('link', { name: LINK })
  await expect(link).toBeFocused()
  await expect(link).toHaveCSS('outline-color', INK)
  await expect(link).toHaveCSS('outline-style', 'solid')
  await expect(link).toHaveCSS('outline-width', '2px')
  await expect(link).toHaveCSS('outline-offset', '2px')

  await page.keyboard.press('Enter')

  await expectOld(page)
  const url = new URL(page.url())
  expect(url.searchParams.get('ui')).toBe('old')
  expect(url.hash).toBe('#here')
  expect(await stored(page, TREE_KEY)).toBe('old')
})

test('S10 surfaces follow the session', async ({ page }) => {
  // The start sequence is the present tree's: `?testLibrary` adopts the
  // session into a book (editor), leaving it shows the library.
  await page.goto('/?ui=polka&testLibrary')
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

  await page.goto('/?ui=polka&fixture=painter')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
})
