import { useLayoutEffect, useState } from "react"
import { createPortal } from "react-dom"
import { Inspector, InspectorHeader } from "../../design/Inspector/Inspector"
import { type FromPhoto, type TextAlign, TextSection, type TextStyle } from "../../design/Inspector/TextSection"
import type { FrameKey } from "../../design/Inspector/values"
import { Link } from "../../ui/Link/Link"
import { NumberField } from "../../ui/NumberField/NumberField"
import { Section } from "../../ui/Section/Section"
import { Switch } from "../../ui/Switch/Switch"
import "./ChangedPanel.css"

/* The inspector of an item changed on this spread, as drawn (rd-masters M13; Spec 3 "Changed item's panel", hand-off
   4.5; Studio `_masters.js` `changedTextInsp`, `headText({ reset: true })`, `placeSec`; `06e`; rd-prod-w4 KM4: the
   drawn part of `masters/demo/ChangedPanel.tsx`, every value by props): the header `Text` and its second line;
   rd-design's Text section ending with the two ways back, `Reset to master` and `Hide on this spread`, 16 px apart;
   the Frame section with X, Y, W, H, `Angle` and `Lock` only: no Style, no Order (the item keeps its place in the
   master's order, under the spread's own frames). Composed from rd-design's exports, which it does not change: the
   two links go into the Text section's body, and the Frame section is built from the same fields as rd-design's
   `FrameSection`. The host keeps every value. */

const XYWH: readonly { key: FrameKey; label: string }[] = [
  { key: "x", label: "X" },
  { key: "y", label: "Y" },
  { key: "w", label: "W" },
  { key: "h", label: "H" },
]
const MM = { maximumFractionDigits: 1 } as const
const DEG = { style: "unit", unit: "degree", unitDisplay: "narrow", maximumFractionDigits: 1 } as const

export interface ChangedPanelProps {
  /** The header's second line: `Page 8, changed from master A` (a kept frame: its page only, `Page 8`). */
  sub: string
  /** The Text section: the style, the alignment and the field's words (a live part as its chip). */
  style: TextStyle
  onStyle: (style: TextStyle) => void
  align: TextAlign
  onAlign: (align: TextAlign) => void
  text: string
  onText: (text: string) => void
  /** The photo frames `From photo` names, and the one picked (`null`: none). */
  photos: readonly FromPhoto[]
  from: string | null
  onFrom?: (id: string) => void
  /** The two ways back at the end of the Text section; `false` for a frame kept when the spread took another
   *  master (rd-masters M250: no way back to a master). */
  links: boolean
  onReset: () => void
  onHide: () => void
  /** The Frame section: X, Y, W, H in millimetres, the angle in degrees, `Lock` (the fields off while on). */
  mm: Readonly<Record<FrameKey, number>>
  onMm: (key: FrameKey, mm: number) => void
  angle: number
  onAngle: (angle: number) => void
  locked: boolean
  onLocked: (locked: boolean) => void
  /** The inspector's slot: the Text section's links go into its body there. */
  host: Element
}

export function ChangedPanel(props: ChangedPanelProps) {
  const { sub, links, host, mm, locked } = props
  // the Text section's body, where the two links end it (rd-design's TextSection has no place for them)
  const [textBody, setTextBody] = useState<Element | null>(null)
  useLayoutEffect(() => {
    setTextBody(host.querySelector(".pk-sec .pk-sec-b"))
  }, [host])
  return (
    <Inspector header={<InspectorHeader icon="text" title="Text" sub={sub} />}>
      <TextSection
        style={props.style}
        onStyle={props.onStyle}
        align={props.align}
        onAlign={props.onAlign}
        text={props.text}
        onText={props.onText}
        onInsert={() => {
          // a part goes in from the field's caret; without one the master's item keeps its words
        }}
        photos={props.photos}
        from={props.from}
        onFrom={(id) => props.onFrom?.(id)}
        onFromHover={() => {
          // the photo's line under the row is rd-design's surface's own
        }}
        hidden={0}
      />
      {textBody && links
        ? createPortal(
            <div className="pk-insp-links" data-changed-links="">
              <Link onPress={props.onReset}>Reset to master</Link>
              <Link onPress={props.onHide}>Hide on this spread</Link>
            </div>,
            textBody,
          )
        : null}
      <Section title="Frame">
        <div className="pk-insp-g2">
          {XYWH.map(({ key, label }) => (
            <div key={key} className="pk-insp-xy">
              <NumberField
                label={label}
                side="beside"
                labelWidth={10}
                unit="mm"
                value={mm[key]}
                formatOptions={MM}
                isDisabled={locked}
                onChange={(v) => {
                  if (!Number.isNaN(v)) props.onMm(key, v)
                }}
              />
            </div>
          ))}
        </div>
        <NumberField
          label="Angle"
          side="beside"
          value={props.angle}
          formatOptions={DEG}
          isDisabled={locked}
          onChange={(v) => {
            if (!Number.isNaN(v)) props.onAngle(v)
          }}
        />
        <Switch className="pk-insp-switch" isSelected={locked} onChange={props.onLocked}>
          Lock
        </Switch>
      </Section>
    </Inspector>
  )
}
