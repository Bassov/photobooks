import type { DesignFrame, DesignSpread } from "./spreads"

/* The spread's stack in Design's demo: the pure part lives in `design/Inspector/order.ts`, re-exported here so the
   demo's callers keep their path; the stack the sample's pages 7–8 start with stays here. Kit only; the Inspector
   demo keeps its own (`inspector.ts`, a later item may join them). */

export * from "../Inspector/order"

/** Pages 7–8 as the mock-ups count them (`05`: the hero is `layer 2 of 6`); other spreads in their frames' order. */
const STACK_7_8: readonly string[] = ["tall", "hero", "s1", "s2", "hand-1", "text"]

/** The stack a spread starts with: frames a scenario adds go on top. */
export function startStack(spread: DesignSpread, frames: readonly DesignFrame[]): readonly string[] {
  const own = spread.index === 3 ? STACK_7_8 : spread.frames.map((f) => f.id)
  return [...own, ...frames.map((f) => f.id).filter((id) => !own.includes(id))]
}
