import type { Page } from '@playwright/test'
import { UNSUPPORTED_SHARE_URL } from '../src/editor/browserSupport'
import { expect, test } from './fixtures/coverage'

// Designer rd-prod-w1 §7 (item polka-unsupported, P06): `?ui=polka` on a browser that cannot run Polka
// shows the kit's UnsupportedScreen as it is. Each case is held against its kit scenario
// (`/uikit/#/full/unsupported-browser?scenario=<name>&still=1`, C01–C07) in the same test: boxes
// relative to the Start root within 0.5 px, words, links. D8: one interface size.

const FIREFOX_UA =
  'Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0'
const PHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
/** Neither a Firefox nor a Safari string, no UA brands: a browser whose name is not known. */
const UNKNOWN_UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML)'

const WIDE = { width: 1440, height: 900 }
const PHONE_SIZE = { width: 390, height: 844 }
const MID = { width: 880, height: 900 }

test.use({ viewport: WIDE })

/** The folder dialog taken away (as `e2e/library-screens.spec.ts` does). */
async function noFolderDialog(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      value: undefined,
    })
  })
}

/** Not Chromium: no UA brands either, so the name comes from the UA string alone. */
async function notChromium(page: Page) {
  await noFolderDialog(page)
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgentData', {
      configurable: true,
      value: undefined,
    })
  })
}

const start = (page: Page) => page.getByRole('region', { name: 'Start' })

/** Fonts in and nothing moving: the arrival's animations done (the kit side is `still`). */
async function settle(page: Page) {
  await expect(start(page)).toBeVisible({ timeout: 15_000 })
  await page.evaluate(() => document.fonts.ready)
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            .filter((a) => a.playState === 'running' && a.effect !== null)
            .length,
      ),
    )
    .toBe(0)
}

async function openProduct(page: Page, reason: string) {
  await page.goto('/?ui=polka')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'unsupported',
  )
  await expect(start(page).locator('.pk-unsup')).toHaveAttribute(
    'data-reason',
    reason,
  )
  await settle(page)
}

async function openKit(page: Page, scenario: string) {
  await page.goto(
    `/uikit/#/full/unsupported-browser?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await settle(page)
}

/** The parts the screen is made of, the loose prints on the book too (M282: the first run's prints). */
const PARTS = [
  '.pk-startbar',
  'h1',
  '.pk-arrive-sub',
  'h2',
  '.pk-stp-text',
  '.pk-tips > li',
  '.pk-acts > .pk-btn',
  '.pk-also',
  '.pk-addr',
  '.pk-arrive-facts',
  '.pk-ebook',
  '.pk-print',
  'a',
]

interface Part {
  part: string
  x: number
  y: number
  w: number
  h: number
  text: string
  href: string | null
  target: string | null
  rel: string | null
}

/** Every part's box relative to the Start root, its words and, for a link, where it goes. */
function measure(
  page: Page,
): Promise<{ root: { w: number; h: number }; parts: Part[] }> {
  return start(page).evaluate((root, parts) => {
    const r = root.getBoundingClientRect()
    return {
      root: { w: r.width, h: r.height },
      parts: parts.flatMap((part) =>
        [...root.querySelectorAll<HTMLElement>(part)].map((el) => {
          const b = el.getBoundingClientRect()
          return {
            part,
            x: b.x - r.x,
            y: b.y - r.y,
            w: b.width,
            h: b.height,
            text: el.textContent.replace(/\s+/g, ' ').trim(),
            href: el.getAttribute('href'),
            target: el.getAttribute('target'),
            rel: el.getAttribute('rel'),
          }
        }),
      ),
    }
  }, PARTS)
}

/** The product's screen against the kit scenario in the same window. */
async function expectSameAsKit(
  page: Page,
  reason: string,
  scenario: string,
  prints?: (typeof M282)[keyof typeof M282],
) {
  await openProduct(page, reason)
  const product = await measure(page)
  if (prints) await expectPrints(page, product.parts, prints)
  await openKit(page, scenario)
  const kit = await measure(page)
  expect(product.root.w).toBeCloseTo(kit.root.w, 0)
  expect(product.root.h).toBeCloseTo(kit.root.h, 0)
  expect(
    product.parts.map((p) => [p.part, p.text, p.href, p.target, p.rel]),
  ).toEqual(kit.parts.map((p) => [p.part, p.text, p.href, p.target, p.rel]))
  for (const [i, p] of product.parts.entries()) {
    const k = kit.parts[i]
    if (!k) throw new Error(`no kit part ${String(i)}`)
    for (const key of ['x', 'y', 'w', 'h'] as const) {
      expect(
        Math.abs(p[key] - k[key]),
        `${p.part}#${String(i)} ${key}: ${String(p[key])} vs ${String(k[key])}`,
      ).toBeLessThanOrEqual(0.5)
    }
  }
  // no bar menu
  await expect(start(page).getByRole('button', { name: 'More' })).toHaveCount(0)
  return product
}

