import {
  Group,
  Input,
  TextField as AriaTextField,
  type TextFieldProps as AriaTextFieldProps,
} from "react-aria-components"
import { Field, rootClass, type FieldLook } from "../Field/Field"
import { Icon } from "../Icon/Icon"

export interface TextFieldProps extends Omit<AriaTextFieldProps, "children" | "className" | "style">, FieldLook {
  /** The empty field's words (`--ink-3`). */
  placeholder?: string
}

/** One line of text (Studio kit.css `.k-fld.is-text`). Wrong when `isInvalid` or a `message` is
 *  given: 1.5 px ink, the triangle at the right end, `aria-invalid`. */
export function TextField({
  label,
  side,
  labelWidth,
  hint,
  message,
  size = 28,
  placeholder,
  className,
  isInvalid,
  "data-force": force,
  ...props
}: TextFieldProps) {
  const wrong = isInvalid ?? message != null
  return (
    <AriaTextField
      validationBehavior="aria"
      {...props}
      isInvalid={wrong}
      className={rootClass("pk-textfield", className)}
    >
      <Field label={label} side={side} labelWidth={labelWidth} hint={hint} message={message} size={size}>
        <Group
          role="presentation"
          className="pk-fld"
          data-size={size}
          data-force={force}
          {...(props.isDisabled !== undefined && { isDisabled: props.isDisabled })}
          isInvalid={wrong}
        >
          <Input className="pk-fld-input" {...(placeholder !== undefined && { placeholder })} />
          {wrong ? <Icon name="tri" className="pk-fld-wrong" /> : null}
        </Group>
      </Field>
    </AriaTextField>
  )
}
