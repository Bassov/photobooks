import { Icon } from "../../ui/Icon/Icon"

/** One thing the book does not fit in its print shop (Studio kit.css `.k-warn.is-lines`, `kit.js` `warnBlock`;
 *  hand-off 4.7): ground `--fill`, radius 6, padding 8 10, 12.5 / 1.4 ink, the 14 px triangle 2 px under the inner
 *  top, 8 px, then the text: its first sentence 600, the rest 400. It blocks nothing. `id` and `role` let a caller
 *  describe a control by it and make it an alert (the Title font list's refused file, rd-cover-1 4.9.6). */
export function WarnBlock({ lead, rest, id, role }: { lead: string; rest: string; id?: string; role?: "alert" | "note" }) {
  return (
    <div className="pk-bs-warn" id={id} role={role}>
      <Icon name="tri" />
      <span>
        <b>{lead}</b> {rest}
      </span>
    </div>
  )
}
