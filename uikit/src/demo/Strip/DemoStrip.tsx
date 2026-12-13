import { useRef } from "react"
import { UNSAFE_PortalProvider } from "react-aria"
import { Button as AriaButton, Link as AriaLink } from "react-aria-components"
import { Crumbs } from "../../kit/PageParts"
import { href } from "../../kit/router"
import { Icon } from "../../ui/Icon/Icon"
import { IconButton } from "../../ui/IconButton/IconButton"
import "../../ui/IconButton/IconButton.css"
import { Link } from "../../ui/Link/Link"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import { PAGE_OF, type Place } from "../places"
import { startOver, type Said } from "../session"
import type { StripForm } from "./form"
import { PlaceSelect } from "./PlaceSelect"
import { StripLine } from "./StripLine"
import { fullView, StripMore } from "./StripMore"
import "./DemoStrip.css"

const CRUMBS = [{ label: "UI kit", to: href.index }, { label: "Demo" }] as const

/** The way back to the kit on a phone: one link drawn as a 28 px icon button, the arrow to the left (spec 3). */
function BackToKit() {
  return (
    <TooltipTrigger>
      <AriaLink href={href.index} aria-label="UI kit" className="pk-iconbtn pk-demo-back" data-size={28}>
        <Icon name="left" />
      </AriaLink>
      <Tooltip label="UI kit" />
    </TooltipTrigger>
  )
}

/** The demo's one strip of kit chrome over the product (hand-off rd-demo 4.1, Designer spec rd-demo 3): the way back
 *  to the kit, the place (a select that also jumps), its page in the kit, the line, `Start over`, `Full view`.
 *  Narrower than 900 the link and the commands are in `…`; under 720 the crumbs are one arrow and the line is not
 *  drawn. Its popovers and tooltips float in the strip's own layer, over the product's window. */
export function DemoStrip({ place, line, form }: { place: Place; line: Said | null; form: StripForm }) {
  const layer = useRef<HTMLDivElement>(null)
  const wide = form === "wide"
  return (
    <UNSAFE_PortalProvider getContainer={() => layer.current ?? document.body}>
      <header className="pk-demo-strip" aria-label="Demo" data-form={form}>
        {form === "phone" ? <BackToKit /> : <Crumbs items={CRUMBS} />}
        <PlaceSelect place={place} />
        {wide ? (
          <Link className="pk-demo-page" href={PAGE_OF[place]}>
            Its page in the kit
          </Link>
        ) : null}
        <StripLine line={line} place={place} command={wide} />
        <div className="pk-demo-r">
          {wide ? (
            <>
              <AriaButton className="pk-demo-over" onPress={startOver}>
                Start over
              </AriaButton>
              <IconButton icon="expand" label="Full view" size={28} onPress={fullView} />
            </>
          ) : (
            <StripMore place={place} />
          )}
        </div>
      </header>
      <div ref={layer} className="pk-demo-layer" />
    </UNSAFE_PortalProvider>
  )
}
