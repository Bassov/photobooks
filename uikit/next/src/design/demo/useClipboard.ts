import { createElement, Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import type { Step } from "../../frame/demo/state"
import type { TableStatus } from "../../frame/Table/Table"
import { ToastQueue } from "../../ui/ToastRegion/ToastRegion"
import { copiedNoun, copy, type CopiedFrame, deletedWords, deleteStep, duplicate, hasCopied, paste } from "./clipboard"
import type { Selection } from "./selection"
import type { DesignFrame } from "./spreads"
import { angleOf, type Angles, type DesignStart, movable } from "./state"
import { onSpread } from "./useSelection"

/** How long the copy's sentence stands; how long the line takes to leave (as `useLock`'s). */
const NOTE_MS = 2500
const OUT_MS = 240
/** The sentences' ids start apart from the lock's and the guides', so the line comes in afresh after theirs. */
const FIRST_ID = 2_000_000

export type ClipCommand = "cut" | "copy" | "paste" | "duplicate" | "delete"

/** `Ctrl` (or `⌘`) with a letter (the key's place, as `Ctrl L`). */
const KEYS: Readonly<Record<string, ClipCommand>> = { KeyX: "cut", KeyC: "copy", KeyV: "paste", KeyD: "duplicate" }

type Status = TableStatus & { id: number }

export interface ClipboardDeps {
  start: DesignStart
  /** The spread's index in the book (`DesignSpread.index`). */
  spread: number
  frames: readonly DesignFrame[]
  selected: Selection
  locked: ReadonlySet<string>
  angles: Angles
  /** A text frame is typed in: the keys are its own. */
  typing: boolean
  /** Puts the copies on the spread, on top and selected, as one step of Undo named `name`. */
  add: (name: string, copies: readonly CopiedFrame[]) => void
  /** Takes the frames away as one step of Undo named `name`; returns the step. */
  remove: (name: string, ids: readonly string[]) => Step
  /** Takes `step` back as Ctrl Z does, while it is the last step. */
  takeBack: (step: Step) => void
}

/** The clipboard in Design's demo (hand-off rd-design 4.4, D15): `Ctrl C`, `Ctrl X`, `Ctrl V`, `Ctrl D` and `Del`
 *  (or Backspace) on the spread, and the frame menu's rows (`run`). Copy says `3 frames copied` on the status line
 *  for 2.5 s; Cut, Paste and Duplicate say nothing; Del leaves a toast with `Undo` when photos went with the frames.
 *  Cut and Del leave the locked frames (whose sentence is `useLock`'s). A scenario's command (`start.did`) runs once
 *  as it opens; its copy sentence is a still until the first press or key. */
export function useClipboard(deps: ClipboardDeps) {
  const [copied, setCopied] = useState(hasCopied)
  const [status, setStatus] = useState<Status | null>(null)
  const [queue] = useState(() => new ToastQueue())
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const still = useRef(false)

  useEffect(
    () => () => {
      clearTimeout(timer.current)
    },
    [],
  )

  const say = useCallback((count: number, asStill: boolean) => {
    const text = createElement(Fragment, null, createElement("b", null, String(count)), " ", copiedNoun(count))
    clearTimeout(timer.current)
    setStatus((s) => (s && !s.out ? { ...s, text } : { text, id: (s?.id ?? FIRST_ID) + 1 }))
    still.current = asStill
    if (asStill) return
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    timer.current = setTimeout(() => {
      setStatus((s) => (s ? { ...s, out: true } : s))
      timer.current = setTimeout(() => setStatus((s) => (s?.out ? null : s)), reduced ? 0 : OUT_MS)
    }, NOTE_MS)
  }, [])

  const run = (c: ClipCommand, asStill = false) => {
    const { spread, frames, selected, locked, angles } = deps
    const picked = (ids: readonly string[]) =>
      frames.filter((f) => ids.includes(f.id)).map((f) => ({ frame: f, angle: angleOf(angles, f.id) }))
    if (c === "paste") {
      const copies = paste(spread)
      if (copies.length > 0) deps.add("Paste", copies)
      return
    }
    if (c === "copy" || c === "duplicate") {
      const all = picked(selected)
      if (all.length === 0) return
      if (c === "duplicate") {
        deps.add("Duplicate", duplicate(all))
        return
      }
      copy(spread, all)
      setCopied(true)
      say(all.length, asStill)
      return
    }
    // Cut and Del leave the locked frames
    const ids = movable(selected, locked)
    if (ids.length === 0) return
    if (c === "cut") {
      copy(spread, picked(ids))
      setCopied(true)
      deps.remove("Cut", ids)
      return
    }
    const gone = frames.filter((f) => ids.includes(f.id))
    const step = deps.remove(deleteStep(ids.length), ids)
    const words = deletedWords(gone)
    if (words)
      queue.add({
        text: words,
        action: {
          label: "Undo",
          onAction: () => {
            deps.takeBack(step)
          },
        },
      })
  }
  const latest = useRef(run)
  useLayoutEffect(() => {
    latest.current = run
  })

  // the scenario's command, once, as the demo opens
  const started = useRef(false)
  useEffect(() => {
    const did = deps.start.did
    if (!did || started.current) return
    started.current = true
    if (did === "paste") latest.current("copy", true)
    latest.current(did, true)
    // a paste says nothing: the copy before it leaves no sentence
    if (did === "paste") setStatus(null)
  }, [deps.start.did])

  const typing = deps.typing
  useEffect(() => {
    const dropStill = () => {
      if (!still.current) return
      still.current = false
      setStatus(null)
    }
    const key = (e: KeyboardEvent) => {
      if (e.altKey || typing || !onSpread(e.target)) return
      dropStill()
      const mod = e.ctrlKey || e.metaKey
      if (mod) {
        const c = KEYS[e.code]
        if (!c || e.shiftKey || e.defaultPrevented) return
        e.preventDefault()
        latest.current(c)
        return
      }
      // Del goes on after `useLock` took it for the locked frames: the others leave
      if (e.key === "Delete" || e.key === "Backspace") latest.current("delete")
    }
    window.addEventListener("pointerdown", dropStill, { capture: true })
    window.addEventListener("keydown", key)
    return () => {
      window.removeEventListener("pointerdown", dropStill, { capture: true })
      window.removeEventListener("keydown", key)
    }
  }, [typing])

  return { copied, status, queue, run: (c: ClipCommand) => latest.current(c) }
}
