/* The demo's state: which mode and which view the frame shows, the book's saving word and its sample history.
   Kit only: the product keeps its own. */

import { FOLDER } from "../../sample/book"
import { PHOTOS } from "../../sample/thailand.data"
import type { FrameMode, FrameView, History, SavingState, Step } from "../types"

export type { FrameMode, FrameView, History, SavingState, Step } from "../types"
export { redoStep, undoStep } from "../types"

export interface FrameStart {
  mode: FrameMode
  view: FrameView
}

/** Design works on a spread: choosing it on the whole book opens the spread in focus. */
export function withMode(s: FrameStart, mode: FrameMode): FrameStart {
  return { mode, view: mode === "design" ? "spread" : s.view }
}

/** Back from a spread is the whole book, in Arrange (the whole book has no Design). */
export function back(s: FrameStart): FrameStart {
  return s.view === "spread" ? { mode: "arrange", view: "book" } : s
}

/** Map: 100 steps. */
export const HISTORY_MAX = 100

/** The title the sample book had before its rename step: its folder's name. */
export const SAMPLE_FIRST_TITLE = FOLDER

/** The demo's history of five steps (sample copy; spec 4.3: the form is fixed), all of them taken. */
export function sampleHistory(title: string): History {
  const steps: Step[] = [
    { name: "Place 88 photos" },
    { name: "Rename the book", rename: { from: SAMPLE_FIRST_TITLE, to: title } },
    { name: "Move a photo" },
    { name: "Change the layout on pages 3–4" },
    { name: "Shuffle on pages 7–8" },
  ]
  return { steps, at: steps.length }
}

export const NO_HISTORY: History = { steps: [], at: 0 }

export const undone = (h: History): History => ({ ...h, at: Math.max(0, h.at - 1) })
export const redone = (h: History): History => ({ ...h, at: Math.min(h.steps.length, h.at + 1) })

/** A new step drops what could be redone; past 100 the oldest goes. */
export function withStep(h: History, step: Step): History {
  const steps = [...h.steps.slice(0, h.at), step].slice(-HISTORY_MAX)
  return { steps, at: steps.length }
}

/** The top bar's starting state in a scenario (spec 5, A04–A09). */
export interface BarStart {
  saving: SavingState
  history: History
  /** The folder is read and the book made: no saving word, the switch, Undo, Redo, Preview and Finish off. */
  making?: boolean
  /** The saving word stays as it starts until something changes (A06 holds `Saving…`). */
  hold?: boolean
  /** The title opens as the field, its text selected (A08). */
  renaming?: boolean
  /** The book's words, when the scenario's book is not the sample one (A09). */
  book?: { title: string; size: string; pages: number }
  /** The "…" menu stands open (A12). */
  menuOpen?: boolean
  /** The Shortcuts sheet stands open (A13). */
  shortcutsOpen?: boolean
}

/** The saving cycle (A05): `Unsaved changes`, 1.5 s later `Saving…`, then `Saved`. */
export const UNSAVED_MS = 1500
export const SAVING_MS = 1000
/** A04: the book is made 6 s after the scenario opens. */
export const MAKING_MS = 6000
/** The folder menu's `Check for new photos` runs this long and finds nothing new (spec 4.2; the tray page's 2 s). */
export const CHECK_MS = 2000
/** The sample folder's photos (the tray's `91`). */
export const SAMPLE_PHOTOS = PHOTOS.length
