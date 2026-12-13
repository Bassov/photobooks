import { href } from "../../kit/router"
import "../../kit/PageParts.css"
import { Icon } from "../../ui/Icon/Icon"
import { Link } from "../../ui/Link/Link"
import { Toast } from "../../ui/Toast/Toast"
import type { CardMeta } from "../sections"
import { Matrix } from "../specimens"
import "./245-links-pointer.css"

/** No side row: it follows "Links, keys, rules, labels" (rd-foundation-1 section 4). */
export const card: CardMeta = {
  id: "links-pointer",
  title: "Links under the pointer",
  group: "Actions",
  span: 12,
  note: "The underline goes to full ink. No ground, nothing moves",
}

const STATES = [undefined, "hover", "focus"] as const
const nothing = () => {}

/** The kit's crumbs (`Crumbs` in kit/PageParts) with the middle crumb in a state: the crumb is a plain
 *  link answering `:hover`, so its forced state is this card's own (245-links-pointer.css). */
function CrumbTrail({ force }: { force?: string }) {
  return (
    <span className="pk-pg-crumbs pk-lp-crumbs">
      <a className="pk-pg-crumb" href={href.index}>
        Screens
      </a>
      <Icon name="right" />
      <a className="pk-pg-crumb" href={href.screen("start")} data-force={force}>
        Start
      </a>
      <Icon name="right" />
      <span>Your books</span>
    </span>
  )
}

/* Studio screens/19b-kit-links.js, "Links under the pointer" (rd-foundation-1 section 2): the live
   Link, quiet Link, the kit's crumb and the toast's action, each in its forced states. */
export default function LinksPointer() {
  return (
    <Matrix
      first={150}
      heads={["Default", "Hover", "Focus from the keyboard", "Disabled"]}
      rows={[
        [
          "Link",
          ...STATES.map((force) => (
            <Link key={force ?? "rest"} onPress={nothing} data-force={force}>
              Reset crop
            </Link>
          )),
          <Link key="off" isDisabled>
            Reset crop
          </Link>,
        ],
        [
          "Quiet link",
          ...STATES.map((force) => (
            <Link key={force ?? "rest"} quiet onPress={nothing} data-force={force}>
              3 low-res
            </Link>
          )),
          null,
        ],
        ["Crumb", ...STATES.map((force) => <CrumbTrail key={force ?? "rest"} force={force} />), null],
        [
          "Action on ink",
          ...STATES.map((force) => (
            <Toast key={force ?? "rest"} text="Photo removed" action={{ label: "Undo", onAction: nothing, force }} />
          )),
          null,
        ],
      ]}
    />
  )
}
