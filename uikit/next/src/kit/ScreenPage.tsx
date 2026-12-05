import { findScreen, LISTED } from "../pages"
import { Icon } from "../ui/Icon/Icon"
import "./IndexPage.css"
import { DemoCard, Foot, NotBuilt, Notes, PageHead } from "./PageParts"
import { href } from "./router"
import { UnknownPage } from "./UnknownPage"

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`

/** `#/screen/<id>` (Studio 17, spec 6.6): crumbs, head, notes (closed), the whole screen live, the
 *  features on it (the index's rows), the way on. */
export function ScreenPage({ id }: { id: string; scenario?: string }) {
  const s = findScreen(id)
  if (!s) return <UnknownPage name={id} />
  const at = LISTED.indexOf(s)
  const next = at >= 0 ? LISTED[at + 1] : undefined
  const demoOf = s.demo ? { Demo: s.demo, scenario: "" } : undefined
  const first = s.features.find((f) => f.built && f.demo)
  const demo = demoOf ?? (first?.demo ? { Demo: first.demo, scenario: first.scenarios[0] ?? "" } : undefined)
  const fullId = s.demo || !first ? s.id : first.slug
  return (
    <div className="pk-col is-wide">
      <PageHead
        crumbs={[{ label: "Screens", to: href.index }, { label: s.title }]}
        name={s.title}
        lead={s.lead}
        reference={`uikit${href.screen(s.id)}`}
      />
      {s.built && demo ? (
        <>
          {s.notes ? <Notes notes={s.notes} defaultOpen={false} /> : null}
          <DemoCard
            Demo={demo.Demo}
            scenario={demo.scenario}
            strip="The whole screen, live. Its states are on the feature pages below."
            full={href.full(fullId)}
            credit={s.credit}
          />
        </>
      ) : (
        <NotBuilt stage={s.stage} />
      )}
      <h2 className="pk-pg-h2">
        <span>Features on this screen</span>
        <span className="pk-pg-h2-n">{s.features.length}</span>
      </h2>
      <div className="pk-idx-rows">
        {s.features.map((f) => (
          <a key={f.slug} className="pk-idx-row" href={href.feature(f.slug)} data-built={f.built}>
            <span className="pk-idx-row-name">{f.name}</span>
            <code className="pk-idx-row-slug">{f.slug}</code>
            <span className="pk-idx-row-cell">
              {!f.built ? s.stage : f.kind === "static" ? "static" : plural(f.scenarios.length, "scenario")}
            </span>
          </a>
        ))}
      </div>
      <nav className="pk-pg-next" aria-label="Neighbouring screens">
        <a href={href.index}>
          <Icon name="left" />
          <span>
            <small>All screens</small>
            <b>Index</b>
          </span>
        </a>
        {next ? (
          <a className="is-r" href={href.screen(next.id)}>
            <span>
              <small>Next screen</small>
              <b>{next.title}</b>
            </span>
            <Icon name="right" />
          </a>
        ) : null}
      </nav>
      <Foot />
    </div>
  )
}
