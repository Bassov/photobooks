import { Icon } from "../../ui/Icon/Icon"
import { Link } from "../../ui/Link/Link"
import type { CheckRowData } from "../demo/words"
import "./CheckList.css"

/** The PDF card's check list, plain (Studio kit.css `.k-check`; screen 13): a row 30 tall at least under a
 *  hairline, the 14 px mark, 10 px, the sentence 13.5 / 500, `Show` at the right. N2 brings the other kinds, the
 *  pages, the hidden words and where `Show` goes. */
export function CheckList({ rows }: { rows: readonly CheckRowData[] }) {
  return (
    <ul className="pk-finish-check" aria-label="Check">
      {rows.map((r) => (
        <li key={r.text} data-kind={r.kind}>
          <Icon name={r.kind === "fine" ? "tick" : "tri"} />
          <span className="pk-finish-check-t">{r.text}</span>
          {r.show ? (
            <Link className="pk-finish-check-show" aria-label={`Show: ${r.text}`}>
              Show
            </Link>
          ) : null}
        </li>
      ))}
    </ul>
  )
}
