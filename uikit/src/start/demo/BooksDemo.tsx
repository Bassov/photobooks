import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { useWalk } from "../../demo/walk"
import { PictureHold } from "../../ui/Picture/Picture"
import type { ToastContent } from "../../ui/ToastRegion/ToastRegion"
import { BookGrid } from "../BookGrid/BookGrid"
import { BookPlace } from "../BookPlace/BookPlace"
import { BooksHead } from "../BooksHead/BooksHead"
import { matchBooks } from "../BooksHead/search"
import { type SortKey, sortBooks } from "../BooksHead/sort"
import { BookTile } from "../BookTile/BookTile"
import { bookLine } from "../BookTile/line"
import { ChangeFolderDialog } from "../ChangeFolderDialog/ChangeFolderDialog"
import { NoMatch } from "../NoMatch/NoMatch"
import { RemoveBookDialog } from "../RemoveBookDialog/RemoveBookDialog"
import { scenarioOf } from "../scenarios"
import { StartScreen } from "../StartScreen/StartScreen"
import { type BooksState, MAKING_BOOK, manyBooks, OPEN_BOOK, READING_MS, withCopy } from "./books"
import { DemoStartBar } from "./DemoStartBar"
import { sampleFace } from "./face"
import { FirstRunStart } from "./FirstRunDemo"
import { ALBUMS, BOOKS, folderPath, type LibraryFolder, POLKA, SAMPLE_NOW, type SampleBook } from "./library"
import { barMenuOf, isStill, useBooksDrop } from "./state"
import "./BooksDemo.css"

const SLUG = "recents-home"

/** How long the toast of a changed folder stands (spec 4.2, Designer decision), and its key: one at a time. */
const CHANGED_MS = 10_000
const CHANGED_KEY = "library-changed"

/** The page `recents-home` "Your books" (spec rd-start 4.2, 5): Start with the sample library, live. A
 *  scenario sets where it begins; a new scenario starts again from its own state. */
export function BooksDemo({ scenario }: { scenario: string }) {
  const s = scenarioOf(SLUG, scenario)
  // the files of this feature export a BooksState (start/scenarios/recents-home/)
  const state = (s?.state as BooksState | undefined) ?? { library: POLKA }
  const live = <Live key={s?.name ?? ""} start={state} />
  // a scenario's hold on its pictures (Designer Spec rd-demo-book-1 2.3): `Cover arriving` keeps 91 late
  return s?.hold ? (
    <PictureHold key={s.name} {...s.hold}>
      {live}
    </PictureHold>
  ) : (
    live
  )
}

/** The books screen from a start of its own (the demo's window: the session's library and books). */
export function BooksStart({ start }: { start: BooksState }) {
  return <Live start={start} />
}

const go = (hash: string) => () => {
  location.hash = hash
}

/** The scenario's books: the library's, retitled, repeated up to `many`, then the copies made before the
 *  start; the start's own books when it has them. */
function firstBooks(start: BooksState): readonly SampleBook[] {
  if (start.books) return start.books
  const kept = BOOKS.filter((b) => start.library.books.includes(b.slug)).map((b) => {
    const re = start.retitle?.[b.slug]
    return re ? { ...b, title: re.title, pages: re.pages ?? b.pages } : b
  })
  const own = start.many ? manyBooks(kept, start.many) : kept
  return (start.duplicated ?? []).reduce((all, slug) => withCopy(all, slug, SAMPLE_NOW), own)
}

/** How many columns the grid has now (its `grid-template-columns` as computed). */
const columnsOf = (root: HTMLElement | null) => {
  const grid = root?.querySelector(".pk-bookgrid")
  return grid ? getComputedStyle(grid).gridTemplateColumns.split(" ").length : 0
}

/** While the folder is read (spec 4.2, Designer decision): one place per book of the last listing, at its
 *  width, at most two rows of the grid's columns. The columns follow Start's width. */
