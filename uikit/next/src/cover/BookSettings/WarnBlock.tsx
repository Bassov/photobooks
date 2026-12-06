import { Icon } from "../../ui/Icon/Icon"

/** One thing the book does not fit in its print shop (Studio kit.css `.k-warn.is-lines`, `kit.js` `warnBlock`;
 *  hand-off 4.7): ground `--fill`, radius 6, padding 8 10, 12.5 / 1.4 ink, the 14 px triangle 2 px under the inner
 *  top, 8 px, then the text: its first sentence 600, the rest 400. It blocks nothing. */
export function WarnBlock({ lead, rest }: { lead: string; rest: string }) {
  return (
    <div className="pk-bs-warn">
      <Icon name="tri" />
      <span>
        <b>{lead}</b> {rest}
      </span>
    </div>
  )
}
