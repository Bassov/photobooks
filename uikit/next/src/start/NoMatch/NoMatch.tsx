import { EmptyState } from "../../ui/EmptyState/EmptyState"
import { Link } from "../../ui/Link/Link"
import "./NoMatch.css"

export interface NoMatchProps {
  /** What is typed in the search, as typed. */
  query: string
  /** How many books the library has. */
  count: number
  /** `Clear the search`: empties the search and puts the focus back into it. */
  onClear: () => void
}

/** A search that matches no book (spec rd-start 3 `NoMatch`, 4.2; Studio `.k-none.k-nomatch`, `01d`): the
 *  empty state where the first book stood, 6 px lower, at the left. */
export function NoMatch({ query, count, onClear }: NoMatchProps) {
  const looks =
    count === 1
      ? "The search looks through the title of your one book."
      : `The search looks through the titles of your ${count} books.`
  return (
    <EmptyState
      className="pk-nomatch"
      title={`No book is called “${query}”`}
      text={looks}
      action={<Link onPress={onClear}>Clear the search</Link>}
    />
  )
}
