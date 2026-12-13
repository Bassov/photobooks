import { type KeyboardEvent, useEffect, useRef, useState } from "react"
import { NumberField } from "../../ui/NumberField/NumberField"
import { Segmented } from "../../ui/Segmented/Segmented"
import { Switch } from "../../ui/Switch/Switch"
import { type BookSettingsValue, FORMATS, POSITIONS, START_WRONG, startIsGood } from "../demo/settings"
import { Group, keyOf, LABEL_W, Row } from "./parts"

type Numbers = BookSettingsValue["numbers"]

export interface NumbersGroupProps {
  value: BookSettingsValue
  onChange: (next: BookSettingsValue) => void
}

/** Book settings' Page numbers group (Designer spec rd-cover 4.7, Studio `36` figures 2 and 4): `Show`, then
 *  Position, Start at, Format and Skip first page. With `Show` off the four rows keep their values and are off
 *  (their words `--ink-3`, the controls in the off state). `Start at` takes a whole number from 1 to 999: a wrong
 *  one stays in the field in the error state with the line `Start at a number from 1 to 999` under it and the book
 *  keeps its number; Esc in the field brings that back (the popover stays open). */
export function NumbersGroup({ value: v, onChange }: NumbersGroupProps) {
  const set = (patch: Partial<Numbers>) => {
    onChange({ ...v, numbers: { ...v.numbers, ...patch } })
  }
  const off = !v.numbers.show
  const [wrong, setWrong] = useState<number | null>(null)
  // the field re-mounts to drop text typed but not kept; the focus goes back to it
  const [epoch, setEpoch] = useState(0)
  const refocus = useRef(false)
  const field = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!refocus.current) return
    refocus.current = false
    field.current?.querySelector("input")?.focus()
  }, [epoch])

  // Esc in `Start at`: a wrong number or text not kept goes back to the book's and the popover stays; with
  // nothing to bring back Esc goes on and closes the popover
  const onKeyDownCapture = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Escape" || !(e.target instanceof HTMLInputElement)) return
    if (wrong === null && e.target.value === String(v.numbers.start)) return
    e.preventDefault()
    e.stopPropagation()
    setWrong(null)
    refocus.current = true
    setEpoch((n) => n + 1)
  }

  return (
    <Group title="Page numbers">
      <Switch
        className="pk-bs-switch"
        isSelected={v.numbers.show}
        onChange={(show) => {
          set({ show })
        }}
      >
        Show
      </Switch>
      <Row label="Position" off={off}>
        <Segmented
          aria-label="Position"
          items={POSITIONS.map((p) => ({ ...p, isDisabled: off }))}
          selectedKey={v.numbers.position}
          onSelectionChange={(k) => {
            const position = keyOf<Numbers["position"]>(k)
            if (position) set({ position })
          }}
        />
      </Row>
      <div ref={field} key={epoch} className="pk-bs-start" onKeyDownCapture={onKeyDownCapture}>
        <NumberField
          label="Start at"
          side="beside"
          labelWidth={LABEL_W}
          isDisabled={off}
          formatOptions={{ useGrouping: false, maximumFractionDigits: 0 }}
          value={wrong ?? v.numbers.start}
          message={wrong === null ? undefined : START_WRONG}
          onChange={(start) => {
            if (startIsGood(start)) {
              setWrong(null)
              set({ start })
            } else setWrong(Number.isNaN(start) ? Number.NaN : start)
          }}
        />
      </div>
      <Row label="Format" off={off}>
        <Segmented
          aria-label="Format"
          items={FORMATS.map((f) => ({ ...f, isDisabled: off }))}
          selectedKey={v.numbers.format}
          onSelectionChange={(k) => {
            const format = keyOf<Numbers["format"]>(k)
            if (format) set({ format })
          }}
        />
      </Row>
      <Switch
        className="pk-bs-switch"
        isDisabled={off}
        isSelected={v.numbers.skipFirst}
        onChange={(skipFirst) => {
          set({ skipFirst })
        }}
      >
        Skip first page
      </Switch>
    </Group>
  )
}
