import type { Page } from '@playwright/test'
import {
  expectSameAsFull,
  hitsAlongStrip,
  openDemo,
  openFull,
  type Rect,
  type Size,
  STRIP_H,
} from './fixtures/demoWindow'
import { expect, test } from './fixtures/coverage'

// The widths sweep of `#/demo` in the new kit (redesign stage rd-demo, item X13): Designer spec `rd-demo` 4.3 and 6.
// At 1440 × 900, 1024 × 768, 880 × 900 and 390 × 844, every place of the strip's select stands under the strip as
// it does alone in the demo's Full view at W × (H − 36), 36 lower, ±0.5 px (its landmarks: headings, bars, lists,
// regions, the first and last control); the page never scrolls sideways; along the strip's line (y 18) only the strip
// is hit, at rest and with each overlay of the product open (a modal question, the frame menu, a toast, the tray).

const SIZES: readonly Size[] = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 880, height: 900 },
  { width: 390, height: 844 },
]

const PLACES = [
  'First run',
  'Books',
  'Whole book',
  'Spread',
  'Design',
  'Masters',
  'Cover',
  'Finish',
  'Settings',
  'Published site',
  'Unsupported browser',
] as const

const TOLERANCE = 0.5

let errors: string[] = []

test.use({ reducedMotion: 'reduce' })

test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    errors.push(...(m.type() === 'error' ? [m.text()] : []))
  })
})

test.afterEach(() => {
  expect(errors).toEqual([])
})

/** The screen's landmarks inside the product's part: the first and the last drawn match of each kind. */
async function landmarks(page: Page): Promise<Record<string, Rect>> {
  return page.evaluate(() => {
    const KINDS = [
      'h1',
      'h2',
      'header',
      'nav',
      'main',
      'aside',
      'footer',
      '[role="toolbar"]',
      '[role="region"]',
      '[role="list"]',
      '[role="grid"]',
      'button',
      'input',
      'img',
      'canvas',
    ]
    const part = document.querySelector('.pk-demo-product > .pk-demo-part')
    const out: Record<
      string,
      { x: number; y: number; width: number; height: number }
    > = {}
    if (!part) return out
    for (const kind of KINDS) {
      const drawn = [...part.querySelectorAll(kind)]
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width > 0 && r.height > 0)
      const ends = { first: drawn[0], last: drawn[drawn.length - 1] }
      for (const [end, r] of Object.entries(ends)) {
        if (r)
          out[`${kind} ${end}`] = {
            x: r.x,
            y: r.y,
            width: r.width,
            height: r.height,
          }
      }
    }
    const r = part.getBoundingClientRect()
    out.part = { x: r.x, y: r.y, width: r.width, height: r.height }
    return out
  })
}

/** The landmarks once the screen has settled (the site's modules load lazily): two reads 150 ms apart agree and
 *  more than the part itself is drawn. */
async function settled(page: Page): Promise<Record<string, Rect>> {
  let last = ''
  let now: Record<string, Rect> = {}
  await expect
    .poll(
      async () => {
        now = await landmarks(page)
        const same = JSON.stringify(now) === last
        last = JSON.stringify(now)
        return same && Object.keys(now).length > 1
      },
      { intervals: [150], timeout: 10_000 },
    )
    .toBe(true)
  return now
}

/** The landmarks under the strip (36 lower) that stand more than 0.5 px from their Full view's. */
function apart(
  inDemo: Record<string, Rect>,
  alone: Record<string, Rect>,
): string[] {
  return Object.entries(inDemo).flatMap(([name, a]) => {
    const b = alone[name]
    if (!b) return []
    const got = [a.x, a.y - STRIP_H, a.width, a.height]
    const want = [b.x, b.y, b.width, b.height]
    const far = got.some((v, i) => Math.abs(v - (want[i] ?? NaN)) > TOLERANCE)
    return far
      ? [`${name}: ${JSON.stringify(got)} vs ${JSON.stringify(want)}`]
      : []
  })
}

/** How far the page scrolls sideways: the root's scroll width over its client width. */
const sideways = (page: Page) =>
  page.evaluate(() => {
    const root = document.scrollingElement ?? document.documentElement
    return root.scrollWidth - root.clientWidth
  })

const tray = (page: Page) => page.getByRole('region', { name: 'Photos' })

