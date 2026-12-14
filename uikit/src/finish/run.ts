/* A Finish card's run as the card shows it (Designer spec rd-finish 4.4): its percent and the progress bar's words.
   The clocks that move a run are the demo's (`demo/run.ts`). */

/** A card while it runs: its percent, and whether it still stands at a scenario's drawn moment. */
export interface Run {
  at: "run"
  pct: number
  stand?: boolean
}

/** The percent as shown at the step's right: `46 %`. */
export const pctWords = (pct: number): string => `${String(pct)} %`

/** The progress bar's value text (spec 4.4 ARIA): the step, then the percent (`<step>, 46 %`). */
export const valueText = (step: string, pct: number): string => `${step}, ${pctWords(pct)}`