function useTwoRows(root: RefObject<HTMLElement | null>, reading: boolean): number {
  const [cols, setCols] = useState(5)
  useLayoutEffect(() => {
    const el = root.current
    if (!reading || !el) return
    const measure = () => setCols(columnsOf(el) || 1)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [root, reading])
  return cols * 2
}

/** Where each tile stands (by its book), to move the others over `--t-move` after a Duplicate or a Remove
 *  (spec 4.2), and the easing they move with. */
interface Moved {
  at: Map<string, DOMRect>
  easing: "--ease-spring" | "--ease-out"
}

const tilesOf = (root: HTMLElement | null) =>
  [...(root?.querySelectorAll<HTMLElement>(".pk-bookgrid > .pk-booktile") ?? [])]

function places(root: HTMLElement | null, slugs: readonly string[]): Map<string, DOMRect> {
  return new Map(tilesOf(root).map((el, i) => [slugs[i] ?? "", el.getBoundingClientRect()]))
}

const ms = (root: Element, name: string, fallback: number) =>
  parseFloat(getComputedStyle(root).getPropertyValue(name)) || fallback

const moves = () => !isStill() && !matchMedia("(prefers-reduced-motion: reduce)").matches

/** The removed tile fades out in `--t-state` where it stood (spec 4.2 "Remove"): a copy of it, out of the
 *  list and of the accessibility tree, while the others close up under it. */
function fadeOut(root: HTMLElement | null, tile: HTMLElement | undefined) {
  if (!root || !tile) return
  const r = tile.getBoundingClientRect()
  const o = root.getBoundingClientRect()
  const ghost = tile.cloneNode(true) as HTMLElement
  ghost.removeAttribute("role")
  ghost.setAttribute("aria-hidden", "true")
  ghost.inert = true
  for (const el of ghost.querySelectorAll("[id]")) el.removeAttribute("id")
  ghost.classList.add("is-leaving")
  Object.assign(ghost.style, {
    left: `${String(r.left - o.left)}px`,
    top: `${String(r.top - o.top)}px`,
    width: `${String(r.width)}px`,
  })
  root.append(ghost)
  const fade = ghost.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: ms(root, "--t-state", 120),
    fill: "forwards",
  })
  const drop = () => ghost.remove()
  fade.finished.then(drop, drop)
}

