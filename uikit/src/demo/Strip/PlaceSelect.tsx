import type { Key } from "react-aria-components"
import { ListBoxItem, ListBoxRule } from "../../ui/ListBox/ListBox"
import { Select } from "../../ui/Select/Select"
import { isPlace, MENU, type Place } from "../places"
import { jump } from "../session"

/** The place the demo stands on: the kit's 28 px select, its list the kit's menu with the eleven places and the
 *  rule before `Unsupported browser`; picking one jumps there (spec 3, 4.1). */
export function PlaceSelect({ place }: { place: Place }) {
  const pick = (key: Key | null) => {
    if (typeof key === "string" && isPlace(key)) jump(key)
  }
  return (
    <Select aria-label="Place" className="pk-demo-place" selectedKey={place} onSelectionChange={pick}>
      {MENU.map((p, i) => (p === "-" ? <ListBoxRule key={`rule-${i}`} /> : <ListBoxItem key={p} id={p}>{p}</ListBoxItem>))}
    </Select>
  )
}
