import { useLayoutEffect, useState } from "react"
import { createPortal } from "react-dom"
import type { Frame } from "../../book/demo/layouts"
import { frameMm, type FrameKey } from "../../design/demo/inspector"
import type { MasterItemData } from "../../design/demo/spreads"
import { Inspector, InspectorHeader } from "../../design/Inspector/Inspector"
import { type FromPhoto, type TextAlign, TextSection, type TextStyle } from "../../design/Inspector/TextSection"
import { Link } from "../../ui/Link/Link"
import { NumberField } from "../../ui/NumberField/NumberField"
import { Section } from "../../ui/Section/Section"
import { Switch } from "../../ui/Switch/Switch"
import { hasPart, textOf } from "../../design/demo/typing"
import { changedWord, pageWord } from "./changes"
import { sceneMasterOf as masterOf } from "./heads"
import { textsOf } from "./masters"
import { withMm } from "./ownBox"
import "./ChangedPanel.css"

/* The inspector of an item changed on this spread (rd-masters M13; Spec 3 "Changed item's panel", hand-off 4.5;
   Studio `_masters.js` `changedTextInsp`, `headText({ reset: true })`, `placeSec`; `06e`): the header `Text`,
   `Page 8, changed from master A`; rd-design's Text section ending with the two ways back, `Reset to master` and
   `Hide on this spread`, 16 px apart; the Frame section with X, Y, W, H, `Angle` and `Lock` only: no Style, no
   Order (the item keeps its place in the master's order, under the spread's own frames). Composed from rd-design's
   exports, which it does not change: the two links go into the Text section's body, and the Frame section is
   built from the same fields as rd-design's `FrameSection`. The fields hold what is typed; moving, sizing and
   typing the item on the page are a later item's. A master's text made the spread's own (M247, `own`) is the
   exception: its field's words and its X, Y, W, H are the text's on the page (the host keeps them). */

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
const masterText = (item: Pick<MasterItemData, "id" | "text">, master: string) => {
  const frame = textsOf(masterOf(master)).find((f) => f.id === item.id)
  return frame ? textOf(frame.lines) : item.text
}

/** A master's text the spread made its own (M247), as its panel shows it: the words it holds now, its type and
 *  alignment, the page it stands on (`side`). */
export interface ChangedText {
  side: MasterItemData["side"]
  text: string
  style: TextStyle
  align: TextAlign
  /** The photo its `From photo` names (a kept frame's, M252). */
  from?: string
}

export interface ChangedPanelProps {
  item: Pick<MasterItemData, "id" | "kind" | "side" | "text">
  /** A master's text made the spread's own (M247): the panel is its; `item` names it (`id`). */
  own?: ChangedText
  /** The item's box, as fractions of the spread. */
  box: Frame
  /** With `own`: the words typed in its field (they are the text's on the page). */
  onText?: (text: string) => void
  /** With `own`: its box from a field typed (X, Y, W, H; the fields read the box as it stands). */
  onBox?: (box: Frame) => void
  /** With `own`: kept when the spread took another master (rd-masters M250), the spread's own frame: the header names
   *  its page only and the Text section has no way back to a master. */
  kept?: boolean
  /** With `kept`: the spread's photo frames, as a text frame's `From photo` names them (rd-masters M252, rd-design
   *  4.6): the kept frame's Text section is a text frame's, its live part `Title` a chip and `From photo` beside it. */
  photos?: readonly FromPhoto[]
  /** With `photos`: the photo picked in `From photo`. */
  onFrom?: (id: string) => void
  /** The spread's pages (`7–8`) and master (`A`). */
  pages: string
  master: string
  /** The inspector's slot: the Text section's links go into its body there. */
  host: Element
  onReset: () => void
  onHide: () => void
}

export function ChangedPanel(props: ChangedPanelProps) {
  const { item, own, kept: frameOfSpread = false, box, pages, master, host, onReset, onHide, onText, onBox } = props
  const photos = props.photos ?? []
  // kept when the spread took another master (M250): the spread's own frame, from no master
  const keptOwn = own !== undefined && frameOfSpread
  const sub = keptOwn ? pageWord(own, pages) : changedWord(own ?? item, pages, master)
  const [style, setStyle] = useState<TextStyle>(own?.style ?? (item.kind === "head" ? "caption" : "body"))
  const [align, setAlign] = useState<TextAlign>(own?.align ?? (item.side === "r" ? "right" : "left"))
  // the field holds what the master typed, its live part a chip (`06e`: `Title`), not the words the page shows; a
  // master's text made the spread's own holds its words as the page has them
  const [typed, setTyped] = useState(() => masterText(item, master))
  const text = own ? own.text : typed
  const setText = (t: string) => {
    if (own) onText?.(t)
    else setTyped(t)
  }
  // a live part names the spread's first photo until another is picked (rd-design's text frame, `FramePanel`)
  const from = own?.from ?? (hasPart(text) ? (photos[0]?.id ?? null) : null)
  const [kept, setMm] = useState(() => frameMm({ id: item.id, kind: "text", ...box }))
  const mm = own ? frameMm({ id: item.id, kind: "text", ...box }) : kept
  const [angle, setAngle] = useState(0)
  const [locked, setLocked] = useState(false)
  // the Text section's body, where the two links end it (rd-design's TextSection has no place for them)
  const [textBody, setTextBody] = useState<Element | null>(null)
  useLayoutEffect(() => {
    setTextBody(host.querySelector(".pk-sec .pk-sec-b"))
  }, [host])
  return (
    <Inspector header={<InspectorHeader icon="text" title="Text" sub={sub} />}>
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
        photos={photos}
        from={from}
        onFrom={(id) => props.onFrom?.(id)}
        onFromHover={() => {
          // the photo's line under the row is rd-design's surface's own
        }}
        hidden={0}
      />
      {textBody && !keptOwn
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
                  if (Number.isNaN(v)) return
                  if (own) onBox?.(withMm(box, key, v))
                  else setMm((m) => ({ ...m, [key]: v }))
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
