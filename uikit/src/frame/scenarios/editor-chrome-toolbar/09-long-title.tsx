import { sampleHistory } from "../../demo/state"
import { BarScenario } from "../../TopBar/BarScenario"

/* A09 (spec 5, hand-off `30` row 6): a long title is cut with an ellipsis and keeps 16 px clear of the mode
   switch; the size button and the saving word are never cut; the whole title is in the tooltip. Sample copy. */
const LONG = "Grandmother Vera’s ninetieth birthday at Lake Garda, September 2025"

export const name = "Long title"
export function Demo() {
  return (
    <BarScenario
      frame={{ mode: "arrange", view: "book" }}
      bar={{ saving: "saved", history: sampleHistory(LONG), book: { title: LONG, size: "30 × 30 cm", pages: 64 } }}
    />
  )
}
