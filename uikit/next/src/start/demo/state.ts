import { useState } from "react"
import { ToastQueue } from "../../ui/ToastRegion/ToastRegion"
import { scenarioOf } from "../scenarios"
import { type FolderDrop, useFolderDrop } from "../useFolderDrop"
import { MAKING_BOOK } from "./books"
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
  /** A folder is carried over the window at the start: the drop frame shown (spec 5: A05, B12). */
  drop?: boolean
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

/** An accepted drop makes a book (spec 4.2 "Opening"): in the kit, the frame's page in the state of making. */
export function makeBook(): void {
  location.hash = MAKING_BOOK
}

/** Whether the scenario in the address starts with the drop frame shown (`drop` in its state), read from the
 *  hash as `isStill` is: `#/full/<slug>?scenario=…` or `#/feature/<slug>?scenario=…`. */
export function dropAtStart(hash: string = location.hash): boolean {
  const m = /^#\/(?:full|feature)\/([^?]+)\?(.*)$/.exec(hash)
  if (!m) return false
  const name = new URLSearchParams(m[2]).get("scenario") ?? ""
  return scenarioOf(m[1]!, name)?.state.drop === true
}

/** Start's drop for a demo that does not pass its own (today `BooksDemo`, the books screen: a library is
 *  open). Stand-in until that demo passes `drop` and `toasts` to `StartScreen` itself. */
export function useStandInDrop(): { drop: FolderDrop; toasts: ToastQueue } {
  const [toasts] = useState(() => new ToastQueue())
  const drop = useFolderDrop({ library: true, onMakeBook: makeBook, toasts, shown: dropAtStart() })
  return { drop, toasts }
}
