import { type KeyboardEvent, useState } from "react"
import { Inspector, InspectorHeader } from "../../design/Inspector/Inspector"
import { clampGrid, type GridKey, gridValue } from "../../design/demo/spreadPanel"
import { Link } from "../../ui/Link/Link"
import { NumberField } from "../../ui/NumberField/NumberField"
import { Section } from "../../ui/Section/Section"
import { Switch } from "../../ui/Switch/Switch"
import { TextField } from "../../ui/TextField/TextField"
import { gridOfMaster, type Master, numbersOn, sameOn } from "../demo/masters"
import { usedOn } from "../MastersRow/MastersRow"
import "./MasterInspector.css"

/* The panel of a master being edited (rd-masters Spec 3 `MasterInspector`, 4.4; Studio `_insp.js` `master`,
   `_masters.js` `masterInsp`; `10`, `10b`): rd-design's `Inspector` and `InspectorHeader` as they are, header 65.9
   (`Master A`, `Default, used on 11 spreads`); `Name` 77 (one field 268 × 28); `Grid` 336.2: rd-design's
   `GridSection` with no `From master` / `Custom` and no `Reset to master` (a master's grid is its own), composed here
   from the same parts because `GridSection` has no such state yet; `Page numbers` 131.1: `Show on this master`, the
   note `In the outer corners, as 1, 2, 3` and `Change in Book settings`; with the switch off 101.1, the note `Its
   spreads print no page numbers` and no link. Every change reaches the master, its picture and its spreads at once. */

export interface MasterInspectorProps {
  master: Master
  /** How many spreads take it (the header's second line). */
  used: number
  /** The Name field kept (Enter or leaving), trimmed and not empty. */
  onRename: (name: string) => void
  /** `Show on this master`. */
  onNumbers: (on: boolean) => void
  /** A typed grid number, as rd-design's ranges allow it. */
  onGrid: (key: GridKey, value: number) => void
  /** `Same on all sides`. */
  onSame: (same: boolean) => void
}

const BLOCKS: readonly (readonly { key: GridKey; label: string; unit?: string }[])[] = [
  [
    { key: "cols", label: "Columns" },
    { key: "rows", label: "Rows" },
    { key: "gutter", label: "Gutter", unit: "mm" },
    { key: "rowGap", label: "Row gap", unit: "mm" },
  ],
  [
    { key: "top", label: "Top", unit: "mm" },
    { key: "bottom", label: "Bottom", unit: "mm" },
    { key: "inside", label: "Inside", unit: "mm" },
    { key: "outside", label: "Outside", unit: "mm" },
  ],
]
const MM = { maximumFractionDigits: 1 } as const
const COUNT = { maximumFractionDigits: 0 } as const

/** The master's name in place: Enter or leaving keeps it (trimmed), Esc or an empty field leaves the old one (Spec
 *  4.4, as `NameInPlace`). Esc that ends typing does not leave the master. */
function NameField({ name, onRename }: { name: string; onRename: (name: string) => void }) {
  const [draft, setDraft] = useState(name)
  const [was, setWas] = useState(name)
  if (was !== name) {
    setWas(name)
    setDraft(name)
  }
  const keep = () => {
    const t = draft.trim()
    if (t && t !== name) onRename(t)
    else setDraft(name)
  }
  return (
    <div
      onKeyDown={(e) => {
        if (e.key === "Enter") keep()
        else if (e.key === "Escape" && draft !== name) {
          e.preventDefault()
          setDraft(name)
        }
      }}
    >
      <TextField aria-label="Name" value={draft} onChange={setDraft} onBlur={keep} />
    </div>
  )
}

export function MasterInspector({ master, used, onRename, onNumbers, onGrid, onSame }: MasterInspectorProps) {
  const grid = gridOfMaster(master)
  const numbers = numbersOn(master)
  const bigStep = (e: KeyboardEvent, key: GridKey) => {
    if (!e.shiftKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return
    e.preventDefault()
    e.stopPropagation()
    onGrid(key, clampGrid(key, gridValue(grid, key) + (e.key === "ArrowUp" ? 10 : -10)))
  }
  const block = (fields: (typeof BLOCKS)[number]) => (
    <div className="pk-insp-g2 pk-insp-grid">
      {fields.map(({ key, label, unit }) => (
        <div
          key={key}
          onKeyDownCapture={(e) => {
            bigStep(e, key)
          }}
        >
          <NumberField
            label={label}
            unit={unit}
            value={gridValue(grid, key)}
            formatOptions={unit ? MM : COUNT}
            onChange={(v) => {
              if (!Number.isNaN(v)) onGrid(key, v)
            }}
          />
        </div>
      ))}
    </div>
  )
  return (
    <Inspector
      header={
        <InspectorHeader icon="spread" title={`Master ${master.letter}`} sub={`${master.name}, ${usedOn(used)}`} />
      }
    >
      <Section title="Name">
        <NameField key={master.letter} name={master.name} onRename={onRename} />
      </Section>
      <Section title="Grid">
        {block(BLOCKS[0] ?? [])}
        <div className="pk-insp-subhead">Margins</div>
        {block(BLOCKS[1] ?? [])}
        <Switch className="pk-insp-switch" isSelected={sameOn(master)} onChange={onSame}>
          Same on all sides
        </Switch>
      </Section>
      <Section title="Page numbers">
        <Switch className="pk-insp-switch" isSelected={numbers} onChange={onNumbers}>
          Show on this master
        </Switch>
        {numbers ? (
          <>
            <p className="pk-mi-note">In the outer corners, as 1, 2, 3</p>
            <div className="pk-insp-links">
              {/* Book settings is rd-settings' (not in this kit stage yet): the link goes nowhere here */}
              <Link onPress={() => undefined}>Change in Book settings</Link>
            </div>
          </>
        ) : (
          <p className="pk-mi-note">Its spreads print no page numbers</p>
        )}
      </Section>
    </Inspector>
  )
}
