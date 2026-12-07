import type { Key } from "react-aria-components"
import { IconButton } from "../../ui/IconButton/IconButton"
import { Menu, MenuItem, MenuRule, MenuTrigger } from "../../ui/Menu/Menu"
import { FloatingPopover } from "../../ui/Popover/Popover"
import { PAGE_OF, type Place } from "../places"
import { backToPolka, startOver } from "../session"

/** `Full view`: the product alone in the whole window, the same session (spec 4.2). */
export const fullView = () => {
  location.hash = "#/full/demo"
}

/** The narrow strip's `…` (spec 3): `Its page in the kit`, `Start over`, `Full view`; on the published site
 *  `Back to Polka` and a rule first. 212 wide, 4 under the button, right edges together. */
export function StripMore({ place }: { place: Place }) {
  const site = place === "Published site"
  const act = (key: Key) => {
    if (key === "back") backToPolka()
    else if (key === "over") startOver()
    else if (key === "full") fullView()
  }
  return (
    <MenuTrigger>
      <IconButton icon="more" label="More" size={28} />
      {/* the button stands 4 from the window's edge: the menu may come as near, so the right edges meet */}
      <FloatingPopover className="pk-menu-pop" placement="bottom end" offset={4} containerPadding={4}>
        <Menu standing width={212} onAction={act}>
          {site ? <MenuItem id="back">Back to Polka</MenuItem> : null}
          {site ? <MenuRule /> : null}
          <MenuItem id="page" href={PAGE_OF[place]}>
            Its page in the kit
          </MenuItem>
          <MenuItem id="over">Start over</MenuItem>
          <MenuItem id="full">Full view</MenuItem>
        </Menu>
      </FloatingPopover>
    </MenuTrigger>
  )
}
