import { WindowScenario } from "../../TopBar/WindowScenario"

/* A10 (spec 5, hand-off `03b`, `30` row 7): the frame 1024 × 768 on a spread in Arrange. Under 1100 the size button
   says the size alone and `Saved` is not shown; the other three saving words are. */
export const name = "Window 1024"
export function Demo() {
  return <WindowScenario width={1024} frame={{ mode: "arrange", view: "spread" }} />
}
