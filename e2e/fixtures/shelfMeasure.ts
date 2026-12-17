import type { Page } from '@playwright/test'
import { expect } from './coverage'
import { restingAll, type Box } from './restingBoxes'

// The shelf (`.pk-site`) read for a kit comparison: the parts' rects in the site root's px, their computed type and
// the books at rest; `near` / `nearAll` hold two reads within 0.5 px (rd-prod-w8 M1).

// arrival: each book lowered from a timer on Book3D's rAF spring, unseen by getAnimations() (kit-next-shelf-row)
const ARRIVED = { frames: 12, quietMs: 600, capMs: 8000 }

export interface ShelfRead {
  root: Box
  parts: Record<string, Box>
  type: Record<string, string>
  books: Box[]
  count: string
}

/** `parts` (each must be there) in the root's px, the computed type of `typed`, the books at rest, the count. */
export async function shelfRead(
  page: Page,
  parts: readonly string[],
  typed: readonly string[],
): Promise<ShelfRead> {
  const site = page.locator('.pk-site').first()
  await expect(site.locator('.ps-app')).toHaveClass(/\bis-ready\b/)
  await page.evaluate(() => document.fonts.ready)
  const [rested = []] = await restingAll([site.locator('.ps-b3d')], ARRIVED)
  const read = await site.evaluate(
    (root, [parts, typed]) => {
      const r = root.getBoundingClientRect()
      const one = (sel: string) => {
        const el = root.querySelector(sel)
        if (!el) throw new Error(`no ${sel}`)
        return el
      }
      const at = (sel: string) => {
        const b = one(sel).getBoundingClientRect()
        return { x: b.x - r.x, y: b.y - r.y, width: b.width, height: b.height }
      }
      const type = (sel: string) => {
        const s = getComputedStyle(one(sel))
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
        parts: Object.fromEntries(parts.map((s) => [s, at(s)])),
        type: Object.fromEntries(typed.map((s) => [s, type(s)])),
        count: one('.ps-count').textContent,
      }
    },
    [parts, typed] as const,
  )
  const books = rested.map((b) => ({
    ...b,
    x: b.x - read.root.x,
    y: b.y - read.root.y,
  }))
  return { ...read, books }
}

/** `got` within 0.5 px of `want` on each of `keys`. */
export function near(
  got: Box,
  want: Box,
  what: string,
  keys: readonly (keyof Box)[] = ['x', 'y', 'width', 'height'],
) {
  for (const k of keys)
    expect(
      Math.abs(got[k] - want[k]),
      `${what} ${k}: ${String(got[k])} vs ${String(want[k])}`,
    ).toBeLessThanOrEqual(0.5)
}

/** `near` pairwise, by `what`'s names. */
export function nearAll(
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
