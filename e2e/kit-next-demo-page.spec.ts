import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The product's window under the demo's strip on `#/demo` of the new kit (redesign stage rd-demo, item X3):
// Designer spec rd-demo 4.2 (the address, Back, reload, the title, Full view), 4.4 (the cross-fade) and 6 X3; the
// index's `Open the demo` live. Each place mounts its stage's demo with no page error.

const NEXT = '/uikit/'

test.use({ viewport: { width: 1440, height: 900 } })

const SCREEN_OF = {
  'First run': 'start',
  Books: 'start',
  'Whole book': 'book',
  Spread: 'book',
  Design: 'book',
  Masters: 'book',
  Cover: 'book',
  Finish: 'book',
  Settings: 'settings',
  'Published site': 'site',
  'Unsupported browser': 'unsupported',
} as const

type Place = keyof typeof SCREEN_OF

const demo = (page: Page) => page.locator('main[data-page="demo"] .pk-demo')
const parts = (page: Page) => page.locator('.pk-demo-product > .pk-demo-part')
const strip = (page: Page) =>
  page.locator('header.pk-demo-strip[aria-label="Demo"]')

async function open(page: Page, query = '') {
  await page.goto(`${NEXT}#/demo${query}`)
  await expect(demo(page)).toBeVisible()
}

const at = (place: Place) => `?scenario=${encodeURIComponent(place)}`

async function pick(page: Page, name: Place) {
  await strip(page).getByRole('button', { name: /Place/ }).click()
  await page.getByRole('option', { name }).click()
  await expect(demo(page)).toHaveAttribute('data-place', name)
}

/** Records the window's part count at each change, with the time, from now on. */
async function watchParts(page: Page) {
  await page.evaluate(() => {
    const product = document.querySelector('.pk-demo-product')
    if (!product) throw new Error('no product window')
    const log: [number, number][] = []
    ;(window as unknown as { partsLog: typeof log }).partsLog = log
    new MutationObserver(() => {
      log.push([performance.now(), product.children.length])
    }).observe(product, { childList: true })
  })
}

const partsLog = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { partsLog: [number, number][] }).partsLog,
  )

