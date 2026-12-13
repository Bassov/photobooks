import type { FrameStart } from "../../demo/state"

/* A02 (spec 5, hand-off `03`): a spread in Arrange, back reads Whole book, the bar under the spread in Arrange. */
export const name = "Spread"
export const start: FrameStart = { mode: "arrange", view: "spread" }
