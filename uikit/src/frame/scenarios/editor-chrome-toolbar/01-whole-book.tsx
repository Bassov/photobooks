import type { FrameStart } from "../../demo/state"

/* A01 (spec 5, hand-off `02`): the whole book in Arrange, back reads Books, the full tray. */
export const name = "Whole book"
export const start: FrameStart = { mode: "arrange", view: "book" }
