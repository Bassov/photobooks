import { type KeyboardEvent, useId } from "react"
import type { Key } from "react-aria-components"
import { ListBoxItem, ListBoxRule, ListBoxSection } from "../../ui/ListBox/ListBox"
import { NumberField } from "../../ui/NumberField/NumberField"
import { Section } from "../../ui/Section/Section"
import { Select } from "../../ui/Select/Select"
import { Switch } from "../../ui/Switch/Switch"
import type { FrameKey, OrderMove } from "../demo/inspector"
import { BUILT_IN_STYLES, STYLE_RANGES, type StyleLook } from "../demo/limits"
import { type OwnStyle, SAVE_ROW } from "../demo/styles"
import { IconGroup, InspRow } from "./Inspector"

/* The Frame section (Designer spec rd-design 3 row FrameSection, 4.7; addendum rd-design-1: the Angle field reads
   the state as X and Y do; Studio `_design.js` `frameSec`, `styleMenu`, kit.css `.k-xy`, `.k-capline`; `05`,
   `38`): 274 tall, 382 with a style. X, Y, W, H in mm (X on the frame's own page), Angle, Style, Order with
   `layer n of m`, Lock. A field commits on Enter or on leaving, clamped to its range; ↑ ↓ step 1, with Shift 10
   (Line 0.1 and 1). Locked: the five fields off. The Style list (hand-off 4.7, D11): `None`, the three built-in
   styles, a rule, `Your own` with the user's styles, a rule, `Save as a style…`, which opens the dialog and keeps
   the choice; any style but None adds `Mat`, `Line`, `Corners` in mm; a number changed by hand keeps the name. */

export interface FrameSectionProps {
  /** The frame in mm, X on its own page. */
  mm: Readonly<Record<FrameKey, number>>
  /** Each number's range as the field reads it. */
  ranges: Readonly<Record<FrameKey, { min: number; max: number }>>
  onMm: (key: FrameKey, value: number) => void
  /** Degrees, as the state holds them. */
  angle: number
  onAngle: (value: number) => void
  /** The frame's style: `none`, a built-in id or an own id. */
  style: string
  onStyle: (key: string) => void
  /** The user's styles (`Your own`). */
  own: readonly OwnStyle[]
  /** The style's three numbers in mm, as the frame has them. */
  look: StyleLook
  onLook: (key: keyof StyleLook, value: number) => void
  /** `Save as a style…` was chosen. */
  onSaveAs: () => void
  /** The list stands open at the start (a scenario's still, IN07). */
  listOpen?: boolean
  /** `layer 2 of 6`; the frame at the back or the front turns its two commands off. */
  layer: string
  atBack: boolean
  atFront: boolean
  onOrder: (move: OrderMove) => void
  locked: boolean
  onLocked: (locked: boolean) => void
}

const XYWH: readonly { key: FrameKey; label: string }[] = [
  { key: "x", label: "X" },
  { key: "y", label: "Y" },
  { key: "w", label: "W" },
  { key: "h", label: "H" },
]

/** The style's rows (hand-off 4.7): Line steps 0.1, with Shift 1 (spec 4.7). */
const LOOK: readonly { key: keyof StyleLook; label: string; step: number }[] = [
  { key: "mat", label: "Mat", step: 1 },
  { key: "line", label: "Line", step: 0.1 },
  { key: "corners", label: "Corners", step: 1 },
]

const ANGLE = { min: -180, max: 180 }
const MM = { maximumFractionDigits: 1 } as const
const DEG = { style: "unit", unit: "degree", unitDisplay: "narrow", maximumFractionDigits: 1 } as const

/** A number into its range. The fields get no `minValue` / `maxValue`: React Aria would step from the minimum
 *  (18 + 1 = 18.5 when Y's minimum is −79.5), and the spec steps whole millimetres. */
const clamp = (v: number, range: { min: number; max: number }) => Math.min(range.max, Math.max(range.min, v))

