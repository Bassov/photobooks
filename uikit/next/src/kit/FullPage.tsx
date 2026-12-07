import { Product } from "../demo/Product"
import { findFeature, findScreen } from "../pages"
import { NotBuilt, scenarioIn } from "./PageParts"
import { screenOf } from "./sequence"
import { UnknownPage } from "./UnknownPage"
import "./FullPage.css"

/** `#/full/demo`: the id of the demo's Full view. */
const DEMO = "demo"

/** `#/full/<id>[?scenario=<name>]`: the demo alone at the window's size, no kit chrome, in the
 *  scenario the page had. A feature first (its demo has the scenarios), then a screen. Not built:
 *  the not-built block in the unknown page's column (spec 6.3); unknown: spec 6.8. */
export function FullPage({ id, scenario }: { id: string; scenario?: string }) {
  // the demo's Full view: the product alone, the same session, no strip (Designer spec rd-demo 4.2)
  if (id === DEMO)
    return (
      <div className="pk-full">
        <Product />
      </div>
    )
  return <PageInFull id={id} scenario={scenario} />
}

function PageInFull({ id, scenario }: { id: string; scenario?: string }) {
  const f = findFeature(id)
  const s = f ? screenOf(f) : findScreen(id)
  const demo = f ? f.demo : (s?.demo ?? s?.features.find((x) => x.built && x.demo)?.demo)
  const built = f ? f.built : s?.built
  const scenarios = f ? f.scenarios : (s?.features.find((x) => x.built && x.demo)?.scenarios ?? [])
  if (!f && !s) return <UnknownPage name={id} />
  if (!built || !demo)
    return (
      <div className="pk-col is-wide">
        <NotBuilt stage={s?.stage ?? "rd-foundation"} />
      </div>
    )
  const Demo = demo
  return (
    <div className="pk-full">
      <Demo scenario={scenarioIn(scenarios, scenario)} />
    </div>
  )
}
