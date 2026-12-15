import { type ClipboardEvent, type KeyboardEvent, type RefObject, useEffect, useLayoutEffect, useRef } from "react"
import { type Key, ToggleButton, ToggleButtonGroup } from "react-aria-components"
import { Icon, type IconName } from "../../ui/Icon/Icon"
import { ListBoxItem } from "../../ui/ListBox/ListBox"
import { Section } from "../../ui/Section/Section"
import { Segmented } from "../../ui/Segmented/Segmented"
import { Select } from "../../ui/Select/Select"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import { type Part, PARTS, partChar, partOf } from "../typing"
import { InspRow } from "./Inspector"

/* The Text section of a text frame (Designer spec rd-design 3 row TextSection, 4.6; hand-off rd-design 4.6; Studio
   `_insp.js` `text`, `_design.js` `textSec`, kit.css `.k-area-fld`, `.k-ichip`, `.k-tokens`, `.k-token`, `.k-warn`;
   `07`, `07b`; D17). Style and Align, the field (a live part is a chip in it), Insert, `From photo` with the first
   live part, the warning with the first hidden line: 312.5 tall with both, 237 with neither. */

export type TextStyle = "title" | "caption" | "body"
export type TextAlign = "left" | "center" | "right"

const STYLES = [
  { id: "title", label: "Title" },
  { id: "caption", label: "Caption" },
  { id: "body", label: "Body" },
] as const

const ALIGNS: readonly { id: TextAlign; icon: IconName; label: string }[] = [
  { id: "left", icon: "tl", label: "Align left" },
  { id: "center", icon: "tc", label: "Align centre" },
  { id: "right", icon: "tr", label: "Align right" },
]

/** A photo frame `From photo` names: `Photo on page 7`, `Photo 2 on page 7`. */
export interface FromPhoto {
  id: string
  label: string
}

export interface TextSectionProps {
  style: TextStyle
  onStyle: (style: TextStyle) => void
  align: TextAlign
  onAlign: (align: TextAlign) => void
  /** The frame's text: lines joined by line breaks, a live part one character (`demo/typing.ts`). */
  text: string
  /** The field typed in, or a part put in at the field's caret. */
  onText: (text: string) => void
  /** A part from `Insert` while the field has no caret: at the page's caret, else at the end. */
  onInsert: (part: Part) => void
  /** The spread's photo frames in reading order; shown with the first live part. */
  photos: readonly FromPhoto[]
  from: string | null
  onFrom: (id: string) => void
  /** The row under the pointer while the list is open (its frame's 1 px line); null when none. */
  onFromHover: (id: string | null) => void
  /** The scenario opens the list (TX08). */
  fromOpen?: boolean
  /** Lines left out of the frame: the warning with the first. */
  hidden: number
  /** The parts `Insert` offers, in their order; all five when not given. On a master (rd-masters Spec 3, 4.4)
   *  `Title` and `Spread`, what a master can know: with no part that reads a photo there is no `From photo`. */
  parts?: readonly Part[]
  /** The scenario's pick in the field (rd-design-2-1 TX20): it opens focused with the text from the first index to
   *  the second selected. */
  fieldPick?: readonly [number, number]
}

/** The parts that speak of the photo `From photo` names. */
const PHOTO_PARTS: readonly Part[] = ["Date", "Caption", "Camera"]

