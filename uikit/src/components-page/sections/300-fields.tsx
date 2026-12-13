import { ListBoxItem } from "../../ui/ListBox/ListBox"
import { NumberField } from "../../ui/NumberField/NumberField"
import { SearchField } from "../../ui/SearchField/SearchField"
import { Select } from "../../ui/Select/Select"
import { TextField } from "../../ui/TextField/TextField"
import type { CardMeta } from "../sections"
import { Matrix } from "../specimens"
import "./300-fields.css"

export const card: CardMeta = {
  id: "fields",
  title: "Fields",
  group: "Fields",
  row: "Fields",
  span: 12,
  note: "An outline means a value, a choice or typing. 28 tall in panels, 34 on a page and in a dialog",
}

const STATES = ["With a value", "Empty", "Hover", "Open or typing", "Disabled", "Wrong"] as const

const CAPTION = "Thailand, summer 2026"

/** The print shops a specimen select chooses from. */
function PrintShops() {
  return (
    <>
      <ListBoxItem id="generic">Generic</ListBoxItem>
      <ListBoxItem id="copy">Generic copy</ListBoxItem>
      <ListBoxItem id="square">Square 30</ListBoxItem>
    </>
  )
}

function text(state: (typeof STATES)[number]) {
  const name = { "aria-label": "Caption" }
  switch (state) {
    case "Empty":
      return <TextField {...name} placeholder="Add a caption" />
    case "Hover":
      return <TextField {...name} defaultValue={CAPTION} data-force="hover" />
    case "Open or typing":
      return <TextField {...name} defaultValue={CAPTION} data-force="open" />
    case "Disabled":
      return <TextField {...name} defaultValue={CAPTION} isDisabled />
    case "Wrong":
      return <TextField aria-label="Book title" placeholder="Book title" isInvalid />
    default:
      return <TextField {...name} defaultValue={CAPTION} />
  }
}

function number(state: (typeof STATES)[number]) {
  const props = { "aria-label": "Margin", unit: "mm" }
  switch (state) {
    case "Empty":
      return <NumberField {...props} placeholder="Mixed" />
    case "Hover":
      return <NumberField {...props} defaultValue={18} data-force="hover" />
    case "Open or typing":
      return <NumberField {...props} defaultValue={18} data-force="open" />
    case "Disabled":
      return <NumberField {...props} defaultValue={18} isDisabled />
    case "Wrong":
      return <NumberField {...props} defaultValue={400} isInvalid />
    default:
      return <NumberField {...props} defaultValue={18} />
  }
}

function select(state: (typeof STATES)[number]) {
  const value = { "aria-label": "Print shop", defaultSelectedKey: "generic" }
  const empty = { "aria-label": "Print shop", placeholder: "Choose a print shop" }
  const shops = <PrintShops />
  switch (state) {
    case "Empty":
      return <Select {...empty}>{shops}</Select>
    case "Hover":
      return (
        <Select {...value} data-force="hover">
          {shops}
        </Select>
      )
    case "Open or typing":
      return (
        <Select {...value} data-force="open">
          {shops}
        </Select>
      )
    case "Disabled":
      return (
        <Select {...value} isDisabled>
          {shops}
        </Select>
      )
    case "Wrong":
      return (
        <Select {...empty} isInvalid>
          {shops}
        </Select>
      )
    default:
      return <Select {...value}>{shops}</Select>
  }
}

function search(state: (typeof STATES)[number]) {
  const name = { "aria-label": "Search books", placeholder: "Search books" }
  switch (state) {
    case "Empty":
      return <SearchField {...name} shortcut="/" />
    case "Hover":
      return <SearchField {...name} shortcut="/" data-force="hover" />
    case "Open or typing":
      return <SearchField {...name} defaultValue="tyrol" data-force="open" />
    case "Disabled":
      return <SearchField {...name} isDisabled />
    case "Wrong":
      return null
    default:
      return <SearchField {...name} defaultValue="tyrol" />
  }
}

export default function Fields() {
  return (
    <Matrix
      first={130}
      heads={STATES}
      rows={[
        ["Text", ...STATES.map(text)],
        ["Number with a unit", ...STATES.map(number)],
        ["Select", ...STATES.map(select)],
        ["Search", ...STATES.map(search)],
      ]}
    />
  )
}
