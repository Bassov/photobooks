import { useLayoutEffect, useMemo, useRef, useState } from "react"
import { BookGrid } from "../BookGrid/BookGrid"
import { BooksHead } from "../BooksHead/BooksHead"
import { matchBooks } from "../BooksHead/search"
import { type SortKey, sortBooks } from "../BooksHead/sort"
import { BookTile } from "../BookTile/BookTile"
import { bookLine } from "../BookTile/line"
import { NoMatch } from "../NoMatch/NoMatch"
import { scenarioOf } from "../scenarios"
import { StartBar } from "../StartBar/StartBar"
import { StartScreen } from "../StartScreen/StartScreen"
import { type BooksState, MAKING_BOOK, OPEN_BOOK, withCopy } from "./books"
import { BOOKS, folderPath, POLKA, SAMPLE_NOW, type SampleBook } from "./library"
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

/** The scenario's books: the library's, retitled, then the copies made before the start. */
function firstBooks(start: BooksState): SampleBook[] {
  const own = BOOKS.filter((b) => start.library.books.includes(b.slug)).map((b) => {
    const re = start.retitle?.[b.slug]
    return re ? { ...b, title: re.title, pages: re.pages ?? b.pages } : b
  })
  return (start.duplicated ?? []).reduce((all, slug) => withCopy(all, slug, SAMPLE_NOW), own)
}

/** Where each tile stands (by its book), to move the others over `--t-move` after a Duplicate (spec 4.2). */
type Places = Map<string, DOMRect>

function places(root: HTMLElement | null, slugs: readonly string[]): Places {
  const tiles = root?.querySelectorAll<HTMLElement>(".pk-book") ?? []
  return new Map([...tiles].map((el, i) => [slugs[i] ?? "", el.getBoundingClientRect()]))
}

function Live({ start }: { start: BooksState }) {
  const [sort, setSort] = useState<SortKey>(start.sort ?? "edited")
  const [query, setQuery] = useState(start.query ?? "")
  const [own, setOwn] = useState(() => firstBooks(start))
  // each copy made in the demo is a moment later than the one before, so the newest stands first
  const made = useRef(0)
  const head = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const before = useRef<Places | null>(null)
  const sorted = useMemo(() => sortBooks(own, sort), [own, sort])
  const books = matchBooks(sorted, query)
  const slugs = books.map((b) => b.slug)

  const rename = (slug: string) => (title: string) => {
    setOwn((all) => all.map((b) => (b.slug === slug ? { ...b, title } : b)))
  }
  const duplicate = (slug: string) => () => {
    before.current = places(list.current, slugs)
    made.current += 1
    setOwn((all) => withCopy(all, slug, SAMPLE_NOW + made.current))
  }
  // after a Duplicate the others move from their old places to the new ones (reduced motion: at once)
  useLayoutEffect(() => {
    const was = before.current
    before.current = null
    const root = list.current
    if (!was || !root || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const style = getComputedStyle(root)
    const duration = parseFloat(style.getPropertyValue("--t-move")) || 240
    const easing = style.getPropertyValue("--ease-spring").trim() || "ease-out"
    const now = places(root, slugs)
    const tiles = root.querySelectorAll<HTMLElement>(".pk-book")
    slugs.forEach((slug, i) => {
      const from = was.get(slug)
      const to = now.get(slug)
      const el = tiles[i]
      if (!from || !to || !el) return
      const dx = from.left - to.left
      const dy = from.top - to.top
      if (dx === 0 && dy === 0) return
      el.animate([{ translate: `${String(dx)}px ${String(dy)}px` }, { translate: "0 0" }], { duration, easing })
    })
  })
  // `Clear the search` (spec 4.2): empties the field and puts the focus back into it
  const clear = () => {
    setQuery("")
    head.current?.querySelector<HTMLInputElement>(".pk-bookshead-search input")?.focus()
  }
  return (
    <StartScreen bar={<StartBar />} still={isStill()}>
      <div className="pk-books" ref={list}>
        <BooksHead
          folder={{ name: start.library.name, path: folderPath(start.library) }}
          sort={sort}
          onSort={setSort}
          sortOpen={start.sortOpen}
          query={query}
          onSearch={setQuery}
          onNewBook={go(MAKING_BOOK)}
          ref={head}
        />
        {books.length > 0 ? (
          <BookGrid>
            {books.map((b) => (
              <BookTile
                key={b.slug}
                book={b}
                line={bookLine(b.pages, b.edited, SAMPLE_NOW)}
                onOpen={go(OPEN_BOOK)}
                onRename={rename(b.slug)}
                onDuplicate={duplicate(b.slug)}
                menuOpen={start.menuFor === b.slug}
                defaultEditing={start.renameFor === b.slug}
              />
            ))}
          </BookGrid>
        ) : null}
        {/* the grid's place is a live region only for the no-match words (spec 4.2) */}
        <div className="pk-books-found" aria-live="polite">
          {books.length === 0 && sorted.length > 0 ? (
            <NoMatch query={query} count={sorted.length} onClear={clear} />
          ) : null}
        </div>
      </div>
    </StartScreen>
  )
}
