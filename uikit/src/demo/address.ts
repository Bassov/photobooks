import { isPlace, type Place } from "./places"
import { SAY, type SayKey } from "./say"
import { jump, say } from "./session"

/* The demo's address (Designer spec rd-demo 4.2): `#/demo?scenario=<place>` jumps there once, `&note=<key>` (checks
   only) says that note, `&still=1` keeps every motion off. After the jump the address reads `#/demo` again (keeping
   `still=1`), so the browser's Back from a kit page finds the demo where it was left. No global object. */

export interface Address {
  /** The place to jump to; `null` when none is named or the name is unknown (the session stays as it is). */
  place: Place | null
  note: SayKey | null
  still: boolean
  /** The address asks for something taken once: it is rewritten. */
  asks: boolean
}

const isSayKey = (key: string): key is SayKey => Object.hasOwn(SAY, key)

/** What `#/demo?…` asks for. */
export function readAddress(hash: string): Address {
  const q = hash.indexOf("?")
  const query = new URLSearchParams(q < 0 ? "" : hash.slice(q + 1))
  const scenario = query.get("scenario")
  const note = query.get("note")
  return {
    place: scenario !== null && isPlace(scenario) ? scenario : null,
    note: note !== null && isSayKey(note) ? note : null,
    still: query.get("still") === "1",
    asks: scenario !== null || note !== null,
  }
}

/** The address once the jump is taken. */
export const restingAddress = (still: boolean) => (still ? "#/demo?still=1" : "#/demo")

/** Takes what the address asks for: the jump, then the note; then the address reads `#/demo` again. */
export function enter(hash: string = location.hash): void {
  const a = readAddress(hash)
  if (a.place) jump(a.place)
  if (a.note) say(a.note)
  if (a.asks) history.replaceState(history.state, "", restingAddress(a.still))
}
