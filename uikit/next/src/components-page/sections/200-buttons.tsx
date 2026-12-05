import type { ReactNode } from "react"
import { Button, type ButtonForm } from "../../ui/Button/Button"
import { Icon } from "../../ui/Icon/Icon"
import type { CardMeta } from "../sections"
import { Matrix } from "../specimens"

export const card: CardMeta = {
  id: "buttons",
  title: "Buttons",
  group: "Actions",
  row: "Buttons",
  span: 12,
  note: "The form says what the thing is. One yellow button on a screen or in a dialog",
}

const STATES = ["Default", "Hover", "Focus from the keyboard", "Pressed", "Disabled", "Busy"] as const

/** One form across the six states; `busy` is the busy label, `null` where the form has none. */
function row(label: string, form: ButtonForm, content: ReactNode, busy: string | null) {
  return [
    label,
    <Button form={form}>{content}</Button>,
    <Button form={form} data-force="hover">
      {content}
    </Button>,
    <Button form={form} data-force="focus">
      {content}
    </Button>,
    <Button form={form} data-force="pressed">
      {content}
    </Button>,
    <Button form={form} isDisabled>
      {content}
    </Button>,
    busy === null ? null : (
      <Button form={form} isPending>
        <span>{busy}</span>
      </Button>
    ),
  ] as const
}

export default function Buttons() {
  return (
    <Matrix
      first={150}
      heads={STATES}
      rows={[
        row("Main action", "main", "Save PDF", "Saving PDF…"),
        row("Command", "command", "Preview", "Opening…"),
        row(
          "In a bar or a menu",
          "bar",
          <>
            <Icon name="shuffle" />
            <span>Shuffle</span>
          </>,
          null,
        ),
        row("Field: a value, a choice", "field", <span>Last edited</span>, null),
        row("Confirms a loss", "loss", "Remove book", "Removing…"),
      ]}
    />
  )
}
