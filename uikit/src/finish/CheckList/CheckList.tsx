import { Icon } from "../../ui/Icon/Icon"
import { Link } from "../../ui/Link/Link"
import { NumRange } from "../../ui/NumRange/NumRange"
import { Spinner } from "../../ui/Spinner/Spinner"
import {
  CHECK_WORDS,
  CHECKING,
  KIND_WORD,
  needsNote,
  ordered,
  pagesWords,
  shownOf,
  type CheckList as CheckListData,
  type CheckRow,
  type Shown,
} from "../demo/check"
import "./CheckList.css"

export interface CheckListProps {
  /** The rows, or `checking` while the check runs. */
  list: CheckListData
  /** `Show` on a row: where it goes. */
  onShow?: (shown: Shown) => void
}

function Mark({ kind }: { kind: CheckRow["kind"] }) {
  if (kind === "told") return <i className="pk-finish-check-dot" aria-hidden="true" />
  return <Icon name={kind === "fine" ? "tick" : "tri"} />
}

/** The PDF card's check list (Studio kit.css `.k-check`, `li.is-stop / is-note / is-wait`, `.k-fact`,
 *  `.k-checknote`; hand-off rd-finish 4.2; Designer spec rd-finish 3, 4.2): rows 30 tall at least under a
 *  hairline, the 14 px mark, 10 px, the sentence 13.5 / 500 (600 when a print shop may refuse, `--ink-2` when only
 *  told or checking); the pages at the right in 11.5 `--ink-2`, 12 px, `Show`. A hidden word before each sentence
 *  says the mark. With a row that may refuse, one line stands under the list. */
export function CheckList({ list, onShow }: CheckListProps) {
  if (list === CHECKING) {
    return (
      <ul className="pk-finish-check" aria-label={CHECK_WORDS.list}>
        <li data-kind="checking" role="status">
          <span className="pk-finish-check-ring">
            <Spinner />
          </span>
          <span className="pk-finish-check-t">{CHECK_WORDS.checking}</span>
        </li>
      </ul>
    )
  }
  const rows = ordered(list)
  return (
    <>
      <ul className="pk-finish-check" aria-label={CHECK_WORDS.list}>
        {rows.map((r) => {
          const shown = shownOf(r)
          return (
            <li key={r.text} data-kind={r.kind}>
              <Mark kind={r.kind} />
              <span className="pk-finish-check-word">{`${KIND_WORD[r.kind]} `}</span>
              <span className="pk-finish-check-t">
                <NumRange>{r.text}</NumRange>
              </span>
              {r.pages ? (
                <span className="pk-finish-check-pages">
                  <NumRange>{pagesWords(r.pages)}</NumRange>
                </span>
              ) : null}
              {shown ? (
                <Link
                  className="pk-finish-check-show"
                  aria-label={`${CHECK_WORDS.show}: ${r.text}`}
                  data-shows={shown}
                  onPress={() => onShow?.(shown)}
                >
                  {CHECK_WORDS.show}
                </Link>
              ) : null}
            </li>
          )
        })}
      </ul>
      {needsNote(rows) ? <p className="pk-finish-checknote">{CHECK_WORDS.note}</p> : null}
    </>
  )
}

/** A result row: a file made (`fine`, its name in the code face) or what the result lacks (`look`). */
export interface ResultRow {
  kind: "fine" | "look"
  text: string
  /** The text is a file's name. */
  file?: boolean
  /** At the right, 11.5 `--ink-2`: `110 pages, 49.9 MB`, `pages 3, 12`. */
  facts?: string
}

/** What a run made (Studio `.k-check.is-res`; hand-off rd-finish 4.4 Done): the check list's rows with the tick or
 *  the triangle, a file's name in Geist Mono 12.5, its facts at the right; a hairline under the last row. */
export function ResultList({ rows, label }: { rows: readonly ResultRow[]; label: string }) {
  return (
    <ul className="pk-finish-check" data-result="" aria-label={label}>
      {rows.map((r) => (
        <li key={r.text} data-kind={r.kind}>
          <Mark kind={r.kind} />
          <span className="pk-finish-check-word">{`${KIND_WORD[r.kind]} `}</span>
          <span className="pk-finish-check-t">{r.file === true ? <code>{r.text}</code> : <NumRange>{r.text}</NumRange>}</span>
          {r.facts ? (
            <span className="pk-finish-check-pages">
              <NumRange>{r.facts}</NumRange>
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  )
}
