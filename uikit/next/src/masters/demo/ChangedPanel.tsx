import { useLayoutEffect, useState } from "react"
import { createPortal } from "react-dom"
import type { Frame } from "../../book/demo/layouts"
import { frameMm, type FrameKey } from "../../design/demo/inspector"
import type { MasterItemData } from "../../design/demo/spreads"
import { Inspector, InspectorHeader } from "../../design/Inspector/Inspector"
import { type TextAlign, TextSection, type TextStyle } from "../../design/Inspector/TextSection"
import { Link } from "../../ui/Link/Link"
import { NumberField } from "../../ui/NumberField/NumberField"
import { Section } from "../../ui/Section/Section"
import { Switch } from "../../ui/Switch/Switch"
import { textOf } from "../../design/demo/typing"
import { changedWord } from "./changes"
import { masterOf, textsOf } from "./masters"
import "./ChangedPanel.css"

/* The inspector of an item changed on this spread (rd-masters M13; Spec 3 "Changed item's panel", hand-off 4.5;
   Studio `_masters.js` `changedTextInsp`, `headText({ reset: true })`, `placeSec`; `06e`): the header `Text`,
   `Page 8, changed from master A`; rd-design's Text section ending with the two ways back, `Reset to master` and
   `Hide on this spread`, 16 px apart; the Frame section with X, Y, W, H, `Angle` and `Lock` only: no Style, no
   Order (the item keeps its place in the master's order, under the spread's own frames). Composed from rd-design's
   exports, which it does not change: the two links go into the Text section's body, and the Frame section is
   built from the same fields as rd-design's `FrameSection`. The fields hold what is typed; moving, sizing and
   typing the item on the page are a later item's. */

const XYWH: readonly { key: FrameKey; label: string }[] = [
  { key: "x", label: "X" },
  { key: "y", label: "Y" },
  { key: "w", label: "W" },
  { key: "h", label: "H" },
]
const MM = { maximumFractionDigits: 1 } as const
const DEG = { style: "unit", unit: "degree", unitDisplay: "narrow", maximumFractionDigits: 1 } as const

/** The item's text as its master has it (A's running heads: the live part `Title`); the page's words for an item the
 *  master has no text frame for (the page numbers). */
const masterText = (item: MasterItemData, master: string) => {
  const frame = textsOf(masterOf(master)).find((f) => f.id === item.id)
  return frame ? textOf(frame.lines) : item.text
}

export interface ChangedPanelProps {
  item: MasterItemData
  /** The item's box, as fractions of the spread. */
  box: Frame
  /** The spread's pages (`7–8`) and master (`A`). */
  pages: string
  master: string
  /** The inspector's slot: the Text section's links go into its body there. */
  host: Element
  onReset: () => void
  onHide: () => void
}

export function ChangedPanel({ item, box, pages, master, host, onReset, onHide }: ChangedPanelProps) {
  const [style, setStyle] = useState<TextStyle>(item.kind === "head" ? "caption" : "body")
  const [align, setAlign] = useState<TextAlign>(item.side === "r" ? "right" : "left")
  // the field holds what the master typed, its live part a chip (`06e`: `Title`), not the words the page shows
  const [text, setText] = useState(() => masterText(item, master))
  const [mm, setMm] = useState(() => frameMm({ id: item.id, kind: "text", ...box }))
  const [angle, setAngle] = useState(0)
  const [locked, setLocked] = useState(false)
  // the Text section's body, where the two links end it (rd-design's TextSection has no place for them)
  const [textBody, setTextBody] = useState<Element | null>(null)
  useLayoutEffect(() => {
    setTextBody(host.querySelector(".pk-sec .pk-sec-b"))
  }, [host])
  return (
    <Inspector header={<InspectorHeader icon="text" title="Text" sub={changedWord(item, pages, master)} />}>
      <TextSection
        style={style}
        onStyle={setStyle}
        align={align}
        onAlign={setAlign}
        text={text}
        onText={setText}
        onInsert={() => {
          // a part goes in from the field's caret; without one the master's item keeps its words
        }}
        photos={[]}
        from={null}
        onFrom={() => {
          // no From photo without a part
        }}
        onFromHover={() => {
          // no From photo without a part
        }}
        hidden={0}
      />
      {textBody
        ? createPortal(
            <div className="pk-insp-links" data-changed-links="">
              <Link onPress={onReset}>Reset to master</Link>
              <Link onPress={onHide}>Hide on this spread</Link>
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
                  if (!Number.isNaN(v)) setMm((m) => ({ ...m, [key]: v }))
                }}
              />
            </div>
          ))}
        </div>
        <NumberField
          label="Angle"
          side="beside"
          value={angle}
          formatOptions={DEG}
          isDisabled={locked}
          onChange={(v) => {
            if (!Number.isNaN(v)) setAngle(v)
          }}
        />
        <Switch className="pk-insp-switch" isSelected={locked} onChange={setLocked}>
          Lock
        </Switch>
      </Section>
    </Inspector>
  )
}
