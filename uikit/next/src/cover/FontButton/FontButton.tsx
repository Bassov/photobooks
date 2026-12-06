import type { Ref } from "react"
import { Button } from "react-aria-components"
import { Icon } from "../../ui/Icon/Icon"
import { tipWhenCut } from "../FontList/FontList"
import "./FontButton.css"

export interface FontButtonProps {
  /** The title's font, as its name. */
  font: string
  ref?: Ref<HTMLButtonElement>
}

/** The Title font button of the Cover bar (Studio kit.css `.k-fontbtn`): the font's name and a caret; it opens
 *  `FontList`. Inside a `DialogTrigger`, which gives it `aria-expanded`. Later: the `wrong` state (C19). */
export function FontButton({ font, ref }: FontButtonProps) {
  return (
    <Button ref={ref} className="pk-fontbtn" aria-label={`Title font: ${font}`}>
      <span onPointerEnter={tipWhenCut}>{font}</span>
      <Icon name="down" />
    </Button>
  )
}
