import { useRef } from "react"
import { ListBoxItem } from "../../ui/ListBox/ListBox"
import { Select } from "../../ui/Select/Select"
import { type BookSettingsValue, LAMINATIONS, MATERIALS } from "../settings"
import { type Shop, shopLine, shopWarnings } from "../shop"
import { ShopList } from "../ShopList/ShopList"
import { shopIn } from "./PagesGroup"
import { Group, keyOf, LABEL_W, Row, useOpenWhenStill } from "./parts"
import { WarnBlock } from "./WarnBlock"

/** The field's word when the library holds no shop at all (the book prints as Generic). */
const NO_SHOP = "Generic"

export interface PrintGroupProps {
  value: BookSettingsValue
  onChange: (next: BookSettingsValue) => void
  /** The library's shops, in the list's order (`Built in`, then `Your own`). */
  shops: readonly Shop[]
  /** A scenario: `Print shop`'s list starts open (BS09). */
  listOpen?: boolean | undefined
}

/** Book settings' Print group (Studio `12`, `12b`, `36` figures 5 and 6; hand-off 4.7; Designer spec rd-cover 4.7):
 *  `Print shop` with its list (`ShopList`), the shop's line (`Bleed 3.175 mm, safe 12.7 mm`), one warning for each
 *  thing the book does not fit (page width, page height, bleed, fewest pages, most pages; a shop this library does
 *  not hold: its one warning alone), then `Cover material` and `Lamination`, which change nothing on the screen.
 *  Picking a shop takes its bleed; the warnings follow the book at once and block nothing. A book whose shop is not
 *  in this library has no shop chosen (the field names the first built-in shop, as the book prints) until one is
 *  picked. The shops are the library's, by props (rd-prod-w5 KC4); with none there is no shop's line. */
export function PrintGroup({ value: v, onChange, shops, listOpen }: PrintGroupProps) {
  const set = (patch: Partial<BookSettingsValue>) => {
    onChange({ ...v, ...patch })
  }
  const line = useRef<HTMLSpanElement>(null)
  const [open, setOpen] = useOpenWhenStill(listOpen, line)
  const known = shops.find((s) => s.id === v.shop)
  const shop = shopIn(shops, v.shop)
  return (
    <Group title="Print">
      <Select
        label="Print shop"
        side="beside"
        labelWidth={LABEL_W}
        placeholder={shops.find((s) => !s.own)?.name ?? NO_SHOP}
        isOpen={open}
        onOpenChange={setOpen}
        selectedKey={known ? v.shop : null}
        onSelectionChange={(k) => {
          const id = keyOf<string>(k)
          const picked = shops.find((s) => s.id === id)
          if (picked) set({ shop: picked.id, bleed: picked.bleed })
        }}
      >
        <ShopList shops={shops} />
      </Select>
      <Row label="">
        <span ref={line} className="pk-bs-note">
          {shop ? shopLine(shop) : null}
        </span>
      </Row>
      {shopWarnings(v, known).map((w) => (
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
