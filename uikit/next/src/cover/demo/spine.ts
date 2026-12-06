import type { Shop } from "./shops"

/* The spine's width by the print shop's rule (Designer spec rd-cover 4.0; today's product
   `src/core/print/coverGeometry.ts` `spineWidthMm`, numbers copied): the page count held inside the shop's range,
   one decimal. Generic 8 + 0.2: 26 pages 13.2 mm, 120 pages 32 mm. */

/** The pages the shop prints for a book of `pages`: held inside its range. */
export const printedPages = (shop: Shop, pages: number) =>
  Math.min(shop.pages.most, Math.max(shop.pages.least, pages))

/** The spine's width in mm, to one decimal. */
export function spineMm(shop: Shop, pages: number): number {
  const printed = printedPages(shop, pages)
  const rule = shop.spine
  if (rule.kind === "rule") return Math.round((rule.base + rule.perPage * printed) * 10) / 10
  const row = rule.rows.find((r) => r.upTo >= printed) ?? rule.rows.at(-1)
  return row ? row.mm : 0
}

/** The note under the spine: `Spine 13.2 mm for 26 pages` (one decimal, no trailing zero). */
export const spineNote = (shop: Shop, pages: number) =>
  `Spine ${String(spineMm(shop, pages))} mm for ${String(pages)} pages`
