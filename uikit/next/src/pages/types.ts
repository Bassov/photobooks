/* The registry's shapes (spec 6.2). A stage's manifest (`pages/<stage>.ts`) lists its screens with
   their features; `pages/index.ts` joins them in program order. */

/** The stages of the redesign program that bring screens, in program order. */
export type StageId =
  | "rd-start"
  | "rd-frame"
  | "rd-book"
  | "rd-design"
  | "rd-masters"
  | "rd-cover"
  | "rd-finish"
  | "rd-settings"
  | "rd-shelf"

export type KitFeature = {
  slug: string
  name: string
  /** The old kit's kind: a static page reads "static" where an interactive one counts scenarios. */
  kind: "interactive" | "static"
  /** The old kit's milestone (`uikit/src/kit/pages.json` group), null for a page the old kit lacks. */
  milestone: string | null
  /** Scenario names (sample copy from PROGRAM.md until the stage's own hand-off). */
  scenarios: readonly string[]
  /** False until the stage registers the demo (spec 6.3: a not-built row). */
  built: boolean
}

export type KitScreen = {
  id: string
  title: string
  /** The stage that builds the screen; a not-built row reads it where the scenario count will be. */
  stage: StageId | "rd-foundation"
  /** The index's picture of the screen, 300 px wide, relative to the kit's index.html. */
  shot: string
  built: boolean
  /** Not on the index, not counted, not in the pager; reachable by address (spec 6.7). */
  hidden?: boolean
  features: readonly KitFeature[]
}
