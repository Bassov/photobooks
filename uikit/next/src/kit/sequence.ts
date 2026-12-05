import { LISTED, SCREENS, type KitFeature, type KitScreen } from "../pages"
import { href, type Route } from "./router"

/* The pager's order (spec 6.6): feature pages in program order, screen pages in program order.
   Hidden screens and features are not counted and not in the pager (spec 6.7); not-built pages are. */

export const PAGED_FEATURES: readonly KitFeature[] = LISTED.flatMap((s) => s.features.filter((f) => !f.hidden))

/** The screen a feature stands on (hidden ones too). */
export const screenOf = (f: KitFeature): KitScreen | undefined => SCREENS.find((s) => s.features.includes(f))

export type Paging = { index: number; count: number; prev?: string; next?: string }

function at<T>(list: readonly T[], item: T | undefined, to: (t: T) => string): Paging | null {
  const i = item === undefined ? -1 : list.indexOf(item)
  if (i < 0) return null
  return {
    index: i + 1,
    count: list.length,
    prev: i > 0 ? to(list[i - 1]) : undefined,
    next: i < list.length - 1 ? to(list[i + 1]) : undefined,
  }
}

/** Where the page stands among its kind; null on any other page or a hidden one. */
export function pagingOf(r: Route): Paging | null {
  if (r.name === "feature")
    return at(
      PAGED_FEATURES,
      PAGED_FEATURES.find((f) => f.slug === r.slug),
      (f) => href.feature(f.slug),
    )
  if (r.name === "screen")
    return at(
      LISTED,
      LISTED.find((s) => s.id === r.id),
      (s) => href.screen(s.id),
    )
  return null
}