/** Round 94 M282 (Designer rd-prod-w1): the loose prints, and the first one's box, at 1440 × 900 and 390 wide. */
const M282 = {
  wide: { count: 3, first: { x: 73.62, y: 507.35, w: 206.38, h: 164.97 } },
  phone: { count: 1, first: { x: 33.66, y: 122.98, w: 110.16, h: 88.05 } },
} as const

/** The product's loose prints: as many drawn (a box, not `display: none`) as M282 says, the first in its
 *  box (0.5 px), and each one painted: `elementsFromPoint` at its centre hits the print, and nothing
 *  above it there paints a background (the copy column lies over the book, unpainted). */
async function expectPrints(
  page: Page,
  parts: Part[],
  want: (typeof M282)[keyof typeof M282],
) {
  const drawn = parts.filter(
    (p) => p.part === '.pk-print' && p.w > 0 && p.h > 0,
  )
  expect(drawn).toHaveLength(want.count)
  const [first] = drawn
  if (!first) throw new Error('no print')
  for (const key of ['x', 'y', 'w', 'h'] as const) {
    expect(
      Math.abs(first[key] - want.first[key]),
      `first print ${key}: ${String(first[key])} vs ${String(want.first[key])}`,
    ).toBeLessThanOrEqual(0.5)
  }
  const painted = await start(page)
    .locator('.pk-print')
    .evaluateAll((els) =>
      els
        .map((el) => el.getBoundingClientRect())
        .filter((b) => b.width > 0 && b.height > 0)
        .map((b, i) => {
          const hits = document.elementsFromPoint(
            b.x + b.width / 2,
            b.y + b.height / 2,
          )
          const at = hits.findIndex((h) => h.closest('.pk-print') !== null)
          const over = hits.slice(0, Math.max(at, 0)).filter((h) => {
            const cs = getComputedStyle(h)
            return (
              cs.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
              cs.backgroundImage !== 'none'
            )
          })
          return at >= 0 && over.length === 0
            ? true
            : `print ${String(i)} under ${over.map((h) => h.className).join(', ') || 'nothing hit'}`
        }),
    )
  expect(painted).toEqual(drawn.map(() => true))
}

/** The names focus visits from the top of the page, `n` Tabs. */
async function tabOrder(page: Page, n: number): Promise<string[]> {
  const names: string[] = []
  for (let i = 0; i < n; i++) {
    await page.keyboard.press('Tab')
    names.push(
      await page.evaluate(() =>
        // what a reader sees: Copy link holds its other word hidden, for the width
        ((document.activeElement as HTMLElement | null)?.innerText ?? '')
          .replace(/\s+/g, ' ')
          .trim(),
      ),
    )
  }
  return names
}