/** Shift ↑ ↓ change a number by ten steps (spec 4.7: 10, Line 1); the field's own arrows step one. */
function bigStep(
  e: KeyboardEvent,
  value: number,
  range: { min: number; max: number },
  set: (v: number) => void,
  big = 10,
) {
  if (!e.shiftKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return
  e.preventDefault()
  e.stopPropagation()
  set(clamp(Math.round((value + (e.key === "ArrowUp" ? big : -big)) * 10) / 10, range))
}

export function FrameSection(props: FrameSectionProps) {
  const { mm, ranges, onMm, angle, onAngle, locked } = props
  const orderId = useId()
  return (
    <Section title="Frame">
      <div className="pk-insp-g2">
        {XYWH.map(({ key, label }) => (
          <div
            key={key}
            className="pk-insp-xy"
            onKeyDownCapture={(e) => {
              bigStep(e, mm[key], ranges[key], (v) => {
                onMm(key, v)
              })
            }}
          >
            <NumberField
              label={label}
              side="beside"
              labelWidth={10}
              unit="mm"
              value={mm[key]}
              formatOptions={MM}
              isDisabled={locked}
              onChange={(v) => {
                if (!Number.isNaN(v)) onMm(key, clamp(v, ranges[key]))
              }}
            />
          </div>
        ))}
      </div>
      <div
        onKeyDownCapture={(e) => {
          bigStep(e, angle, ANGLE, onAngle)
        }}
      >
        <NumberField
          label="Angle"
          side="beside"
          value={angle}
          formatOptions={DEG}
          isDisabled={locked}
          onChange={(v) => {
            if (!Number.isNaN(v)) onAngle(clamp(v, ANGLE))
          }}
        />
      </div>
      <Select
        label="Style"
        side="beside"
        selectedKey={props.style}
        defaultOpen={props.listOpen}
        onSelectionChange={(k: Key | null) => {
          if (k === SAVE_ROW) props.onSaveAs()
          else if (k !== null) props.onStyle(String(k))
        }}
      >
        <ListBoxItem id="none">None</ListBoxItem>
        {BUILT_IN_STYLES.map((s) => (
          <ListBoxItem key={s.id} id={s.id}>
            {s.name}
          </ListBoxItem>
        ))}
        <ListBoxRule />
        <ListBoxSection title="Your own">
          {props.own.map((s) => (
            <ListBoxItem key={s.id} id={s.id}>
              {s.name}
            </ListBoxItem>
          ))}
        </ListBoxSection>
        <ListBoxRule />
        <ListBoxItem id={SAVE_ROW}>Save as a style…</ListBoxItem>
      </Select>
      {props.style === "none"
        ? null
        : LOOK.map(({ key, label, step }) => (
            <div
              key={key}
              onKeyDownCapture={(e) => {
                bigStep(e, props.look[key], STYLE_RANGES[key], (v) => { props.onLook(key, v) }, step * 10)
              }}
            >
              <NumberField
                label={label}
                side="beside"
                unit="mm"
                value={props.look[key]}
                step={step}
                formatOptions={MM}
                onChange={(v) => {
                  if (!Number.isNaN(v)) props.onLook(key, clamp(v, STYLE_RANGES[key]))
                }}
              />
            </div>
          ))}
      <InspRow label="Order" labelId={orderId}>
        <IconGroup
          aria-labelledby={orderId}
          commands={[
            { id: "front", icon: "toFront", label: "Bring to front", isDisabled: props.atFront },
            { id: "forward", icon: "forward", label: "Bring forward", isDisabled: props.atFront },
            { id: "backward", icon: "backward", label: "Send backward", isDisabled: props.atBack },
            { id: "back", icon: "toBack", label: "Send to back", isDisabled: props.atBack },
          ]}
          onCommand={(id) => {
            props.onOrder(id as OrderMove)
          }}
        />
      </InspRow>
      <div className="pk-insp-capline">{props.layer}</div>
      <Switch className="pk-insp-switch" isSelected={locked} onChange={props.onLocked}>
        Lock
      </Switch>
    </Section>
  )
}
