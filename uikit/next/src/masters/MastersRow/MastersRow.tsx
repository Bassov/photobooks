import { type PointerEvent, useEffect, useId, useRef, useState } from "react"
import { Icon } from "../../ui/Icon/Icon"
import { MasterMenu } from "../MasterMenu/MasterMenu"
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

export interface MasterCellProps {
  master: RowMaster
  /** Drawn under the pointer (MR02, MR03). */
  hovered?: boolean
  isDefault: boolean
  menuOpen: boolean
  onMenuOpenChange: (open: boolean) => void
  tipOpen?: boolean
  onDefault: () => void
  onDelete: () => void
}

/** A master in the row (Studio kit.css `.k-mcell`, `.k-mcell.is-hover`; kit.js `masterCell`; rd-masters Spec 3
 *  `MasterCell`): its `MasterPaper` on the paper's shadow and its label row, the letter and the name 8 px apart,
 *  then the count in `--ink-3` and "…" at the right end, which opens `MasterMenu`; a right click on the cell opens
 *  it too (Spec 4.1). Under the pointer the paper lifts 4 px on the whole book's hover shadow. */
export function MasterCell({
  master,
  hovered,
  isDefault,
  menuOpen,
  onMenuOpenChange,
  tipOpen,
  onDefault,
  onDelete,
}: MasterCellProps) {
  return (
    <div
      className="pk-mcell"
      data-letter={master.letter}
      data-hovered={hovered || undefined}
      onContextMenu={(e) => {
        e.preventDefault()
        onMenuOpenChange(true)
      }}
    >
      <MasterPaper master={master.letter} width={CELL} />
      <div className="pk-mcell-label">
        <span className="pk-mcell-name">
          <i>{master.letter}</i>
          <span>{master.name}</span>
        </span>
        <span className="pk-mcell-count">{usedOn(master.used)}</span>
        <MasterMenu
          letter={master.letter}
          name={master.name}
          isDefault={isDefault}
          isOpen={menuOpen}
          onOpenChange={onMenuOpenChange}
          tipOpen={tipOpen}
          onDefault={onDefault}
          onDelete={onDelete}
        />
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
  /** The master new spreads take: its menu has the tick and its `Delete` is off. */
  def: string
  /** The master drawn under the pointer as a scenario opens (MR02), by letter; the first real move hands over. */
  under?: string
  /** The row folded as the scenario opens. */
  folded?: boolean
  /** The master whose menu is open as the scenario opens (MR03, MR04), and its off row's tooltip (MR04). */
  menuAt?: string
  tipOpen?: boolean
  /** `New master`. */
  onNew: () => void
  /** `Default for new spreads` on another master. */
  onDefault: (letter: string) => void
  /** `Delete` on a master that is not the default. */
  onDelete: (letter: string) => void
}

/** The Masters row above the whole book in Design (Studio kit.css `.k-mrow`, `.k-mrow-h`, `.k-mgrid`; rd-masters
 *  hand-off 4.1, Spec 3 `MastersRow`, 4.1): the head (`Masters`, which folds the row, and the hint at the right
 *  end), the masters 18 px apart and `New master` last, wrapping 16 px apart (D10.11), a hairline under it. Folded
 *  it keeps its head and says how many masters the book has. The book's masters are the demo's (`masterOps`); a
 *  master deleted from its menu hands focus to the "…" of the master before it. Rename, keys and opening are later
 *  items. */
export function MastersRow({
  masters,
  def,
  under,
  folded: foldedAtStart = false,
  menuAt,
  tipOpen = false,
  onNew,
  onDefault,
  onDelete,
}: MastersRowProps) {
  const id = useId()
  const cellsRef = useRef<HTMLDivElement>(null)
  const [folded, setFolded] = useState(foldedAtStart)
  const [forced, setForced] = useState(under ?? null)
  const [open, setOpen] = useState(menuAt ?? null)
  const [focusAfter, setFocusAfter] = useState<string | null>(null)
  const onPointerMove = (e: PointerEvent) => {
    if (forced === null || !(e.target instanceof Element)) return
    if (e.target.closest(".pk-mcell")?.getAttribute("data-letter") !== forced) setForced(null)
  }
  // focus goes to the cell before the deleted one (Spec 4.1): its "…" until the cells take focus (M4)
  useEffect(() => {
    if (focusAfter === null) return
    cellsRef.current?.querySelector<HTMLElement>(`.pk-mcell[data-letter="${focusAfter}"] .pk-iconbtn`)?.focus()
  }, [focusAfter, masters])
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
      <div ref={cellsRef} id={id} className="pk-mrow-cells" role="group" aria-label="Masters" hidden={folded}>
        {masters.map((m, i) => (
          <MasterCell
            key={m.letter}
            master={m}
            hovered={forced === m.letter}
            isDefault={m.letter === def}
            menuOpen={open === m.letter}
            onMenuOpenChange={(o) => {
              setOpen(o ? m.letter : null)
            }}
            tipOpen={tipOpen && menuAt === m.letter}
            onDefault={() => {
              onDefault(m.letter)
            }}
            onDelete={() => {
              setFocusAfter(masters[i - 1]?.letter ?? masters[i + 1]?.letter ?? null)
              onDelete(m.letter)
            }}
          />
        ))}
        <NewMasterCell onPress={onNew} />
      </div>
    </div>
  )
}
