import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { CoverContext } from "../../cover/demo/coverContext"
import { coverNote } from "../../cover/demo/coverNote"
import { EndpaperOpenContext } from "../../cover/demo/endpaperOpen"
import { fontLostLine } from "../../cover/demo/fontWords"
import { EndpaperImage } from "../../cover/EndpaperPhoto/EndpaperPhoto"
import type { EndpaperSide } from "../../cover/EndpaperSheet/EndpaperSheet"
import { Icon } from "../../ui/Icon/Icon"
import { NumRange } from "../../ui/NumRange/NumRange"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import { CoverOpenContext } from "./coverOpen"
import { CoverTipContext } from "./coverTip"
import { EndpapersContext } from "./endpapers"
import { useNarrowCell, useNoteTip } from "./noteTip"
import { WarnTipContext } from "./warnTip"
import "./FlatplanCell.css"

/** Whether the warning's words have wrapped out of their 24 px box (the fold, rd-masters 4.3). */
const wordsOut = (words: HTMLElement | null) => words !== null && words.scrollHeight > words.clientHeight

/** What a cell of the whole book holds: the cover and the back cover are one page (the right and the left half
 *  of the cell), an endpaper and a spread two. */
export type FlatplanCellKind = "cover" | "endpaper" | "spread" | "back"

export interface FlatplanCellProps {
  kind: FlatplanCellKind
  /** The label's first words: `Cover`, `Endpaper`, `7–8`, `Back cover`. */
  label: string
  /** The warning in the notes group, right after the page numbers, with the 11 px triangle (`1 missing`; rd-book
   *  hand-off 4.8, rd-cover-3 B13): before the quiet count. */
  warning?: string
  /** The quiet count after the notes (`1 empty`); its box stands empty without it. */
  count?: string
  /** The label row's right end: a spread's `Shuffle` and "…" (rd-book B3). Shown under the pointer, with focus
   *  inside and while its menu is open; else away, taking no room (rd-cover-3 B3). */
  end?: ReactNode
  /** The right end's third place, after the "…" (rd-masters M1: the spread's master tag, in Design only): the right
   *  end then stands at rest with the tag alone, `Shuffle` and "…" before it as above. Empty in Arrange. */
  tag?: ReactNode
  /** Drawn as under the pointer as a scenario opens (WB02); the first real move hands over. */
  hovered?: boolean
  /** The paper: a spread, an endpaper or a cover's face. */
  children: ReactNode
  /** A click on the paper, or Enter on the focused cell, opens the spread. */
  onOpen?: () => void
  /** The book's one Tab stop is the cell with 0, every other cell has -1 (rd-book Spec 4.7: roving focus). The
   *  focus is the cell's own `:focus-visible` (the ring 2 px ink, 4 px away, radius 3). Without it the cell takes
   *  no focus. */
  tabIndex?: 0 | -1
  /** Beside the line between spreads while photos are carried (rd-book B6): it steps 5 px to the left or right. */
  aside?: "l" | "r"
  /** The spread is in the pointer's hand (rd-book B7): its own place stays, the paper at 32 % with no shadow. */
  source?: boolean
  /** A press on the label row, not on its right end: a spread is carried by it (rd-book B7). */
  onCarry?: (e: PointerEvent<HTMLDivElement>) => void
  /** The spread takes what is in the hand (rd-masters M5, Studio kit.css `.fp-cell.is-take`): its paper has the 3 px
   *  yellow 3 px off it, and this drop word in its middle. */
  take?: ReactNode
}

/** One cell of the whole book (Studio editor.css `.fp-cell`, `.fp-paper`, `.fp-label`; kit.css `.k-single`,
 *  `.fp-cell.is-hover`): the paper on `--shadow-object`, the label row 24 tall under it. The row is rd-cover-3
 *  4.10.4: the notes group (the page numbers, then the warning), the count's box, the right end. The cell's name
 *  holds the label, the warning and the count, so a count out of sight is still read. */
