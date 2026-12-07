import type { Page } from '@playwright/test'
import { expect } from './coverage'

// The product's window on `#/demo` of the new kit (Designer spec rd-demo 4.3): the strip, 36 tall, over a box that
// is the product's whole window. Its equality rule: every place under the strip at W × H equals the same screen in
// the demo's Full view (`#/full/demo`, the product alone, same session) at W × (H − 36), key rects ±0.5. Shared by
// rd-demo-window (X4) and the widths sweep (X13).

export const NEXT = '/uikit/next/'
export const STRIP_H = 36
const TOLERANCE = 0.5

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}
export interface Size {
  width: number
  height: number
}

/** Where a screen is measured: under the strip, or alone in its Full view. */
export type Where = 'demo' | 'full'

export interface SameScreen {
  /** A place of the strip's select (`places.ts` `PLACES`). */
  place: string
  /** The browser's window on `#/demo`; the Full view is measured at width × (height − 36). */
  size: Size
  /** Key rects by name: CSS selectors, each measured on its first match. */
  keys: Readonly<Record<string, string>>
  /** Opens what is measured (an overlay, a carried photo) by the product's own controls; its geometry comes
   *  from locators, so it works under the strip and alone. */
  act?: (page: Page, where: Where) => Promise<void>
  /** Lets go of what `act` holds (a pointer still down) once it is measured. */
  after?: (page: Page) => Promise<void>
}

/** `#/demo` at a place, still (no cross-fade). */
export async function openDemo(page: Page, place: string): Promise<void> {
  await page.goto(`${NEXT}#/demo?scenario=${encodeURIComponent(place)}&still=1`)
  await expect(page.locator('.pk-demo')).toHaveAttribute('data-place', place)
  await expect(page.locator('.pk-demo-product > .pk-demo-part')).toHaveCount(1)
  await page.evaluate(() => document.fonts.ready)
}

/** The demo's Full view of a place: the place is taken on `#/demo` first (the session lives in the page). */
export async function openFull(page: Page, place: string): Promise<void> {
  await openDemo(page, place)
  await page.goto(`${NEXT}#/full/demo`)
  await expect(
    page.locator('.pk-full > .pk-demo-product > .pk-demo-part'),
  ).toHaveCount(1)
  await expect(page.locator('.pk-demo-strip')).toHaveCount(0)
}

/** Each key's client rect (first match), or null when it is not there. */
export async function rectsOf(
  page: Page,
  keys: Readonly<Record<string, string>>,
): Promise<Record<string, Rect | null>> {
  return page.evaluate((k) => {
    const out: Record<
      string,
      { x: number; y: number; width: number; height: number } | null
    > = {}
    for (const [name, sel] of Object.entries(k)) {
      const r = document.querySelector(sel)?.getBoundingClientRect()
      out[name] = r
        ? { x: r.x, y: r.y, width: r.width, height: r.height }
        : null
    }
    return out
  }, keys)
}

/** What `elementFromPoint` hits along the strip's middle line (y = 18), every 24 px: each hit's closest
 *  `.pk-demo-strip`, or what it hit when that is not the strip. */
export async function hitsAlongStrip(page: Page): Promise<string[]> {
  return page.evaluate((mid) => {
    const out: string[] = []
    for (let x = 1; x < innerWidth; x += 24) {
      const el = document.elementFromPoint(x, mid)
      const strip = document.querySelector('.pk-demo-strip')
      // the strip, or (while a modal overlay makes the page around it inert) the page that holds it
      const ok =
        !!el &&
        !!strip &&
        (strip.contains(el) || el.contains(strip)) &&
        !el.closest('[data-pk-win]')
      if (!ok)
        out.push(`${String(x)}: ${el ? el.outerHTML.slice(0, 80) : 'nothing'}`)
    }
    return out
  }, STRIP_H / 2)
}

/** The equality rule: the place's key rects under the strip, 36 lower, equal the Full view's, ±0.5; along the
 *  strip's line only the strip is hit while the screen stands open. */
export async function expectSameAsFull(
  page: Page,
  s: SameScreen,
): Promise<void> {
  const { width, height } = s.size
  await page.setViewportSize({ width, height })
  await openDemo(page, s.place)
  const clip = { x: 0, y: 0, width, height: STRIP_H }
  const before = await page.screenshot({ clip, animations: 'disabled' })
  await s.act?.(page, 'demo')
  const inDemo = await rectsOf(page, s.keys)
  // paint: nothing the place opened is drawn over the strip
  const after = await page.screenshot({ clip, animations: 'disabled' })
  expect(
    after.equals(before),
    `${s.place}: the strip's pixels are the same with it open`,
  ).toBe(true)
  expect(
    await hitsAlongStrip(page),
    `${s.place}: the strip is hit along y 18`,
  ).toEqual([])
  await s.after?.(page)

  await page.setViewportSize({ width, height: height - STRIP_H })
  await openFull(page, s.place)
  await s.act?.(page, 'full')
  const alone = await rectsOf(page, s.keys)
  await s.after?.(page)

  for (const name of Object.keys(s.keys)) {
    const a = inDemo[name]
    const b = alone[name]
    expect(a, `${s.place} ${name} under the strip`).not.toBeNull()
    expect(b, `${s.place} ${name} in the Full view`).not.toBeNull()
    if (!a || !b) continue
    const got = [a.x, a.y - STRIP_H, a.width, a.height]
    const want = [b.x, b.y, b.width, b.height]
    got.forEach((v, i) => {
      expect(
        Math.abs(v - (want[i] ?? NaN)),
        `${s.place} ${name} [x, y − 36, w, h] ${JSON.stringify(got)} vs ${JSON.stringify(want)} at ${String(width)} × ${String(height)}`,
      ).toBeLessThanOrEqual(TOLERANCE)
    })
  }
}
