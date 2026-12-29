import { useState } from "react"
import type { HoldRule } from "../../core/arrival"
import type { MoreAction } from "../../frame/MoreMenu/MoreMenu"
import { useWalk, type Walk } from "../../demo/walk"
import { type ToastContent, ToastQueue } from "../../ui/ToastRegion/ToastRegion"
import { usePhotoTrouble } from "../../ui/Picture/usePhotoTrouble"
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
  /** A chosen photo folder is looked through and no photo is found yet: its name on `LookingLine`. */
  looking?: string
}

/** One scenario file, `scenarios/<feature>/<nn>-<name>.tsx`: its name on the page and its starting state. */
export interface StartScenario {
  name: string
  state: StartState
  /** The scenario's hold on its pictures (Designer Spec rd-demo-book-1 2.3): late ones are never asked. */
  hold?: HoldRule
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

/** The bar's "…" in the demo (Designer spec rd-demo 4.5): `Settings` opens Settings › Library, its back leading to
 *  Books; `Shortcuts` opens the Shortcuts sheet (`StartBar` does it once it has a handler). Outside the demo nothing:
 *  `Shortcuts` and `Settings` stay inert on Start. */
export const barMenuOf = (walk: Walk | null): ((a: MoreAction) => void) | undefined =>
  walk
    ? (a) => {
        if (a === "settings") walk.toSettings("Library", "books")
      }
    : undefined

const SETTINGS_OFF: readonly MoreAction[] = ["settings"]

/** The bar's "…" rows drawn off (Designer decision M297, M311): `Settings` while no library folder is chosen; the
 *  press opens nothing, the arrows skip it, no toast. Prod's twin is `startMenuOff` in `src/polka/start`. */
export const startMenuOff = (library: LibraryFolder | null): readonly MoreAction[] | undefined =>
  library === null ? SETTINGS_OFF : undefined

interface Held {
  left: number
  startedAt: number
  timer?: ReturnType<typeof setTimeout>
}

/** Start's toasts: the foundation's queue, plus a toast with an action that still leaves by itself
 *  (spec rd-start 4.2: `Books are now kept in …` `Switch back`, 10 s). Its clock stops with the queue's
 *  (`pause` while the pointer or the focus is on a toast) and goes on with what was left. */
export class StartToasts extends ToastQueue {
  private held = new Map<string, Held>()
  private stopped = false

  /** Shows `content` (an action toast: the queue keeps it) and takes it away after `ms`; `Infinity`:
   *  no clock (`&still=1`). The same key again starts its clock again. */
  addFor(content: ToastContent, ms: number): string {
    const key = this.add(content)
    this.stopHeld(key)
    if (Number.isFinite(ms)) {
      const h: Held = { left: ms, startedAt: Date.now() }
      this.held.set(key, h)
      if (!this.stopped) this.runHeld(key, h)
    }
    return key
  }

  override close(key: string): void {
    this.stopHeld(key)
    super.close(key)
  }

  override pause(): void {
    super.pause()
    if (this.stopped) return
    this.stopped = true
    const now = Date.now()
    for (const h of this.held.values()) {
      if (h.timer === undefined) continue
      clearTimeout(h.timer)
      h.timer = undefined
      h.left = Math.max(0, h.left - (now - h.startedAt))
    }
  }

  override resume(): void {
    super.resume()
    if (!this.stopped) return
    this.stopped = false
    for (const [key, h] of this.held) this.runHeld(key, h)
  }

  private runHeld(key: string, h: Held): void {
    h.startedAt = Date.now()
    h.timer = setTimeout(() => this.close(key), h.left)
  }

  private stopHeld(key: string): void {
    const h = this.held.get(key)
    if (h?.timer !== undefined) clearTimeout(h.timer)
    this.held.delete(key)
  }
}

/** Start's drop on the books screen (a library is open) and the toasts of that screen. */
export function useBooksDrop(shown: boolean | undefined): { drop: FolderDrop; toasts: StartToasts } {
  const [toasts] = useState(() => new StartToasts())
  // a cover photo that did not arrive (Designer Spec rd-demo-book-1 4)
  usePhotoTrouble(toasts)
  const walk = useWalk()
  const drop = useFolderDrop({ library: true, onMakeBook: walk ? () => walk.makeBook("drop") : makeBook, toasts, shown })
  return { drop, toasts }
}