export function TextSection(props: TextSectionProps) {
  const field = useRef<HTMLDivElement>(null)
  // where the field's caret goes after a change made here (a part or a line break put in)
  const pending = useRef<number | null>(null)
  const parts = props.parts ?? PARTS
  const live = [...props.text].some((ch) => partOf(ch) !== null) && parts.some((p) => PHOTO_PARTS.includes(p))
  const [pickFrom, pickTo] = props.fieldPick ?? [null, null]

  // the scenario's pick: once, on the field the child's layout effect has just built
  useLayoutEffect(() => {
    const el = field.current
    if (!el || pickFrom === null || pickTo === null) return
    el.focus()
    placeRange(el, pickFrom, pickTo)
  }, [pickFrom, pickTo])

  /** Puts `s` in at the field's caret when it has one; true when it did. */
  const putInField = (s: string) => {
    const el = field.current
    const at = el && document.activeElement === el ? caretIn(el) : null
    if (at === null) return false
    pending.current = at + s.length
    props.onText(props.text.slice(0, at) + s + props.text.slice(at))
    return true
  }

  return (
    <Section title="Text">
      <InspRow label="Style">
        <div className="pk-insp-text-seg">
          <Segmented
            aria-label="Style"
            items={STYLES}
            selectedKey={props.style}
            onSelectionChange={(k) => {
              props.onStyle(String(k) as TextStyle)
            }}
          />
        </div>
      </InspRow>
      <InspRow label="Align" labelId="pk-insp-text-align">
        <ToggleButtonGroup
          className="pk-insp-iseg"
          aria-labelledby="pk-insp-text-align"
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[props.align]}
          onSelectionChange={(keys) => {
            const [k] = keys
            if (k !== undefined) props.onAlign(String(k) as TextAlign)
          }}
        >
          {ALIGNS.map((a) => (
            <TooltipTrigger key={a.id}>
              <ToggleButton id={a.id} className="pk-insp-iseg-btn" aria-label={a.label}>
                <Icon name={a.icon} />
              </ToggleButton>
              <Tooltip label={a.label} />
            </TooltipTrigger>
          ))}
        </ToggleButtonGroup>
      </InspRow>
      <PartsField
        el={field}
        pending={pending}
        text={props.text}
        onText={props.onText}
        onBreak={() => putInField("\n")}
      />
      <div className="pk-insp-r pk-insp-tokens-row">
        <span className="pk-insp-label" id="pk-insp-text-insert">
          Insert
        </span>
        <div className="pk-insp-tokens" role="group" aria-labelledby="pk-insp-text-insert">
          {parts.map((p) => (
            <button
              key={p}
              type="button"
              className="pk-insp-token"
              // the field keeps its caret: the part goes in there
              onMouseDown={(e) => {
                e.preventDefault()
              }}
              onClick={() => {
                if (!putInField(partChar(p))) props.onInsert(p)
              }}
            >
              {p}
            </button>
          ))}
        </div>
      </div>
      {live ? (
        <Select
          label="From photo"
          side="beside"
          aria-label="From photo"
          selectedKey={props.from}
          isDisabled={props.photos.length === 0}
          placeholder="No photo on this spread"
          defaultOpen={props.fromOpen ?? false}
          onOpenChange={(open) => {
            if (!open) props.onFromHover(null)
          }}
          onSelectionChange={(k: Key | null) => {
            if (k !== null) props.onFrom(String(k))
          }}
        >
          {props.photos.map((p) => (
            <ListBoxItem
              key={p.id}
              id={p.id}
              onHoverChange={(on) => {
                props.onFromHover(on ? p.id : null)
              }}
            >
              {p.label}
            </ListBoxItem>
          ))}
        </Select>
      ) : null}
      {props.hidden > 0 ? (
        <div className="pk-insp-warn" role="status">
          <Icon name="tri" />
          <span>
            Text overflows the frame, {props.hidden} {props.hidden === 1 ? "line" : "lines"} hidden
          </span>
        </div>
      ) : null}
    </Section>
  )
}

interface PartsFieldProps {
  el: RefObject<HTMLDivElement | null>
  pending: RefObject<number | null>
  text: string
  onText: (text: string) => void
  onBreak: () => void
}

/** The field (`.k-area-fld`): the frame's text, a live part a chip (`.k-ichip`) the caret steps over whole. Typed
 *  here as on the page; `Type on the page, or here` while empty. The DOM is the field's own while typed in; it is
 *  built again from the text when the text changes elsewhere (the page, a part put in). */
