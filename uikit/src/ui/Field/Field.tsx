import type { CSSProperties, ReactNode } from "react"
import { Label, Text } from "react-aria-components"
import { FieldMessage } from "../FieldMessage/FieldMessage"
import "./Field.css"

/** 28 in panels and popovers, 34 on a page and in a dialog (spec 4). */
export type FieldSize = 28 | 34
/** The label beside the control (a column 76 to 150 wide) or above it. */
export type FieldSide = "beside" | "above"

/** The words around a control, shared by every field. */
export interface FieldWords {
  label?: ReactNode | undefined
  /** Default `above`. */
  side?: FieldSide | undefined
  /** The label column when `side="beside"`: 76 (default) to 150. */
  labelWidth?: number | undefined
  /** A quiet line under the control (`--ink-2`). */
  hint?: ReactNode | undefined
  /** What is wrong, under the control: the field turns wrong (`aria-invalid`) and the message is
   *  tied to it with `aria-describedby`. */
  message?: ReactNode | undefined
}

/** The look props of every field component. */
export interface FieldLook extends FieldWords {
  /** Default 28. */
  size?: FieldSize
  /** A specimen's forced state on the control: `hover`, `open` (typing or open), `focus`. */
  "data-force"?: string
  className?: string
}

/** Lays out a field's label, its control, its hint and its message (Studio kit.css `.k-r` beside,
 *  `.k-wf` above). Render it inside a React Aria field (`TextField`, `NumberField`, `Select`,
 *  `SearchField`): the label then names the control and the hint and the message are tied to it. */
export function Field({
  label,
  side = "above",
  labelWidth,
  hint,
  message,
  size = 28,
  children,
}: FieldWords & { size?: FieldSize; children: ReactNode }) {
  const style = labelWidth ? ({ "--pk-label-w": `${labelWidth}px` } as CSSProperties) : undefined
  return (
    <div className="pk-field" data-side={side} data-size={size} style={style}>
      {label ? <Label className="pk-label">{label}</Label> : null}
      {children}
      {hint ? (
        <Text slot="description" className="pk-hint">
          {hint}
        </Text>
      ) : null}
      {message ? <FieldMessage>{message}</FieldMessage> : null}
    </div>
  )
}

/** The root class of a field component plus the caller's. */
export function rootClass(name: string, className: string | undefined): string {
  return className ? `pk-field-root ${name} ${className}` : `pk-field-root ${name}`
}
