import { lazy, Suspense } from "react"
import type { SiteProps } from "./SiteMount"

export type { SiteBooks, SiteProps } from "./SiteMount"

// the site's modules (the book object, the engine, the shelf) load with the first scenario that shows it
const SiteMount = lazy(() => import("./SiteMount"))

/** The personal site (spec rd-shelf 2): one React component over the ported modules, which build their own DOM
 *  inside its root `.pk-site` and are torn down with it. */
export function Site(props: SiteProps) {
  return (
    <Suspense fallback={null}>
      <SiteMount {...props} />
    </Suspense>
  )
}
