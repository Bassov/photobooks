import { type FocusEvent, useCallback, useEffect, useId, useMemo, useRef, useState } from "react"
import { type Key, type OverlayTriggerState, OverlayTriggerStateContext } from "react-aria-components"
import { Dialog } from "../../ui/Dialog/Dialog"
import { IconButton } from "../../ui/IconButton/IconButton"
import { Menu, MenuItem, MenuRule, MenuTrigger } from "../../ui/Menu/Menu"
import { NumberField } from "../../ui/NumberField/NumberField"
import { TextField } from "../../ui/TextField/TextField"
import { CutText } from "../CutText/CutText"
import { SettingsCard } from "../SettingsCard/SettingsCard"
import { settingsRow } from "../SettingsRows/SettingsRows"
import { wrongOf } from "../shopRules"
import { GROUPS, SHOPS, type PickedShop, type ShopNumber, type ShopNumbers } from "../shops"
import { useKept } from "../useKept"
import "./ShopCard.css"

export interface ShopCardProps {
  /** The picked shop of one's own, with its card's commands. */
  shop: PickedShop
  /** A number is kept: when its field is left or Enter is pressed (spec 4.2). */
  onKeep: (key: ShopNumber, value: number) => void
  /** The name of the shop new books start with once this one is deleted (Delete…'s second sentence). */
  fallback: string
  /** The name field's most letters (none: no limit). */
  nameMax?: number
}

type Row = (typeof GROUPS)[number]["rows"][number]

/** One number of the card, kept by `useKept` (spec 4.2) and checked by `shopRules` (spec 4.6). React Aria's
 *  number field hands over a value when it is left or Enter is pressed: that is the moment it would be kept, so
 *  it is kept in the next render, with the value in hand. Esc puts back what was kept and keeps focus. */
function NumberRow({
  row,
  numbers,
  wrong,
  onKeep,
}: {
  row: Row
  numbers: ShopNumbers
  /** A value typed and not kept, at the scenario's start (PS03). */
  wrong: number | undefined
  onKeep: (key: ShopNumber, value: number) => void
}) {
  const kept = useKept<number>({
    kept: numbers[row.key],
    onKeep: (value) => {
      onKeep(row.key, value)
    },
    check: (value) => wrongOf(row.key, value, numbers),
    isEmpty: (value) => Number.isNaN(value),
  })
  const due = useRef(false)
  // Esc draws the field again with what was kept (the text typed is the field's own until it is handed over)
  const [drawn, setDrawn] = useState(0)
  const { onBlur: keep, onChange: change, onKeyDown: keys } = kept.field
  useEffect(() => {
    if (!due.current) return
    due.current = false
    keep()
  })
  useEffect(() => {
    if (wrong === undefined) return
    due.current = true
    change(wrong)
    // the scenario's start only: once, on mount
  }, [])
  return (
    <NumberField
      key={drawn}
      {...settingsRow}
      label={row.label}
      {...(row.unit === undefined ? {} : { unit: row.unit })}
      minValue={0}
      value={kept.value}
      message={kept.field.message}
      autoFocus={drawn > 0}
      onChange={(value) => {
        due.current = true
        change(value)
      }}
      // React Aria's number field calls this with React's own event (no `continuePropagation`), then commits on
      // Enter itself: only Esc is ours
      onKeyDown={(e) => {
        if (e.key !== "Escape") return
        keys(e)
        setDrawn(drawn + 1)
      }}
    />
  )
}

/** The name typed in the head (Rename, a new shop; spec 4.6; Studio `.k-namefld`): kept on Enter and on leave,
 *  Esc puts back; an empty name goes back. It opens with the caret at the end, or all of it selected. */
function NameField({
  name,
  select,
  max,
  onKeep,
  onDone,
}: {
  name: string
  select: "end" | "all"
  max: number | undefined
  onKeep: (name: string) => void
  /** The field goes; `back`: by a key, focus goes back to the "…". */
  onDone: (back: boolean) => void
}) {
  const kept = useKept<string>({
    kept: name,
    onKeep: (value) => {
      onKeep(value.trim())
    },
    isEmpty: (value) => value.trim() === "",
  })
  const done = useRef(false)
  const finish = (back: boolean) => {
    done.current = true
    onDone(back)
  }
  const placed = useRef(false)
  return (
    <TextField
      {...kept.field}
      aria-label={SHOPS.name}
      {...(max === undefined ? {} : { maxLength: max })}
      className="pk-shop-namefld"
      autoFocus
      spellCheck="false"
      autoComplete="off"
      onFocus={(e: FocusEvent<HTMLInputElement>) => {
        if (placed.current) return
        placed.current = true
        const end = e.target.value.length
        if (select === "all") e.target.select()
        else e.target.setSelectionRange(end, end)
      }}
      onBlur={() => {
        if (done.current) return
        kept.field.onBlur()
        finish(false)
      }}
      onKeyDown={(e) => {
        kept.field.onKeyDown(e)
        if (e.key === "Enter" || e.key === "Escape") finish(true)
        else e.continuePropagation()
      }}
    />
  )
}