/** A point of pages 7–8 in mm of the 560 × 210 spread: the middle of kit.js `F.hero`. */
const HERO = { x: 179.5, y: 60.25 }

/** The tray's second tile lifted by the pointer and held over a point of the paper. */
async function carry(page: Page, mm: { x: number; y: number }) {
  const t = await tray(page).getByRole('row').nth(1).boundingBox()
  const p = await page.locator('.pk-ontable-paper').boundingBox()
  expect(t && p).toBeTruthy()
  const from = {
    x: (t?.x ?? 0) + (t?.width ?? 0) / 2,
    y: (t?.y ?? 0) + (t?.height ?? 0) / 2,
  }
  const k = (p?.width ?? 0) / 560
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x, from.y - 12, { steps: 2 })
  await page.mouse.move(
    Math.round((p?.x ?? 0) + mm.x * k),
    Math.round((p?.y ?? 0) + mm.y * k),
    { steps: 6 },
  )
  await expect(page.locator('.pk-carried')).toBeVisible()
}

/** Books: the first tile's `…` › `Remove…`, a modal question. */
async function askRemove(page: Page) {
  await page
    .getByRole('list', { name: 'Your books' })
    .getByRole('listitem')
    .first()
    .getByRole('button', { name: 'More' })
    .click()
  await page.getByRole('menuitem', { name: 'Remove…' }).click()
  await expect(page.getByRole('alertdialog')).toBeVisible()
}

/** The frame menu by a right click on the spread's first frame. */
async function frameMenu(page: Page) {
  const f = await page.locator('[data-frame]').first().boundingBox()
  expect(f).toBeTruthy()
  await page.mouse.click(
    Math.round((f?.x ?? 0) + (f?.width ?? 0) / 2),
    Math.round((f?.y ?? 0) + 10),
    { button: 'right' },
  )
  await expect(page.getByRole('menu', { name: 'Frame' })).toBeVisible()
}

/** Two photos dropped on the hero: the toast counts them. */
async function toast(page: Page) {
  const rows = tray(page).getByRole('row')
  await rows.nth(0).click()
  await rows.nth(1).click({ modifiers: ['ControlOrMeta'] })
  await carry(page, HERO)
  await page.mouse.up()
  await expect(page.locator('.pk-toast')).toBeVisible()
}

for (const size of SIZES) {
  const at = `${String(size.width)} × ${String(size.height)}`

  test.describe(`at ${at}`, () => {
    for (const place of PLACES) {
      test(`${place} under the strip equals its Full view`, async ({
        page,
      }) => {
        await page.setViewportSize(size)
        await openDemo(page, place)
        const inDemo = await settled(page)
        expect(await sideways(page), `${place}: no sideways scroll`).toBe(0)
        expect(
          await hitsAlongStrip(page),
          `${place}: the strip is hit along y 18`,
        ).toEqual([])

        await page.setViewportSize({
          width: size.width,
          height: size.height - STRIP_H,
        })
        await openFull(page, place)
        const alone = await settled(page)

        expect(
          Object.keys(inDemo).sort(),
          `${place}: the same landmarks`,
        ).toEqual(Object.keys(alone).sort())
        expect(
          apart(inDemo, alone),
          `${place} at ${at}: [x, y − 36, w, h] vs Full`,
        ).toEqual([])
      })
    }

    test('the tray on a spread', async ({ page }) => {
      await expectSameAsFull(page, {
        place: 'Spread',
        size,
        keys: {
          tray: '.pk-frame-tray',
          tiles: '.pk-tray',
          handle: '.pk-tray-handle',
        },
      })
      expect(await sideways(page)).toBe(0)
    })

    test('a modal question', async ({ page }) => {
      await expectSameAsFull(page, {
        place: 'Books',
        size,
        keys: { scrim: '.pk-scrim', modal: '.pk-modal' },
        act: askRemove,
      })
      expect(await sideways(page)).toBe(0)
    })

    test('the frame menu in Design', async ({ page }) => {
      await expectSameAsFull(page, {
        place: 'Design',
        size,
        keys: { menu: '.pk-menu-pop' },
        act: frameMenu,
      })
      expect(await sideways(page)).toBe(0)
    })

    test('a toast', async ({ page }) => {
      await expectSameAsFull(page, {
        place: 'Spread',
        size,
        keys: { toast: '.pk-toast' },
        act: toast,
      })
      expect(await sideways(page)).toBe(0)
    })
  })
}
