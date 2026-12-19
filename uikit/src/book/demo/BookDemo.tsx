import {
  type CSSProperties,
  startTransition,
  useCallback,
  useContext,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react"
import { ToastQueue, ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { usePhotoTrouble } from "../../ui/Picture/usePhotoTrouble"
import { CoverContext, KeepCoverContext, useOpeningToast } from "../../cover/demo/coverContext"
import { type CoverPhoto, coverFixed } from "../../cover/demo/cover"
import { EndpaperOpenContext } from "../../cover/demo/endpaperOpen"
import { StatusLine } from "../../ui/StatusLine/StatusLine"
import {
  DropsContext,
  FULL,
  joined,
  MAX_ON_SPREAD,
  newSpreadToast,
  type PageSide,
  relaidToast,
  spreadOf,
} from "./dropPlaces"
import { EditorFrame } from "../../frame/EditorFrame/EditorFrame"
import type { FinishProps } from "../../frame/FinishButton/FinishButton"
import { pagerLabel, SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { back, withMode, type FrameStart } from "../../frame/demo/state"
import { useStatus } from "../../frame/demo/useStatus"
import { SpreadBar } from "../../frame/SpreadBar/SpreadBar"
import { Table, type TableStatus } from "../../frame/Table/Table"
import { SPREAD_INSETS, viewTable } from "../../frame/demo/viewTable"
import { BarStartContext } from "../../frame/TopBar/barDemo"
import { TopBar } from "../../frame/TopBar/TopBar"
import { Tray } from "../../frame/Tray/Tray"
import { ABOVE_TRAY, useTrayHeight } from "../../frame/Tray/TrayFrameDemo"
import "../../frame/TopBar/WindowScenario.css"
import { TrayLine } from "../../frame/TrayLine/TrayLine"
import { Flatplan, type FlatplanProps } from "../Flatplan/Flatplan"
import { LayoutPicker } from "../../ui/Toolbar/Toolbar"
import { CaptionField } from "../CaptionField/CaptionField"
import { LayoutThumb } from "../LayoutThumb/LayoutThumb"
import { PhotoInFrame } from "../PhotoInFrame/PhotoInFrame"
import { NO_CROP, SpreadPaper } from "../SpreadPaper/SpreadPaper"
import { SpreadOnTable } from "../SpreadOnTable/SpreadOnTable"
import { BOOK, type Photo, type SampleBook } from "./book"
import { type BookOpStart, bookFrom, useBookOps, withGrounds } from "./bookOps"
import { bookFill, bookFillOff } from "./bookFill"
import { fillWords } from "../../design/demo/fill"
import { customOf, goneWords } from "./custom"
import type { Layout } from "./layouts"
import { clearOfText, cropsOf, paperOf, relaid } from "./paper"
import { bookId, coverGone, missingIds, missingToast, withMissing, withMissingFile, withoutFile } from "./missing"
import { MissingReview } from "../MissingReview/MissingReview"
import { sameFields, useSame } from "./useSame"
import { coverOn, onPages, trayOf } from "./trayOf"
import { onPage, pageRow, pagerWords, sideOf, singleFrom } from "./singleBook"
import { RemovePhotosDialog } from "../RemovePhotosDialog/RemovePhotosDialog"
import { type CoverFix, type ReviewStart, useMissingReview } from "./useMissingReview"
import { Carried } from "../Carried/Carried"
import { type ArrangeStart, useArrange } from "./useArrange"
import { type CarryFrom, type CarryStart, type CarryTarget, useCarry } from "./useCarry"
import { type LayoutsStart, useLayouts } from "./useLayouts"
import { BACKGROUNDS, type SheetBook, type SheetLists, type SheetStart, useSheet } from "./useSheet"
import { LayoutsSheet } from "../LayoutsSheet/LayoutsSheet"

/** The Layouts sheet as the frame opens: closed until `All layouts`. */
const SHEET_CLOSED: SheetStart = { open: false }
import { type SpreadCarryStart, useSpreadCarry } from "./useSpreadCarry"
import { CarriedSpread } from "../CarriedSpread/CarriedSpread"
import { useWalk } from "../../demo/walk"
import { PreviewHost } from "../../frame/Preview/PreviewHost"
import type { PreviewBookHandle } from "../../shelf/PreviewBook/PreviewBook"
import { SessionPreview } from "./SessionPreview"

/** The key of the toast that says the spread's own arrangement is gone (rd-book-1 2.4). */
const LAYOUT_GONE = "layout-gone"

/** Where a scenario of the stage starts: rd-frame's mode and view, the spread on the table and, in Arrange, the
 *  photo selected, the crops and captions, Caption or Replace on; `moving` holds the status line of a photo moved
 *  in its frame (CR02); `hovered` a layout drawn under the pointer (LS01); `book` another sample book (LS02, WB09);
 *  `window` the frame in a narrow window on the stage (WB08); `carry` something held over a frame (DP03, DP06);
 *  in the whole book `under` the spread drawn under the pointer (WB02), `menuAt` the spread whose menu is open
 *  (WB03), `op` an operation done as the scenario opens (WB05 a spread added, WB07 one deleted). */
export interface BookStart extends FrameStart, ArrangeStart, LayoutsStart {
  spread: number
  moving?: boolean
  carry?: CarryStart
  /** A spread of the whole book held over a gap by its label row (WB06). */
  spreadCarry?: SpreadCarryStart
  book?: SampleBook
  /** 1024 × 768 (WB08), or a window of its own size (MF08 1280 × 800). */
  window?: 1024 | { width: 1280; height: 800 }
  under?: number
  menuAt?: number
  /** A layout taken once as the scenario opens (rd-book-1 `Custom, a layout taken`). */
  taken?: string
  /** The spread with the keyboard's focus as the scenario opens (WB04). */
  focusAt?: number
  op?: BookOpStart
  /** A spread opened from elsewhere in the book (the Endpaper screen's pager): its Back is this frame's whole book
   *  (its live flatplan), not a fresh one. */
  wholeBook?: boolean
  /** A demo beside the frame (SheetDemo) opens the Layouts sheet with `All layouts`, not this frame. */
  sheetBeside?: boolean
  /** This frame's own Layouts sheet as the scenario opens it (`Layouts sheet, custom`): what the sheet takes is
   *  Arrange's, one step of Undo, as on `#/demo` (rd-book-1 4.3). Not given: closed. */
  sheet?: SheetStart
  /** The tray ids of the photos whose files left the folder (MF01, MF06): their frames, labels and tiles say so;
   *  a book that opens on the whole book with them shows the toast with `Review`. */
  missing?: readonly string[]
  /** The review of those files open as the scenario starts, and how far it got (MF02–MF05); no opening toast. */
  review?: ReviewStart
  /** The spreads' master tags of the whole book in Design (rd-masters M1, `masters/demo/state.ts`). */
  tags?: FlatplanProps["tag"]
  /** Above the whole book's grid in Design (rd-masters M2: the Masters row, `masters/demo/state.ts`). */
  above?: FlatplanProps["above"]
}

/** The frame under the Finish sheet (rd-demo X9): the top bar's Finish button and the toast queue the sheet's hidden
 *  runs write on. Not given: the button at rest and the frame's own queue, as before. */
interface BookDemoFinish {
  finish?: FinishProps
  toasts?: ToastQueue
}

/** The status line while a photo moves in its frame (hand-off 4.4). */
export const MOVING = "The photo moves inside its frame. Drag a corner to size it"
const MOVING_LINE = [MOVING] as const

/** The table's status line: the first that stands (the pager's carried one, a gesture's, the Layouts sheet's). */
const firstStatus = (...lines: readonly (TableStatus | null | undefined)[]) => lines.find((l) => l) ?? null

/** The status line while Replace is on (rd-frame hand-off 4.1, Studio `03e`). */
const REPLACING = {
  text: (
    <>
      Click a photo in the tray for this frame. <b>Esc</b> keeps this one
    </>
  ),
  id: -1,
}

/** The toasts of a caption (hand-off 4.5). */
const CAPTION_REMOVED = "Caption removed"
const NO_ROOM = "No room for a caption in this layout. Try Shuffle."

/** The toast after several photos are dropped on a frame (spec 4.3: it counts what was added). */
const addedToast = (added: number, carried: number) =>
  added === carried
    ? `${String(added)} photos added`
    : `${String(added)} of ${String(carried)} photos added. The rest stay in the tray`

/** Calls `close` as the view leaves the spread (in the render that leaves it: the sheet is never drawn open off it). */
function useLeaveSpread(view: FrameStart["view"], close: () => void) {
  const [was, setWas] = useState(view)
  if (was === view) return
  setWas(view)
  if (view !== "spread") close()
}

/** rd-frame's frame, live, with the book in its table slot: the whole book, or the spread on the table above the
 *  bar under it, its photos selected, cropped, turned, removed, replaced through the tray and captioned in Arrange,
 *  each step in the top bar's Undo; the tray in its slot. A click on a spread of the whole book opens it, the
 *  switch changes the mode, Back goes to the whole book. A scenario that starts on a spread shows the sample's
 *  whole book on Back (`viewTable`; B1's check of PW01 pins it). Another spread opens in a fresh frame (`BookDemo`). */
function BookFrame({
  start,
  wholeBook,
  onOpen,
  finish,
  queue,
  sheetBook,
}: {
  start: BookStart
  wholeBook: boolean
  /** `sheet`: the Layouts sheet as the pager's turn leaves it (rd-prod-w2-2 §5); none from the whole book. */
  onOpen: (index: number, book: SampleBook, sheet?: SheetStart) => void
  finish?: FinishProps
  /** The demo's toasts, kept across the pager's turn as the product keeps them (a Delete toast's Undo, M356). */
  queue: ToastQueue
  /** The book's templates, kept across the pager's turn (M356). */
  sheetBook: SheetBook
}) {
  const [s, setS] = useState<FrameStart>(start)
  // the cover's missing file is the file's, not the cover's (M237): every frame holding it is missing too, and once
  // removed from the book (on the Cover screen too) every frame holding it is empty. The book starts from the cover
  // as this frame opened on it; a later change of it is this frame's own (`coverFix`, `removed`)
  const outerCover = useContext(CoverContext)
  const keepOuter = useContext(KeepCoverContext)
  // the pager runs Cover, Front endpaper, 1–2 … the last pages, Back endpaper (rd-cover 4.5) where the Cover stage
  // holds the frame; without it the arrows stop at the first and the last spread
  const ends = useContext(EndpaperOpenContext)
  const [startCover] = useState(outerCover)
  const base = useMemo(
    () =>
      withoutFile(
        withMissingFile(withMissing(start.book ?? BOOK, start.missing), coverGone(startCover)),
        startCover.removed,
      ),
    [start.book, start.missing, startCover],
  )
  // in the demo's window the walk keeps the book and where the frame stands (Designer spec rd-demo 4.5, X6). Only
  // this frame's own changes are kept: a new `walk` (any change of the session, e.g. `‹ Books` while this frame
  // fades out) must not write its old book back, so the walk is read from a ref and each effect follows its value
  const walk = useWalk()
  const preview = useRef<PreviewBookHandle>(null)
  const walkRef = useRef(walk)
  useEffect(() => {
    walkRef.current = walk
  }, [walk])
  // the title as renamed in the bar; outside the demo the bar keeps it, as before
  const [renamed, setRenamed] = useState(base.title)
  const title = walk ? renamed : base.title
  const onTitle = useCallback((t: string) => {
    setRenamed(t)
    walkRef.current?.keepBook({ title: t })
  }, [])
  const spread = base.spreads[start.spread]
  // the photos' crops as Design left them on the paper (demo-photo-kept), unless the scenario names its own
  const a = useArrange(spread, base.title, start.crops ? start : { ...start, crops: cropsOf(spread) })
  const line = useStatus(start.moving ? MOVING : null, MOVING_LINE)
  usePhotoTrouble(queue)
  // the review of missing files (B14): what is relinked and removed, and the review open
  // the cover as the whole book has it: a photo dropped on it in the whole book becomes the cover's (hand-off 4.3);
  // its missing file relinked or removed in the review (M232) is the cover's photo back, or its place bare
  const [coverPhoto, setCoverPhoto] = useState<CoverPhoto | null>(null)
  const [coverFix, setCoverFix] = useState<CoverFix | null>(null)
  const cover = useMemo(
    () =>
      coverPhoto
        ? { ...outerCover, photo: coverPhoto, photoState: undefined }
        : coverFix && outerCover.photoState === "missing"
          ? { ...outerCover, photoState: coverFix === "removed" ? ("none" as const) : undefined }
          : outerCover,
    [outerCover, coverPhoto, coverFix],
  )
  // the cover's missing file is among the book's (rd-cover 4.2, rd-cover-3 4.1): the tray's count and the review
  const coverMissing = coverGone(cover)
  // relinked or removed here, the cover every screen shares follows (M237: the Cover screen's tray and photo)
  const onCoverFix = (fix: CoverFix) => {
    setCoverFix(fix)
    keepOuter?.(coverFixed(outerCover, fix))
  }
  const rev = useMissingReview(start.review, base, queue, coverMissing, onCoverFix)
  const { setOpen: openReview } = rev
  // a book that opens with files gone says so (hand-off 4.8); `Review` opens the review on the tray's link
  const opening = useMemo(() => missingIds(base).size, [base])
  const opensMissing = start.view === "book" && opening > 0 && start.missing !== undefined && !start.review
  useEffect(() => {
    if (!opensMissing) return
    const key = queue.add(
      missingToast(opening, SAMPLE_BOOK.folder, () => {
        setS((x) => withMode(x, "arrange"))
        openReview(true)
      }),
    )
    return () => queue.close(key)
  }, [queue, opensMissing, opening, openReview])
  // the cover stage's opening toast (rd-cover C20), after the missing photos' one
  useOpeningToast(queue)
  // the whole book's spreads as added, duplicated and deleted; the spread of the start keeps its key, so its live
  // state follows it to its new place (and is away while it is deleted)
  const ops = useBookOps(base, queue, start.op)
  // the Layouts sheet's Background sets a spread's ground, by the spread's key (`null`: back to the kit's paper), so a
  // spread with its own ground (White, Black) takes the swatch too (Designer Spec rd-demo-book 6, B11)
  const [grounds, setGrounds] = useState<ReadonlyMap<number, string | null>>(() => new Map())
  // the ops label in pairs; a book with a single first and last page is labelled again by the product's rule
  const plainBook = useMemo(() => singleFrom(bookFrom(base, ops.state)), [base, ops.state])
  const opsBook = useMemo(() => withGrounds(plainBook, ops.keys, grounds), [plainBook, ops.keys, grounds])
  const live = ops.keys.indexOf(start.spread)
  // a single page on the table (rd-prod-w2-1 §2, §3.3): the half of its spread on this side
  const side = sideOf(plainBook, live)
  const ownGround = plainBook.spreads[live]?.ground
  const ground = {
    value: opsBook.spreads[live]?.ground,
    set: (colour: string) => {
      const to = colour === BACKGROUNDS[0] && ownGround === undefined ? null : colour
      setGrounds((m) => new Map(m).set(start.spread, to))
    },
  }
  const trayH = useTrayHeight(s.mode)
  const arrange = s.mode === "arrange"
  // the layout kept (the bar's, Shuffle's, the sheet's) is Arrange's: each change one step of Undo
  const keptLayout = a.state.chosen ?? spread.layout
  // a spread with an arrangement of its own (rd-book-1 2.1) while nothing took its place
  const custom = useMemo(() => customOf(spread), [spread])
  const ownNow = custom !== null && a.state.chosen === undefined && a.state.layout === undefined
  // the template the spread's own arrangement was saved as in the sheet (rd-book-1 2.5): the spread has it until
  // the template goes or the spread leaves Arrange
  const [tie, setTie] = useState<string | null>(null)
  const tiedRef = useRef(false)
  // a layout taken (the bar, Shuffle, the sheet): one step of Undo; in place of the spread's own arrangement a toast
  // says it is gone, with Undo (rd-book-1 2.4); the next change, or Undo, closes it. Saved as a template, the
  // arrangement is kept: no toast
  const take = (l: Layout, step: string) => {
    if (l.id === keptLayout.id) return
    queue.close(LAYOUT_GONE)
    a.choose(l, step)
    if (ownNow && !tiedRef.current && l.id !== spread.layout.id)
      queue.add({
        key: LAYOUT_GONE,
        text: goneWords(spread.pages, l),
        action: { label: "Undo", onAction: a.undo },
      })
  }
  useEffect(() => {
    if (ownNow) queue.close(LAYOUT_GONE)
  }, [ownNow, queue])
  // the queue outlives the frame: its Undo is this frame's, so the toast goes with it
  useEffect(() => () => queue.close(LAYOUT_GONE), [queue])
  // a single page's bar holds the layouts of one page (none on a page with no photo frame)
  const row = useMemo(() => (side ? pageRow(spread, side) : undefined), [side, spread])
  const lay = useLayouts(
    spread,
    arrange && s.view === "spread",
    start,
    keptLayout,
    (l, how) => take(l, how === "shuffle" ? "Shuffle the layout" : "Change the layout"),
    row,
  )
  // the scenario's layout taken as it opens (`Custom, a layout taken`)
  const keepRef = useRef(lay.keep)
  useEffect(() => {
    keepRef.current = lay.keep
  })
  const takenRef = useRef(start.taken)
  useEffect(() => {
    const id = takenRef.current
    takenRef.current = undefined
    if (id) keepRef.current(id)
  }, [])
  // the Layouts sheet beside the table (rd-book B11): `All layouts` opens and closes it
  const sheet = useSheet(
    spread.layout,
    start.sheet ?? SHEET_CLOSED,
    (toast) => {
      queue.add({ text: toast.text, action: toast.undo ? { label: "Undo", onAction: toast.undo } : undefined })
    },
    {
      layout: keptLayout,
      keep: (l) => take(l, "Change the layout"),
      custom: ownNow && tie === null ? custom : null,
      tied: ownNow ? tie : null,
      own: (t) => setTie(t.id),
      ground,
      book: sheetBook,
    },
    side,
  )
  useEffect(() => {
    tiedRef.current = sheet.tied !== null
  })
  // the bar's own tile: `Custom, N frames`, or the template it was saved as (a rename renames it)
  const ownName = sheet.tied?.name
  const tableRef = useRef<HTMLElement>(null)
  // Esc or Close: the sheet closes and the keyboard is back on `All layouts`
  const closeSheet = () => {
    sheet.close()
    tableRef.current?.querySelector<HTMLElement>(".pk-spreadbar button[aria-pressed]")?.focus()
  }
  const closeRef = useRef(closeSheet)
  useEffect(() => {
    closeRef.current = closeSheet
  })
  // leaving the spread (`Whole book`) closes the sheet and its status line, as the product does (Designer p8):
  // the same pair again opens with the sheet closed
  useLeaveSpread(s.view, sheet.close)
  const sheetOn = sheet.open && !start.sheetBeside && arrange && s.view === "spread"
  useEffect(() => {
    if (!sheetOn) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return
      const t = e.target instanceof Element ? e.target : null
      if (t && t !== document.body && !t.closest(".pk-lsheet, .pk-spreadbar")) return
      closeRef.current()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [sheetOn])
  // on its own layout the spread keeps each photo's frame; on another the photos fill the frames in order. Photos
  // dropped on a white page laid it out again (B6) until a layout of the bar or the sheet is kept or shown
  const named = lay.previewing ? lay.shown : sheet.shown
  // the sheet names a layout by its id among the pair's; on a single page it is that layout of the page's row
  const picked = row?.find((l) => l.id === named.id) ?? named
  const raw = a.state.layout && picked.id === spread.layout.id ? a.state.layout : picked
  // its frames stay clear of the spread's text frames (the photo starts under the title)
  // (a Custom spread's own frames are the person's, as Design left them)
  const shown = useMemo(
    () => (custom && raw.id === spread.layout.id ? raw : clearOfText(raw, spread.made)),
    [custom, raw, spread.layout.id, spread.made],
  )
  // a Custom spread on a layout: the layout's frames, level and unstyled; its text and the master's items stay
  const relay = custom !== null && shown.id !== spread.layout.id
  const order = useMemo(
    () =>
      shown.id === spread.layout.id
        ? a.state.photos.map((_, i) => i)
        : a.state.photos.flatMap((p, i) => (p ? [i] : [])),
    [shown, spread.layout.id, a.state.photos],
  )
  const crops = useMemo(
    () => shown.frames.map((_, k) => a.state.crops[order[k] ?? -1] ?? NO_CROP),
    [shown, order, a.state.crops],
  )
  const { fix, removed } = rev
  const book = useMemo<SampleBook>(() => {
    const photos = shown.frames.map((_, k) => a.state.photos[order[k] ?? -1] ?? null)
    return fix({
      ...opsBook,
      title,
      spreads: opsBook.spreads.map((x, i) =>
        i !== live
          ? x
          : relay && x.made
            ? { ...x, layout: shown, photos, made: relaid(x.made, shown.frames.length) }
            : { ...x, layout: shown, photos },
      ),
    })
  }, [opsBook, title, shown, order, a.state.photos, live, fix, relay])
  // the session's book follows every change of the spreads and pages (not the one it opened with)
  const firstSpreads = useRef(book.spreads)
  useEffect(() => {
    if (book.spreads === firstSpreads.current) return
    walkRef.current?.keepBook({ spreads: book.spreads, pages: book.pages })
  }, [book.spreads, book.pages])
  // and where the frame stands: the whole book, or the spread on the table in its mode
  const spreadAt = s.view === "book" ? -1 : live
  useEffect(() => {
    walkRef.current?.at(spreadAt < 0 ? { view: "book" } : { view: "spread", mode: s.mode, spread: spreadAt })
  }, [spreadAt, s.mode])
  const gone = useMemo(() => missingIds(book, coverMissing), [book, coverMissing])
  // a photo of the start's book on no spread any more (its spread deleted) is back in the tray
  // placed as the book and the cover stand now (`trayOf`, hand-off rd-demo-book 4.8): a scenario's book with a photo
  // taken off its pages starts with that photo in the tray
  const coverId = coverOn(cover)
  const trayNew = useMemo(() => {
    const was = onPages(base)
    const now = onPages(book)
    // a photo removed from the book in the review leaves the tray too
    // (and the cover's, removed on any screen: M237)
    const out = (id: string) => removed.has(id) || id === outerCover.removed
    return trayOf(book, coverId)
      .filter((p) => !out(bookId(p.id)))
      .map((p) => {
        const id = bookId(p.id)
        // and one on a spread that Arrange did not place or take out got there by a drop in the whole book (B6)
        return {
          ...p,
          placed: was.has(id) && !now.has(id) ? id === coverId : (a.state.placed[id] ?? p.placed),
          missing: gone.has(id),
        }
      })
  }, [base, book, coverId, a.state.placed, gone, removed, outerCover.removed])
  // the same array while its photos read the same (a Shuffle changes the book, not the tray)
  const tray = useSame(trayNew, (x, y) => x.length === y.length && x.every((p, i) => sameFields(p, y[i])))
  const sel = arrange && a.selected !== null ? a.selected : null
  const photo = sel === null ? null : a.state.photos[sel]
  const on = sel === null ? null : a.on
  const selAt = sel === null ? -1 : order.indexOf(sel)
  // the selected frame as the paper lies it (Designer spec rd-demo-1 4.3): Design's box and turn when it made them
  const selLayer = useMemo(
    () => paperOf(book, live, null).layers.find((l) => l.kind === "frame" && l.slot === selAt),
    [book, live, selAt],
  )
  const selTurn = selLayer?.kind === "frame" ? selLayer : undefined
  const spreadFrame = selTurn?.box ?? shown.frames[selAt]
  // over a single page the ring, the bar and the caption field stand in fractions of the page
  const selFrame = spreadFrame && side ? onPage(spreadFrame, side) : spreadFrame
  // the caption being typed is the field's, not the paper's; the paper's captions go by frame
  const captions = useMemo(
    () => shown.frames.map((_, k) => {
      const i = order[k] ?? -1
      return on === "caption" && i === sel ? "" : (a.state.captions[i] ?? "")
    }),
    [shown, order, a.state.captions, on, sel],
  )
  const layouts = (
    <LayoutPicker
      aria-label={side ? "Layouts for this page" : "Layouts for this spread"}
      selectedKey={lay.kept}
      onSelectionChange={(k) => lay.keep(String(k))}
    >
      {lay.fitting.map((l) => {
        const own = ownNow && l.id === spread.layout.id
        // a single page's thumb draws the page: 43 × 32, its frames in fractions of the page (rd-prod-w2-1 §3.4)
        const drawn = side ? { ...l, frames: l.frames.map((f) => onPage(f, side)) } : l
        return (
          <LayoutThumb
            key={l.id}
            page={side !== undefined}
            layout={own && ownName ? { ...drawn, name: ownName } : drawn}
            forced={lay.forced === l.id}
            own={own}
            onHover={lay.hover}
          />
        )
      })}
    </LayoutPicker>
  )

  // a click on a photo selects it; a double click on a caption edits it; anywhere else lets the selected one go
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    if (!arrange || !(e.target instanceof Element) || e.target.closest(".pk-pif, .pk-pbar, .pk-capfield")) return
    const slot = e.target.closest<HTMLElement>('.pk-slot:is([data-kind="photo"], [data-kind="missing"]), .pk-caption')
    const i = slot ? (order[Number(slot.dataset.slot)] ?? null) : null
    a.select(i)
    if (i !== null && e.detail >= 2 && slot?.classList.contains("pk-caption")) a.setOn("caption")
  }

  // Replace on: the tile clicked takes the frame (a placed one swaps), Replace goes off
  const choose = (id: string) => {
    const t = tray.find((p) => p.id === id)
    if (!t) return
    const onSpread = a.state.photos.find((p) => p?.id === bookId(id))
    const chosen: Photo = onSpread ?? { id: bookId(id), src: t.src, alt: t.alt, focus: { x: 0.5, y: 0.5 } }
    a.replace(chosen, t.placed)
  }

  // carrying (hand-off 4.3): a tile, the tiles picked or a frame's photo onto a frame; a frame's photo onto the tray
  const photoOfTile = (id: string) => {
    const t = tray.find((p) => p.id === id)
    if (!t) return null
    const onSpread = a.state.photos.find((p) => p?.id === bookId(id))
    return { t, photo: onSpread ?? { id: bookId(id), src: t.src, alt: t.alt, focus: { x: 0.5, y: 0.5 } } }
  }
  // the photo index of frame `k` of the layout shown; an empty frame past the photos takes the first free index
  const indexOf = (k: number) =>
    order[k] ?? a.state.photos.findIndex((p, j) => p === null && !order.includes(j))
  // photos dropped on a white page join its spread, which lays itself out again (hand-off 4.3): the toast's Undo
  // takes the step back (the spread on the table, Arrange's history) or puts the cells back (another spread)
  const joinPage = (at: number, side: PageSide, photos: readonly Photo[]) => {
    if (at === live) {
      const added = a.join(side, photos)
      if (added > 0) queue.add({ text: relaidToast(added, photos.length), action: { label: "Undo", onAction: a.undo } })
      return
    }
    const x = book.spreads[at]
    const j = x ? joined(x, photos, side) : null
    if (j) ops.change(at, j.spread, relaidToast(j.added, photos.length))
  }
  // a photo dropped on the cover in the whole book becomes the cover's (hand-off 4.3)
  const onCover = (id: string | undefined) => {
    const got = id === undefined ? null : photoOfTile(id)
    if (got) setCoverPhoto({ ...got.photo, ratio: got.t.ratio, onPhoto: outerCover.photo.onPhoto })
  }
  const carry = useCarry(start.carry, {
    photosOf: (from: CarryFrom) => {
      if (from.kind === "tray") {
        const ts = from.ids.flatMap((id) => photoOfTile(id)?.t ?? [])
        const first = ts[0]
        return first ? { photos: ts.map((t) => ({ src: t.src })), ratio: first.ratio } : null
      }
      const p = a.state.photos[indexOf(from.frame)]
      if (!p) return null
      return { photos: [{ src: p.src }], ratio: tray.find((t) => bookId(t.id) === p.id)?.ratio ?? 1.5 }
    },
    onLift: a.letGo,
    onDrop: (from: CarryFrom, target: CarryTarget) => {
      if (from.kind === "frame") {
        const i = indexOf(from.frame)
        // a frame's photo goes to the tray or another frame only
        if (target.kind === "tray") a.takeOut(i)
        else if (target.kind === "frame") a.swap(i, indexOf(target.frame))
        return
      }
      if (target.kind === "frame") {
        const list = from.ids.flatMap((id) => {
          const got = photoOfTile(id)
          return got ? [{ photo: got.photo, placedElsewhere: got.t.placed }] : []
        })
        const added = a.place(indexOf(target.frame), list)
        if (list.length > 1) queue.add({ text: addedToast(added, list.length) })
        return
      }
      // B6: the white of a page, a gap of the whole book, the cover; a full spread refuses
      const photos = from.ids.flatMap((id) => photoOfTile(id)?.photo ?? [])
      if (target.kind === "full") queue.add({ text: FULL })
      else if (target.kind === "page") joinPage(target.where === "table" ? live : target.where, target.side, photos)
      else if (target.kind === "gap")
        ops.insertSpread(target.at, spreadOf(photos), (pages) =>
          newSpreadToast(pages, Math.min(photos.length, MAX_ON_SPREAD)),
        )
      else if (target.kind === "cover") onCover(from.ids[0])
    },
  })
  const onPressFrame = (e: PointerEvent<HTMLDivElement>) => {
    if (!arrange || !(e.target instanceof Element) || e.target.closest(".pk-pif, .pk-pbar, .pk-capfield")) return
    const slot = e.target.closest<HTMLElement>('.pk-ontable-paper .pk-slot[data-kind="photo"]')
    if (!slot) return
    // no text selection while it is carried
    if (e.pointerType === "mouse") e.preventDefault()
    carry.press(e, { kind: "frame", frame: Number(slot.dataset.slot) }, slot)
  }
  // the tray's `Fill empty frames` (Design's fill, `bookFill.ts`): on a spread its empty frames, on the whole book
  // the book's. The spread on the table takes its photos as one step of Arrange's Undo, another spread as a change
  // of the book with the toast's Undo
  const fillAt = s.view === "spread" ? live : undefined
  const fill = {
    off: bookFillOff(book, tray, fillAt),
    onFill: () => {
      const done = bookFill(book, tray, fillAt)
      if (done.placed === 0) return
      const text = fillWords(done)
      let told = false
      for (const [key, photos] of Object.entries(done.spreads)) {
        const i = Number(key)
        const x = book.spreads[i]
        if (i === live || !x) continue
        ops.change(i, { ...x, photos }, text)
        told = true
      }
      const here = done.put.filter((p) => p.at.spread === live)
      const first = here[0]
      if (!first) return
      a.place(
        indexOf(first.at.frame),
        here.map((p) => ({ photo: p.photo, placedElsewhere: false })),
      )
      if (!told) queue.add({ text, action: { label: "Undo", onAction: a.undo } })
    },
  }
  const hand = carry.hand
  // a spread carried by its label row in the whole book (B7): a drop in a gap moves it there, one Undo step
  const spreadCarry = useSpreadCarry(start.spreadCarry, ops.moveSpread)
  const inHand = spreadCarry.hand

  // a scenario's draft is in the field the first time it opens
  const [draft, setDraft] = useState(start.draft)
  const { setOn, caption, undo } = a
  const onCaption = (text: string | null) => {
    setDraft(undefined)
    setOn(null)
    if (text === null || sel === null || !caption(sel, text)) return
    queue.add({ text: CAPTION_REMOVED, action: { label: "Undo", onAction: undo } })
  }
  const onNoRoom = useCallback(() => {
    setOn(null)
    queue.add({ text: NO_ROOM })
  }, [setOn, queue])

  const region = { "--pk-toast-bottom": `${String(trayH + ABOVE_TRAY[s.view])}px` } as CSSProperties
  // tray photos in the hand: the white pages show where they may go (B6)
  const drops = hand !== null && hand.back === null && hand.from.kind === "tray"
  // in the demo the bar's Preview opens rd-shelf's Preview book of the session's book over the frame, and its
  // `Open the book` opens it in the reader (spec rd-demo 4.3, rd-demo-1 `57b`, rd-frame R10 as FrameDemo wires it;
  // M228); outside the demo the frame has no Preview, as before
  const withPreview = (frame: ReactNode) =>
    walk ? (
      <PreviewHost
        title={title}
        book={<SessionPreview open={walk.session.open} ref={preview} />}
        onOpenBook={() => preview.current?.open()}
      >
        {frame}
      </PreviewHost>
    ) : (
      frame
    )
  // the tray's element is new only when what it shows changes; its handlers are read when called. A render of the
  // book for something else (a toast, a menu closing) then neither redraws the tray nor queues a deferred redraw of
  // it into a cell's move: a Shuffle's 240 ms (rd-book R68 M224) or the close-up after a Delete (B3)
  const review = useSame(rev.review(book), (x, y) => JSON.stringify(x) === JSON.stringify(y))
  const trayCalls = useRef({ choose, carry, review, fill, setOpen: rev.setOpen, setS })
  useLayoutEffect(() => {
    trayCalls.current = { choose, carry, review, fill, setOpen: rev.setOpen, setS }
  })
  const replacing = on === "replace"
  const sources = hand?.from.kind === "tray" ? hand.from.ids : undefined
  const fillOff = fill.off
  const trayNow = useMemo(
    () =>
      arrange ? (
        <Tray
          photos={tray}
          folder={SAMPLE_BOOK.folder}
          onChoose={
            replacing
              ? (id) => {
                  trayCalls.current.choose(id)
                }
              : undefined
          }
          onCarry={(e, ids, tile) => {
            trayCalls.current.carry.press(e, { kind: "tray", ids }, tile)
          }}
          sources={sources}
          missingReview={
            <MissingReview
              {...review}
              onLook={() => {
                trayCalls.current.review.onLook()
              }}
              onCheck={() => {
                trayCalls.current.review.onCheck()
              }}
              onStop={() => {
                trayCalls.current.review.onStop()
              }}
              onRelink={() => {
                trayCalls.current.review.onRelink()
              }}
              onRemove={(id, e) => {
                trayCalls.current.review.onRemove(id, e)
              }}
            />
          }
          missingOpen={rev.open}
          onMissingOpen={(open) => {
            trayCalls.current.setOpen(open)
          }}
          fill={{
            off: fillOff,
            onFill: () => {
              trayCalls.current.fill.onFill()
            },
          }}
        />
      ) : (
        <TrayLine
          photos={tray}
          onShow={() => {
            trayCalls.current.setS((x) => withMode(x, "arrange"))
          }}
        />
      ),
    [arrange, tray, replacing, sources, review, rev.open, fillOff],
  )
  // on the whole book the tray is drawn again after the book's frame is painted: its photos (a React Aria
  // collection) must not hold up a cell's Shuffle move, 240 ms from the press (rd-book R68 M224)
  const trayLater = useDeferredValue(trayNow)
  const bookView = wholeBook && s.view === "book"
  // the pager's two ways: the cell before or after, or the cover stage's ends past the first and the last. The
  // Layouts sheet goes along as it is (rd-prod-w2-2 §5): open, its tab and chip, the next cell's tiles at once and
  // its list at the top (the frame is a fresh one); a name being typed was kept as the press took the focus
  const goPrevious = () => {
    if (live > 0) onOpen(live - 1, book, sheet.carry())
    else ends?.open("front")
  }
  const goNext = () => {
    if (live < book.spreads.length - 1) onOpen(live + 1, book, sheet.carry())
    else ends?.open("back")
  }
  const turnRef = useRef({ goPrevious, goNext })
  useEffect(() => {
    turnRef.current = { goPrevious, goNext }
  })
  // ← and → walk the single book's cells from page 1 to the last page (rd-prod-w2-1 §3.5); nothing past either end.
  // Not from a field, a toolbar, a slider, the photo's bar or the sheet, which take the arrows themselves
  const walkKeys = book.ends === "single" && s.view === "spread"
  useEffect(() => {
    if (!walkKeys) return
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
      const t = e.target instanceof Element ? e.target : null
      if (t?.closest('input, textarea, select, [contenteditable="true"], [role="toolbar"], [role="slider"], .pk-pbar, .pk-lsheet')) return
      e.preventDefault()
      if (e.key === "ArrowLeft") turnRef.current.goPrevious()
      else turnRef.current.goNext()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [walkKeys])
  return (
    <DropsContext.Provider value={drops}>
      {withPreview(<EditorFrame
        mode={s.mode}
        view={s.view}
        tableRef={tableRef}
        beside={sheetOn ? <LayoutsSheet sheet={{ ...sheet, close: closeSheet }} /> : null}
        bar={
          <BarStartContext.Provider value={{ saving: a.bar.version ? "unsaved" : "saved", history: a.bar.history }}>
            <TopBar
              key={a.bar.version}
              view={s.view}
              mode={s.mode}
              title={title}
              size={base.size}
              pages={book.pages}
              onBack={() => {
                // the whole book's `‹ Books` (spec 4.5 `toBooks`); outside the demo it stays on the whole book
                if (walk && s.view === "book") walk.toBooks()
                else setS(back)
              }}
              onMode={(m) => {
                // leaving Arrange (to Design) ends the spread's tie to its template (rd-book-1 2.5)
                if (m !== "arrange") setTie(null)
                setS((x) => withMode(x, m))
              }}
              onTitle={walk ? onTitle : undefined}
              finish={finish}
            />
          </BarStartContext.Provider>
        }
        table={
          s.view === "spread" && spread && live >= 0 ? (
            <Table
              insets={SPREAD_INSETS}
              camera={false}
              status={on === "replace" ? REPLACING : firstStatus(carry.status, line.status, sheet.said)}
              bars={
                <SpreadBar
                  mode={s.mode}
                  pager={
                    book.ends === "single"
                      ? pagerWords(live, book.spreads.length)
                      : pagerLabel(book.spreads[live]?.pages ?? spread.pages, book.pages)
                  }
                  onPrevious={goPrevious}
                  onNext={goNext}
                  isFirst={live === 0 && !ends}
                  isLast={live === book.spreads.length - 1 && !ends}
                  onShuffle={lay.shuffle}
                  shuffleOff={lay.fitting.length < 2}
                  layouts={lay.fitting.length > 0 ? layouts : null}
                  onAllLayouts={start.sheetBeside ? undefined : sheet.toggle}
                  allLayoutsOn={sheetOn}
                />
              }
            >
              <div
                className="pk-lays-move"
                data-moving={lay.moving ? "" : undefined}
                onPointerDown={onPressFrame}
              >
                <SpreadOnTable
                  book={book}
                  index={live}
                  crops={crops}
                  captions={captions}
                  onClick={onClick}
                  side={side}
                >
                  {sel !== null && photo && selFrame ? (
                    <PhotoInFrame
                      key={sel}
                      frame={selFrame}
                      crop={a.state.crops[sel]}
                      label={photo.missing ? `${photo.alt}, file missing` : photo.alt}
                      on={on}
                    onOnChange={a.setOn}
                    onZoom={a.zoom}
                    onMove={a.move}
                    onMoved={a.moved}
                    onGesture={line.onDrag}
                    onRotate={a.rotate}
                    onRemove={a.remove}
                    onLetGo={a.letGo}
                    missing={photo.missing}
                    photo={photo}
                    angle={selTurn?.angle}
                  />
                ) : null}
                  {sel !== null && photo && selFrame && on === "caption" ? (
                    <CaptionField
                      key={`caption-${String(sel)}`}
                      frame={selFrame}
                      value={draft ?? a.state.captions[sel] ?? ""}
                      onDone={onCaption}
                      onNoRoom={onNoRoom}
                    />
                  ) : null}
                </SpreadOnTable>
              </div>
            </Table>
          ) : wholeBook && s.view === "book" ? (
            <CoverContext.Provider value={cover}>
            <Flatplan
              carrying={(hand !== null && hand.back === null) || (inHand !== null && inHand.back === null)}
              gap={hand?.target?.kind === "gap" ? hand.target : (inHand?.gap ?? null)}
              gapWord={inHand ? null : undefined}
              source={inHand?.index}
              onCarry={
                arrange && !hand
                  ? (e, i) => {
                      spreadCarry.press(e, i)
                    }
                  : undefined
              }
              inHand={
                inHand ? (
                  <CarriedSpread
                    paper={
                      <SpreadPaper
                        book={book}
                        index={inHand.index}
                        width={inHand.width}
                        crops={cropsOf(book.spreads[inHand.index])}
                      />
                    }
                    x={inHand.x}
                    y={inHand.y}
                    width={inHand.width}
                    height={inHand.height}
                    back={inHand.back}
                    onBack={spreadCarry.settled}
                  />
                ) : null
              }
              book={book}
              keys={ops.keys}
              hovered={start.under}
              menuAt={start.menuAt}
              focusAt={start.focusAt}
              mode={s.mode}
              tag={start.tags}
              above={start.above}
              actions={{
                onShuffle: (i) => {
                  if (i === live) lay.shuffle()
                  else ops.shuffle(i)
                },
                onAdd: ops.add,
                onMove: ops.move,
                onDuplicate: (i) => {
                  const x = book.spreads[i]
                  if (x) ops.duplicate(i, x)
                },
                onDelete: (i) => {
                  const x = book.spreads[i]
                  // in one commit with the tray its photos go back to (a transition takes the tray at once,
                  // not deferred): drawn after it, the tray would land in the cells' 240 ms close-up (B3)
                  if (x)
                    startTransition(() => {
                      ops.remove(i, x)
                    })
                },
              }}
              onOpen={(i) => {
                if (i === live) setS({ mode: "arrange", view: "spread" })
                else onOpen(i, book)
              }}
            />
            {/* what the hand may do, at the table's top as on a spread (Studio `02g`) */}
            {carry.status && !carry.status.out ? (
              <StatusLine key={carry.status.id} className="pk-fp-status">
                {carry.status.text}
              </StatusLine>
            ) : null}
            </CoverContext.Provider>
          ) : (
            viewTable(s.view, s.mode, { book, onOpen: (i) => onOpen(i, book) })
          )
        }
        tray={bookView ? trayLater : trayNow}
      />)}
      <ToastRegion queue={queue} style={region} />
      <RemovePhotosDialog {...rev.dialog(book)} />
      {hand ? (
        <Carried
          photos={hand.photos}
          x={hand.x}
          y={hand.y}
          width={hand.width}
          height={hand.height}
          grow={hand.grow}
          back={hand.back}
          onBack={carry.settled}
        />
      ) : null}
    </DropsContext.Provider>
  )
}

/** The stage's demo from a scenario's start. On the whole book a click on a spread opens it: the frame starts
 *  again on that spread in Arrange, with the scenario's book. `window` puts the frame in a window of that width
 *  × 768 (or of that width × height) on the stage, as rd-frame's A10 does, so its width rules and the whole book's columns apply. */
export function BookDemo({ start, finish, toasts }: { start: BookStart } & BookDemoFinish) {
  const [opened, setOpened] = useState<{ spread: number; n: number; book: SampleBook; sheet?: SheetStart } | null>(
    null,
  )
  // the toasts and the book's templates outlive each spread's frame (the pager's turn mounts a fresh one, M356)
  const [queue] = useState(() => toasts ?? new ToastQueue())
  const [lists, setLists] = useState<SheetLists | null>(null)
  const made = useRef(0)
  const sheetBook = useMemo(() => ({ lists, setLists, made }), [lists])
  const wholeBook = start.view === "book" || start.wholeBook === true
  const at: BookStart = opened
    ? {
        mode: "arrange",
        view: "spread",
        spread: opened.spread,
        book: opened.book,
        ...(opened.sheet && { sheet: opened.sheet }),
      }
    : start
  const frame = (
    <BookFrame
      key={opened?.n ?? 0}
      start={at}
      wholeBook={wholeBook}
      finish={finish}
      queue={queue}
      sheetBook={sheetBook}
      onOpen={(spread, book, sheet) => {
        setOpened((o) => ({ spread, n: (o?.n ?? 0) + 1, book, ...(sheet && { sheet }) }))
      }}
    />
  )
  if (!start.window) return frame
  const win = typeof start.window === "number" ? { width: start.window } : start.window
  return (
    <div className="pk-frame-stage">
      <div className="pk-frame-win" style={win} data-width={win.width}>
        {frame}
      </div>
    </div>
  )
}