test.describe('another browser (Firefox)', () => {
  test.use({ userAgent: FIREFOX_UA })

  test('U1 other at 1440 × 900 equals C01 Another browser', async ({
    page,
  }) => {
    await notChromium(page)
    const product = await expectSameAsKit(
      page,
      'other',
      'Another browser',
      M282.wide,
    )
    expect(
      product.parts.find((p) => p.part === '.pk-arrive-sub')?.text,
    ).toContain('Firefox does not let a website do that.')
  })

  test('U2 other at 390 × 844 equals C06 Another browser, 390 wide', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE_SIZE)
    await notChromium(page)
    await expectSameAsKit(
      page,
      'other',
      'Another browser, 390 wide',
      M282.phone,
    )
  })

  test('U3 Copy link writes the address and reads Link copied for 1.8 s, its width kept', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await notChromium(page)
    await openProduct(page, 'other')
    const root = start(page)
    const copy = root.getByRole('button', { name: 'Copy link' })
    const before = await copy.boundingBox()
    await copy.click()
    const t0 = Date.now()
    const copied = root.getByRole('button', { name: 'Link copied' })
    await expect(copied).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      UNSUPPORTED_SHARE_URL,
    )
    expect(await copied.boundingBox()).toEqual(before)
    await expect(root.getByRole('button', { name: 'Copy link' })).toBeVisible({
      timeout: 4000,
    })
    const took = Date.now() - t0
    expect(took).toBeGreaterThanOrEqual(1700)
    expect(took).toBeLessThan(2600)
    expect(
      await root.getByRole('button', { name: 'Copy link' }).boundingBox(),
    ).toEqual(before)
  })

  test('U5 focus: the links in the text, then the buttons, as the kit', async ({
    page,
  }) => {
    await notChromium(page)
    const want = [
      'Edge',
      'Brave',
      'Arc',
      'Opera',
      'Vivaldi',
      'Get Chrome',
      'Copy link',
    ]
    await openProduct(page, 'other')
    expect(await tabOrder(page, want.length)).toEqual(want)
    await openKit(page, 'Another browser')
    expect(await tabOrder(page, want.length)).toEqual(want)
  })
})

test.describe('a browser not known', () => {
  test.use({ userAgent: UNKNOWN_UA })

  test('C04: the kit sentence for a browser not known', async ({ page }) => {
    await notChromium(page)
    const product = await expectSameAsKit(
      page,
      'other',
      'Browser not known',
      M282.wide,
    )
    expect(
      product.parts.find((p) => p.part === '.pk-arrive-sub')?.text,
    ).toContain('This browser does not let a website do that.')
  })
})

test.describe('folder access off (Chromium, no folder dialog)', () => {
  test('U1 no-api at 1440 × 900 equals C02 Folder access off', async ({
    page,
  }) => {
    await noFolderDialog(page)
    await expectSameAsKit(page, 'no-api', 'Folder access off', M282.wide)
  })

  test('M282 no-api at 390 × 844 draws one loose print, painted', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE_SIZE)
    await noFolderDialog(page)
    await openProduct(page, 'no-api')
    await expectPrints(page, (await measure(page)).parts, M282.phone)
  })

  test('U2 no-api at 880 × 900 equals C07 Folder access off, 880 wide', async ({
    page,
  }) => {
    await page.setViewportSize(MID)
    await noFolderDialog(page)
    await expectSameAsKit(page, 'no-api', 'Folder access off, 880 wide')
  })

  test('U4 Reload reloads the page; U5 the buttons in order', async ({
    page,
  }) => {
    await noFolderDialog(page)
    await openProduct(page, 'no-api')
    expect(await tabOrder(page, 2)).toEqual(['Reload', 'Get Chrome'])
    await page.evaluate(() => {
      ;(window as { reloadMark?: number }).reloadMark = 1
    })
    await start(page).getByRole('button', { name: 'Reload' }).click()
    await expect
      .poll(() =>
        page.evaluate(() => (window as { reloadMark?: number }).reloadMark),
      )
      .toBeUndefined()
    await expect(start(page).locator('.pk-unsup')).toHaveAttribute(
      'data-reason',
      'no-api',
    )
  })
})

test.describe('a phone', () => {
  test.use({ userAgent: PHONE_UA })

  test('U1 phone at 1440 × 900 equals C03 Phone', async ({ page }) => {
    await expectSameAsKit(page, 'phone', 'Phone', M282.wide)
  })

  test('U2 phone at 390 × 844 equals C05 Phone, 390 wide', async ({ page }) => {
    await page.setViewportSize(PHONE_SIZE)
    await expectSameAsKit(page, 'phone', 'Phone, 390 wide', M282.phone)
  })

  test('U5 focus goes to Copy link', async ({ page }) => {
    await openProduct(page, 'phone')
    expect(await tabOrder(page, 1)).toEqual(['Copy link'])
  })
})
