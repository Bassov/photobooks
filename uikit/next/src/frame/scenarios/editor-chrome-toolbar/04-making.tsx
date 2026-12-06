import { NO_HISTORY } from "../../demo/state"
import { BarScenario } from "../../TopBar/BarScenario"

/* A04 (spec 5, hand-off `30` row 1): the folder is read and the book made: no saving word; the switch, Undo,
   Redo, Preview and Finish off. After 6 s the book is made: the frame of A01 (Saved) and the toast. The tray's
   reading row is item R6's. */
export const name = "Making the book"
export function Demo() {
  return (
    <BarScenario
      frame={{ mode: "arrange", view: "book" }}
      bar={{ saving: "saved", history: NO_HISTORY, making: true }}
    />
  )
}