function Live({ start }: { start: BooksState }) {
  const still = isStill()
  const [library, setLibrary] = useState(start.library)
  const [sort, setSort] = useState<SortKey>(start.sort ?? "edited")
  const [query, setQuery] = useState(start.query ?? "")
  const [own, setOwn] = useState(() => firstBooks(start))
  const [removing, setRemoving] = useState<string | null>(start.removeFor ?? null)
  const [changing, setChanging] = useState(start.changeFolder ?? false)
  const { drop, toasts } = useBooksDrop(start.drop)
  // in the demo's window the walk's joins stand for the kit's links and keep the books (Designer spec rd-demo 4.5)
  // only this screen's own edits are kept: a new `walk` (any session change, e.g. `Start over` while this
  // screen fades out) must not write its old books back, so the walk is read from a ref
  const walk = useWalk()
  const walkRef = useRef(walk)
  useEffect(() => {
    walkRef.current = walk
  }, [walk])
  useEffect(() => {
    const w = walkRef.current
    if (w && own !== w.session.books) w.keepBooks(own)
  }, [own])
  // each copy made in the demo is a moment later than the one before, so the newest stands first
  const made = useRef(0)
  // removed books stay removed when the demo goes back to their folder (`Switch back`)
  const removed = useRef(new Set<string>())
  const head = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const before = useRef<Moved | null>(null)
  // where the focus goes once a question has gone (spec 4.2 "Remove", Designer decision)
  const focusAfter = useRef<(() => HTMLElement | null | undefined) | null>(null)
  const sorted = useMemo(() => sortBooks(own, sort), [own, sort])
  const books = matchBooks(sorted, query)
  const slugs = books.map((b) => b.slug)

  // the library folder being read (spec 4.2): the places, then the books fade in together; `&still=1` keeps it
  const [reading, setReading] = useState(start.reading ?? false)
  const [arriving, setArriving] = useState(false)
  useEffect(() => {
    if (!reading || still) return
    const t = window.setTimeout(() => {
      setReading(false)
      setArriving(true)
    }, READING_MS)
    return () => window.clearTimeout(t)
  }, [reading, still])
  const placesMax = useTwoRows(list, reading)

  const rename = (slug: string) => (title: string) => {
    setOwn((all) => all.map((b) => (b.slug === slug ? { ...b, title } : b)))
  }
  const duplicate = (slug: string) => () => {
    before.current = { at: places(list.current, slugs), easing: "--ease-spring" }
    made.current += 1
    setOwn((all) => withCopy(all, slug, SAMPLE_NOW + made.current))
  }
  // after a Duplicate or a Remove the others move from their old places to the new ones (reduced motion: at once)
  useLayoutEffect(() => {
    const was = before.current
    before.current = null
    const root = list.current
    if (!was || !root || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const duration = ms(root, "--t-move", 240)
    const easing = getComputedStyle(root).getPropertyValue(was.easing).trim() || "ease-out"
    const now = places(root, slugs)
    const tiles = tilesOf(root)
    slugs.forEach((slug, i) => {
      const from = was.at.get(slug)
      const to = now.get(slug)
      const el = tiles[i]
      if (!from || !to || !el) return
      const dx = from.left - to.left
      const dy = from.top - to.top
      if (dx === 0 && dy === 0) return
      el.animate([{ translate: `${String(dx)}px ${String(dy)}px` }, { translate: "0 0" }], { duration, easing })
    })
  })
  // once the question's scrim has left the root, the focus goes where the answer sends it
  useEffect(() => {
    const pick = focusAfter.current
    if (removing !== null || changing || !pick) return
    focusAfter.current = null
    let frame = 0
    const wait = () => {
      const scrim = list.current?.closest(".pk-start")?.querySelector(":scope > .pk-scrim")
      frame = requestAnimationFrame(scrim ? wait : () => pick()?.focus())
    }
    frame = requestAnimationFrame(wait)
    return () => cancelAnimationFrame(frame)
  }, [removing, changing])

  const removingBook = own.find((b) => b.slug === removing)
  const remove = () => {
    if (!removingBook) return
    const at = slugs.indexOf(removingBook.slug)
    const root = list.current
    if (moves()) {
      before.current = { at: places(root, slugs), easing: "--ease-out" }
      fadeOut(root, tilesOf(root)[at])
    }
    removed.current.add(removingBook.slug)
    setOwn((all) => all.filter((b) => b.slug !== removingBook.slug))
    toasts.add({ text: `“${removingBook.title}” removed` })
    // the cover that took its place, else the last cover (no book left: the yellow button, FirstRunStart)
    focusAfter.current = () => {
      const covers = list.current?.querySelectorAll<HTMLElement>(".pk-bookgrid .pk-book-cover")
      return covers?.[at] ?? covers?.[covers.length - 1]
    }
  }
  const closeRemove = () => {
    const at = slugs.indexOf(removing ?? "")
    setRemoving(null)
    // Cancel or Esc: back to the "…" that asked
    focusAfter.current ??= () => tilesOf(list.current)[at]?.querySelector<HTMLElement>(".pk-book-t .pk-iconbtn")
  }

  const switchTo = (f: LibraryFolder) => {
    setLibrary(f)
    setOwn(firstBooks({ library: f }).filter((b) => !removed.current.has(b.slug)))
  }
  const changed = (to: LibraryFolder, from: LibraryFolder): ToastContent => ({
    text: `Books are now kept in ${to.name}`,
    key: CHANGED_KEY,
    action: { label: "Switch back", onAction: () => switchTo(from) },
  })
  // In the product Chrome's folder dialog; in the kit the other sample folder at once.
  const choose = () => {
    const to = library.name === ALBUMS.name ? POLKA : ALBUMS
    switchTo(to)
    toasts.addFor(changed(to, library), still ? Infinity : CHANGED_MS)
  }
  const closeChange = () => {
    setChanging(false)
    focusAfter.current = () => head.current?.querySelector<HTMLElement>(".pk-foldername")
  }
  // B11: the folder was changed just before the start, its toast standing
  const [from] = useState(start.changedFrom)
  useEffect(() => {
    if (from) toasts.addFor(changed(library, from), still ? Infinity : CHANGED_MS)
    // once, at the start
  }, [])

  // `Clear the search` (spec 4.2): empties the field and puts the focus back into it
  const clear = () => {
    setQuery("")
    head.current?.querySelector<HTMLInputElement>(".pk-bookshead-search input")?.focus()
  }

  // the last book removed: the screen of a library with no book (A02, spec 4.2), the focus on its yellow button
  if (own.length === 0) {
    return <FirstRunStart first={{ library: { ...library, books: [] } }} toasts={toasts} focusMain />
  }
  return (
    <StartScreen bar={<DemoStartBar onMenu={barMenuOf(walk)} />} still={still} drop={drop} toasts={toasts} size={start.root}>
      {/* the part under the bar scrolls as a whole (spec 4.3); the bar stays */}
      <div className="pk-books-scroll">
        <div className="pk-books" ref={list}>
          <BooksHead
            reading={reading}
            folder={{ name: library.name, path: folderPath(library) }}
            onChangeFolder={() => setChanging(true)}
            sort={sort}
            onSort={setSort}
            sortOpen={start.sortOpen}
            query={query}
            onSearch={setQuery}
            onNewBook={walk ? () => walk.makeBook("folder") : go(MAKING_BOOK)}
            ref={head}
          />
          {reading ? (
            <BookGrid busy>
              {books.slice(0, placesMax).map((b) => (
                <BookPlace key={b.slug} width={b.coverW} />
              ))}
            </BookGrid>
          ) : books.length > 0 ? (
            <BookGrid arriving={arriving} onArrived={() => setArriving(false)}>
              {books.map((b) => (
                <BookTile
                  key={b.slug}
                  book={b}
                  face={sampleFace(b)}
                  line={bookLine(b.pages, b.edited, SAMPLE_NOW)}
                  onOpen={walk ? () => walk.openBook(b.slug) : go(OPEN_BOOK)}
                  onRename={rename(b.slug)}
                  onDuplicate={duplicate(b.slug)}
                  onRemove={() => setRemoving(b.slug)}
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
          <RemoveBookDialog title={removingBook?.title ?? null} onRemove={remove} onClose={closeRemove} />
          <ChangeFolderDialog
            open={changing}
            count={own.length}
            path={folderPath(library)}
            onChoose={choose}
            onClose={closeChange}
          />
        </div>
      </div>
    </StartScreen>
  )
}
