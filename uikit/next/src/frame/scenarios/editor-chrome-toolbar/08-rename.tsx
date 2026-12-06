import { SAMPLE_BOOK } from "../../demo/sampleBook"
import { sampleHistory } from "../../demo/state"
import { BarScenario } from "../../TopBar/BarScenario"

/* A08 (spec 5, hand-off `30` row 5): the title is renamed in place, the field open with the title selected. */
export const name = "Rename"
export function Demo() {
  return (
    <BarScenario
      frame={{ mode: "arrange", view: "book" }}
      bar={{ saving: "saved", history: sampleHistory(SAMPLE_BOOK.title), renaming: true }}
    />
  )
}
