import {
  type ContextType,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react"
import { TooltipTriggerStateContext } from "react-aria-components"
import { Icon } from "../../ui/Icon/Icon"
import { Tooltip } from "../../ui/Tooltip/Tooltip"
import type { SpreadMm } from "../../design/types"
import type { Master } from "../types"
import { MasterMenu } from "../MasterMenu/MasterMenu"
import { type MasterLook, MasterPaper, type MasterPaperSlot } from "../MasterPaper/MasterPaper"
import { NameInPlace } from "../NameInPlace/NameInPlace"
import "./MastersRow.css"

/** A master as the row shows it: its letter, its name, its grid and page numbers (the picture), how many spreads
 *  use it. */
export interface RowMaster extends Master {
  used: number
}

/** How many spreads use a master, in the row's words (Studio kit.js `usedOn`). */
export const usedOn = (n: number) => (n === 0 ? "not used yet" : `used on ${String(n)} ${n === 1 ? "spread" : "spreads"}`)

/** The letter after the highest one in the book (rd-masters Spec 4.1): A, B, then C; after Z, `AA`. */
export function nextLetter(letters: readonly string[]): string {
  // the letters as a spreadsheet's columns count: A = 1 … Z = 26, AA = 27
  const value = (l: string) => [...l].reduce((v, c) => v * 26 + c.charCodeAt(0) - 64, 0)
  let n = Math.max(0, ...letters.map(value)) + 1
  let out = ""
  while (n > 0) {
    const d = (n - 1) % 26
    out = String.fromCharCode(65 + d) + out
    n = (n - 1 - d) / 26
  }
  return out
}

/** A master's name for a screen reader (rd-masters Spec 4.1, Keys). */
export const cellName = (m: RowMaster, isDefault: boolean) =>
  `Master ${m.letter}, ${m.name}, ${usedOn(m.used)}${isDefault ? ", default for new spreads" : ""}`

/** The width of a master in the row (rd-masters Spec 3: 360 × 135, `New master` 180 × 135). */
const CELL = 360
/** The roving key of `New master`; a master's is its letter. */
const NEW = "new"
/** Under the pointer the cut name's tooltip waits as every tooltip does; with the keyboard's focus it stands at once. */
const TIP_DELAY = 300
/** The name's tooltip stands this far above the name. */
const TIP_OFFSET = 8

/** The tooltip's state while it stands: the cell decides when (the pointer's wait, the keyboard's focus). */
const SHOWN: NonNullable<ContextType<typeof TooltipTriggerStateContext>> = {
  isOpen: true,
  shouldSkipAnimation: false,
  open: () => undefined,
  close: () => undefined,
}

export interface MasterCellProps {
  master: RowMaster
  /** Its paper's grid, page-number switch and texts (`MasterPaper`). */
  look: MasterLook
  /** The spread's size in mm (`MasterPaper`). */
  spreadMm: SpreadMm
  /** The host's drawing in place of the paper's texts (`MasterPaper`'s `paper`). */
  paper?: ReactNode
  /** Drawn under the pointer (MR02, MR03). */
  hovered?: boolean
  isDefault: boolean
  /** The row's one Tab stop (roving focus). */
  current: boolean
  menuOpen: boolean
  onMenuOpenChange: (open: boolean) => void
  tipOpen?: boolean
  /** Its name typed in place (MR05). */
  renaming: boolean
  onRename: () => void
  /** The new name, or null (kept as it was); `back`: Enter or Esc, so the cell takes focus again. */
  onRenamed: (next: string | null, back: boolean) => void
  onOpen: () => void
  onDefault: () => void
  onDelete: () => void
  /** In the pointer's hand (rd-masters M5): its paper stays, at 32 % with no shadow. */
  source?: boolean
  /** A press on its picture: the master may be carried (rd-masters M5). */
  onCarry?: (e: PointerEvent) => void
}

/** A master in the row (Studio kit.css `.k-mcell`, `.is-hover`, `.is-focus`, `.k-mfld`; kit.js `masterCell`; rd-masters
 *  Spec 3 `MasterCell`, 4.1): its `MasterPaper` on the paper's shadow and its label row, the letter and the name 8 px
 *  apart, then the count in `--ink-3` and "…" at the right end, which opens `MasterMenu`; a right click on the cell
 *  opens it too. A long name is cut so that the count and "…" stay whole, and while it is cut the whole name is the
 *  cell's tooltip. Renamed, the name becomes `NameInPlace` and the count gives way. The cell is a button (the row's
 *  keys are `MastersRow`'s); with the keyboard's focus it has the 2 px ring, 4 px off. */
export function MasterCell({
  master,
  look,
  spreadMm,
  paper,
  hovered,
  isDefault,
  current,
  menuOpen,
  onMenuOpenChange,
  tipOpen,
  renaming,
  onRename,
  onRenamed,
  onOpen,
  onDefault,
  onDelete,
  source,
  onCarry,
}: MasterCellProps) {
  // the name's text, the tooltip's trigger once it is in the page
  const [textEl, setTextEl] = useState<HTMLSpanElement | null>(null)
  const text = useMemo(() => ({ current: textEl }), [textEl])
  const [tip, setTip] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const cut = () => textEl !== null && textEl.scrollWidth > textEl.clientWidth
  const hide = () => {
    clearTimeout(timer.current)
    setTip(false)
  }
  return (
    <div
      className="pk-mcell"
      role="button"
      tabIndex={current ? 0 : -1}
      aria-label={cellName(master, isDefault)}
      data-key={master.letter}
      data-letter={master.letter}
      data-hovered={hovered || undefined}
      data-source={source || undefined}
      onPointerDown={(e) => {
        // a drag from the master's picture carries it (hand-off 4.1 *Carried*)
        if (onCarry && e.target instanceof Element && e.target.closest(".pk-master-paper")) onCarry(e)
      }}
      onClick={(e) => {
        // a click on the paper or the label opens the master; "…" and the field are their own, and a click in the
        // master's menu (a portal, its events bubble here through React) is the menu's
        const t = e.target
        if (!(t instanceof Element) || !e.currentTarget.contains(t) || t.closest(".pk-iconbtn, .pk-mfld")) return
        onOpen()
      }}
      onContextMenu={(e) => {
        e.preventDefault()
        onMenuOpenChange(true)
      }}
      onPointerEnter={() => {
        if (renaming || !cut()) return
        clearTimeout(timer.current)
        timer.current = setTimeout(() => setTip(true), TIP_DELAY)
      }}
      onPointerLeave={hide}
      onFocus={(e) => {
        if (e.target === e.currentTarget && e.currentTarget.matches(":focus-visible") && cut()) setTip(true)
      }}
      onBlur={hide}
    >
      <MasterPaper master={master} width={CELL} spreadMm={spreadMm} {...look} paper={paper} />
      <div className="pk-mcell-label">
        <span className="pk-mcell-name">
          <i>{master.letter}</i>
          {renaming ? (
            <NameInPlace value={master.name} label={`Name of master ${master.letter}`} onDone={onRenamed} />
          ) : (
            <span ref={setTextEl}>{master.name}</span>
          )}
        </span>
        {renaming ? null : <span className="pk-mcell-count">{usedOn(master.used)}</span>}
        <MasterMenu
          letter={master.letter}
          name={master.name}
          isDefault={isDefault}
          isOpen={menuOpen}
          onOpenChange={(o) => {
            if (o) hide()
            onMenuOpenChange(o)
          }}
          {...(tipOpen === undefined ? {} : { tipOpen })}
          onRename={onRename}
          onDefault={onDefault}
          onDelete={onDelete}
        />
      </div>
      {tip && !renaming && !menuOpen && textEl?.isConnected ? (
        // React Aria's tooltip reads its trigger's state from context even when it stands alone on `triggerRef`
        <TooltipTriggerStateContext.Provider value={SHOWN}>
          <Tooltip label={master.name} triggerRef={text} isOpen offset={TIP_OFFSET} />
        </TooltipTriggerStateContext.Provider>
      ) : null}
    </div>
  )
}

/** The last cell of the row (Studio kit.css `.k-newmaster`; rd-masters Spec 3 `NewMasterCell`): `+ New master`,
 *  180 × 135 inside a 1 px ink 20 % edge; under the pointer ink 3.5 % and a `--edge-hover` edge. */
export function NewMasterCell({ current, onPress }: { current: boolean; onPress: () => void }) {
  return (
    <button type="button" className="pk-newmaster" data-key={NEW} tabIndex={current ? 0 : -1} onClick={onPress}>
      <span>
        <Icon name="plus" />
        New master
      </span>
    </button>
  )
}

/** The cell a key walks to (rd-masters Spec 4.1, Keys): ← → and Home / End by order; ↑ ↓ to the next or the
 *  previous line, the cell whose left edge is nearest (the column kept). Null: the key is not a walk, or no cell. */
export function walk(cells: readonly HTMLElement[], from: number, key: string): number | null {
  if (key === "ArrowLeft") return from > 0 ? from - 1 : null
  if (key === "ArrowRight") return from < cells.length - 1 ? from + 1 : null
  if (key === "Home") return 0
  if (key === "End") return cells.length - 1
  if (key !== "ArrowUp" && key !== "ArrowDown") return null
  const at = cells[from]?.getBoundingClientRect()
  if (!at) return null
  const down = key === "ArrowDown"
  const rects = cells.map((c) => c.getBoundingClientRect())
  // the line next to this one: the nearest top past this cell's
  const tops = rects.map((r) => r.top).filter((t) => (down ? t > at.top + 1 : t < at.top - 1))
  if (tops.length === 0) return null
  const line = down ? Math.min(...tops) : Math.max(...tops)
  let best: number | null = null
  rects.forEach((r, i) => {
    if (Math.abs(r.top - line) > 1) return
    const b = best === null ? undefined : rects[best]
    if (!b || Math.abs(r.left - at.left) < Math.abs(b.left - at.left)) best = i
  })
  return best
}

export interface MastersRowProps {
  /** The book's masters in their order. */
  masters: readonly RowMaster[]
  /** A master's paper by value: its grid, its page-number switch, its texts and their live parts' values. */
  look: (master: RowMaster) => MasterLook
  /** The spread's size in mm: the papers' shape and grid. */
  spreadMm: SpreadMm
  /** The host's drawing of a master's paper, handed to each cell in place of its texts (the kit passes none). */
  paper?: MasterPaperSlot
  /** The master new spreads take: its menu has the tick and its `Delete` is off. */
  def: string
  /** The master drawn under the pointer as a scenario opens (MR02), by letter; the first real move hands over. */
  under?: string
  /** The row folded as it opens (a scenario's start, or the book's kept fold). */
  folded?: boolean
  /** The head folded or opened the row: the book keeps it (Spec 4.1, rd-masters M5). */
  onFoldedChange?: (folded: boolean) => void
  /** The master in the pointer's hand, by letter (rd-masters M5). */
  source?: string
  /** A press on a master's picture, by letter: it may be carried (rd-masters M5). */
  onCarry?: (e: PointerEvent, letter: string) => void
  /** The master whose menu is open as the scenario opens (MR03, MR04), and its off row's tooltip (MR04). */
  menuAt?: string
  tipOpen?: boolean
  /** The master whose name is typed in place as the scenario opens (MR05). */
  renameAt?: string
  /** The master with the keyboard's focus as the scenario opens (MR10). */
  focusAt?: string
  /** `New master`. */
  onNew: () => void
  /** A click or Enter on a master: its page (M8). */
  onOpen?: (letter: string) => void
  /** A master's new name (trimmed, not empty). */
  onRename: (letter: string, name: string) => void
  /** `Default for new spreads` on another master. */
  onDefault: (letter: string) => void
  /** `Delete` on a master that is not the default. */
  onDelete: (letter: string) => void
  /** Del on the default master: nothing is deleted, the row says why (Spec 4.1). */
  onDeleteOff: (letter: string) => void
}

/** The Masters row above the whole book in Design (Studio kit.css `.k-mrow`, `.k-mrow-h`, `.k-mgrid`; rd-masters
 *  hand-off 4.1, Spec 3 `MastersRow`, 4.1): the head (`Masters`, which folds the row, and the hint at the right
 *  end), the masters 18 px apart and `New master` last, wrapping 16 px apart (D10.11), a hairline under it. Folded
 *  it keeps its head and says how many masters the book has. The masters and `New master` are one Tab stop: ← →
 *  walk, ↑ ↓ keep the column, Home / End; on a master Enter opens it, `F2` renames it, Shift F10 or the Menu key
 *  opens its menu, Del deletes it (the default says why instead). A master deleted hands focus to the one before. */
export function MastersRow({
  masters,
  look,
  spreadMm,
  paper,
  def,
  under,
  folded: foldedAtStart = false,
  onFoldedChange,
  source,
  onCarry,
  menuAt,
  tipOpen = false,
  renameAt,
  focusAt,
  onNew,
  onOpen,
  onRename,
  onDefault,
  onDelete,
  onDeleteOff,
}: MastersRowProps) {
  const id = useId()
  const cellsRef = useRef<HTMLDivElement>(null)
  const [folded, setFolded] = useState(foldedAtStart)
  const [forced, setForced] = useState(under ?? null)
  const [open, setOpen] = useState(menuAt ?? null)
  const [renaming, setRenaming] = useState(renameAt ?? null)
  const [current, setCurrent] = useState(focusAt ?? masters[0]?.letter ?? NEW)
  const [focusTo, setFocusTo] = useState<{ key: string } | null>(focusAt ? { key: focusAt } : null)
  const onPointerMove = (e: PointerEvent) => {
    if (forced === null || !(e.target instanceof Element)) return
    if (e.target.closest(".pk-mcell")?.getAttribute("data-letter") !== forced) setForced(null)
  }
  // the roving stop stays on a cell that is there (a master deleted)
  const keys = [...masters.map((m) => m.letter), NEW]
  const stop = keys.includes(current) ? current : (masters[0]?.letter ?? NEW)
  // focus goes where a key, a delete or a rename sent it, once the cell is in the page
  useEffect(() => {
    if (focusTo === null) return
    cellsRef.current?.querySelector<HTMLElement>(`[data-key="${focusTo.key}"]`)?.focus()
  }, [focusTo, masters])
  const focus = (key: string) => {
    setCurrent(key)
    setFocusTo({ key })
  }
  const remove = (i: number) => {
    const letter = masters[i]?.letter
    if (letter === undefined) return
    if (letter === def) {
      onDeleteOff(letter)
      return
    }
    focus(masters[i - 1]?.letter ?? masters[i + 1]?.letter ?? NEW)
    onDelete(letter)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!(e.target instanceof HTMLElement)) return
    const cell = e.target.closest<HTMLElement>("[data-key]")
    const key = cell?.dataset.key
    if (!cell || key === undefined) return
    const all = [...(cellsRef.current?.querySelectorAll<HTMLElement>(":scope > [data-key]") ?? [])]
    const to = walk(all, all.indexOf(cell), e.key)
    if (to !== null) {
      e.preventDefault()
      const next = all[to]?.dataset.key
      if (next !== undefined) focus(next)
      return
    }
    // the rest are a master's own keys, on the master itself (not on its "…")
    const i = masters.findIndex((m) => m.letter === key)
    if (i < 0 || e.target !== cell) return
    if (e.key === "Enter") {
      e.preventDefault()
      onOpen?.(key)
    } else if (e.key === "F2") {
      e.preventDefault()
      setRenaming(key)
    } else if ((e.key === "F10" && e.shiftKey) || e.key === "ContextMenu") {
      e.preventDefault()
      setOpen(key)
    } else if (e.key === "Delete") {
      e.preventDefault()
      remove(i)
    }
  }
  const n = masters.length
  return (
    <div className="pk-mrow" data-folded={folded || undefined} onPointerMove={onPointerMove}>
      <div className="pk-mrow-head">
        <button
          type="button"
          aria-expanded={!folded}
          aria-controls={id}
          onClick={() => {
            setFolded(!folded)
            onFoldedChange?.(!folded)
          }}
        >
          <Icon name={folded ? "right" : "down"} />
          <b>Masters</b>
        </button>
        <span className="pk-mrow-hint">
          {folded ? `${String(n)} ${n === 1 ? "master" : "masters"}` : "Drag onto a spread, or use the tag on a spread"}
        </span>
      </div>
      <div
        ref={cellsRef}
        id={id}
        className="pk-mrow-cells"
        role="group"
        aria-label="Masters"
        hidden={folded}
        onKeyDown={onKeyDown}
        onFocus={(e) => {
          // a click or a Tab onto a cell makes it the row's stop
          const key = e.target instanceof HTMLElement ? e.target.dataset.key : undefined
          if (key !== undefined) setCurrent(key)
        }}
      >
        {masters.map((m, i) => (
          <MasterCell
            key={m.letter}
            master={m}
            look={look(m)}
            spreadMm={spreadMm}
            paper={paper?.(m, CELL)}
            hovered={forced === m.letter}
            isDefault={m.letter === def}
            current={stop === m.letter}
            menuOpen={open === m.letter}
            onMenuOpenChange={(o) => {
              setOpen(o ? m.letter : null)
            }}
            tipOpen={tipOpen && menuAt === m.letter}
            renaming={renaming === m.letter}
            onRename={() => {
              setRenaming(m.letter)
            }}
            onRenamed={(next, back) => {
              setRenaming(null)
              if (next !== null) onRename(m.letter, next)
              if (back) focus(m.letter)
            }}
            onOpen={() => onOpen?.(m.letter)}
            onDefault={() => {
              onDefault(m.letter)
            }}
            onDelete={() => {
              remove(i)
            }}
            source={source === m.letter}
            {...(onCarry
              ? {
                  onCarry: (e: PointerEvent) => {
                    onCarry(e, m.letter)
                  },
                }
              : {})}
          />
        ))}
        <NewMasterCell current={stop === NEW} onPress={onNew} />
      </div>
    </div>
  )
}
