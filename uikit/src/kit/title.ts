import type { Route } from "./router"
import { findFeature, findScreen } from "../pages"

export const KIT_TITLE = "Polka UI kit"
const of = (page: string) => `${page}, ${KIT_TITLE}`

/** Tab title: "Polka UI kit"; "<page>, Polka UI kit" for a page (no middot: the Owner's rule). */
export function titleFor(r: Route): string {
  switch (r.name) {
    case "index":
      return KIT_TITLE
    case "components":
      return of("Components")
    case "credits":
      return of("Credits")
    case "archive":
      return of("Archive")
    case "demo":
      return of("Demo")
    case "feature": {
      const f = findFeature(r.slug)
      return of(f ? f.name : "No page")
    }
    case "screen": {
      const s = findScreen(r.id)
      return of(s ? s.title : "No page")
    }
    case "full": {
      if (r.id === "demo") return of("Demo")
      // a feature first: its demo is the one with scenarios (FullPage resolves the same way)
      const name = findFeature(r.id)?.name ?? findScreen(r.id)?.title
      return of(name ?? "No page")
    }
    case "unknown":
      return of("No page")
  }
}
