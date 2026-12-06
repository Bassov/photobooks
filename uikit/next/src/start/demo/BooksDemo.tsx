import { useMemo, useState } from "react"
import { BookGrid } from "../BookGrid/BookGrid"
import { BooksHead } from "../BooksHead/BooksHead"
import { type SortKey, sortBooks } from "../BooksHead/sort"
import { BookTile } from "../BookTile/BookTile"
import { bookLine } from "../BookTile/line"
import { scenarioOf } from "../scenarios"
import { StartBar } from "../StartBar/StartBar"
import { StartScreen } from "../StartScreen/StartScreen"
import { type BooksState, MAKING_BOOK, OPEN_BOOK } from "./books"
import { BOOKS, folderPath, POLKA, SAMPLE_NOW } from "./library"
import { isStill } from "./state"
import "./BooksDemo.css"

const SLUG = "recents-home"

/** The page `recents-home` "Your books" (spec rd-start 4.2, 5): Start with the sample library, live. A
 *  scenario sets where it begins; a new scenario starts again from its own state. */
export function BooksDemo({ scenario }: { scenario: string }) {
  const s = scenarioOf(SLUG, scenario)
  // the files of this feature export a BooksState (start/scenarios/recents-home/)
  const state = (s?.state as BooksState | undefined) ?? { library: POLKA }
  return <Live key={s?.name ?? ""} start={state} />
}

const go = (hash: string) => () => {
  location.hash = hash
}

function Live({ start }: { start: BooksState }) {
  const [sort, setSort] = useState<SortKey>(start.sort ?? "edited")
  const books = useMemo(() => {
    const own = BOOKS.filter((b) => start.library.books.includes(b.slug)).map((b) => {
      const re = start.retitle?.[b.slug]
      return re ? { ...b, title: re.title, pages: re.pages ?? b.pages } : b
    })
    return sortBooks(own, sort)
  }, [start, sort])
  return (
    <StartScreen bar={<StartBar />} still={isStill()}>
      <div className="pk-books">
        <BooksHead
          folder={{ name: start.library.name, path: folderPath(start.library) }}
          sort={sort}
          onSort={setSort}
          sortOpen={start.sortOpen}
          onNewBook={go(MAKING_BOOK)}
        />
        <BookGrid>
          {books.map((b) => (
            <BookTile
              key={b.slug}
              book={b}
              line={bookLine(b.pages, b.edited, SAMPLE_NOW)}
              onOpen={go(OPEN_BOOK)}
              menuOpen={start.menuFor === b.slug}
            />
          ))}
        </BookGrid>
      </div>
    </StartScreen>
  )
}
