import { WindowScenario } from "../../TopBar/WindowScenario"

/* A11 (spec 5, hand-off `30` row 8): the frame 880 × 768, the narrowest it is drawn. Under 900 the way back is its
   arrow alone and Preview is the "…" menu's first row, above a rule. */
export const name = "Window 880"
export function Demo() {
  return <WindowScenario width={880} frame={{ mode: "arrange", view: "spread" }} />
}
