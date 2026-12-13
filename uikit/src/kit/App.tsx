import { useEffect } from "react"
import { ComponentsPage } from "../components-page/ComponentsPage"
import { DemoPage } from "../demo/DemoPage"
import { ArchivePage } from "./ArchivePage"
import { CreditsPage } from "./CreditsPage"
import { FeaturePage } from "./FeaturePage"
import { FullPage } from "./FullPage"
import { IndexPage } from "./IndexPage"
import { KitBar, KitPager, type KitNav } from "./KitBar"
import { useRoute, type Route } from "./router"
import { ScreenPage } from "./ScreenPage"
import { pagingOf } from "./sequence"
import { useStillWhileMounting } from "./still"
import { titleFor } from "./title"
import { UnknownPage } from "./UnknownPage"
import "./page.css"

function Page({ r }: { r: Route }) {
  switch (r.name) {
    case "index":
      return <IndexPage />
    case "components":
      return <ComponentsPage section={r.section} />
    case "credits":
      return <CreditsPage />
    case "archive":
      return <ArchivePage />
    case "feature":
      return <FeaturePage key={r.slug} slug={r.slug} scenario={r.scenario} />
    case "screen":
      return <ScreenPage key={r.id} id={r.id} scenario={r.scenario} />
    case "full":
      return <FullPage key={r.id} id={r.id} scenario={r.scenario} />
    case "demo":
      return <DemoPage scenario={r.scenario} />
    case "unknown":
      return <UnknownPage name={r.path} />
  }
}

const navOf = (r: Route): KitNav =>
  r.name === "components" ? "Components" : r.name === "archive" ? "Archive" : r.name === "credits" ? null : "Screens"
const scenarioOf = (r: Route) => ("scenario" in r ? r.scenario : undefined)

export function App() {
  const r = useRoute()
  useStillWhileMounting(location.hash)
  useEffect(() => {
    document.title = titleFor(r)
  }, [r])
  // data-page / data-scenario: what the router handed the page (read by the checks).
  // the demo's strip is the kit's chrome there (Designer spec rd-demo 3): no KitBar
  if (r.name === "full" || r.name === "demo")
    return (
      <main className="pk-kit" data-page={r.name} data-scenario={scenarioOf(r)}>
        <Page r={r} />
      </main>
    )
  const paging = pagingOf(r)
  return (
    <div className="pk-kit">
      <KitBar current={navOf(r)} right={paging ? <KitPager paging={paging} /> : null} />
      <main data-page={r.name} data-scenario={scenarioOf(r)}>
        <Page r={r} />
      </main>
    </div>
  )
}
