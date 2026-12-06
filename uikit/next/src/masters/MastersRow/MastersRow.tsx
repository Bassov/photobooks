import { type PointerEvent, useId, useState } from "react"
import { Icon } from "../../ui/Icon/Icon"
import { MasterPaper } from "../MasterPaper/MasterPaper"
import "./MastersRow.css"

/** A master as the row shows it: its letter, its name, how many spreads use it. */
export interface RowMaster {
  letter: string
  name: string
  used: number
}

/** How many spreads use a master, in the row's words (Studio kit.js `usedOn`). */
export const usedOn = (n: number) => (n === 0 ? "not used yet" : `used on ${String(n)} ${n === 1 ? "spread" : "spreads"}`)

/** The letter after the highest one in the book (rd-masters Spec 4.1): A, B, then C; after Z, `AA`. */
export function nextLetter(letters: readonly string[]): string {
  // the letters as a spreadsheet's columns count: A = 1 … Z = 26, AA = 27
  const value = (l: string) => [...l].reduce((v, c) => v * 26 + c.charCodeAt(0) - 64, 0)
  let n = Math.max(0, ...letters.map(value)) + 1
  let out = ""
  while (n > 0) {
    const d = (n - 1) % 26
    out = String.fromCharCode(65 + d) + out
    n = (n - 1 - d) / 26
  }
  return out
}

/** The width of a master in the row (rd-masters Spec 3: 360 × 135, `New master` 180 × 135). */
const CELL = 360

/** A master in the row (Studio kit.css `.k-mcell`, `.k-mcell.is-hover`; rd-masters Spec 3 `MasterCell`): its
 *  `MasterPaper` on the paper's shadow and its label row, the letter and the name 8 px apart, then the count in
 *  `--ink-3`. Under the pointer the paper lifts 4 px on the whole book's hover shadow. */
export function MasterCell({ master, hovered }: { master: RowMaster; hovered?: boolean }) {
  return (
    <div className="pk-mcell" data-letter={master.letter} data-hovered={hovered || undefined}>
      <MasterPaper master={master.letter} width={CELL} />
      <div className="pk-mcell-label">
        <span className="pk-mcell-name">
          <i>{master.letter}</i>
          <span>{master.name}</span>
        </span>
        <span className="pk-mcell-count">{usedOn(master.used)}</span>
      </div>
    </div>
  )
}

/** The last cell of the row (Studio kit.css `.k-newmaster`; rd-masters Spec 3 `NewMasterCell`): `+ New master`,
 *  180 × 135 inside a 1 px ink 20 % edge; under the pointer ink 3.5 % and a `--edge-hover` edge. */
export function NewMasterCell({ onPress }: { onPress: () => void }) {
  return (
    <button type="button" className="pk-newmaster" onClick={onPress}>
      <span>
        <Icon name="plus" />
        New master
      </span>
    </button>
  )
}

export interface MastersRowProps {
  /** The book's masters in their order. */
  masters: readonly RowMaster[]
  /** The master drawn under the pointer as a scenario opens (MR02), by letter; the first real move hands over. */
  under?: string
  /** The row folded as the scenario opens. */
  folded?: boolean
}

/** The Masters row above the whole book in Design (Studio kit.css `.k-mrow`, `.k-mrow-h`, `.k-mgrid`; rd-masters
 *  hand-off 4.1, Spec 3 `MastersRow`, 4.1): the head (`Masters`, which folds the row, and the hint at the right
 *  end), the masters 18 px apart and `New master` last, wrapping 16 px apart (D10.11), a hairline under it. Folded
 *  it keeps its head and says how many masters the book has. Kit only: `New master` adds the next letter here
 *  (`Untitled`, not used yet); its menu, keys and opening are later items. */
export function MastersRow({ masters: start, under, folded: foldedAtStart = false }: MastersRowProps) {
  const id = useId()
  const [masters, setMasters] = useState(start)
  const [folded, setFolded] = useState(foldedAtStart)
  const [forced, setForced] = useState(under ?? null)
  const onPointerMove = (e: PointerEvent) => {
    if (forced === null || !(e.target instanceof Element)) return
    if (e.target.closest(".pk-mcell")?.getAttribute("data-letter") !== forced) setForced(null)
  }
  const n = masters.length
  return (
    <div className="pk-mrow" data-folded={folded || undefined} onPointerMove={onPointerMove}>
      <div className="pk-mrow-head">
        <button
          type="button"
          aria-expanded={!folded}
          aria-controls={id}
          onClick={() => {
            setFolded((f) => !f)
          }}
        >
          <Icon name={folded ? "right" : "down"} />
          <b>Masters</b>
        </button>
        <span className="pk-mrow-hint">
          {folded ? `${String(n)} ${n === 1 ? "master" : "masters"}` : "Drag onto a spread, or use the tag on a spread"}
        </span>
      </div>
      <div id={id} className="pk-mrow-cells" role="group" aria-label="Masters" hidden={folded}>
        {masters.map((m) => (
          <MasterCell key={m.letter} master={m} hovered={forced === m.letter} />
        ))}
        <NewMasterCell
          onPress={() => {
            setMasters((ms) => [...ms, { letter: nextLetter(ms.map((m) => m.letter)), name: "Untitled", used: 0 }])
          }}
        />
      </div>
    </div>
  )
}
