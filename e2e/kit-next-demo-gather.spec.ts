import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The gathering before Finish in the demo of the new kit (redesign stage rd-demo, item X12): Designer spec rd-demo
// 4.6 and 6 X12. With a paused clock: up to 24 papers in view fly as ghosts a step of min(34, 420 / n) ms apart, the
// papers under them hidden, an open Book3D closes into Finish's book, whose own cover shows at the end in the box
// Finish has without the gathering; Esc mid-way goes straight to the open sheet. Reduced motion, `still=1`, a window
// under 760 and a spread: the sheet's rise alone. No console error.

const NEXT = '/uikit/'

test.use({ viewport: { width: 1440, height: 900 } })

const demo = (page: Page) => page.locator('main[data-page="demo"] .pk-demo')
const part = (page: Page) => page.locator('.pk-demo-product > .pk-demo-part')
const finishButton = (page: Page) =>
  page
    .locator('.pk-demo-part header.pk-topbar')
    .getByRole('button', { name: /^Finish/ })
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
const ghosts = (page: Page) => page.locator('.pk-demo-ghost')
const layer = (page: Page) => page.locator('.pk-demo-gather')
const cover = (page: Page) => sheet(page).locator('.pk-finish-book-cover')

let errors: string[] = []

test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    errors.push(...(m.type() === 'error' ? [m.text()] : []))
  })
})

test.afterEach(async ({ page }) => {
  await page.waitForLoadState('networkidle')
  expect(errors).toEqual([])
})

