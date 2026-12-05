import { DialogTrigger } from "react-aria-components"
import { Link } from "../../ui/Link/Link"
import { Popover, PopoverSpecimen } from "../../ui/Popover/Popover"
import { TooltipSpecimen } from "../../ui/Tooltip/Tooltip"
import type { CardMeta } from "../sections"
import { Cell, Line } from "../specimens"

export const card: CardMeta = {
  id: "popover",
  title: "Popover and tooltip",
  group: "Overlays",
  row: "Popover and tooltip",
  span: 3,
}

const TITLE = "352 ppi at this size"
const TEXT = "Pixels of the photo for each printed inch, after the crop. Under 150 it prints soft."

/* Studio screens/22-kit-overlays.js "Popover and tooltip": a stack, 14 apart. The last cell opens
   the same popover for real. */
export default function PopoverCard() {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
      {/* a Cell whose one column may be narrower than the popover: it takes the card's width there */}
      <div className="pk-cell" data-label="A popover with words" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
        <PopoverSpecimen info title={TITLE}>
          {TEXT}
        </PopoverSpecimen>
        <small>A popover with words</small>
      </div>
      <Line>
        <Cell label="Word and key">
          <TooltipSpecimen label="Snap" keys="Shift S" />
        </Cell>
        <Cell label="Word only">
          <TooltipSpecimen label="Layouts, photos, captions" />
        </Cell>
      </Line>
      <Line>
        <Cell label="A popover with a form: screen 12">
          <Link onPress={() => {}}>Book settings</Link>
        </Cell>
        <Cell label="Open: words">
          <DialogTrigger>
            <Link quiet>352 ppi</Link>
            <Popover info title={TITLE}>
              {TEXT}
            </Popover>
          </DialogTrigger>
        </Cell>
      </Line>
    </div>
  )
}
