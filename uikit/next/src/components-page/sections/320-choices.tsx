import { Checkbox } from "../../ui/Checkbox/Checkbox"
import { CheckboxGroup } from "../../ui/CheckboxGroup/CheckboxGroup"
import { Switch } from "../../ui/Switch/Switch"
import type { CardMeta } from "../sections"
import { Matrix } from "../specimens"

export const card: CardMeta = {
  id: "choices",
  title: "Choices",
  group: "Fields",
  row: "Choices",
  span: 8,
  note: "A tick box for several of a list, a switch for what takes effect at once",
}

const STATES = ["Off", "On", "Mixed", "Hover", "Focus", "Disabled", "Wrong"] as const

/* Studio 20-kit-fields.js "Choices", without the Radio row (D10): the matrix, then a group of tick
   boxes, setting rows with switches and a tick box that is wrong. */
export default function Choices() {
  return (
    <>
      <Matrix
        first={84}
        heads={STATES}
        rows={[
          [
            "Tick box",
            <Checkbox aria-label="Off" />,
            <Checkbox aria-label="On" defaultSelected />,
            <Checkbox aria-label="Mixed" isIndeterminate />,
            <Checkbox aria-label="Hover" data-force="hover" />,
            <Checkbox aria-label="Focus" defaultSelected data-force="focus" />,
            <Checkbox aria-label="Disabled" defaultSelected isDisabled />,
            <Checkbox aria-label="Wrong" isInvalid />,
          ],
          [
            "Switch",
            <Switch aria-label="Off" />,
            <Switch aria-label="On" defaultSelected />,
            null,
            <Switch aria-label="Hover" data-force="hover" />,
            <Switch aria-label="Focus" defaultSelected data-force="focus" />,
            <Switch aria-label="Disabled" defaultSelected isDisabled />,
            null,
          ],
        ]}
      />
      <div className="pk-line" style={{ alignItems: "flex-start", gap: "12px 44px", marginTop: 14 }}>
        <CheckboxGroup aria-label="Marks" defaultValue={["crop", "bleed"]}>
          <Checkbox value="crop">Crop marks</Checkbox>
          <Checkbox value="bleed">Bleed, 3 mm</Checkbox>
          <Checkbox value="booklet">Booklet order</Checkbox>
        </CheckboxGroup>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", width: 190 }}>
          <Switch defaultSelected>Endpapers</Switch>
          <Switch>Skip first page</Switch>
          <span style={{ marginTop: 2 }}>
            <Checkbox message="Tick this to publish">I have the right to publish these photos</Checkbox>
          </span>
        </div>
      </div>
    </>
  )
}
