import { SAMPLE_BOOK } from "../../demo/sampleBook"
import { sampleHistory } from "../../demo/state"
import { BarScenario } from "../../TopBar/BarScenario"

/* A12 (spec 5, hand-off `02c`): A01 with the "…" menu open: `Shortcuts` (key `?`) and `Settings`, 8 px under its
   button, right edges in line. */
export const name = "More menu"
export function Demo() {
  return (
    <BarScenario
      frame={{ mode: "arrange", view: "book" }}
      bar={{ saving: "saved", history: sampleHistory(SAMPLE_BOOK.title), menuOpen: true }}
    />
  )
}
