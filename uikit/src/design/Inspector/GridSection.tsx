import type { KeyboardEvent } from "react"
import { Link } from "../../ui/Link/Link"
import { NumberField } from "../../ui/NumberField/NumberField"
import { Section } from "../../ui/Section/Section"
import { Segmented } from "../../ui/Segmented/Segmented"
import { Switch } from "../../ui/Switch/Switch"
import { clampGrid, type GridKey, type GridSource } from "./grid"

/* The Grid section of a spread (Designer spec rd-design 3 row GridSection, 4.7; hand-off 4.7 "Spread, at rest";
   Studio `_insp.js` `gridFields`, `_design.js` `spreadSecs`, kit.css `.k-wf`, `.k-g2`, `.k-sub`, `.k-dot`,
   `.k-fld.is-read`; `06`, `06c`, `38`). `From master` / `Custom` 268 × 30; two blocks of four numbers (the word
   12 / 500 `--ink-2` over a 130 × 28 field, 5 apart); `Margins`. From master the numbers are read: `--ink-2` with a
   `--hair` edge, not typed, no `Same on all sides`, no `Reset to master` (338.2 tall). Custom: the fields open, a
   number of the spread's own marked with a dot, `Same on all sides`, `Reset to master` (404.2). With no master
   `From master` is off and the link goes (374.2). A number commits on Enter or on leaving, the nearest allowed one;
   ↑ ↓ step 1, with Shift 10. */

export interface GridSectionProps {
  /** `null`: the spread has no master. */
  master: string | null
  source: GridSource
  onSource: (source: GridSource) => void
  /** The eight numbers shown. */
  values: Readonly<Record<GridKey, number>>
  onValue: (key: GridKey, value: number) => void
  /** A number of the spread's own that differs from the master's. */
  differs: (key: GridKey) => boolean
  same: boolean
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

/** Shift ↑ ↓ change a number by 10 (spec 4.7); the field's own arrows step 1. */
function bigStep(e: KeyboardEvent, key: GridKey, value: number, set: (v: number) => void) {
  if (!e.shiftKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return
  e.preventDefault()
  e.stopPropagation()
  set(clampGrid(key, value + (e.key === "ArrowUp" ? 10 : -10)))
}

export function GridSection({ master, source, onSource, values, onValue, differs, same, onSame }: GridSectionProps) {
  const read = master !== null && source === "master"
  const block = (fields: (typeof BLOCKS)[number]) => (
    <div className="pk-insp-g2 pk-insp-grid" data-read={read ? "" : undefined}>
      {fields.map(({ key, label, unit }) => (
        <div
          key={key}
          onKeyDownCapture={(e) => {
            if (!read)
              bigStep(e, key, values[key], (v) => {
                onValue(key, v)
              })
          }}
        >
          <NumberField
            label={
              differs(key) ? (
                <>
                  {label}
                  <span className="pk-insp-dot" role="img" aria-label={`differs from master ${master ?? ""}`} title={`Differs from master ${master ?? ""}`} />
                </>
              ) : (
                label
              )
            }
            {...(unit ? { unit } : {})}
            value={values[key]}
            formatOptions={unit ? MM : COUNT}
            isReadOnly={read}
            onChange={(v) => {
              if (!Number.isNaN(v)) onValue(key, clampGrid(key, v))
            }}
          />
        </div>
      ))}
    </div>
  )
  return (
    <Section title="Grid">
      <div className="pk-insp-wide">
        <Segmented
          aria-label="Grid from"
          items={[
            { id: "master", label: "From master", isDisabled: master === null },
            { id: "custom", label: "Custom" },
          ]}
          selectedKey={master === null ? "custom" : source}
          onSelectionChange={(k) => {
            onSource(k === "master" ? "master" : "custom")
          }}
        />
      </div>
      {block(BLOCKS[0] ?? [])}
      <div className="pk-insp-subhead">Margins</div>
      {block(BLOCKS[1] ?? [])}
      {read ? null : (
        <Switch className="pk-insp-switch" isSelected={same} onChange={onSame}>
          Same on all sides
        </Switch>
      )}
      {read || master === null ? null : (
        <div className="pk-insp-links">
          <Link
            onPress={() => {
              onSource("master")
            }}
          >
            Reset to master
          </Link>
        </div>
      )}
    </Section>
  )
}
