import type { DesignFrame, DesignSpread } from "./spreads"

/* The spread's stack in Design's demo (hand-off rd-design 4.4, Designer spec rd-design 6 D14): the frames' ids from
   the back to the front, which the frame menu's order rows and the photo inspector's Order buttons move. Kit only;
   the Inspector demo keeps its own (`inspector.ts`, a later item may join them). */

/** An order command. */
export type StackMove = "front" | "forward" | "backward" | "back"

/** Pages 7–8 as the mock-ups count them (`05`: the hero is `layer 2 of 6`); other spreads in their frames' order. */
const STACK_7_8: readonly string[] = ["tall", "hero", "s1", "s2", "hand-1", "text"]

/** The stack a spread starts with: frames a scenario adds go on top. */
export function startStack(spread: DesignSpread, frames: readonly DesignFrame[]): readonly string[] {
  const own = spread.index === 3 ? STACK_7_8 : spread.frames.map((f) => f.id)
  return [...own, ...frames.map((f) => f.id).filter((id) => !own.includes(id))]
}

/** The stack of the frames as they stand: ids gone are dropped, new frames (drawn, copied) go on top. */
export function stackOf(stack: readonly string[], frames: readonly DesignFrame[]): readonly string[] {
  const ids = frames.map((f) => f.id)
  return [...stack.filter((id) => ids.includes(id)), ...ids.filter((id) => !stack.includes(id))]
}

/** The frames in the stack's order, the back first (the order they are painted in). */
export function stacked(frames: readonly DesignFrame[], stack: readonly string[]): DesignFrame[] {
  const at = (f: DesignFrame) => stack.indexOf(f.id)
  return [...frames].sort((a, b) => at(a) - at(b))
}

/** The selection is at the back: its frames are the stack's lowest. */
export const atBack = (stack: readonly string[], ids: readonly string[]) =>
  ids.length > 0 && stack.slice(0, ids.length).every((id) => ids.includes(id))

/** The selection is at the front: its frames are the stack's highest. */
export const atFront = (stack: readonly string[], ids: readonly string[]) =>
  ids.length > 0 && stack.slice(stack.length - ids.length).every((id) => ids.includes(id))

/** The stack after an order command on the selection: to the front or the back as a group in their own order, or
 *  one step, each frame past the next frame that is not selected. */
export function moved(stack: readonly string[], ids: readonly string[], move: StackMove): readonly string[] {
  const picked = stack.filter((id) => ids.includes(id))
  const rest = stack.filter((id) => !ids.includes(id))
  if (move === "front") return [...rest, ...picked]
  if (move === "back") return [...picked, ...rest]
  const next = [...stack]
  const step = move === "forward" ? 1 : -1
  // the frame nearest the end goes first, so a group keeps its order
  const order = move === "forward" ? [...picked].reverse() : picked
  for (const id of order) {
    const i = next.indexOf(id)
    let j = i + step
    while (j >= 0 && j < next.length && ids.includes(next[j] ?? "")) j += step
    if (j < 0 || j >= next.length) continue
    next.splice(i, 1)
    next.splice(j, 0, id)
  }
  return next
}

/** `layer n of m`, counted from the back (spec 4.7). */
export const layerOf = (stack: readonly string[], id: string) =>
  `layer ${String(stack.indexOf(id) + 1)} of ${String(stack.length)}`
