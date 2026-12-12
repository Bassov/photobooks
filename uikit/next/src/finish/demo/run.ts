import { useEffect, useRef } from "react"
import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { sheetsOf, type Booklet } from "./options"

/* The kit's clock of the runs (Designer spec rd-finish 4.4; nothing is saved or uploaded): a run goes from 0 to
   100 % in its time, one percent a step; at 100 it is done. A scenario named for a moment of a run opens at its
   drawn step and number, stands 3 s, then runs on to Done. The product's runs have their own clocks. */

/** A card while it runs: its percent, and whether it still stands at a scenario's drawn moment. */
export interface Run {
  at: "run"
  pct: number
  stand?: boolean
}

/** How long a scenario's drawn moment stands before the run goes on. */
export const STAND_MS = 3000
/** The PDF's whole run. */
export const PDF_MS = 12_000
/** The PDF's whole run inside `#/demo` (a walk): done well within the 10 s a live demo waits (Owner 2026-12-10). */
export const DEMO_PDF_MS = 8000
/** Publishing's whole run. */
export const PUBLISH_MS = 10_000
/** Saving the website's whole run. */
export const SITE_MS = 8000

/** A run's next percent; null when the run is done. */
export const nextPct = (pct: number): number | null => (pct + 1 >= 100 ? null : pct + 1)

/** The time to the run's next step: the stand once, then a hundredth of the run. */
export const stepMs = (run: Run, ms: number): number => (run.stand === true ? STAND_MS : ms / 100)

/** Moves a card's run on, one step at a time, while the card runs (with the sheet open or closed). `step` takes the
 *  run to its next percent, or to its end. The clock keeps its own beat (each step schedules the next), so it
 *  does not wait on the page's drawing. */
export function useRunClock(run: Run | null, ms: number, step: () => void): void {
  const running = run !== null
  const first = useRef(0)
  const next = useRef(step)
  // Before the beat's effect: the step, and the first wait (a scenario's stand, or a hundredth of the run).
  useEffect(() => {
    next.current = step
    first.current = run === null ? 0 : stepMs(run, ms)
  })
  useEffect(() => {
    if (!running) return
    let t = 0
    const beat = (wait: number) => {
      t = window.setTimeout(() => {
        next.current()
        beat(ms / 100)
      }, wait)
    }
    beat(first.current)
    return () => {
      clearTimeout(t)
    }
  }, [running, ms])
}

const PAGES = SAMPLE_BOOK.pages

/** The PDF's step at a percent (spec 4.4): `Page n of 110` to 86 %, `Cover` to 94 %, `Saving the files`. A
 *  booklet: the pages to 60 %, `Sheet k of 28` (`of 14` with 4 pages a side) to 95 %, `Saving the file`. */
export function pdfStep(pct: number, booklet: Booklet): string {
  if (booklet === "None") {
    if (pct < 86) return `Page ${String(Math.min(PAGES, Math.floor((pct / 86) * PAGES) + 1))} of ${String(PAGES)}`
    return pct < 94 ? "Cover" : "Saving the files"
  }
  if (pct < 60) return `Page ${String(Math.min(PAGES, Math.floor((pct / 60) * PAGES) + 1))} of ${String(PAGES)}`
  const sheets = sheetsOf(booklet)
  if (pct < 95) return `Sheet ${String(Math.min(sheets, Math.floor(((pct - 60) / 35) * sheets) + 1))} of ${String(sheets)}`
  return "Saving the file"
}

/** Publishing's step at a percent (spec 4.4): `Preparing web images` to 30 %, `Uploading changed files` to 90 %,
 *  `Finishing`. */
export const publishStep = (pct: number): string =>
  pct < 30 ? "Preparing web images" : pct < 90 ? "Uploading changed files" : "Finishing"

/** Saving the website's step at a percent (spec 4.4): `Preparing photos` to 30 %, `Rendering pages` to 80 %,
 *  `Writing files`. */
export const siteStep = (pct: number): string =>
  pct < 30 ? "Preparing photos" : pct < 80 ? "Rendering pages" : "Writing files"

/** The percent as shown at the step's right: `46 %`. */
export const pctWords = (pct: number): string => `${String(pct)} %`

/** The progress bar's value text (spec 4.4 ARIA): `Page 59 of 110, 46 %`. */
export const valueText = (step: string, pct: number): string => `${step}, ${pctWords(pct)}`
