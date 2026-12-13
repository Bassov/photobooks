import { SAMPLE_BOOK } from "../../demo/sampleBook"
import { sampleHistory } from "../../demo/state"
import { BarScenario } from "../../TopBar/BarScenario"

/* A05 (spec 5, hand-off `30` row 2): a change waits to be saved; Undo names `Shuffle on pages 7–8`, nothing to
   redo. 1.5 s later `Saving…`, then `Saved`. */
export const name = "Unsaved changes"
export function Demo() {
  return (
    <BarScenario
      frame={{ mode: "arrange", view: "spread" }}
      bar={{ saving: "unsaved", history: sampleHistory(SAMPLE_BOOK.title) }}
    />
  )
}
