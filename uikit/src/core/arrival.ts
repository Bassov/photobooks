/* What has happened to each picture address on this visit (the page's lifetime): Designer Spec rd-demo-book-1 2.1.
   Plain TS with no imports, so the site may load it too. No `fetch`, no pixel is read: a place notes `load` / `error`
   of its own `<img>`. */

/** What a place learned about an address; an address never noted is waiting. */
export type Arrival = "there" | "failed"

/** A scenario's rule (Spec 2.3): ids of the book (`"05"`), any width. A `late` picture is never asked; a `fail`
 *  picture is noted `failed` without a request, once (after `retry()` it is asked from the network). */
export interface HoldRule {
  readonly late?: readonly string[]
  readonly fail?: readonly string[] | "all"
}

const states = new Map<string, Arrival>()
const listeners = new Set<() => void>()
const heldFailed = new Set<string>()
/** The addresses failed now by a scenario's rule alone, not by a request (`failHeld`). */
const forced = new Set<string>()
let rounds = 0

const emit = () => {
  for (const fn of [...listeners]) fn()
}

const SIZED = /^(.*)-(\d+)\.webp$/

/** The widths noted `there` of each sized picture, by the text before `-<width>`: every drawn place asks `under` on
 *  every change, so it must not walk every address. */
const thereByStem = new Map<string, Map<number, string>>()

/** Notes what happened to `src`; listeners hear only a change. */
export function note(src: string, state: Arrival): void {
  // a request answered: what it says is real, whatever a rule said before
  forced.delete(src)
  if (states.get(src) === state) return
  states.set(src, state)
  const [, stem, w] = SIZED.exec(src) ?? []
  if (stem !== undefined) {
    const widths = thereByStem.get(stem) ?? new Map<number, string>()
    if (state === "there") widths.set(Number(w), src)
    else widths.delete(Number(w))
    thereByStem.set(stem, widths)
  }
  emit()
}

/** What is known of `src`: `there`, `failed`, or `undefined` (waiting). */
export const stateOf = (src: string): Arrival | undefined => states.get(src)

/** Calls `fn` on every change; returns the unsubscribe. */
export function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

/** How many addresses are failed now. */
export function failedCount(): number {
  let n = 0
  for (const s of states.values()) if (s === "failed") n++
  return n
}

/** How many times `retry()` ran; a failed picture's element is keyed by it. */
export const round = (): number => rounds

/** For an address ending `-<width>.webp`: the widest address of the same picture (the same text before `-<width>`)
 *  narrower than `src` and noted `there`; else `undefined`. */
export function under(src: string): string | undefined {
  const [, stem, w] = SIZED.exec(src) ?? []
  if (stem === undefined) return undefined
  const width = Number(w)
  let best: string | undefined
  let bestWidth = -1
  for (const [otherWidth, other] of thereByStem.get(stem) ?? []) {
    if (otherWidth < width && otherWidth > bestWidth) {
      best = other
      bestWidth = otherWidth
    }
  }
  return best
}

/** Forgets every failure and adds 1 to `round`, so every failed picture that is drawn is asked again. */
export function retry(): void {
  for (const [src, state] of states) if (state === "failed") states.delete(src)
  forced.clear()
  rounds++
  emit()
}

/** Whether a picture fades in: not under `prefers-reduced-motion: reduce`, nor when the page set
 *  `window.__pkStillPictures = true` (the e2e default, Spec 6). */
export function fades(): boolean {
  if (typeof window === "undefined") return false
  if ((window as { __pkStillPictures?: unknown }).__pkStillPictures === true) return false
  return !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
}

/** The id of a sized address: the file name before `-<width>.webp` (`".../05-640.webp"` → `"05"`). */
const idOf = (src: string): string | undefined => /([^/]+)-\d+\.webp$/.exec(src)?.[1]

/** What `rule` does to `src`: `late` (never asked), `fail` (to be noted failed without a request; once per
 *  address, see `failHeld`), or `undefined` (asked as usual). */
export function holdOf(src: string, rule: HoldRule | undefined): "late" | "fail" | undefined {
  if (!rule) return undefined
  const id = idOf(src)
  if (id !== undefined && rule.late?.includes(id)) return "late"
  if (heldFailed.has(src)) return undefined
  if (rule.fail === "all" || (id !== undefined && rule.fail?.includes(id))) return "fail"
  return undefined
}

/** Notes `src` failed for a scenario's `fail` rule, on behalf of `by` (the hold's own set of the addresses it
 *  failed); from now on `holdOf` lets it be asked. An address already failed by the network stays a real failure. */
export function failHeld(src: string, by: Set<string>): void {
  if (heldFailed.has(src)) return
  heldFailed.add(src)
  by.add(src)
  if (states.get(src) === "failed") return
  note(src, "failed")
  forced.add(src)
}

/** Designer decision (rd-demo-book-1 p1, M268): a failure forced by a scenario is forgotten when that scenario
 *  leaves; a real failure stays by address (Spec 4). Forgets the addresses `by` failed: each may be held again, and
 *  each still failed by the rule alone (no request has answered since) is waiting again. */
export function forgetHeld(by: Set<string>): void {
  let changed = false
  for (const src of by) {
    heldFailed.delete(src)
    if (forced.delete(src) && states.get(src) === "failed") {
      states.delete(src)
      changed = true
    }
  }
  by.clear()
  if (changed) emit()
}

if (typeof window !== "undefined") window.addEventListener("online", retry)
