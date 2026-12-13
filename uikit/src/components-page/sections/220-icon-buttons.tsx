import { IconButton } from "../../ui/IconButton/IconButton"
import { TooltipSpecimen } from "../../ui/Tooltip/Tooltip"
import type { CardMeta } from "../sections"
import { Cell, Line } from "../specimens"

export const card: CardMeta = {
  id: "icon-buttons",
  title: "Icon buttons",
  group: "Actions",
  row: "Icon buttons",
  span: 4,
  note: "The word comes on hover",
}

export default function IconButtons() {
  return (
    <Line>
      <Cell label="Default">
        <IconButton icon="undo" label="Undo" keys="Ctrl Z" />
      </Cell>
      <Cell label="Hover">
        <IconButton icon="undo" label="Undo" data-force="hover" />
      </Cell>
      <Cell label="Focus">
        <IconButton icon="undo" label="Undo" data-force="focus" />
      </Cell>
      <Cell label="Pressed">
        <IconButton icon="undo" label="Undo" data-force="pressed" />
      </Cell>
      <Cell label="Open">
        <IconButton icon="more" label="More" data-force="open" />
      </Cell>
      <Cell label="Disabled">
        <IconButton icon="redo" label="Redo" isDisabled />
      </Cell>
      <Cell label="Tooltip">
        <TooltipSpecimen label="Snap" keys="Shift S" />
      </Cell>
    </Line>
  )
}
