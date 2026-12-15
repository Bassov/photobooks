import { type CSSProperties, type KeyboardEvent, useCallback, useContext, useEffect, useRef, useState } from "react"
import { DialogTrigger } from "react-aria-components"
import { Inspector, InspectorHeader } from "../../design/Inspector/Inspector"
import { SizePopoverContext } from "../../frame/SizeButton/sizePopover"
import { clampGrid, type GridKey, gridValue } from "../../design/Inspector/grid"
import type { DesignGrid } from "../../design/types"
import { Link } from "../../ui/Link/Link"
import { NumberField } from "../../ui/NumberField/NumberField"
import { Section } from "../../ui/Section/Section"
import { Switch } from "../../ui/Switch/Switch"
import { TextField } from "../../ui/TextField/TextField"
import { usedOn } from "../MastersRow/MastersRow"
import type { Master } from "../types"
import "./MasterInspector.css"

/* The panel of a master being edited (rd-masters Spec 3 `MasterInspector`, 4.4; Studio `_insp.js` `master`,
   `_masters.js` `masterInsp`; `10`, `10b`): rd-design's `Inspector` and `InspectorHeader` as they are, header 65.9
   (`Master A`, `Default, used on 11 spreads`); `Name` 77 (one field 268 × 28); `Grid` 336.2: rd-design's
   `GridSection` with no `From master` / `Custom` and no `Reset to master` (a master's grid is its own), composed here
   from the same parts because `GridSection` has no such state yet; `Page numbers` 131.1: `Show on this master`, the
   note `In the outer corners, as 1, 2, 3` and `Change in Book settings`; with the switch off 101.1, the note `Its
   spreads print no page numbers` and no link. Every change reaches the master, its picture and its spreads at once. */

export interface MasterInspectorProps {
  /** The master's letter and name (the header, the Name field). */
  master: Pick<Master, "letter" | "name">
  /** The master's grid as it stands (the eight numbers of Grid). */
  grid: DesignGrid
  /** `Same on all sides`. */
  same: boolean
  /** `Show on this master`. */
  numbers: boolean
  /** How many spreads take it (the header's second line). */
  used: number
  /** `Change in Book settings` drawn off: no Book settings to open yet. */
  off?: boolean
  /** A master just made: the Name field has the keyboard, its name picked (ink 16 %) to be typed over. */
  picked?: boolean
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
 *  4.4, as `NameInPlace`). Esc ends typing (Spec 4.4: first ends typing, then leaves), so it does not leave the
 *  master. `picked`: a master just made opens with its name picked, to be typed over (hand-off 4.4 `10d`). */
function NameField({ name, picked, onRename }: { name: string; picked: boolean; onRename: (name: string) => void }) {
  const [draft, setDraft] = useState(name)
  const [was, setWas] = useState(name)
  const wrap = useRef<HTMLDivElement>(null)
  if (was !== name) {
    setWas(name)
    setDraft(name)
  }
  const [whole, setWhole] = useState<CSSProperties | null>(null)
  // the whole name picked in the focused field: the Studio's picked text (`.k-picked-text`) laid over it, which
  // reaches 3 px above and under the text's box (an input's own selection paints the text's box alone)
  const look = useCallback(() => {
    const host = wrap.current
    const input = host?.querySelector("input")
    if (!host || !input) return
    const all =
      document.activeElement === input &&
      input.value !== "" &&
      input.selectionStart === 0 &&
      input.selectionEnd === input.value.length
    if (!all) {
      setWhole(null)
      return
    }
    const h = host.getBoundingClientRect()
    const r = input.getBoundingClientRect()
    const cs = getComputedStyle(input)
    setWhole({
      left: r.left - h.left,
      top: r.top - h.top + r.height / 2,
      maxWidth: r.width,
      fontFamily: cs.fontFamily,
      fontSize: cs.fontSize,
      fontWeight: cs.fontWeight,
      letterSpacing: cs.letterSpacing,
    })
  }, [])
  useEffect(() => {
    if (!picked) return
    const input = wrap.current?.querySelector("input")
    input?.focus()
    input?.select()
    look()
  }, [picked, look])
  // Esc restores the name and lets go of the field: the blur that follows keeps nothing
  const dropped = useRef(false)
  const keep = () => {
    if (dropped.current) {
      dropped.current = false
      return
    }
    const t = draft.trim()
    if (t && t !== name) onRename(t)
    else setDraft(name)
  }
  return (
    <div
      ref={wrap}
      className="pk-mi-name"
      data-picked={whole ? "" : undefined}
      onSelect={look}
      onBlur={look}
      onKeyDown={(e) => {
        if (e.key === "Enter") keep()
        else if (e.key === "Escape") {
          e.preventDefault()
          setDraft(name)
          if (e.target instanceof HTMLElement) {
            dropped.current = true
            e.target.blur()
            dropped.current = false
          }
        }
      }}
    >
      <TextField aria-label="Name" value={draft} onChange={setDraft} onBlur={keep} />
      {whole ? (
        <span className="pk-mi-picked" style={whole} aria-hidden="true">
          {draft}
        </span>
      ) : null}
    </div>
  )
}

/** `Change in Book settings`: where the demo gives the size button its Book settings (`SizePopoverContext`), the
 *  link opens that same popover with its Page numbers group scrolled into view; Esc or a click outside closes it and
 *  the master stays open. Without one (a specimen) the link goes nowhere; `off` draws it off. */
function BookSettingsLink({ off }: { off: boolean }) {
  const pop = useContext(SizePopoverContext)
  if (off) return <Link isDisabled>Change in Book settings</Link>
  if (!pop) return <Link onPress={() => undefined}>Change in Book settings</Link>
  return (
    <DialogTrigger
      onOpenChange={(open) => {
        if (open) requestAnimationFrame(showNumbers)
      }}
    >
      <Link>Change in Book settings</Link>
      {pop.popover}
    </DialogTrigger>
  )
}

/** The open Book settings' `Page numbers` group, scrolled into its popover's view. */
function showNumbers() {
  const group = [...document.querySelectorAll(".pk-bs .pk-bs-grp")].find(
    (g) => g.querySelector(".pk-bs-h")?.textContent === "Page numbers",
  )
  group?.scrollIntoView({ block: "nearest" })
}

export function MasterInspector({
  master,
  grid,
  same,
  numbers,
  used,
  off = false,
  picked = false,
  onRename,
  onNumbers,
  onGrid,
  onSame,
}: MasterInspectorProps) {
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
        <NameField key={master.letter} name={master.name} picked={picked} onRename={onRename} />
      </Section>
      <Section title="Grid">
        {block(BLOCKS[0] ?? [])}
        <div className="pk-insp-subhead">Margins</div>
        {block(BLOCKS[1] ?? [])}
        <Switch className="pk-insp-switch" isSelected={same} onChange={onSame}>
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
              <BookSettingsLink off={off} />
            </div>
          </>
        ) : (
          <p className="pk-mi-note">Its spreads print no page numbers</p>
        )}
      </Section>
    </Inspector>
  )
}
