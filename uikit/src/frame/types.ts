/* The editor frame's own words, closed (no demo, no sample): the product draws the frame's parts from its state with
   these (Designer Spec rd-prod-w2 §3 K1). The demo's state (`demo/state.ts`) re-exports them. */

/** `arrange`: photos, layouts, captions; `design`: frames, grid, guides, masters. */
export type FrameMode = "arrange" | "design"
/** `book`: the whole book (the flatplan); `spread`: one spread on the table. */
export type FrameView = "book" | "spread"

/** The saving word (hand-off 4.3): `failed` is the `Not saved` button. */
export type SavingState = "saved" | "unsaved" | "saving" | "failed"

/** A step of the history; a rename keeps both titles so Undo and Redo can put them back. */
export interface Step {
  name: string
  rename?: { from: string; to: string }
}

/** The steps taken and how many of them stand (`at`); the rest can be redone. */
export interface History {
  steps: readonly Step[]
  at: number
}

/** The step Undo takes back, or null. */
export const undoStep = (h: History): Step | null => h.steps[h.at - 1] ?? null
/** The step Redo takes again, or null. */
export const redoStep = (h: History): Step | null => h.steps[h.at] ?? null
