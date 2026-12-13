import { SAMPLE_BOOK } from "../../demo/sampleBook"
import { sampleHistory } from "../../demo/state"
import { BarScenario } from "../../TopBar/BarScenario"

/* A07 (spec 5, hand-off `30` row 4): the library folder could not be written. `Not saved` is a button; pressing
   it brings back the toast that says why (`library-lost`, `Allow access`). */
export const name = "Not saved"
export function Demo() {
  return (
    <BarScenario
      frame={{ mode: "arrange", view: "book" }}
      bar={{ saving: "failed", history: sampleHistory(SAMPLE_BOOK.title) }}
    />
  )
}