export function FlatplanCell({
  kind,
  label,
  warning,
  count,
  end,
  tag,
  hovered,
  children,
  onOpen,
  tabIndex,
  aside,
  source,
  onCarry,
  take,
}: FlatplanCellProps) {
  const name = kind === "spread" ? `Pages ${label}` : label
  // the Cover cell's one note (rd-cover-3 3.1, rd-cover C4): ▲ `missing` in the warning's place, `no photo` in the
  // quiet count's; the cover is the stage's (the sample's, with its photo, where no stage provides one)
  const cover = useContext(CoverContext)
  const cell = useRef<HTMLDivElement>(null)
  // under 248 px of cell the font's note is ▲ `font` (rd-cover-3 4.10.2, C22): by the cell's own width
  const narrow = useNarrowCell(cell, kind === "cover")
  const note = kind === "cover" ? coverNote(cover, narrow) : null
  const warned = note?.kind === "warning" ? note : null
  const quiet = note?.kind === "quiet" ? note : null
  const warnText = warned?.text ?? warning
  const countText = quiet?.text ?? count
  const said = [name, warned?.name ?? warning, quiet?.name ?? count]
  // while the title's font did not load the cell is described by the sentence, so the font's name is read too
  // (rd-cover-3 4.10.1); the line is there with or without the tooltip
  const lostId = useId()
  const lost = note?.lost
  // the font's note has the sentence as its tooltip, by the pointer and by the cell's focus (rd-cover-3 3.2, 4.10.3,
  // C22); the photo's notes have none. The kit's Tooltip as it is: React Aria's Tooltip needs its trigger's state,
  // so a held TooltipTrigger wraps it with no trigger of its own; the note is its `triggerRef`
  const warnRef = useRef<HTMLSpanElement>(null)
  // a spread's warning folds to its triangle when the right end leaves its words no room (rd-masters 4.3, M7: by the
  // row's CSS alone); the triangle then says the book's opening line under the pointer, while the words are out
  const wordsRef = useRef<HTMLSpanElement>(null)
  const triRef = useMemo<RefObject<Element | null>>(
    () => ({
      get current() {
        return warnRef.current?.querySelector("svg") ?? null
      },
    }),
    [],
  )
  const folds = kind === "spread" && warnText !== undefined && lost === undefined
  const warnTip = useContext(WarnTipContext) ?? warnText
  const tip = useNoteTip(
    folds ? triRef : warnRef,
    lost !== undefined || folds,
    useContext(CoverTipContext),
    folds ? () => wordsOut(wordsRef.current) : undefined,
  )
  // the cover and the back cover open the Cover screen where a stage provides it: a click, or Enter on the cell.
  // The paper stays a link for its name, out of the Tab order: the cell is the book's one Tab stop
  const openCover = useContext(CoverOpenContext)
  // an endpaper's photo across the cell where the Cover stage has one (rd-cover C10, hand-off 4.6). The book draws
  // the front endpaper right after the cover, the back one before the back cover: the cell reads its side there
  const ends = useContext(EndpaperOpenContext)
  // Book settings' `Endpapers` off (rd-cover C13): the endpaper cells are away, keeping their photos for the return
  const shown = useContext(EndpapersContext)
  const away = kind === "endpaper" && !shown.shown
  const [side, setSide] = useState<EndpaperSide | null>(null)
  const photos = kind === "endpaper" ? (ends?.photos ?? shown.photos) : undefined
  useLayoutEffect(() => {
    if (!photos) return
    setSide(cell.current?.previousElementSibling?.getAttribute("data-kind") === "cover" ? "front" : "back")
  }, [photos])
  const endPhoto = photos && side ? photos[side] : null
  const toCover = !onOpen && (kind === "cover" || kind === "back") ? openCover : null
  const open = onOpen ?? toCover ?? undefined
  const keys = toCover
    ? {
        role: "link",
        tabIndex: -1,
        "aria-label": label,
        "data-opens": "",
        onKeyDown: (e: KeyboardEvent) => {
          if (e.key !== "Enter") return
          e.preventDefault()
          toCover()
        },
      }
    : {}
  return (
    <div
      ref={cell}
      className="pk-fp-cell"
      role="listitem"
      aria-label={said.filter(Boolean).join(", ")}
      aria-describedby={lost ? lostId : undefined}
      data-kind={kind}
      data-hovered={hovered || tip.held || undefined}
      data-aside={aside}
      data-source={source || undefined}
      data-take={take ? "" : undefined}
      hidden={away || undefined}
      tabIndex={tabIndex}
      onFocus={tip.cell?.onFocus}
      onBlur={tip.cell?.onBlur}
      onKeyDown={(e) => {
        tip.cell?.onKey(e)
        // Enter on the cell itself opens what it opens; on the cover and the endpapers nothing until a stage does
        if (e.key !== "Enter" || e.target !== e.currentTarget || !open) return
        tip.shut()
        e.preventDefault()
        open()
      }}
    >
      <div className="pk-fp-half">
        <div className="pk-fp-paper" onClick={open} {...keys}>
          {children}
          {endPhoto ? <EndpaperImage photo={endPhoto} /> : null}
          {take}
        </div>
      </div>
      <div
        className="pk-fp-label"
        data-carries={onCarry ? "" : undefined}
        onPointerDown={
          onCarry
            ? (e) => {
                // `Shuffle` and "…" stay buttons
                if (e.target instanceof Element && e.target.closest(".pk-fp-end")) return
                // no text selection while it is carried
                if (e.pointerType === "mouse") e.preventDefault()
                onCarry(e)
              }
            : undefined
        }
        {...tip.row}
      >
        <span className="pk-fp-notes" aria-hidden="true">
          {/* rd-book M202: `1–2` with the wide digit dash */}
          <span>
            <NumRange>{label}</NumRange>
          </span>
          {warnText ? (
            <span ref={warnRef} className="pk-fp-warn">
              <Icon name="tri" />
              <span ref={wordsRef} className="pk-fp-warn-words">
                {warnText}
              </span>
            </span>
          ) : null}
        </span>
        <span className="pk-fp-quiet" aria-hidden="true">
          {countText ? <span>{countText}</span> : null}
        </span>
        {tag ? (
          // Design (rd-masters M1): the tag is the last thing of the right end, which stands at rest with it alone
          <span className="pk-fp-end" data-tag="">
            {end}
            <span className="pk-fp-tag">{tag}</span>
          </span>
        ) : end ? (
          <span className="pk-fp-end">{end}</span>
        ) : null}
      </div>
      {lost ? (
        <span id={lostId} className="pk-fp-said">
          {fontLostLine(lost)}
        </span>
      ) : null}
      {lost ? (
        <TooltipTrigger
          isOpen={tip.open}
          onOpenChange={(o) => {
            if (!o) tip.shut()
          }}
        >
          {/* 12 px under the note's 11 px box, centred on it: 5.5 px under the label row */}
          <Tooltip triggerRef={warnRef} label={fontLostLine(lost)} placement="bottom" offset={12} />
        </TooltipTrigger>
      ) : folds ? (
        <TooltipTrigger
          isOpen={tip.open}
          onOpenChange={(o) => {
            if (!o) tip.shut()
          }}
        >
          {/* 12 px under the triangle's 11 px box, centred on it: 5.5 px under the label row */}
          <Tooltip triggerRef={triRef} label={warnTip} placement="bottom" offset={12} />
        </TooltipTrigger>
      ) : null}
    </div>
  )
}
