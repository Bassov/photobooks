import { EmptyState } from "../ui/EmptyState/EmptyState"
import "./kit-sample-demo.css"

/** The sample page's demo (spec 6.7): a `--paper` frame with an empty state naming the scenario. */
export function KitSampleDemo({ scenario }: { scenario: string }) {
  return (
    <div className="pk-sample-demo" data-demo-scenario={scenario}>
      <EmptyState title={`Scenario ${scenario}`} text="The sample page's demo: one empty state that names its scenario." />
    </div>
  )
}
