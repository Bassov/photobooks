import {
  Button as AriaButton,
  Group,
  Input,
  NumberField,
  type NumberFieldProps,
} from "react-aria-components"
import "./Stepper.css"

export interface StepperProps extends Omit<NumberFieldProps, "children" | "className" | "style"> {
  className?: string
  /** A specimen's forced state: `open` (typing) (space-separated). */
  "data-force"?: string
}

/** A small whole number with − and + (spec 4, Studio .k-step): h 28, buttons 24×28, the value mono
 *  12, typed or stepped with the arrows. At its least / most that button goes to ink 22 % and stops.
 *  Give `aria-label` (it has no word of its own). */
export function Stepper({ className, "data-force": force, ...props }: StepperProps) {
  return (
    <NumberField {...props} className={className ? `pk-step-field ${className}` : "pk-step-field"}>
      <Group className="pk-step" data-force={force}>
        <AriaButton slot="decrement" className="pk-step-btn" aria-label="Fewer">
          −
        </AriaButton>
        <Input className="pk-step-value" />
        <AriaButton slot="increment" className="pk-step-btn" aria-label="More">
          +
        </AriaButton>
      </Group>
    </NumberField>
  )
}
