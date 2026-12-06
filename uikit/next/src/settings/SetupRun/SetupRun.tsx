import { Icon } from "../../ui/Icon/Icon"
import { Spinner } from "../../ui/Spinner/Spinner"
import "./SetupRun.css"

export interface SetupRunRow {
  text: string
  /** Set in the code face after the text (the bucket's name). */
  code?: string
}

export interface SetupRunProps {
  /** The list's name for a screen reader. */
  label: string
  rows: readonly SetupRunRow[]
  /** The row in hand (or the one that failed). */
  at: number
  /** The row in hand failed: its reason stands under it. */
  reason?: string
  /** The hidden word before each row. */
  words: { done: string; now: string; todo: string; failed: string }
}

type RowState = "done" | "now" | "todo" | "failed"

function Mark({ state }: { state: RowState }) {
  if (state === "done") return <Icon name="tick" />
  if (state === "failed") return <Icon name="tri" />
  if (state === "now")
    return (
      <i className="pk-set-run-mark" aria-hidden="true">
        <Spinner />
      </i>
    )
  return <i className="pk-set-run-mark pk-set-run-dot" aria-hidden="true" />
}

/** Step 3's run (Designer spec rd-settings 3, 4.4; Studio kit.css `.k-sstep-b .k-check`, `_settings.js` `runRows`):
 *  rd-finish's check list in look, rows 29 at 13 / 500 between hairlines, one under the last. Done: the tick; in
 *  hand: the ring; to come: the 4 px dot, `--ink-3`; failed: the triangle, 600, its reason under it 24 in
 *  (`role="alert"`). Each row has a hidden word for its mark; the rows are not announced one by one. rd-finish's
 *  `CheckList` has no row in hand or to come, so the run is its own list. */
export function SetupRun({ label, rows, at, reason, words }: SetupRunProps) {
  return (
    <ul className="pk-set-run" aria-label={label}>
      {rows.map((r, i) => {
        const state: RowState = i < at ? "done" : i > at ? "todo" : reason !== undefined ? "failed" : "now"
        return (
          <li key={r.text} data-state={state}>
            <div className="pk-set-run-row">
              <Mark state={state} />
              <span className="pk-set-said">{`${words[state]} `}</span>
              <span className="pk-set-run-t">
                {r.text}
                {r.code ? <code>{r.code}</code> : null}
              </span>
            </div>
            {state === "failed" ? (
              <p className="pk-set-run-why" role="alert">
                {reason}
              </p>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
