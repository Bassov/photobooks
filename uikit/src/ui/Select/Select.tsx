import { useMemo, useRef, type ReactNode } from "react"
import {
  Button as AriaButton,
  Popover,
  Select as AriaSelect,
  SelectValue,
  type SelectProps as AriaSelectProps,
} from "react-aria-components"
import { Field, rootClass, type FieldLook } from "../Field/Field"
import { Icon } from "../Icon/Icon"
import { ListBox } from "../ListBox/ListBox"
import { listGapRef } from "./snapGap"
import "./Select.css"

/** The list stands this far from the field (rd-foundation-1 section 3). */
const GAP = 4

export interface SelectProps<T extends object>
  extends Omit<AriaSelectProps<T>, "children" | "className" | "style">,
    FieldLook {
  /** The rows: `ListBoxItem`, `ListBoxSection`, `ListBoxRule` from `../ListBox/ListBox`. */
  children: ReactNode
  /** The field's words while nothing is chosen (`--ink-3`). */
  placeholder?: string
}

/** A field that opens a list (Studio kit.css `.k-fld` with the caret; the list is the menu).
 *  Enter, Space, Alt+↓ or ↓ open it; arrows move; Esc closes and focus returns to the field.
 *  The list stands 4 px under the field, left edges in line, as wide as the field, flips when
 *  there is more room above, and keeps 8 px clear of the window's edges: a longer list scrolls
 *  inside with the chosen row in view (rd-foundation-1 section 3). */
export function Select<T extends object>({
  label,
  side,
  labelWidth,
  hint,
  message,
  size = 28,
  placeholder,
  className,
  isInvalid,
  children,
  "data-force": force,
  ...props
}: SelectProps<T>) {
  const wrong = isInvalid ?? message != null
  const trigger = useRef<HTMLButtonElement>(null)
  const popRef = useMemo(() => listGapRef(trigger, GAP), [])
  return (
    <AriaSelect
      validationBehavior="aria"
      {...props}
      {...(placeholder !== undefined && { placeholder })}
      isInvalid={wrong}
      className={rootClass("pk-select", className)}
    >
      <Field label={label} side={side} labelWidth={labelWidth} hint={hint} message={message} size={size}>
        <AriaButton ref={trigger} className="pk-fld pk-select-btn" data-size={size} data-force={force} data-invalid={wrong || undefined}>
          <SelectValue className="pk-select-value">
            {({ isPlaceholder, selectedText, defaultChildren }) => (isPlaceholder ? defaultChildren : selectedText)}
          </SelectValue>
          {wrong ? <Icon name="tri" className="pk-fld-wrong" /> : null}
          <Icon name="down" className="pk-fld-caret" />
        </AriaButton>
      </Field>
      <Popover ref={popRef} className="pk-select-pop" placement="bottom start" offset={GAP} containerPadding={8}>
        <ListBox className="pk-select-list">{children}</ListBox>
      </Popover>
    </AriaSelect>
  )
}
