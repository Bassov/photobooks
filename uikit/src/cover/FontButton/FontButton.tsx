import { type Ref, useContext } from "react"
import { Button } from "react-aria-components"
import { Icon } from "../../ui/Icon/Icon"
import { BookFontsContext, lostFont } from "../demo/fonts"
import { tipWhenCut } from "../FontList/FontList"
import "./FontButton.css"

export interface FontButtonProps {
  /** The title's font, as its name. */
  font: string
  ref?: Ref<HTMLButtonElement>
}

/** The Title font button of the Cover bar (Studio kit.css `.k-fontbtn`): the font's name and a caret; it opens
 *  `FontList`. Inside a `DialogTrigger`, which gives it `aria-expanded`. `wrong` (C19, Studio `.k-fontbtn.is-err`):
 *  the title's font is one of the book's added fonts whose file did not load (`BookFontsContext`): inset 1.5 px
 *  ink open or closed, the 14 px triangle 6 px before the caret, `…, did not load` in its name. */
export function FontButton({ font, ref }: FontButtonProps) {
  const wrong = lostFont(useContext(BookFontsContext), font) !== undefined
  return (
    <Button
      ref={ref}
      className="pk-fontbtn"
      data-wrong={wrong || undefined}
      aria-label={wrong ? `Title font: ${font}, did not load` : `Title font: ${font}`}
    >
      <span onPointerEnter={tipWhenCut}>{font}</span>
      {wrong ? <Icon name="tri" className="pk-fontbtn-tri" /> : null}
      <Icon name="down" />
    </Button>
  )
}