test.describe('kit-next demo page', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('#/demo opens on the first run, the product under the strip', async ({
    page,
  }) => {
    await open(page)
    await expect(demo(page)).toHaveAttribute('data-place', 'First run')
    await expect(demo(page)).toHaveAttribute('data-screen', 'start')
    await expect(parts(page)).toHaveCount(1)
    await expect(parts(page)).toHaveAttribute('data-screen', 'start')
    // what the window paints is the product's: the point in its middle lands in the part
    const hit = await page.evaluate(
      () =>
        document.elementFromPoint(720, 36 + 864 / 2)?.closest('.pk-demo-part')
          ?.className ?? null,
    )
    expect(hit).toBe('pk-demo-part')
  })

  for (const [place, screen] of Object.entries(SCREEN_OF) as [
    Place,
    string,
  ][]) {
    test(`?scenario=${place}: the place mounts with no page error, the address reads #/demo`, async ({
      page,
    }) => {
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        errors.push(...(m.type() === 'error' ? [m.text()] : []))
      })
      await open(page, `${at(place)}&still=1`)
      await expect(demo(page)).toHaveAttribute('data-place', place)
      await expect(demo(page)).toHaveAttribute('data-screen', screen)
      await expect(page).toHaveURL(/#\/demo\?still=1$/)
      await expect(parts(page)).toHaveCount(1)
      await expect(parts(page)).toHaveAttribute('data-screen', screen)
      await expect
        .poll(() =>
          parts(page).evaluate((el) => el.querySelectorAll('*').length),
        )
        .toBeGreaterThan(3)
      await page.waitForLoadState('networkidle')
      expect(errors).toEqual([])
      // no page-level scroll: the place stays inside the window
      const extent = await page.evaluate(() => {
        const d = document.documentElement
        return {
          w: d.scrollWidth - innerWidth,
          h: d.scrollHeight - innerHeight,
        }
      })
      expect(extent).toEqual({ w: 0, h: 0 })
    })
  }

  test('?scenario= is taken once: the address reads #/demo', async ({
    page,
  }) => {
    await open(page, at('Cover'))
    await expect(demo(page)).toHaveAttribute('data-place', 'Cover')
    await expect(page).toHaveURL(/#\/demo$/)
  })

  test('a kit page and Back: the demo stands where it was left', async ({
    page,
  }) => {
    await open(page, at('Cover'))
    await expect(demo(page)).toHaveAttribute('data-place', 'Cover')
    await strip(page).getByRole('link', { name: 'Its page in the kit' }).click()
    await expect(page).toHaveURL(/#\/screen\/cover$/)
    await expect(page.locator('main[data-page="screen"]')).toBeVisible()
    await page.goBack()
    await expect(page).toHaveURL(/#\/demo$/)
    await expect(demo(page)).toHaveAttribute('data-place', 'Cover')
    await expect(parts(page)).toHaveAttribute('data-screen', 'book')
  })

  test('reload: the first run', async ({ page }) => {
    await open(page, at('Settings'))
    await expect(demo(page)).toHaveAttribute('data-place', 'Settings')
    await page.reload()
    await expect(demo(page)).toHaveAttribute('data-place', 'First run')
    await expect(demo(page)).toHaveAttribute('data-screen', 'start')
  })

  test('the tab title: Demo, Polka UI kit', async ({ page }) => {
    await open(page, at('Books'))
    await expect(page).toHaveTitle('Demo, Polka UI kit')
  })

  test('Full view: #/full/demo, no strip, the same place', async ({ page }) => {
    await open(page, at('Settings'))
    await strip(page).getByRole('button', { name: 'Full view' }).click()
    await expect(page).toHaveURL(/#\/full\/demo$/)
    await expect(page.locator('main[data-page="full"] .pk-full')).toBeVisible()
    await expect(page.locator('.pk-demo-strip')).toHaveCount(0)
    await expect(parts(page)).toHaveCount(1)
    await expect(parts(page)).toHaveAttribute('data-screen', 'settings')
    await expect(page).toHaveTitle('Demo, Polka UI kit')
    const full = await page.locator('.pk-full').boundingBox()
    expect(full).toMatchObject({ x: 0, y: 0, width: 1440, height: 900 })
  })

  test('the index: Open the demo is live and leads to #/demo', async ({
    page,
  }) => {
    await page.goto(`${NEXT}#/`)
    const button = page.getByRole('button', { name: 'Open the demo' })
    await expect(button).toBeEnabled()
    await button.click()
    await expect(page).toHaveURL(/#\/demo$/)
    await expect(demo(page)).toHaveAttribute('data-place', 'First run')
  })

  test('cross-fade: two parts for --t-move (240 ms), then one', async ({
    page,
  }) => {
    await open(page)
    await watchParts(page)
    await pick(page, 'Settings')
    await expect(parts(page)).toHaveCount(1)
    const log = await partsLog(page)
    const two = log.find(([, n]) => n === 2)
    const one = log.find(([t, n]) => n === 1 && two !== undefined && t > two[0])
    expect(two, JSON.stringify(log)).toBeDefined()
    expect(one, JSON.stringify(log)).toBeDefined()
    const stood = (one?.[0] ?? 0) - (two?.[0] ?? 0)
    // a 240 ms timer; the observer stamps the insert a few ms after the timer starts, the removal late by a few
    // frames under load
    expect(stood).toBeGreaterThanOrEqual(200)
    expect(stood).toBeLessThan(600)
    await expect(parts(page)).toHaveAttribute('data-screen', 'settings')
  })

  test('cross-fade: the old part is inert and fades out while the new one fades in', async ({
    page,
  }) => {
    await open(page)
    await page.clock.install()
    await pick(page, 'Settings')
    // the timer is held: both parts stand
    await expect(parts(page)).toHaveCount(2)
    const old = parts(page).first()
    await expect(old).toHaveAttribute('data-leaving', '')
    await expect(old).toHaveAttribute('inert', '')
    expect(await old.evaluate((el) => getComputedStyle(el).animationName)).toBe(
      'pk-demo-part-out',
    )
    const next = parts(page).last()
    await expect(next).toHaveAttribute('data-screen', 'settings')
    expect(
      await next.evaluate((el) => getComputedStyle(el).animationName),
    ).toBe('pk-demo-part-in')
    expect(
      await next.evaluate((el) => getComputedStyle(el).animationDuration),
    ).toBe('0.24s')
    await page.clock.runFor(240)
    await expect(parts(page)).toHaveCount(1)
  })

  test('reduced motion: a cut, one part', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(page)
    await watchParts(page)
    await pick(page, 'Settings')
    await expect(parts(page)).toHaveCount(1)
    await expect(parts(page)).toHaveAttribute('data-screen', 'settings')
    const log = await partsLog(page)
    expect(
      log.every(([, n]) => n <= 1),
      JSON.stringify(log),
    ).toBe(true)
  })
})
