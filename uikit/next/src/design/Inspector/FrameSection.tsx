import { type KeyboardEvent, useId } from "react"
import type { Key } from "react-aria-components"
import { ListBoxItem } from "../../ui/ListBox/ListBox"
import { NumberField } from "../../ui/NumberField/NumberField"
import { Section } from "../../ui/Section/Section"
import { Select } from "../../ui/Select/Select"
import { Switch } from "../../ui/Switch/Switch"
import type { FrameKey, OrderMove } from "../demo/inspector"
import { IconGroup, InspRow } from "./Inspector"

/* The Frame section (Designer spec rd-design 3 row FrameSection, 4.7; addendum rd-design-1: the Angle field reads
   the state as X and Y do; Studio `_design.js` `frameSec`, kit.css `.k-xy`, `.k-capline`; `05`): 274 tall. X, Y,
   W, H in mm (X on the frame's own page), Angle, Style, Order with `layer n of m`, Lock. A field commits on Enter
   or on leaving, clamped to its range; ↑ ↓ step 1, with Shift 10. Locked: the five fields off. The Style list and
   its three rows are D11's. */

export interface FrameSectionProps {
  /** The frame in mm, X on its own page. */
  mm: Readonly<Record<FrameKey, number>>
  /** Each number's range as the field reads it. */
  ranges: Readonly<Record<FrameKey, { min: number; max: number }>>
  onMm: (key: FrameKey, value: number) => void
  /** Degrees, as the state holds them. */
  angle: number
  onAngle: (value: number) => void
  style: Key
  onStyle: (key: Key) => void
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

/** The built-in styles (spec 4.10, `src/core/ops/frameLook.ts`); `Your own` and `Save as a style…` are D11's. */
const STYLES = [
  { id: "none", label: "None" },
  { id: "white-mat", label: "White mat" },
  { id: "hairline", label: "Hairline" },
  { id: "soft-corners", label: "Soft corners" },
] as const

const ANGLE = { min: -180, max: 180 }
const MM = { maximumFractionDigits: 1 } as const
const DEG = { style: "unit", unit: "degree", unitDisplay: "narrow", maximumFractionDigits: 1 } as const

/** A number into its range. The fields get no `minValue` / `maxValue`: React Aria would step from the minimum
 *  (18 + 1 = 18.5 when Y's minimum is −79.5), and the spec steps whole millimetres. */
const clamp = (v: number, range: { min: number; max: number }) => Math.min(range.max, Math.max(range.min, v))

/** Shift ↑ ↓ change a number by 10 (spec 4.7); the field's own arrows step 1. */
function bigStep(e: KeyboardEvent, value: number, range: { min: number; max: number }, set: (v: number) => void) {
  if (!e.shiftKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return
  e.preventDefault()
  e.stopPropagation()
  set(clamp(Math.round((value + (e.key === "ArrowUp" ? 10 : -10)) * 10) / 10, range))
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
      <Select label="Style" side="beside" selectedKey={props.style} onSelectionChange={(k) => { if (k !== null) props.onStyle(k) }}>
        {STYLES.map((s) => (
          <ListBoxItem key={s.id} id={s.id} textValue={s.label}>
            {s.label}
          </ListBoxItem>
        ))}
      </Select>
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
