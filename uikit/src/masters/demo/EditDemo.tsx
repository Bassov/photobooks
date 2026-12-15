import {
  type ComponentType,
  type Dispatch,
  type SetStateAction,
  type SyntheticEvent,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react"
import type { BookStart } from "../../book/demo/BookDemo"
import { WalkPreview } from "../../cover/demo/CoverDemo"
import { at, finish } from "../../demo/joins"
import { getSession } from "../../demo/session"
import type { FrameMode } from "../../frame/demo/state"
import type { FinishProps } from "../../frame/FinishButton/FinishButton"
import type { DesignFrame } from "../../design/demo/spreads"
import { MasterInspector } from "../MasterInspector/MasterInspector"
import { type MasterItemStart, MasterSurface } from "../MasterSurface/MasterSurface"
import { hasDesign, TakingSurface } from "../MasterSurface/TakingSurface"
import {
  gridOfMaster,
  type Master,
  numbersOn,
  pagesOfMaster,
  sameOn,
  textsOf,
  withMasterGrid,
  withMasterSame,
} from "./masters"
import { addMaster, FIRST, type MastersBook, renameMaster } from "./masterOps"
import { type Opener, tagDemo, type TagDemoBack, type TagDemoStart } from "./TagDemo"

/** The master open as the scenario starts (ME01 A, ME02 B), as if opened from the row; `numbers: false` starts it
 *  with its page numbers switched off (ME09); `made` starts with `New master` just pressed (ME05: master C open,
 *  its name picked). */
export interface EditDemoStart {
  edit?: string
  numbers?: boolean
  made?: boolean
  /** The off Frame tool's tooltip standing (ME03, as under the pointer). */
  frameTip?: boolean
  /** A text of the master selected, typed in or zoomed (M11: ME04, ME06–ME08, ME10). */
  item?: MasterItemStart
  /** Texts the scenario adds to the master's own (ME07: one drawn there). */
  extra?: readonly DesignFrame[]
  /** The Masters row folded as the whole book opens (MR09); the book keeps it across a master opened and closed. */
  folded?: boolean
  /** The row as the `masters-row` scenario opens it (MR01–MR11: under the pointer, a menu, a rename, the focus, a
   *  master carried, more masters). It stands only until a master is first opened: back from one, the row is the
   *  plain live row of the book as it stands. */
  row?: Omit<TagDemoStart, "row" | "folded">
  /** The tags as a `master-tag` or `missing-files` scenario opens them (TG01–TG07, MF09, MF10), with the row only
   *  where it says `row`: a tag's `Edit master A` (and the row's paper, Enter, `New master`) opens the master here
   *  as on `masters-row` (M235). Its standing state (a menu, looks, a pick) stands only until a master is first
   *  opened; back from one, the same book (its row, fold and masters) as it stands. Takes the place of `row`. */
  tag?: TagDemoStart
}

/** The tag demo a scenario opens with, and the one the book comes back to from a master (no standing state). */
function booksOf(row: EditDemoStart["row"], tag: TagDemoStart | undefined, folded: boolean | undefined) {
  if (tag) {
    const Book = tagDemo(tag)
    return { Book, Again: tagDemo({ row: tag.row, folded: tag.folded, more: tag.more, of: tag.of }) }
  }
  const Book = tagDemo({ ...row, row: true, folded })
  // back from a master: the live row without the scenario's standing state (its menu, rename, carry)
  return { Book, Again: row ? tagDemo({ row: true, folded, more: row.more }) : Book }
}

/** Masters in the demo's walk (Designer spec rd-demo 4.5, X8): the book's masters as the session keeps them, the
 *  master open as it mounts (`{ view: "master" }`); a master opened or closed (`Done`, Esc, `Whole book`) gives the
 *  book as it stands; a spread pressed on the whole book opens it in Design. */
export interface MastersWalk {
  book: MastersBook
  letter?: string
  onChange: (book: MastersBook, open: string | null) => void
  onSpread: (index: number) => void
}

export interface EditDemoProps {
  start: BookStart
  walk?: MastersWalk
  /** The book as another opener left it (a master opened from a spread, then `Whole book`: M238). */
  book?: MastersBook
}

export interface Open {
  letter: string
  book: MastersBook
  from: Opener
  /** Just made by `New master`: its name opens picked. */
  made?: boolean
}

/** The book with `New master` pressed, and the master it made. */
function madeIn(book: MastersBook): { book: MastersBook; letter: string } {
  const next = addMaster(book)
  return { book: next, letter: next.list.at(-1)?.letter ?? "" }
}

/** A master of the book changed by its panel. */
const withMaster = (book: MastersBook, letter: string, change: (m: Master) => Master): MastersBook => ({
  ...book,
  list: book.list.map((m) => (m.letter === letter ? change(m) : m)),
})

/** The spread of the whole book in Design a click on its paper (or Enter on its cell) names, by its index among the
 *  spreads; null for anything else (the cover, the endpapers, the label, Arrange). */
function spreadPressed(e: SyntheticEvent): number | null {
  if (!(e.target instanceof Element)) return null
  const cell = e.target.closest('.pk-fp-cell[data-kind="spread"]')
  const frame = e.target.closest('.pk-frame[data-mode="design"]')
  if (!cell || !frame) return null
  if (e.type === "click" && !e.target.closest(".pk-fp-paper")) return null
  if (e.type === "keydown" && e.target !== cell) return null
  return [...frame.querySelectorAll('.pk-fp-cell[data-kind="spread"]')].indexOf(cell)
}

/** A scenario's demo (rd-masters M8, M9; Spec 4.4): the whole book in Design with the live Masters row and tags,
 *  where a master of the row (a click, Enter) or a tag's `Edit master A` opens that master on the table
 *  (`MasterSurface`) with its panel (`MasterInspector`); `Done` and Esc go back to the opener with the keyboard's
 *  focus on it, the top bar's `Whole book` to the whole book. The book's state (names, grids, page numbers, tags,
 *  the default) goes along both ways, so a change in the panel shows in the row's picture. A click on a spread
 *  Design has drawn (pages 7–8, 11–12) opens it in Design as its master makes it (`TakingSurface`). */
export function editDemo({
  edit,
  numbers,
  made,
  frameTip,
  item,
  extra,
  folded,
  row,
  tag,
}: EditDemoStart = {}): ComponentType<EditDemoProps> {
  const { Book, Again } = booksOf(row, tag, folded)
  const first = edit
    ? withMaster(FIRST, edit, (m) => ({
        ...m,
        numbers: numbers ?? m.numbers,
        texts: extra ? [...textsOf(m), ...extra] : m.texts,
      }))
    : FIRST
  const opening = (): Open | null => {
    if (made) {
      const m = madeIn(first)
      return { letter: m.letter, book: m.book, from: { row: m.letter }, made: true }
    }
    return edit ? { letter: edit, book: first, from: { row: edit } } : null
  }
  return function EditDemo({ start, walk, book: given }: EditDemoProps) {
    const [base] = useState(() => walk?.book ?? given ?? first)
    const [open, setOpen] = useState<Open | null>(() =>
      !walk ? opening() : walk.letter ? { letter: walk.letter, book: base, from: { row: walk.letter } } : null,
    )
    // the book and the opener the whole book comes back to (null: as the scenario opened it)
    const [back, setBack] = useState<TagDemoBack | undefined>(undefined)
    const [returns, setReturns] = useState(0)
    // a spread opened in Design from the whole book
    const [taking, setTaking] = useState<number | null>(null)
    // the whole book's scroll as a master opened from it: back from the master it stands where it was (M239)
    const whole = useRef<HTMLDivElement>(null)
    const scroll = useRef<number | undefined>(undefined)

    const onEdit = useCallback(
      (letter: string, book: MastersBook, from: Opener, isNew?: boolean) => {
        scroll.current = whole.current?.querySelector(".pk-flatplan")?.scrollTop
        setOpen({ letter, book, from, made: isNew })
        walk?.onChange(book, letter)
      },
      [walk],
    )
    /** Back to the whole book with the book as it stands, scrolled where it was; `Done` and Esc give the opener its
     *  focus again. */
    const leave = useCallback(
      (focus: boolean) => {
        if (!open) return
        setBack({ book: open.book, from: focus ? open.from : undefined, scroll: scroll.current })
        setOpen(null)
        setReturns((n) => n + 1)
        walk?.onChange(open.book, null)
      },
      [open, walk],
    )
    const onDone = useCallback(() => {
      leave(true)
    }, [leave])
    const onWholeBook = useCallback(() => {
      leave(false)
    }, [leave])
    const used = useMemo(() => (open ? open.book.of.filter((l) => l === open.letter).length : 0), [open])
    const book = open?.book ?? back?.book ?? base

    if (taking !== null) {
      const letter = book.of[taking]
      return (
        <TakingSurface
          index={taking}
          master={book.list.find((m) => m.letter === letter)}
          onBack={() => {
            setBack({ book })
            setTaking(null)
            setReturns((n) => n + 1)
          }}
        />
      )
    }
    if (!open) {
      const press = (e: SyntheticEvent) => {
        const i = spreadPressed(e)
        // in the walk any spread opens in Design (rd-demo 4.5); on the kit's pages the drawn ones as their master
        // makes them
        if (i === null || (!walk && !hasDesign(i))) return
        e.preventDefault()
        e.stopPropagation()
        if (walk) walk.onSpread(i)
        else setTaking(i)
      }
      // in the walk the whole book draws the book's masters as they now stand (a master's page numbers off)
      const Shown = returns === 0 ? Book : Again
      const drawn =
        walk && start.book ? { ...start, book: { ...start.book, masters: book.of, masterList: book.list } } : start
      return (
        <div
          ref={whole}
          className="pk-master-book"
          onClickCapture={press}
          onKeyDownCapture={(e) => {
            if (e.key === "Enter") press(e)
          }}
        >
          <Shown
            key={returns}
            start={drawn}
            onEdit={onEdit}
            back={back ?? (walk || given ? { book: base } : undefined)}
          />
        </div>
      )
    }
    const editor = (
      <MasterEditor
        open={open}
        setOpen={setOpen}
        used={used}
        item={returns === 0 ? item : undefined}
        frameTip={frameTip}
        onMaster={(letter) => walk?.onChange(open.book, letter)}
        onDone={onDone}
        onWholeBook={onWholeBook}
        {...(walk ? walkBar(walk, open) : {})}
      />
    )
    return walk ? <WalkPreview title={getSession().open?.title ?? ""}>{editor}</WalkPreview> : editor
  }
}

/** A master's bar in the demo's walk (rd-demo 4.5): the master is kept in the book first (`onChange`), then Finish
 *  opens the demo's Finish sheet over the book, and the mode switch leaves for the first spread that takes the
 *  master in that mode (the whole book in Arrange, or Masters, when none does). Preview is `WalkPreview`'s. */
function walkBar(walk: MastersWalk, open: Open): Pick<MasterEditorProps, "onMode" | "finish"> {
  return {
    onMode: (mode) => {
      walk.onChange(open.book, null)
      const spread = open.book.of.indexOf(open.letter)
      if (spread >= 0) at({ view: "spread", mode, spread })
      else at(mode === "arrange" ? { view: "book" } : { view: "masters" })
    },
    finish: {
      state: "rest",
      onPress: () => {
        walk.onChange(open.book, open.letter)
        finish(true)
      },
    },
  }
}

/** A `master-tag` or `missing-files` scenario's demo: the tags (and the row where it says so) as `tagDemo` has
 *  them, a master opening from them as on `masters-row` (M235). */
export const tagEditDemo = (tag: TagDemoStart = {}) => editDemo({ tag })

export interface MasterEditorProps {
  open: Open
  setOpen: Dispatch<SetStateAction<Open | null>>
  /** How many spreads take it (the band's second sentence). */
  used: number
  item?: MasterItemStart
  frameTip?: boolean
  /** The pager took another master (the walk keeps it). */
  onMaster?: (letter: string) => void
  onDone: () => void
  onWholeBook: () => void
  /** The bar's mode switch and Finish in the demo's walk (`MasterSurface`). */
  onMode?: (mode: FrameMode) => void
  finish?: FinishProps
}

/** The open master on the table (`MasterSurface`) with its panel (`MasterInspector`), the book keeping what its
 *  panel and its texts change (rd-masters 4.4): opened from the row, a tag's menu (`editDemo`) or the Spread panel's
 *  `Edit master` (`openFromSpread`). */
export function MasterEditor({
  open,
  setOpen,
  used,
  item,
  frameTip,
  onMaster,
  onDone,
  onWholeBook,
  onMode,
  finish,
}: MasterEditorProps) {
  const master = open.book.list.find((m) => m.letter === open.letter)
  const change = (fn: (m: Master) => Master) => {
    setOpen({ ...open, book: withMaster(open.book, open.letter, fn) })
  }
  /** The open master's texts typed, moved or drawn: the book keeps them, so its picture in the row follows. */
  const setTexts = (next: SetStateAction<DesignFrame[]>) => {
    setOpen((o) =>
      o
        ? {
            ...o,
            book: withMaster(o.book, o.letter, (m) => ({
              ...m,
              texts: typeof next === "function" ? next([...textsOf(m)]) : next,
            })),
          }
        : o,
    )
  }
  return (
    <MasterSurface
      masters={open.book.list}
      master={open.letter}
      used={used}
      pages={pagesOfMaster(open.book.of, open.letter)}
      texts={textsOf(master)}
      setTexts={setTexts}
      item={item}
      onMaster={(letter) => {
        setOpen({ ...open, letter, made: false })
        onMaster?.(letter)
      }}
      onDone={onDone}
      onWholeBook={onWholeBook}
      onMode={onMode}
      finish={finish}
      frameTip={frameTip}
      inspector={
        master ? (
          <MasterInspector
            master={master}
            grid={gridOfMaster(master)}
            same={sameOn(master)}
            numbers={numbersOn(master)}
            used={used}
            picked={open.made === true && master.letter === open.letter}
            onRename={(name) => {
              setOpen({ ...open, book: renameMaster(open.book, open.letter, name) })
            }}
            onGrid={(key, value) => {
              change((m) => withMasterGrid(m, key, value))
            }}
            onSame={(same) => {
              change((m) => withMasterSame(m, same))
            }}
            onNumbers={(on) => {
              change((m) => ({ ...m, numbers: on }))
            }}
          />
        ) : null
      }
    />
  )
}
