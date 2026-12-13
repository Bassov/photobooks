import { SAMPLE_BOOK } from "../../demo/sampleBook"
import { sampleHistory, undone } from "../../demo/state"
import { BarScenario } from "../../TopBar/BarScenario"

/* A06 (spec 5, hand-off `30` row 3): Design, `Saving…` held; a step was taken back, so Redo is live. */
export const name = "Saving"
export function Demo() {
  return (
    <BarScenario
      frame={{ mode: "design", view: "spread" }}
      bar={{ saving: "saving", hold: true, history: undone(sampleHistory(SAMPLE_BOOK.title)) }}
    />
  )
}
