import {
  type ComponentType,
  createElement,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import type { CSSProperties, ReactNode } from "react"
import { createPortal } from "react-dom"
import { BOOK } from "../../book/demo/book"
import { BookDemo, type BookStart } from "../../book/demo/BookDemo"
import { DropWord } from "../../book/DropWord/DropWord"
import { type FlatplanTake, FlatplanTakeContext } from "../../book/Flatplan/take"
import { WarnTipContext } from "../../book/FlatplanCell/warnTip"
import { missingIds, missingToast, withMissing } from "../../book/demo/missing"
import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { ABOVE_TRAY, useTrayHeight } from "../../frame/Tray/TrayFrameDemo"
import { StatusLine } from "../../ui/StatusLine/StatusLine"
import { ToastQueue, ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { usePhotoTrouble } from "../../ui/Picture/usePhotoTrouble"
import { CarriedMaster } from "../CarriedMaster/CarriedMaster"
import { MastersRow } from "../MastersRow/MastersRow"
import { TagMenu } from "../TagMenu/TagMenu"
import { DEFAULT_FIRST } from "../MasterMenu/MasterMenu"
import { addMaster, deleteMaster, FIRST, makeDefault, type MastersBook, renameMaster } from "./masterOps"
import { useMasterToast } from "./masterToast"
import type { MasterState } from "./state"
import { type MasterCarryStart, useMasterCarry } from "./useMasterCarry"

/* The whole book with live tags and the live Masters row (rd-masters M6, M3; Spec 4.1, 4.2): a spread's master
   changes from its tag's menu, and a spread with changed items keeps them as its own frames, the toast counting them
   with `Undo`; a master's menu moves the default (the status line says so) and deletes a master (the toast with
   `Undo`). The tags, the row's counts and Undo read one book. Kit only: the product keeps its own. */

/** The index of a spread of the sample book by its pages (`7–8`). */
export const spreadAt = (pages: string) => BOOK.spreads.findIndex((s) => s.pages === pages)

/** Hand-off 4.2 with the Spec's Designer decision on the words: the work is kept. */
export function keptSentence(pages: string, letter: string | null, n: number): string {
  const uses = letter ? `use master ${letter}` : "use no master"
  const stays = n === 1 ? "1 changed item stays" : `${String(n)} changed items stay`
  return `Pages ${pages} ${uses}. ${stays} as the spread’s own`
}

/** How long the status line stands after the default moved (hand-off 4.1). */
const SAID_MS = 2500

/** A master's menu used as the scenario opens (MR06 the default moved, MR07 a master deleted). */
export type MasterOpStart = { default: string } | { delete: string }

export interface TagDemoStart {
  /** The spread whose tag menu is open as the scenario opens (TG03, TG04). */
  open?: number
  /** A master chosen on a spread as the scenario opens, as from its menu (TG05, TG06). */
  pick?: { at: number; master: string | null }
  /** Tags drawn in a state as the scenario opens (TG02). */
  looks?: readonly { at: number; look: "hover" | "focus" }[]
  /** The Masters row above the grid (M2), its counts from this book's state. */
  row?: boolean
  /** The master drawn under the pointer in the row (MR02, MR03). */
  under?: string
  /** The master whose menu is open (MR03, MR04), with its off row's tooltip standing (MR04). */
  menu?: string
  tip?: boolean
  /** A master's menu used as the scenario opens (MR06, MR07). */
  op?: MasterOpStart
  /** Masters the book has after A and B as the scenario opens, with the spreads that take them (MR10, MR11). */
  more?: readonly { letter: string; name: string; pages?: readonly string[] }[]
  /** The master whose name is typed in place (MR05). */
  rename?: string
  /** The master with the keyboard's focus (MR10). */
  focus?: string
  /** A master in the hand, held over a spread (MR08). */
  carry?: MasterCarryStart
  /** The row folded (MR09). */
  folded?: boolean
  /** Each spread's master when the scenario's book is not the sample (MF10: the long book, `longBook.ts`). */
  of?: MasterState
  /** A spread scrolled into the table's view as the scenario opens, by its pages (MF10: `101–102`, far down). */
  reveal?: string
}

/** The status line while a master is in the hand (hand-off 4.1 *Carried*). */
const inHand = (letter: string) => (
  <>
    <b>Master {letter}</b> in hand. Drop it on a spread to use it there
  </>
)

/** Where a master was opened from (rd-masters 4.4): a master of the row, or the tag's menu of a spread (its index). */
export type Opener = { row: string } | { tag: number }

export interface TagDemoProps {
  start: BookStart
  /** A master opened (M8: the row's click or Enter, a tag's `Edit master A`), with the book as it stands. Without
   *  it nothing opens. `made`: the master was just made by `New master` (M10: its name opens picked). */
  onEdit?: (letter: string, book: MastersBook, from: Opener, made?: boolean) => void
  /** Back from a master: the book it left and the opener, which takes the keyboard's focus again. */
  back?: TagDemoBack
}

/** Back from a master: the book it left, the opener (focused again) and the whole book's scroll as it opened. */
export interface TagDemoBack {
  book: MastersBook
  from?: Opener
  scroll?: number
}

/** The sample book with a scenario's further masters, each on its spreads. */
function bookWith(more: TagDemoStart["more"] = [], first: MasterState = FIRST.of): MastersBook {
  const of = [...first]
  for (const m of more) for (const p of m.pages ?? []) if (spreadAt(p) >= 0) of[spreadAt(p)] = m.letter
  return { ...FIRST, list: [...FIRST.list, ...more.map(({ letter, name }) => ({ letter, name }))], of }
}

function at<T>(list: readonly T[], i: number, v: T): T[] {
  return list.map((x, j) => (j === i ? v : x))
}

/** The status line while a master is in the hand, where the whole book's own stands (the table's top centre). */
function CarryLine({ letter }: { letter: string }) {
  const [host, setHost] = useState<Element | null>(null)
  useEffect(() => {
    setHost(document.querySelector(".pk-flatplan")?.parentElement ?? null)
  }, [])
  return host ? createPortal(<StatusLine className="pk-fp-status">{inHand(letter)}</StatusLine>, host) : null
}

/** A scenario's demo: rd-book's `BookDemo` with the tags and the row from this book's state. */
export function tagDemo({
  open,
  pick,
  looks = [],
  row = false,
  under,
  menu,
  tip,
  op,
  more,
  rename,
  focus,
  carry,
  folded,
  of,
  reveal,
}: TagDemoStart = {}): ComponentType<TagDemoProps> {
  return function TagDemo({ start, onEdit, back }: TagDemoProps) {
    const [book, setBook] = useState<MastersBook>(() => back?.book ?? { ...bookWith(more, of), folded })
    // a spread's folded warning says the first line of the toast the book opened with (rd-masters 4.3, M7)
    const warnTip = useMemo(() => {
      const opening = missingIds(withMissing(start.book ?? BOOK, start.missing)).size
      return opening > 0 ? missingToast(opening, SAMPLE_BOOK.folder, () => undefined).text : null
    }, [start.book, start.missing])
    const backTo = back?.from
    const rowFocus = backTo && "row" in backTo ? backTo.row : focus

    // back from a master: the whole book scrolled where it was as the master opened (M239), then, opened by a tag's
    // menu, the tag has the keyboard again (the row's master: `focusAt`); the pages are the scenario's book's (MF10:
    // the 120-page one). The grid fits its columns once observed, so the scroll is set again a frame later.
    const scrolled = back?.scroll
    const spreads = (start.book ?? BOOK).spreads
    useLayoutEffect(() => {
      const grid = document.querySelector<HTMLElement>(".pk-flatplan")
      if (grid && scrolled !== undefined) grid.scrollTop = scrolled
    }, [scrolled])
    useEffect(() => {
      const tag = backTo && "tag" in backTo ? (spreads[backTo.tag]?.pages ?? "") : null
      if (scrolled === undefined && tag === null) return
      const id = requestAnimationFrame(() => {
        const grid = document.querySelector<HTMLElement>(".pk-flatplan")
        if (grid && scrolled !== undefined) grid.scrollTop = scrolled
        if (tag !== null) document.querySelector<HTMLElement>(`[aria-label^="Master of pages ${tag}:"]`)?.focus()
      })
      return () => {
        cancelAnimationFrame(id)
      }
    }, [backTo, scrolled, spreads])
    // the tag menu open as the scenario opens; with `reveal`, once the spread is in view (TG04: it anchors there)
    const [openAt, setOpenAt] = useState(reveal ? undefined : open)
    // a spread far down the book in view as the scenario opens (MF10, TG04): the grid fits its columns once observed,
    // so the scroll is set again a frame later, and the menu opens the frame after that
    useEffect(() => {
      if (!reveal) return
      // the cell's name: `Pages 109–110`, or with its label's words after a comma (`Pages 101–102, 2 missing`)
      const show = () =>
        document
          .querySelector(`.pk-fp-cell[aria-label="Pages ${reveal}"], .pk-fp-cell[aria-label^="Pages ${reveal},"]`)
          ?.scrollIntoView({ block: "center" })
      show()
      let id = requestAnimationFrame(() => {
        show()
        id = requestAnimationFrame(() => setOpenAt(open))
      })
      return () => {
        cancelAnimationFrame(id)
      }
    }, [])
    const [queue] = useState(() => new ToastQueue())
    usePhotoTrouble(queue)
    const masterToast = useMasterToast(queue)
    // the status line stands where the whole book's own does (Flatplan's `pk-fp-status`: the table's top centre)
    const [said, setSaid] = useState<{ text: ReactNode; id: number; host: Element } | null>(null)
    const trayH = useTrayHeight("design")

    useEffect(() => {
      if (!said) return
      const t = setTimeout(() => setSaid(null), SAID_MS)
      return () => clearTimeout(t)
    }, [said])

    const choose = useCallback(
      (i: number, letter: string | null) => {
        const was = book
        const n = was.changed[i] ?? 0
        setBook({
          ...was,
          of: at(was.of, i, letter),
          changed: at(was.changed, i, 0),
          own: at(was.own, i, (was.own[i] ?? 0) + n),
        })
        // a choice says nothing when nothing is lost (hand-off 4.2), and takes the spread's standing master toast
        // away (M254)
        const pages = BOOK.spreads[i]?.pages ?? ""
        masterToast(pages, n > 0 ? { text: keptSentence(pages, letter, n), onUndo: () => setBook(was) } : null)
      },
      [book, masterToast],
    )

    // a master carried from the row onto a spread (M5): only a spread that has another master (or none) takes it
    const hold = useMasterCarry(
      carry,
      (letter, i) => book.of[i] !== letter,
      (letter, i) => choose(i, letter),
    )
    const held = hold.hand && !hold.hand.back ? hold.hand : null
    const heldLetter = held?.letter
    const heldOver = held?.over ?? null
    const take = useMemo<FlatplanTake | null>(
      () =>
        heldLetter === undefined
          ? null
          : { at: heldOver, word: <DropWord size="table">Use master {heldLetter}</DropWord> },
      [heldLetter, heldOver],
    )
    const carried = hold.hand ? book.list.find((m) => m.letter === hold.hand?.letter) : undefined

    const say = useCallback((text: ReactNode) => {
      const host = document.querySelector(".pk-flatplan")?.parentElement
      if (!host) return
      setSaid((s) => ({ text, id: (s?.id ?? 0) + 1, host }))
    }, [])

    const toDefault = useCallback(
      (letter: string) => {
        setBook((b) => makeDefault(b, letter))
        say(
          <>
            New spreads take <b>master {letter}</b> now
          </>,
        )
      },
      [say],
    )

    const remove = useCallback(
      (letter: string) => {
        const was = book
        const done = deleteMaster(was, letter)
        if (!done) return
        setBook(done.book)
        queue.add({ text: done.said, action: { label: "Undo", onAction: () => setBook(was) } })
      },
      [book, queue],
    )

    // a scenario's choice or operation, once (StrictMode runs effects twice)
    const done = useRef(false)
    useEffect(() => {
      if (done.current || back) return
      done.current = true
      if (pick) choose(pick.at, pick.master)
      if (op && "default" in op) toDefault(op.default)
      if (op && "delete" in op) remove(op.delete)
    }, [choose, toDefault, remove])

    const tags = useCallback(
      (i: number, pages: string) =>
        createElement(TagMenu, {
          masters: book.list,
          master: book.list.find((m) => m.letter === book.of[i]),
          pages,
          look: looks.find((l) => l.at === i)?.look,
          changed: book.changed[i],
          own: book.own[i],
          menuOpen: openAt === i,
          onMenuClose: () => setOpenAt(undefined),
          onPick: (letter: string | null) => choose(i, letter),
          // `Edit master A` opens the master (M8 `MasterSurface`, where the demo hosts one)
          onEdit: onEdit ? (letter: string) => onEdit(letter, book, { tag: i }) : undefined,
        }),
      [book, openAt, choose, onEdit],
    )
    const above = useMemo(
      () =>
        row
          ? createElement(MastersRow, {
              masters: book.list.map((m) => ({ ...m, used: book.of.filter((l) => l === m.letter).length })),
              def: book.def,
              folded: book.folded,
              onFoldedChange: (f: boolean) => setBook((b) => ({ ...b, folded: f })),
              source: hold.hand?.letter,
              onCarry: hold.press,
              under,
              menuAt: menu,
              tipOpen: tip,
              renameAt: rename,
              focusAt: rowFocus,
              // `New master` opens the master just made at once (Spec 4.1, M10), where the demo hosts one
              onNew: () => {
                const next = addMaster(book)
                const made = next.list.at(-1)?.letter
                if (onEdit && made) onEdit(made, next, { row: made }, true)
                else setBook(next)
              },
              // a click or Enter opens the master's page (M8 `MasterSurface`, where the demo hosts one)
              onOpen: onEdit ? (letter: string) => onEdit(letter, book, { row: letter }) : undefined,
              onRename: (letter: string, name: string) => setBook((b) => renameMaster(b, letter, name)),
              onDefault: toDefault,
              onDelete: remove,
              // Del on the default: the menu's sentence in the status line, 2.5 s (Spec 4.1, Designer decision)
              onDeleteOff: () => say(DEFAULT_FIRST),
            })
          : start.above,
      [book, start.above, toDefault, remove, say, onEdit, rowFocus, hold.hand?.letter, hold.press],
    )
    const frame = useMemo(() => ({ ...start, tags, above }), [start, tags, above])
    const region = { "--pk-toast-bottom": `${String(trayH + ABOVE_TRAY.book)}px` } as CSSProperties
    return (
      <>
        <FlatplanTakeContext.Provider value={take}>
          <WarnTipContext.Provider value={warnTip}>
            <BookDemo start={frame} />
          </WarnTipContext.Provider>
        </FlatplanTakeContext.Provider>
        <ToastRegion queue={queue} style={region} />
        {said && !held
          ? createPortal(
              <StatusLine key={said.id} className="pk-fp-status">
                {said.text}
              </StatusLine>,
              said.host,
            )
          : null}
        {held ? <CarryLine letter={held.letter} /> : null}
        {hold.hand && carried ? (
          <CarriedMaster
            master={carried}
            x={hold.hand.x}
            y={hold.hand.y}
            back={hold.hand.back}
            onBack={hold.settled}
          />
        ) : null}
      </>
    )
  }
}
