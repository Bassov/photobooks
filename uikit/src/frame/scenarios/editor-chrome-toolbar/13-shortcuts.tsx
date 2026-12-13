import { SAMPLE_BOOK } from "../../demo/sampleBook"
import { sampleHistory } from "../../demo/state"
import { BarScenario } from "../../TopBar/BarScenario"

/* A13 (spec 5): A01 with the Shortcuts sheet open (Studio board `02d`; hand-off 4.6). */
export const name = "Shortcuts"

export function Demo() {
  return (
    <BarScenario
      frame={{ mode: "arrange", view: "book" }}
      bar={{ saving: "saved", history: sampleHistory(SAMPLE_BOOK.title), shortcutsOpen: true }}
    />
  )
}
