import {
  TextArea as AriaTextArea,
  TextField as AriaTextField,
  type TextFieldProps as AriaTextFieldProps,
} from "react-aria-components"
import { Field, rootClass, type FieldWords } from "../Field/Field"
import "./TextArea.css"

export interface TextAreaProps extends Omit<AriaTextFieldProps, "children" | "className" | "style">, FieldWords {
  placeholder?: string
  /** Lines it is tall before the words grow it; default: as tall as the words, at least 52. */
  rows?: number
  /** A specimen's forced state: `hover`, `open` (typing). */
  "data-force"?: string
  className?: string
}

/** Several lines of text (Studio kit.css `.k-area-fld`: r 6, pad 7 8, 13 / 1.7, at least 52 tall). */
export function TextArea({
  label,
  side,
  labelWidth,
  hint,
  message,
  placeholder,
  rows,
  className,
  isInvalid,
  "data-force": force,
  ...props
}: TextAreaProps) {
  const wrong = isInvalid ?? message != null
  return (
    <AriaTextField
      validationBehavior="aria"
      {...props}
      isInvalid={wrong}
      className={rootClass("pk-textarea", className)}
    >
      <Field label={label} side={side} labelWidth={labelWidth} hint={hint} message={message}>
        <AriaTextArea className="pk-area" placeholder={placeholder} rows={rows} data-force={force} />
      </Field>
    </AriaTextField>
  )
}
