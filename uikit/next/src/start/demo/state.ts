import type { LibraryFolder } from "./library"

/** Where a Start scenario begins (spec rd-start 2). Stage items add fields as their states come. */
export interface StartState {
  /** The library folder; `null` before one is chosen (the first run). */
  library: LibraryFolder | null
  /** The chosen library cannot be read yet (spec 4.1): Chrome asks again for its permission (`ask`), or the
   *  folder is not found (`missing`, a drive not connected). Absent: the library is open. */
  access?: "ask" | "missing"
  /** The root's size in px when a scenario shows Start in a narrower window (spec 5: A06, A07). Absent:
   *  Start fills its place. */
  root?: { w: number; h: number }
}

/** One scenario file, `scenarios/<feature>/<nn>-<name>.tsx`: its name on the page and its starting state. */
export interface StartScenario {
  name: string
  state: StartState
}

/** `&still=1` in the address keeps a scenario's starting state for the checks: no transitions,
 *  no animations, no timers (spec rd-start 4.2). Read from the hash's query, as `?scenario=` is. */
export function isStill(hash: string = location.hash): boolean {
  const q = hash.indexOf("?")
  return q >= 0 && new URLSearchParams(hash.slice(q + 1)).get("still") === "1"
}
