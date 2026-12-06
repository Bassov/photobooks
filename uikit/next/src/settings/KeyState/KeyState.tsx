import { ResultList } from "../../finish/CheckList/CheckList"
import { FailBlock } from "../../finish/FailBlock/FailBlock"
import "./KeyState.css"

export interface KeyStateProps {
  /** The list's name for a screen reader. */
  label: string
  /** The state's word (`Connected`). */
  state: string
  /** At the right, 11.5 `--ink-2`: when the key was last checked. */
  facts: string
  /** A check of the kept key failed: the fail block stands in the row's place. */
  failed?: { head: string; reason: string }
}

/** The kept key's state, the first row of the connected page (Designer spec rd-settings 3; Studio kit.css
 *  `.k-check.is-state`, `.k-statefail`; `14e`, `50` fig 4): rd-finish's check row 40 tall between hairlines, the
 *  tick, the state in 600, the facts at the right, 4 under. Failed: rd-finish's fail block in its place, padding
 *  11 0 12 between hairlines. */
export function KeyState({ label, state, facts, failed }: KeyStateProps) {
  return (
    <div className="pk-set-state" data-failed={failed ? "" : undefined}>
      {failed ? (
        <FailBlock head={failed.head} reason={failed.reason} />
      ) : (
        <ResultList label={label} rows={[{ kind: "fine", text: state, facts }]} />
      )}
    </div>
  )
}
