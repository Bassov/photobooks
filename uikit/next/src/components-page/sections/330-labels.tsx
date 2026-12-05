import { NumberField } from "../../ui/NumberField/NumberField"
import { TextArea } from "../../ui/TextArea/TextArea"
import { TextField } from "../../ui/TextField/TextField"
import type { CardMeta } from "../sections"

export const card: CardMeta = {
  id: "labels",
  title: "Labels and messages",
  group: "Fields",
  row: "Labels and messages",
  span: 6,
  note: "A problem is said in ink with the filled triangle; no colour",
}

/** A label above a wrong field and its message; a label with its hint; a text area while typing. */
export default function Labels() {
  return (
    <div className="pk-line" style={{ alignItems: "flex-start", gap: "12px 18px" }}>
      <div style={{ width: 170, minWidth: 0 }}>
        <TextField label="Book title" message="A book needs a title" />
      </div>
      <div style={{ width: 140, minWidth: 0 }}>
        <NumberField label="Bleed" unit="mm" defaultValue={3} hint="Generic asks for 3 mm" />
      </div>
      <div style={{ width: 200, minWidth: 0 }}>
        <TextArea label="Dedication" defaultValue={"For Nora, who drove\nthe whole way"} data-force="open" />
      </div>
    </div>
  )
}
