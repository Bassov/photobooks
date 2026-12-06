import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react"
import { TextContext } from "react-aria-components"
import { FieldMessage } from "../../ui/FieldMessage/FieldMessage"
import { NumberField } from "../../ui/NumberField/NumberField"
import { Segmented } from "../../ui/Segmented/Segmented"
import { Select } from "../../ui/Select/Select"
import {
  type BookSettingsValue,
  type Orientation,
  ORIENTATIONS,
  PAGE_SIZES,
  type PageSizeId,
  SIDE_WRONG,
  sideIsGood,
  sidesOf,
} from "../demo/settings"
import { SizeList } from "../SizeList/SizeList"
import { Group, keyOf, LABEL_W, Row } from "./parts"

type Side = "w" | "h"

/** W or H holding a number the book cannot take (not a whole 50 to 500 mm, or nothing). */
export type WrongSides = Partial<Record<Side, number>>

const SIDES: readonly { side: Side; label: string }[] = [
  { side: "w", label: "Width" },
  { side: "h", label: "Height" },
]

const without = (wrong: WrongSides, side: Side): WrongSides => {
  const next = { ...wrong }
  delete next[side]
  return next
}

/** The turn a typed W × H has: by its shape, the old one when square. */
const turnOf = (w: number, h: number, old: Orientation): Orientation =>
  w > h ? "landscape" : w < h ? "portrait" : old

export interface SizeGroupProps {
  value: BookSettingsValue
  onChange: (next: BookSettingsValue) => void
  /** A scenario: the list starts open. */
  listOpen?: boolean
  /** A scenario: W or H starts wrong. */
  wrong?: WrongSides
}

/** Book settings' Size group (Designer spec rd-cover 4.7, Studio `36` figures 1 and 2): `Page size` with its
 *  `SizeList`, `Orientation`, `W × H`. A named size fills W and H the way the book is turned; Orientation swaps
 *  them and is off for a square; a whole number from 50 to 500 typed into W or H makes the size `Custom` (also
 *  when it equals a named size). A wrong number stays in its field in the error state with the line `A page side
 *  is 50 to 500 mm` under the row, and the book keeps its last good size; Esc in the field brings that back (the
 *  popover stays open). */
export function SizeGroup({ value: v, onChange, listOpen, wrong: startWrong }: SizeGroupProps) {
  const [wrong, setWrong] = useState<WrongSides>(() => ({ ...startWrong }))
  // the pair re-mounts to drop text typed but not kept; the focus goes back to the field Esc came from
  const [epoch, setEpoch] = useState(0)
  const refocus = useRef<Side | null>(null)
  const pair = useRef<HTMLDivElement>(null)
  const msgId = useId()
  const square = v.w === v.h
  const [open, setOpen] = useState(false)

  // a scenario's list opens once the popover stands still: React Aria places a list when it opens, and the
  // popover still moves while it fades in
  useEffect(() => {
    if (!listOpen) return
    let live = true
    const pop = pair.current?.closest<HTMLElement>(".pk-pop")
    void Promise.allSettled((pop?.getAnimations() ?? []).map((a) => a.finished)).then(() => {
      requestAnimationFrame(() => {
        if (live) setOpen(true)
      })
    })
    return () => {
      live = false
    }
  }, [listOpen])

  useEffect(() => {
    const side = refocus.current
    if (side === null) return
    refocus.current = null
    pair.current?.querySelectorAll("input")[side === "w" ? 0 : 1]?.focus()
  }, [epoch])

  const pick = (size: PageSizeId) => {
    const named = PAGE_SIZES.find((s) => s.id === size)?.mm
    setWrong({})
    onChange(named ? { ...v, size, ...sidesOf(named, v.orientation) } : { ...v, size })
  }

  const turn = (orientation: Orientation) => {
    setWrong({})
    onChange({ ...v, orientation, w: v.h, h: v.w })
  }

  const typed = (side: Side, n: number) => {
    if (!sideIsGood(n)) {
      setWrong((d) => ({ ...d, [side]: n }))
      return
    }
    setWrong((d) => without(d, side))
    const next = { ...v, [side]: n }
    onChange({ ...next, size: "custom", orientation: turnOf(next.w, next.h, v.orientation) })
  }

  // Esc in W or H: a wrong number or text not kept goes back to the book's size and the popover stays; with
  // nothing to bring back Esc goes on and closes the popover
  const onKeyDownCapture = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Escape" || !(e.target instanceof HTMLInputElement)) return
    const side: Side = pair.current?.querySelectorAll("input")[0] === e.target ? "w" : "h"
    const changed = wrong[side] !== undefined || e.target.value !== String(v[side])
    if (!changed) return
    e.preventDefault()
    e.stopPropagation()
    setWrong((d) => without(d, side))
    refocus.current = side
    setEpoch((n) => n + 1)
  }

  const anyWrong = wrong.w !== undefined || wrong.h !== undefined
  return (
    <Group title="Size">
      <Select
        label="Page size"
        side="beside"
        labelWidth={LABEL_W}
        autoFocus
        isOpen={open}
        onOpenChange={setOpen}
        selectedKey={v.size}
        onSelectionChange={(k) => {
          const size = keyOf<PageSizeId>(k)
          if (size) pick(size)
        }}
      >
        <SizeList orientation={v.orientation} />
      </Select>
      <Row label="Orientation">
        <Segmented
          aria-label="Orientation"
          items={ORIENTATIONS.map((o) => ({ ...o, isDisabled: square }))}
          selectedKey={v.orientation}
          onSelectionChange={(k) => {
            const orientation = keyOf<Orientation>(k)
            if (orientation && orientation !== v.orientation) turn(orientation)
          }}
        />
      </Row>
      <Row label="W × H">
        <div className="pk-bs-g2" ref={pair} key={epoch} onKeyDownCapture={onKeyDownCapture}>
          {SIDES.map(({ side, label }) => (
            <NumberField
              key={side}
              aria-label={label}
              unit="mm"
              formatOptions={{ useGrouping: false, maximumFractionDigits: 0 }}
              value={wrong[side] ?? v[side]}
              isInvalid={wrong[side] !== undefined}
              aria-describedby={wrong[side] !== undefined ? msgId : undefined}
              onChange={(n) => {
                typed(side, n)
              }}
            />
          ))}
        </div>
      </Row>
      {anyWrong ? (
        <div className="pk-bs-msg" id={msgId}>
          {/* the line stands under the row, not inside one field: no field's slots around it */}
          <TextContext.Provider value={null}>
            <FieldMessage>{SIDE_WRONG}</FieldMessage>
          </TextContext.Provider>
        </div>
      ) : null}
    </Group>
  )
}
