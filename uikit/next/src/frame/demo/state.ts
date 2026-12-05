/* The demo's state: which mode and which view the frame shows. Kit only: the product keeps its own. */

/** `arrange`: photos, layouts, captions; `design`: frames, grid, guides, masters. */
export type FrameMode = "arrange" | "design"
/** `book`: the whole book (the flatplan); `spread`: one spread on the table. */
export type FrameView = "book" | "spread"

export interface FrameStart {
  mode: FrameMode
  view: FrameView
}

/** Design works on a spread: choosing it on the whole book opens the spread in focus. */
export function withMode(s: FrameStart, mode: FrameMode): FrameStart {
  return { mode, view: mode === "design" ? "spread" : s.view }
}

/** Back from a spread is the whole book, in Arrange (the whole book has no Design). */
export function back(s: FrameStart): FrameStart {
  return s.view === "spread" ? { mode: "arrange", view: "book" } : s
}