function PartsField({ el, pending, text, onText, onBreak }: PartsFieldProps) {
  useLayoutEffect(() => {
    const node = el.current
    if (!node || textIn(node) === text) return
    node.replaceChildren(...nodesOf(text))
    const at = pending.current
    pending.current = null
    if (at !== null && document.activeElement === node) placeCaret(node, at)
  }, [el, pending, text])
  // the field's own pick (rd-design-2-1 1.6): a chip wholly inside the selection while the field has the focus gets
  // its ground (`data-picked`); none when it loses the focus
  useEffect(() => {
    const node = el.current
    if (!node) return
    const mark = () => {
      const sel = document.activeElement === node ? window.getSelection() : null
      const on = sel !== null && sel.rangeCount > 0 && !sel.isCollapsed
      for (const chip of node.querySelectorAll(".pk-insp-chip"))
        chip.toggleAttribute("data-picked", on && sel.containsNode(chip, false))
    }
    document.addEventListener("selectionchange", mark)
    node.addEventListener("blur", mark)
    return () => {
      document.removeEventListener("selectionchange", mark)
      node.removeEventListener("blur", mark)
    }
  }, [el])
  const typed = () => {
    if (el.current) onText(textIn(el.current))
  }
  return (
    // the placeholder is a word of its own beside the field (`07b`, M213), not a pseudo-element: the field's DOM is
    // the typed text
    <div className="pk-insp-area-wrap">
      {text === "" ? (
        <span className="pk-insp-area-ph" aria-hidden>
          Type on the page, or here
        </span>
      ) : null}
      <div
      ref={el}
      className="pk-insp-area"
      role="textbox"
      aria-multiline
      aria-label="Text"
      contentEditable
      suppressContentEditableWarning
      data-empty={text === "" ? "" : undefined}
      onInput={typed}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.key !== "Enter") return
        e.preventDefault()
        onBreak()
      }}
      onPaste={(e: ClipboardEvent) => {
        e.preventDefault()
        const s = e.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n")
        const node = el.current
        const at = node ? caretIn(node) : null
        if (at === null) return
        pending.current = at + s.length
        onText(text.slice(0, at) + s + text.slice(at))
      }}
    />
    </div>
  )
}

/** The field's children for a text: runs of words as text, each part a chip. */
function nodesOf(text: string): Node[] {
  const out: Node[] = []
  let run = ""
  for (const ch of text) {
    const part = partOf(ch)
    if (part === null) {
      run += ch
      continue
    }
    if (run) out.push(document.createTextNode(run))
    run = ""
    const chip = document.createElement("span")
    chip.className = "pk-insp-chip"
    chip.contentEditable = "false"
    chip.dataset.part = part
    chip.textContent = part
    out.push(chip)
  }
  if (run) out.push(document.createTextNode(run))
  return out
}

/** How much of the text a child of the field stands for. */
const lengthOf = (n: Node) => (n instanceof Text ? n.data.length : n instanceof HTMLElement && !n.dataset.part ? (n.textContent ?? "").length + 1 : 1)

/** The text a child of the field stands for. */
function textOfNode(n: Node): string {
  if (n instanceof Text) return n.data
  if (!(n instanceof HTMLElement)) return ""
  const part = PARTS.find((p) => p === n.dataset.part)
  if (part) return partChar(part)
  // a line the browser made (a `br`, a `div`)
  return `\n${n.textContent ?? ""}`
}

/** The field's text as typed. */
const textIn = (field: HTMLElement) => [...field.childNodes].map(textOfNode).join("")

/** Where the field's caret stands in its text; null when the selection is not in it. */
function caretIn(field: HTMLElement): number | null {
  const sel = window.getSelection()
  if (!sel || sel.rangeCount === 0) return null
  const r = sel.getRangeAt(0)
  if (!field.contains(r.startContainer)) return null
  const kids = [...field.childNodes]
  if (r.startContainer === field) return kids.slice(0, r.startOffset).reduce((s, n) => s + lengthOf(n), 0)
  const top = kids.findIndex((n) => n === r.startContainer || n.contains(r.startContainer))
  const before = kids.slice(0, top).reduce((s, n) => s + lengthOf(n), 0)
  const at = kids[top]
  return before + (at instanceof Text ? r.startOffset : r.startOffset > 0 && at ? lengthOf(at) : 0)
}

/** The DOM point of `index` of the field's text: in a run of words, or just before a chip or a line. */
function pointAt(field: HTMLElement, index: number): [Node, number] {
  const kids = [...field.childNodes]
  let left = index
  for (const [i, n] of kids.entries()) {
    if (n instanceof Text && left <= n.data.length) return [n, left]
    if (!(n instanceof Text) && left === 0) return [field, i]
    left -= lengthOf(n)
  }
  return [field, kids.length]
}

/** The field's selection from `from` to `to` of its text (the caret when they are equal). */
function placeRange(field: HTMLElement, from: number, to: number) {
  const sel = window.getSelection()
  if (!sel) return
  const r = document.createRange()
  r.setStart(...pointAt(field, Math.min(from, to)))
  r.setEnd(...pointAt(field, Math.max(from, to)))
  sel.removeAllRanges()
  sel.addRange(r)
}

/** The field's caret to `index` of its text. */
const placeCaret = (field: HTMLElement, index: number) => {
  placeRange(field, index, index)
}