/** `#/demo` at `place` (`still=1` when `still`), the clock paused once it stands when `paused`. */
async function open(
  page: Page,
  place: string,
  { still = false, paused = false } = {},
) {
  if (paused) await page.clock.install({ time: 0 })
  const q = [`scenario=${encodeURIComponent(place)}`, still ? 'still=1' : '']
    .filter(Boolean)
    .join('&')
  await page.goto(`${NEXT}#/demo?${q}`)
  await expect(demo(page)).toBeVisible()
  await expect(part(page)).toHaveCount(1)
  await expect(finishButton(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  if (paused) {
    const now = await page.evaluate(() => Date.now())
    await page.clock.pauseAt(now + 1000)
  }
}

/** The sheet's own animations (its rise and the scrim's fade) at their end. */
async function sheetAtRest(page: Page) {
  await expect(sheet(page)).toBeVisible()
  await page.evaluate(() =>
    Promise.all(
      [...document.querySelectorAll('.pk-finish-scrim, .pk-finish')]
        .flatMap((el) => el.getAnimations())
        .map((a) => a.finished),
    ),
  )
}

async function coverBox(page: Page) {
  const b = await cover(page).boundingBox()
  if (!b) throw new Error('no cover')
  return b
}

/** Each ghost's delay, in order. */
const delays = (page: Page) =>
  ghosts(page).evaluateAll((gs) =>
    gs.map((g) => Number(g.getAnimations()[0]?.effect?.getTiming().delay)),
  )

test.describe('rd-demo X12: the gathering', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('whole book: ≤ 24 ghosts a step of min(34, 420 / n) apart, the papers under them hidden, Finish`s book at the end', async ({
    page,
  }) => {
    // Finish's book box without the gathering (screen 13's sheet over the same book)
    await open(page, 'Whole book', { still: true })
    await finishButton(page).click()
    await sheetAtRest(page)
    const want = await coverBox(page)
    const wantPaint = await page.screenshot({
      clip: { x: want.x + 40, y: want.y + 40, width: 60, height: 40 },
    })

    await open(page, 'Whole book', { paused: true })
    await finishButton(page).click()
    const n = await ghosts(page).count()
    expect(n).toBeGreaterThan(0)
    expect(n).toBeLessThanOrEqual(24)
    const step = Math.min(34, 420 / n)
    const got = await delays(page)
    got.forEach((d, k) => {
      expect(d).toBeCloseTo(k * step, 3)
    })
    await expect(sheet(page)).toHaveCount(0)

    // mid-flight: a paper's place shows no paper (hidden, so not hit), and no ghost of it stays there
    const hit = await page.evaluate(() => {
      const papers = [
        ...document.querySelectorAll<HTMLElement>(
          '.pk-flatplan .pk-fp-cell .pk-fp-paper',
        ),
      ]
      const gone = papers.filter((p) => p.classList.contains('pk-demo-gone'))
      const p = gone[0]
      if (!p) throw new Error('no paper hidden')
      const r = p.getBoundingClientRect()
      const css = document.head.appendChild(document.createElement('style'))
      css.textContent = '* { pointer-events: auto !important }'
      const stack = document.elementsFromPoint(
        r.left + r.width / 2,
        r.top + r.height / 2,
      )
      css.remove()
      return {
        gone: gone.length,
        visibility: getComputedStyle(p).visibility,
        paperHit: stack.some((e) => p.contains(e)),
        cellHit: stack.some((e) => e.closest('.pk-fp-cell') !== null),
      }
    })
    expect(hit.gone).toBe(n)
    expect(hit.visibility).toBe('hidden')
    expect(hit.paperHit).toBe(false)
    expect(hit.cellHit).toBe(true)

    // the book fades in 200 ms before the last lands, 360 ms later the ghosts go and the sheet rises
    const landed = (n - 1) * step + 420
    await page.clock.runFor(Math.ceil(landed - 200 + 360) + 1)
    await expect(sheet(page)).toBeVisible()
    await expect(ghosts(page)).toHaveCount(0)
    await expect(page.locator('.pk-demo-gather .ps-b3d')).toHaveCount(1)
    // Finish's own cover waits under the closing book
    await expect(cover(page)).toHaveCSS('visibility', 'hidden')

    // the book comes to rest in Finish's book: its own cover takes over, the Book3D is gone
    await page.clock.runFor(1500)
    await expect(layer(page)).toHaveCount(0)
    await expect(cover(page)).toHaveCSS('visibility', 'visible')
    await expect(page.locator('.pk-fp-paper.pk-demo-gone')).toHaveCount(0)
    await sheetAtRest(page)
    expect(await coverBox(page)).toEqual(want)
    const top = await page.evaluate(() => {
      const r = document
        .querySelector('.pk-finish-book-cover')
        ?.getBoundingClientRect()
      if (!r) return null
      const el = document.elementFromPoint(
        r.left + r.width / 2,
        r.top + r.height / 2,
      )
      return el?.closest('.pk-finish-book-cover') !== null
    })
    expect(top).toBe(true)
    const paint = await page.screenshot({
      clip: { x: want.x + 40, y: want.y + 40, width: 60, height: 40 },
    })
    expect(paint.equals(wantPaint)).toBe(true)
    await expect(demo(page)).toHaveAttribute('data-place', 'Finish')
  })

  test('Esc mid-way: straight to the open sheet, nothing of the gathering left', async ({
    page,
  }) => {
    await open(page, 'Whole book', { paused: true })
    await finishButton(page).click()
    await expect(ghosts(page).first()).toBeAttached()
    await page.clock.runFor(200)
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toBeVisible()
    await expect(ghosts(page)).toHaveCount(0)
    await expect(layer(page)).toHaveCount(0)
    await expect(page.locator('.pk-fp-paper.pk-demo-gone')).toHaveCount(0)
    await expect(cover(page)).toHaveCSS('visibility', 'visible')
    await page.clock.runFor(2000)
    await expect(sheet(page)).toBeVisible()
    await expect(demo(page)).toHaveAttribute('data-place', 'Finish')
  })

  test('a press mid-way: straight to the open sheet, which stays open', async ({
    page,
  }) => {
    await open(page, 'Whole book', { paused: true })
    await finishButton(page).click()
    await expect(ghosts(page).first()).toBeAttached()
    await page.clock.runFor(200)
    await page.mouse.click(40, 600)
    await expect(sheet(page)).toBeVisible()
    await expect(layer(page)).toHaveCount(0)
    await page.clock.runFor(2000)
    await expect(sheet(page)).toBeVisible()
  })

  const alone: [string, (page: Page) => Promise<void>][] = [
    ['from a spread', (page) => open(page, 'Spread', { paused: true })],
    [
      'with still=1',
      (page) => open(page, 'Whole book', { still: true, paused: true }),
    ],
    [
      'under reduced motion',
      async (page) => {
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await open(page, 'Whole book', { paused: true })
      },
    ],
    [
      'in a window under 760',
      async (page) => {
        await page.setViewportSize({ width: 720, height: 900 })
        await open(page, 'Whole book', { paused: true })
      },
    ],
  ]
  for (const [name, start] of alone) {
    test(`${name}: no ghosts, the sheet's rise alone`, async ({ page }) => {
      await start(page)
      await finishButton(page).click()
      await expect(sheet(page)).toBeVisible()
      await expect(ghosts(page)).toHaveCount(0)
      await expect(layer(page)).toHaveCount(0)
      await expect(demo(page)).toHaveAttribute('data-place', 'Finish')
    })
  }
})
