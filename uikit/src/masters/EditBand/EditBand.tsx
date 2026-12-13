import "./EditBand.css"

export interface EditBandProps {
  /** The master being edited (its letter). */
  master: string
  /** How many spreads take it. */
  used: number
  /** `Done`: back to where the master was opened from. */
  onDone: () => void
}

/** Hand-off rd-masters 4.4: what a change of the master reaches. */
export function usedSentence(used: number): string {
  if (used === 0) return "No spread uses it yet"
  return `Changes appear on ${String(used)} ${used === 1 ? "spread" : "spreads"}`
}

/** The band over a master being edited (rd-masters Spec 3 `EditBand`, 4.4; Studio kit.css `.k-band`,
 *  `_masters.js` `band`): the table's width × 40 at its top, ink; `Editing master A`, 8 px, what a change reaches,
 *  `Done` at the right end. A status once on entering (`role="status"`, read with its words). */
export function EditBand({ master, used, onDone }: EditBandProps) {
  return (
    <div className="pk-band" role="status">
      <b>{`Editing master ${master}`}</b>
      <span>{usedSentence(used)}</span>
      <button type="button" className="pk-band-done" onClick={onDone}>
        Done
      </button>
    </div>
  )
}
