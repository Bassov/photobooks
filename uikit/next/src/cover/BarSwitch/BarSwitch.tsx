import { Switch, type SwitchProps } from "../../ui/Switch/Switch"
import "./BarSwitch.css"

export interface BarSwitchProps extends Omit<SwitchProps, "children" | "className"> {
  /** The words before the switch; they are its name. */
  children: string
}

/** A switch with its words in a bar (Studio kit.css `.k-bsw`, kit.js `bswitch`): 32 tall, padding 0 8 0 6, the
 *  words 13 / 500 in ink, 10 px, then the foundation's 30 × 18 switch. */
export function BarSwitch({ children, ...props }: BarSwitchProps) {
  return (
    <Switch {...props} className="pk-bsw">
      {children}
    </Switch>
  )
}
