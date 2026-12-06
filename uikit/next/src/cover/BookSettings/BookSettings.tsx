import { Dialog as AriaDialog } from "react-aria-components"
import { ListBoxItem } from "../../ui/ListBox/ListBox"
import { NumberField } from "../../ui/NumberField/NumberField"
import { FloatingPopover } from "../../ui/Popover/Popover"
import { Segmented } from "../../ui/Segmented/Segmented"
import { Select } from "../../ui/Select/Select"
import { Stepper } from "../../ui/Stepper/Stepper"
import { Switch } from "../../ui/Switch/Switch"
import {
  type BookSettingsValue,
  FORMATS,
  LAMINATIONS,
  MATERIALS,
  mm,
  PAGES,
  POSITIONS,
  type ShopWarning,
} from "../demo/settings"
import { GENERIC, SHOPS } from "../demo/shops"
import { Group, keyOf, LABEL_W, Row } from "./parts"
import { SizeGroup, type WrongSides } from "./SizeGroup"
import { WarnBlock } from "./WarnBlock"
import "./BookSettings.css"

/** The popover stands this far under the size button (Studio `12`: the button's bottom + 8). */
const GAP = 8

export interface BookSettingsProps {
  value: BookSettingsValue
  /** Every change applies at once (spec 4.7: no Save). */
  onChange: (next: BookSettingsValue) => void
  /** The shop's warnings, in their order, under its line (C14 makes them from the book and the shop). */
  warnings?: readonly ShopWarning[]
  /** A scenario: `Page size`'s list starts open (BS03). */
  sizeListOpen?: boolean
  /** A scenario: W or H starts holding a wrong number (BS04). */
  wrong?: WrongSides
}

/** Book settings (Studio kit.css `.k-pop`, `.k-grp`, `.k-sec-h`, `.k-r`; `12-book-settings.js`; Designer spec
 *  rd-cover 3, 4.7): a popover 348 wide from the top bar's size button, 8 px under it, left edges in line. Four
 *  groups, a hairline above each but the first: Size (Page size, Orientation, W × H), Pages (the stepper with the
 *  shop's range, Endpapers), Page numbers (Show, Position, Start at, Format, Skip first page), Print (Print shop,
 *  its line, its warnings, Cover material, Lamination). On opening the focus is on `Page size`; Tab runs top to
 *  bottom; Esc or a click outside closes it. In a short window it is the window's height less its top and 8 px,
 *  and scrolls inside. Render it as the size button's popover (`SizePopoverContext`). */
export function BookSettings({ value: v, onChange, warnings = [], sizeListOpen, wrong }: BookSettingsProps) {
  const set = (patch: Partial<BookSettingsValue>) => {
    onChange({ ...v, ...patch })
  }
  const setNumbers = (patch: Partial<BookSettingsValue["numbers"]>) => {
    onChange({ ...v, numbers: { ...v.numbers, ...patch } })
  }
  const shop = SHOPS.find((s) => s.id === v.shop) ?? GENERIC
  const off = !v.numbers.show
  return (
    <FloatingPopover className="pk-pop pk-bs" placement="bottom start" offset={GAP}>
      <AriaDialog className="pk-pop-dialog pk-bs-dialog" aria-label="Book settings">
        <SizeGroup value={v} onChange={onChange} listOpen={sizeListOpen} wrong={wrong} />
        <Group title="Pages">
          <Row label="Pages">
            <Stepper
              aria-label="Pages"
              minValue={PAGES.least}
              maxValue={PAGES.most}
              step={PAGES.step}
              value={v.pages}
              onChange={(pages) => {
                if (!Number.isNaN(pages)) set({ pages })
              }}
            />
            <span className="pk-bs-note">{`${String(shop.pages.least)}–${String(shop.pages.most)}, in twos`}</span>
          </Row>
          <Switch
            className="pk-bs-switch"
            isSelected={v.endpapers}
            onChange={(endpapers) => {
              set({ endpapers })
            }}
          >
            Endpapers
          </Switch>
        </Group>
        <Group title="Page numbers">
          <Switch
            className="pk-bs-switch"
            isSelected={v.numbers.show}
            onChange={(show) => {
              setNumbers({ show })
            }}
          >
            Show
          </Switch>
          <Row label="Position">
            <Segmented
              aria-label="Position"
              items={POSITIONS.map((p) => ({ ...p, isDisabled: off }))}
              selectedKey={v.numbers.position}
              onSelectionChange={(k) => {
                const position = keyOf<BookSettingsValue["numbers"]["position"]>(k)
                if (position) setNumbers({ position })
              }}
            />
          </Row>
          <NumberField
            label="Start at"
            side="beside"
            labelWidth={LABEL_W}
            isDisabled={off}
            formatOptions={{ useGrouping: false, maximumFractionDigits: 0 }}
            value={v.numbers.start}
            onChange={(start) => {
              if (!Number.isNaN(start)) setNumbers({ start })
            }}
          />
          <Row label="Format">
            <Segmented
              aria-label="Format"
              items={FORMATS.map((f) => ({ ...f, isDisabled: off }))}
              selectedKey={v.numbers.format}
              onSelectionChange={(k) => {
                const format = keyOf<BookSettingsValue["numbers"]["format"]>(k)
                if (format) setNumbers({ format })
              }}
            />
          </Row>
          <Switch
            className="pk-bs-switch"
            isDisabled={off}
            isSelected={v.numbers.skipFirst}
            onChange={(skipFirst) => {
              setNumbers({ skipFirst })
            }}
          >
            Skip first page
          </Switch>
        </Group>
        <Group title="Print">
          <Select
            label="Print shop"
            side="beside"
            labelWidth={LABEL_W}
            selectedKey={v.shop}
            onSelectionChange={(k) => {
              const id = keyOf<string>(k)
              if (id) set({ shop: id })
            }}
          >
            {SHOPS.map((s) => (
              <ListBoxItem key={s.id} id={s.id}>
                {s.name}
              </ListBoxItem>
            ))}
          </Select>
          <Row label="">
            <span className="pk-bs-note">{`Bleed ${mm(shop.bleed)}, safe ${mm(shop.safe)}`}</span>
          </Row>
          {warnings.map((w) => (
            <WarnBlock key={w.lead} lead={w.lead} rest={w.rest} />
          ))}
          <Select
            label="Cover material"
            side="beside"
            labelWidth={LABEL_W}
            selectedKey={v.material}
            onSelectionChange={(k) => {
              const material = keyOf<BookSettingsValue["material"]>(k)
              if (material) set({ material })
            }}
          >
            {MATERIALS.map((m) => (
              <ListBoxItem key={m.id} id={m.id}>
                {m.name}
              </ListBoxItem>
            ))}
          </Select>
          <Select
            label="Lamination"
            side="beside"
            labelWidth={LABEL_W}
            selectedKey={v.lamination}
            onSelectionChange={(k) => {
              const lamination = keyOf<BookSettingsValue["lamination"]>(k)
              if (lamination) set({ lamination })
            }}
          >
            {LAMINATIONS.map((l) => (
              <ListBoxItem key={l.id} id={l.id}>
                {l.name}
              </ListBoxItem>
            ))}
          </Select>
        </Group>
      </AriaDialog>
    </FloatingPopover>
  )
}
