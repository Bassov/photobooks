import type { OwnStyle } from "../Inspector/styles"

/* Frame styles in the inspector demo: the pure part lives in `design/Inspector/styles.ts`, re-exported here so the
   demo's callers keep their path; the sample book's own style stays here. Kit only. */

export * from "../Inspector/styles"

/** The sample book's own style (`38`'s `Your own` row): the White mat made wider with a thin line. */
export const SAMPLE_OWN: readonly OwnStyle[] = [
  { id: "own-1", name: "Wide mat, thin line", look: { mat: 6, line: 0.5, corners: 0 } },
]
