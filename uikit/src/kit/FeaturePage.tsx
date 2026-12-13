import { findFeature } from "../pages"
import { DemoCard, NotBuilt, Notes, PageHead, scenarioIn } from "./PageParts"
import { href } from "./router"
import { screenOf } from "./sequence"
import { UnknownPage } from "./UnknownPage"

/** `#/feature/<slug>[?scenario=<name>]` (Studio 16, spec 6.6): crumbs, head, notes (open), the demo
 *  card with the scenario switch, the credit line. A page whose stage has not come: the head and
 *  "Not built yet" (spec 6.3). */
export function FeaturePage({ slug, scenario }: { slug: string; scenario?: string }) {
  const f = findFeature(slug)
  if (!f) return <UnknownPage name={slug} />
  const s = screenOf(f)
  const crumbs = [{ label: "Screens", to: href.index }, ...(s ? [{ label: s.title, to: href.screen(s.id) }] : []), { label: f.name }]
  const reference = `uikit${href.feature(f.slug)}`
  const head = { crumbs, name: f.name, slug: f.slug, reference }
  if (!f.built || !f.demo)
    return (
      <div className="pk-col is-wide">
        <PageHead {...head} />
        <NotBuilt stage={s?.stage ?? "rd-foundation"} />
      </div>
    )
  const current = scenarioIn(f.scenarios, scenario)
  const base = href.feature(f.slug)
  return (
    <div className="pk-col is-wide">
      <PageHead {...head} onScreen={s ? { title: s.title, to: href.screen(s.id) } : undefined} />
      {f.notes ? <Notes notes={f.notes} defaultOpen /> : null}
      <DemoCard
        Demo={f.demo}
        scenario={current}
        strip={{ scenarios: f.scenarios, base }}
        full={`${href.full(f.slug)}?scenario=${encodeURIComponent(current)}`}
        credit={f.credit}
      />
    </div>
  )
}
