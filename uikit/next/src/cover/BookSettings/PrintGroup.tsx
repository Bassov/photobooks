import { useRef } from "react"
import { ListBoxItem } from "../../ui/ListBox/ListBox"
import { Select } from "../../ui/Select/Select"
import { type BookSettingsValue, LAMINATIONS, MATERIALS } from "../demo/settings"
import { GENERIC, shopLine, shopOf, shopWarnings } from "../demo/shops"
import { ShopList } from "../ShopList/ShopList"
import { Group, keyOf, LABEL_W, Row, useOpenWhenStill } from "./parts"
import { WarnBlock } from "./WarnBlock"

export interface PrintGroupProps {
  value: BookSettingsValue
  onChange: (next: BookSettingsValue) => void
  /** A scenario: `Print shop`'s list starts open (BS09). */
  listOpen?: boolean
}

/** Book settings' Print group (Studio `12`, `12b`, `36` figures 5 and 6; hand-off 4.7; Designer spec rd-cover 4.7):
 *  `Print shop` with its list (`ShopList`), the shop's line (`Bleed 3.175 mm, safe 12.7 mm`), one warning for each
 *  thing the book does not fit (page width, page height, bleed, fewest pages, most pages; a shop this library does
 *  not hold: its one warning alone), then `Cover material` and `Lamination`, which change nothing on the screen.
 *  Picking a shop takes its bleed; the warnings follow the book at once and block nothing. A book whose shop is not
 *  in this library has no shop chosen (the field says `Generic`, as the book prints) until one is picked. */
export function PrintGroup({ value: v, onChange, listOpen }: PrintGroupProps) {
  const set = (patch: Partial<BookSettingsValue>) => {
    onChange({ ...v, ...patch })
  }
  const line = useRef<HTMLSpanElement>(null)
  const [open, setOpen] = useOpenWhenStill(listOpen, line)
  const known = shopOf(v.shop)
  const shop = known ?? GENERIC
  return (
    <Group title="Print">
      <Select
        label="Print shop"
        side="beside"
        labelWidth={LABEL_W}
        placeholder={GENERIC.name}
        isOpen={open}
        onOpenChange={setOpen}
        selectedKey={known ? v.shop : null}
        onSelectionChange={(k) => {
          const picked = shopOf(keyOf<string>(k) ?? "")
          if (picked) set({ shop: picked.id, bleed: picked.bleed })
        }}
      >
        <ShopList />
      </Select>
      <Row label="">
        <span ref={line} className="pk-bs-note">
          {shopLine(shop)}
        </span>
      </Row>
      {shopWarnings(v).map((w) => (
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
  )
}