/** Delete…'s question (hand-off 4.7, `52` fig 6): the foundation's dialog with the ink button, open while
 *  `open` is. */
function DeleteQuestion({
  shop,
  fallback,
  open,
  onClose,
}: {
  shop: PickedShop
  fallback: string
  open: boolean
  onClose: () => void
}) {
  const state = useMemo<OverlayTriggerState>(
    () => ({
      isOpen: open,
      setOpen: (next) => {
        if (!next) onClose()
      },
      open: () => undefined,
      close: onClose,
      toggle: onClose,
      point: null,
      setPoint: () => undefined,
    }),
    [open, onClose],
  )
  return (
    <OverlayTriggerStateContext.Provider value={state}>
      <Dialog tone="loss" title={SHOPS.ask(shop.name)} confirm={SHOPS.confirmDelete} {...(shop.edit ? { onConfirm: shop.edit.remove } : {})}>
        <p>
          {SHOPS.keeps}
          {shop.edit?.isForNew ? ` ${SHOPS.fallsBack(fallback)}` : null}
        </p>
      </Dialog>
    </OverlayTriggerStateContext.Provider>
  )
}

/** The picked shop's card (Designer spec rd-settings 3, 4.6; Studio `.k-shead`, `.k-grp`, `.k-namefld`): the name
 *  in a head 30 tall, one line cut with an ellipsis, and at its right the "…" (28) with Rename, Duplicate and
 *  Delete…, its menu 184 wide, right edges together; then four groups of number rows, label 150, field 194. A
 *  wrong number keeps its message under its field and is not kept. */
export function ShopCard({ shop, onKeep, fallback, nameMax }: ShopCardProps) {
  const ids = useId()
  const opening = shop.edit?.opening ?? {}
  const [naming, setNaming] = useState(opening.name)
  const [asking, setAsking] = useState(opening.asking ?? false)
  const head = useRef<HTMLDivElement>(null)
  const refocus = useRef(false)
  useEffect(() => {
    if (naming || !refocus.current) return
    refocus.current = false
    head.current?.querySelector<HTMLElement>(".pk-iconbtn")?.focus()
  }, [naming])
  const act = (key: Key) => {
    if (key === "rename") setNaming("end")
    else if (key === "duplicate") shop.edit?.duplicate()
    else if (key === "delete") setAsking(true)
  }
  const close = useCallback(() => {
    setAsking(false)
  }, [])
  return (
    <SettingsCard label={shop.name} className="pk-shop-card">
      <div ref={head} className="pk-shop-head">
        {naming ? (
          <NameField
            name={shop.name}
            select={naming}
            max={nameMax}
            onKeep={(name) => shop.edit?.rename(name)}
            onDone={(back) => {
              refocus.current = back
              setNaming(undefined)
            }}
          />
        ) : (
          <h2 className="pk-shop-name">
            <CutText className="pk-shop-name-text" text={shop.name} />
          </h2>
        )}
        {shop.edit ? (
          <MenuTrigger defaultOpen={opening.menu === true}>
            <IconButton icon="more" size={28} label={SHOPS.more} />
            <Menu width={184} placement="bottom end" onAction={act}>
              <MenuItem id="rename">{SHOPS.rename}</MenuItem>
              <MenuItem id="duplicate">{SHOPS.duplicate}</MenuItem>
              <MenuRule />
              <MenuItem id="delete">{SHOPS.delete}</MenuItem>
            </Menu>
          </MenuTrigger>
        ) : null}
      </div>
      {GROUPS.map((group, i) => (
        <div key={group.title} className="pk-shop-group" role="group" aria-labelledby={`${ids}-${String(i)}`}>
          <h3 className="pk-shop-group-head" id={`${ids}-${String(i)}`}>
            {group.title}
          </h3>
          {group.rows.map((row) => (
            <NumberRow
              key={row.key}
              row={row}
              numbers={shop.numbers}
              wrong={opening.wrong?.[row.key]}
              onKeep={onKeep}
            />
          ))}
        </div>
      ))}
      {shop.edit ? <DeleteQuestion shop={shop} fallback={fallback} open={asking} onClose={close} /> : null}
    </SettingsCard>
  )
}
