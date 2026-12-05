import { findFeature } from "../pages"
import { UnknownPage } from "./UnknownPage"

/** `#/feature/<slug>[?scenario=<name>]`. Placeholder head until the pages item (F10/F11). */
export function FeaturePage({ slug, scenario }: { slug: string; scenario?: string }) {
  const f = findFeature(slug)
  if (!f) return <UnknownPage name={slug} />
  return (
    <div className="pk-col is-wide" data-scenario={scenario}>
      <h1 className="pk-h1">{f.name}</h1>
    </div>
  )
}
