import { useLayoutEffect, useRef } from "react"
import { ProgressRow } from "../../ui/ProgressRow/ProgressRow"
import { pctWords, valueText } from "../demo/run"
import "./RunBlock.css"

export interface RunBlockProps {
  /** The run's step (`Page 59 of 110`, `Uploading changed files`). */
  step: string
  /** Share done, 0–100. */
  pct: number
  /** The line under it: you can close this, and what later changes do. */
  note: string
  /** The id of the card's title: it names the progress bar. */
  labelledBy: string
}

/** A card while it runs (Studio kit.css `.k-run`, `.k-runnote`; hand-off rd-finish 4.4; Designer spec rd-finish 3):
 *  rd-foundation's progress row with the step 13.5 / 500 and the percent 12 / 400 ink at the right, the 3 px line,
 *  9 px, one line 12.5 / 1.45 `--ink-2`. 12 under the title in a stack card, 9 in a row card.
 *  The line is the `progressbar`, named by the card's title, its value text the step and the percent
 *  (`Page 59 of 110, 46 %`); the percent seen at the right is hidden from a screen reader. Steps are not announced. */
export function RunBlock({ step, pct, note, labelledBy }: RunBlockProps) {
  const box = useRef<HTMLDivElement>(null)
  const text = valueText(step, pct)
  // ProgressRow names its line by its label and gives the bare percent; this block's line is the card's
  // (spec 4.4 ARIA). Set after every commit, since the row writes its own value text on each.
  useLayoutEffect(() => {
    const bar = box.current?.querySelector(".pk-prog-t")
    bar?.setAttribute("aria-labelledby", labelledBy)
    bar?.setAttribute("aria-valuetext", text)
    box.current?.querySelector(".pk-prog-count")?.setAttribute("aria-hidden", "true")
  })
  return (
    <div className="pk-run" ref={box}>
      <ProgressRow state="run" label={step} value={pct} count={pctWords(pct)} />
      <p className="pk-run-note">{note}</p>
    </div>
  )
}
