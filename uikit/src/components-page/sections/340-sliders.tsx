import { Slider } from "../../ui/Slider/Slider"
import { Stepper } from "../../ui/Stepper/Stepper"
import type { CardMeta } from "../sections"
import { Cell, Line } from "../specimens"

export const card: CardMeta = {
  id: "sliders",
  title: "Sliders and stepper",
  group: "Fields",
  row: "Sliders",
  span: 6,
}

const pct = (v: number) => `${String(v)} %`
const mm = (v: number) => `${String(v)} mm`
const deg = (v: number) => `${String(v)}°`

/* Studio 20-kit-fields.js "Sliders and stepper", without the two-ended slider (D10). The ranges put
   each thumb where the Studio drew it (Zoom 28 %, Straighten 50 %, Margin 36 %, Gap 20 %, Hover 60 %). */
export default function Sliders() {
  return (
    <>
      <div className="pk-line" style={{ alignItems: "flex-start", gap: "10px 34px" }}>
        <div style={{ display: "grid", gap: 4, width: 250 }}>
          <Slider label="Zoom" minValue={100} maxValue={200} defaultValue={128} format={pct} />
          <Slider label="Straighten" minValue={-45} maxValue={45} defaultValue={0} format={deg} isCentered />
          <Slider label="Margin" minValue={0} maxValue={50} defaultValue={18} format={mm} data-force="focus" />
          <Slider label="Gap" minValue={0} maxValue={25} defaultValue={5} format={mm} isDisabled />
        </div>
        <div style={{ display: "grid", gap: 4, width: 250 }}>
          <Slider label="Hover" minValue={100} maxValue={200} defaultValue={160} format={pct} data-force="hover" />
        </div>
      </div>
      <Line>
        <Cell label="Stepper">
          <Stepper aria-label="Columns" defaultValue={26} minValue={20} maxValue={40} />
        </Cell>
        <Cell label="At its least">
          <Stepper aria-label="Columns, at its least" defaultValue={20} minValue={20} maxValue={40} />
        </Cell>
        <Cell label="Typing">
          <Stepper aria-label="Columns, typing" defaultValue={26} minValue={20} maxValue={40} data-force="open" />
        </Cell>
        <Cell label="Disabled">
          <Stepper aria-label="Columns, disabled" defaultValue={26} minValue={20} maxValue={40} isDisabled />
        </Cell>
      </Line>
    </>
  )
}
