import {
  Group,
  Input,
  NumberField as AriaNumberField,
  type NumberFieldProps as AriaNumberFieldProps,
} from "react-aria-components"
import { Field, rootClass, type FieldLook } from "../Field/Field"
import { Icon } from "../Icon/Icon"
import "./NumberField.css"

export interface NumberFieldProps extends Omit<AriaNumberFieldProps, "children" | "className" | "style">, FieldLook {
  /** The unit at the right end (`--ink-2`): "mm", "%", "°". */
  unit?: string
  /** The empty field's words, e.g. "Mixed" when the selection holds several values. */
  placeholder?: string
}

/** A number with its unit (Studio kit.css `.k-fld`: figures 12 / 400 at 28). Wrong when
 *  `isInvalid` or a `message` is given. */
export function NumberField({
  label,
  side,
  labelWidth,
  hint,
  message,
  size = 28,
  unit,
  placeholder,
  className,
  isInvalid,
  "data-force": force,
  ...props
}: NumberFieldProps) {
  const wrong = isInvalid ?? message != null
  return (
    <AriaNumberField
      validationBehavior="aria"
      {...props}
      isInvalid={wrong}
      className={rootClass("pk-numberfield", className)}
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
          <Input className="pk-fld-input pk-number-input" {...(placeholder !== undefined && { placeholder })} />
          {unit ? <span className="pk-fld-unit">{unit}</span> : null}
          {wrong ? <Icon name="tri" className="pk-fld-wrong" /> : null}
        </Group>
      </Field>
    </AriaNumberField>
  )
}
