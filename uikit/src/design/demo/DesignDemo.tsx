import { EditorFrame } from "../../frame/EditorFrame/EditorFrame"
import { pagerLabel, SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { SpreadBar } from "../../frame/SpreadBar/SpreadBar"
import { Table, type TableStatus } from "../../frame/Table/Table"
import { BarStartContext } from "../../frame/TopBar/barDemo"
import { TopBar } from "../../frame/TopBar/TopBar"
import { ZoomItem } from "../../frame/ZoomItem/ZoomItem"
import {
  DESIGN_INSETS,
  DESIGN_SIZE,
  DesignSurface,
  DesignTable,
  RULER_INSETS,
  sizeOnly,
} from "../DesignSurface/DesignSurface"
import { Rulers } from "../Rulers/Rulers"
import { FramePanel, type OneFrameProps, SeveralPanel, SpreadPanel, TextPanel } from "./FramePanel"
import { aligned, distributed, layersWord, withMm } from "./inspector"
import {
  BACKGROUNDS,
  gridShown,
  type InspectorStart,
  panelStart,
  type SpreadPanelState,
  withMaster,
} from "./spreadPanel"
import { masterItemsOf, withPanels } from "../../demo/book"
import { getSession, update } from "../../demo/session"
import { bookSpread, startSpread } from "./spreads"
import { StartCamera } from "./StartCamera"
import { type Dispatch, type SetStateAction, useCallback, useContext, useEffect, useState } from "react"
import { MasterItemContext } from "../MasterItem/live"
import { opened } from "./fill"
import { useFill } from "./useFill"
import { useLayoutKeys } from "./useLayoutKeys"
import { Tray } from "../../frame/Tray/Tray"
import { TrayLine } from "../../frame/TrayLine/TrayLine"
import { designTray, type KeptFrames, type PhotoPlace, placeOf, placeWords } from "./photos"
import { usePhotosShown, usePicking } from "./usePhotos"
import { ToggleButtonGroupContext } from "react-aria-components"
import type { DesignFrame, DesignSpread, MasterItemData } from "./spreads"
import {
  type Angles,
  type Crops,
  angleOf,
  type DesignLeft,
  type DesignOpen,
  type DesignStart,
  type DesignTool,
  isTool,
  lockToggled,
  NO_LOOKS,
  type PhotoLooks,
  type Styles,
  TOOL_KEYS,
  viewsFrom,
  withPhoto,
} from "./state"
import { NONE } from "./styles"
import { useDrag } from "./useDrag"
import { NEW_FRAME_ID, useDraw } from "./useDraw"
import { onSpread, useSelection } from "./useSelection"
import { useGuides } from "./useGuides"
import { useHistory } from "./useHistory"
import { useLock } from "./useLock"
import { useTurn } from "./useTurn"
import { useViews } from "./useViews"
import { useTyping } from "./useTyping"
import { clickedTextBox } from "./typing"
import type { Frame } from "../../book/demo/layouts"
import { paperTypeVars } from "../../book/SpreadPaper/paperTone"
import { FrameMenu } from "../FrameMenu/FrameMenu"
import type { FrameMenuCommand, FrameMenuKind } from "../FrameMenu/rows"
import { atBack, atFront, moved, stacked, stackOf, startStack, type StackMove } from "./order"
import { useMenu } from "./useMenu"
import { useCrop } from "./useCrop"
import { type CopiedFrame, restacked } from "./clipboard"
import { useClipboard } from "./useClipboard"
import { ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { usePhotoTrouble } from "../../ui/Picture/usePhotoTrouble"
import { ABOVE_TRAY, useTrayHeight } from "../../frame/Tray/TrayFrameDemo"
import type { CSSProperties } from "react"
import { BOOK } from "../../book/demo/book"
import type { EndpaperSide } from "../../cover/EndpaperSheet/EndpaperSheet"
import { DesignCoverFrame, DesignEndpaperFrame, useDesignCover } from "./DesignCover"
import { DesignWindow, useInspectorKey } from "./DesignWindow"

/** Design, live, from a scenario's start: the frame in Design on a spread, the surface in its table slot under
 *  rd-frame's camera, the Design bar over it, frames selected by a press and moved by the arrows; the four view
 *  switches (kept for the scenario under `memo`), the rulers and the guides (D2), the locked and the turned frames
 *  (D6: `Ctrl L`, the angles the scenario gives), turning from the page with its step of Undo (D23). The inspector
 *  follows the selection on every Design page as on the `inspector` page (Spec 4.7): nothing selected, the Spread
 *  panel (Master, Grid, Background); one photo or empty frame, its panel, whose X, Y, W, H and Angle run with the
 *  page and whose header says `locked`; a text frame, the Text panel; several frames, Align, Distribute, Order and
 *  Lock. The tray (D18): one line, or the photos shown (`Show photos` / `Hide photos`, kept for the
 *  scenario); `Place photo…` and `Replace photo…` pick a photo from it; a placed photo's tooltip names its place and
 *  its click shows that spread with the frame selected. The bar's tool (D7): `Frame` (`F`) draws a frame and goes
 *  back to `Select` (`V`); `Text` (`T`) makes a text frame by a click or a drag, typed in at once (D16); Enter or a
 *  double click types in a selected text frame, Esc ends it; Alt-drag carries copies. The frame menu (D14) and the
 *  clipboard (D15: Cut, Copy, Paste, Duplicate, Del, their sentence and toast) act on the selection. The tray's
 *  `Fill empty frames` fills the book's empty frames with its toast and `Undo`, off with its reason; `Shift [` and
 *  `Shift ]` step pages 7–8's layout and name it on the status line (D19). The pager runs through the book, the Cover
 *  and the endpapers, which are rd-cover's screens with no inspector; `I` hides and shows the inspector; a scenario
 *  may stand in a window of its own size (D21). */
export function DesignDemo({ start, memo, book }: { start: DesignStart; memo?: string; book?: DesignBook }) {
  // the spread on the table: a placed photo's click (D18) shows another one, with the frames of each spread kept
  // the book as the scenario opens it (D19: a layout, frames emptied); in the demo's walk the session's book
  const [first] = useState(() => opened(book ? openOn(start, book) : start))
  const [at, setAt] = useState(() => ({
    start: start.go ? goneTo(first.start, start.go, first.kept) : first.start,
    n: 0,
  }))
  const [kept, setKept] = useState<KeptFrames>(() =>
    book ? Object.fromEntries(book.spreads.map((o, i) => [i, o.spread.frames])) : first.kept,
  )
  // the turns and styles of each spread as Design left them (the walk's book gives them back on leaving)
  const [keptAngles, setKeptAngles] = useState<Readonly<Record<number, Angles>>>(() =>
    book ? Object.fromEntries(book.spreads.map((o, i) => [i, o.angles])) : {},
  )
  const [keptStyles, setKeptStyles] = useState<Readonly<Record<number, Styles>>>(() =>
    book ? Object.fromEntries(book.spreads.map((o, i) => [i, o.styles])) : {},
  )
  // the photos' crops of each spread as Design left them (demo-photo-kept: they leave with the book)
  const [keptCrops, setKeptCrops] = useState<Readonly<Record<number, Crops>>>(() =>
    book ? Object.fromEntries(book.spreads.map((o, i) => [i, o.crops ?? {}])) : {},
  )
  /** A spread left for another one: its frames, turns, styles and crops kept; the frames of the book as they now
   *  stand. */
  const keep = (left: Left): KeptFrames => {
    const next = { ...kept, [left.index]: left.frames }
    setKept(next)
    setKeptAngles((a) => ({ ...a, [left.index]: left.angles }))
    setKeptStyles((s) => ({ ...s, [left.index]: left.styles }))
    setKeptCrops((c) => ({ ...c, [left.index]: left.crops }))
    return next
  }
  /** In the walk a spread opens with its turns, styles, crops and stack as they were left. */
  const keptOn = (spread: number, frames: KeptFrames): Partial<DesignStart> =>
    book
      ? {
          angles: keptAngles[spread],
          frameStyles: keptStyles[spread],
          crops: keptCrops[spread],
          stack: frames[spread]?.map((f) => f.id),
        }
      : {}
  const spreadOf = (index: number) => book?.spreads[index]?.spread ?? bookSpread(index)
  // each spread's Spread panel (Master, Grid, Background) once changed, kept while Design shows other spreads; in
  // the walk the book's own (`OpenBook.panels`), given back to it on leaving (rd-design 4.7)
  const [panels, setPanels] = useState<Readonly<Record<number, SpreadPanelState>>>(() =>
    book ? (getSession().open?.panels ?? {}) : {},
  )
  const [changed, setChanged] = useState<Readonly<Record<number, SpreadPanelState>>>({})
  const onPanel = (index: number, panel: SpreadPanelState) => {
    setPanels((p) => ({ ...p, [index]: panel }))
    setChanged((p) => ({ ...p, [index]: panel }))
  }
  // a master's items on a spread of the walk's book whose panel picks another master (`None`, then `A`; `B`)
  const itemsOf = book
    ? (index: number, master: string) => {
        const open = getSession().open
        return open ? masterItemsOf(open, index, master) : []
      }
    : undefined
  const [shown, setShownNow] = usePhotosShown(start, memo)
  // the tray's run (40 ↔ 98) after `Show photos` or `Hide photos`; none as the scenario opens
  const [run, setRun] = useState<"rise" | "fold" | null>(null)
  const setShown = useCallback(
    (on: boolean) => {
      setShownNow(on)
      setRun(on ? "rise" : "fold")
    },
    [setShownNow],
  )
  // D21: the Cover or an endpaper instead of a spread (rd-cover's screens); the inspector shown or hidden with `I`
  const [on, setOn] = useState<CoverScreen | null>(start.on ?? null)
  const c = useDesignCover()
  const inspector = useInspectorKey(start.inspectorHidden === true)
  const last = (book?.spreads.length ?? BOOK.spreads.length) - 1
  /** A spread on the table, its frames as Design left them. */
  const toSpread = (spread: number, next: KeptFrames = kept) => {
    setOn(null)
    book?.onPage?.(spread)
    setAt((a) => ({
      start: { spread, views: start.views, frames: next[spread], ...keptOn(spread, next) },
      n: a.n + 1,
    }))
  }
  let frame
  if (on === "cover") {
    frame = (
      <DesignCoverFrame
        c={c}
        onNext={() => {
          setOn("front")
        }}
      />
    )
  } else if (on) {
    const front = on === "front"
    frame = (
      <DesignEndpaperFrame
        key={on}
        c={c}
        side={on}
        onPrevious={() => {
          if (front) setOn("cover")
          else toSpread(last)
        }}
        onNext={
          front
            ? () => {
                toSpread(0)
              }
            : undefined
        }
      />
    )
  } else {
    frame = (
      <SpreadDemo
        key={at.n}
        start={at.start}
        memo={memo}
        shown={shown}
        setShown={setShown}
        run={run}
        kept={kept}
        setKept={setKept}
        spreadOf={spreadOf}
        panelKept={panels[at.start.spread]}
        onPanel={onPanel}
        masterItemsOf={itemsOf}
        bar={book ?? SAMPLE_BOOK}
        onGo={(to, left) => {
          const next = keep(left)
          book?.onPage?.(to.spread)
          setAt((a) => ({
            start: {
              spread: to.spread,
              views: start.views,
              selected: [to.frame],
              frames: next[to.spread],
              ...keptOn(to.spread, next),
            },
            n: a.n + 1,
          }))
        }}
        onPage={(by, left) => {
          // the pager runs Cover, Front endpaper, 1–2 … the last pages, Back endpaper (rd-cover 4.5)
          const next = keep(left)
          const to = left.index + by
          if (to < 0) setOn("front")
          else if (to > last) setOn("back")
          else toSpread(to, next)
        }}
        onLeave={
          book
            ? (to, left) => {
                // the panels changed here reach the book first: each spread's master on every screen
                if (Object.keys(changed).length > 0)
                  update((s) => (s.open ? { ...s, open: withPanels(s.open, changed) } : s))
                book.onLeave(to, {
                  spread: left.index,
                  frames: { ...kept, [left.index]: left.frames },
                  angles: { ...keptAngles, [left.index]: left.angles },
                  styles: { ...keptStyles, [left.index]: left.styles },
                  crops: { ...keptCrops, [left.index]: left.crops },
                })
              }
            : undefined
        }
      />
    )
  }
  return (
    <DesignWindow inspector={inspector} window={start.window}>
      {frame}
    </DesignWindow>
  )
}

/** The Cover or an endpaper shown in Design. */
type CoverScreen = "cover" | EndpaperSide

/** A scenario's start after a click on a tray photo (PD05): its place on the table, the frame selected. */
function goneTo(start: DesignStart, id: string, kept: KeptFrames): DesignStart {
  const to = placeOf(id, kept)
  return to ? { spread: to.spread, views: start.views, selected: [to.frame], photos: start.photos } : start
}

/** The book Design opens in the demo's walk (Designer spec rd-demo 4.5, X8): the session's title, size and pages,
 *  each spread as `designSpreadOf` makes it; the bar's Back (`book`) and `Arrange` (`arrange`) leave Design and give
 *  back every spread it holds. The pager tells the spread it shows. */
export interface DesignBook {
  title: string
  size: string
  pages: number
  spreads: readonly DesignOpen[]
  onLeave: (to: "book" | "arrange", left: DesignLeft) => void
  onPage?: (spread: number) => void
}

/** A scenario's start on the walk's book: the spread with its frames, turns, styles and stack as the book has them. */
function openOn(start: DesignStart, book: DesignBook): DesignStart {
  const o = book.spreads[start.spread]
  if (!o) return start
  return {
    ...start,
    frames: o.spread.frames,
    angles: o.angles,
    frameStyles: o.styles,
    ...(o.crops ? { crops: o.crops } : {}),
    stack: o.spread.frames.map((f) => f.id),
  }
}

/** A spread as it is left: its index, frames in the stack's order, turns, styles and photos' crops. */
interface Left {
  index: number
  frames: readonly DesignFrame[]
  angles: Angles
  styles: Styles
  crops: Crops
}

interface SpreadDemoProps {
  start: DesignStart
  memo?: string
  shown: boolean
  setShown: (on: boolean) => void
  run: "rise" | "fold" | null
  /** The frames of the other spreads Design has shown, as they were left. */
  kept: KeptFrames
  /** `Fill empty frames` (D19) changes the other spreads' frames too. */
  setKept: Dispatch<SetStateAction<KeptFrames>>
  /** A spread of the book by its index, as Design draws it. */
  spreadOf: (index: number) => DesignSpread
  /** The spread's Spread panel as Design last left it (none: as the scenario starts it). */
  panelKept?: SpreadPanelState
  /** The Spread panel changed (Master, Grid, Background): Design keeps it for the spread. */
  onPanel: (index: number, panel: SpreadPanelState) => void
  /** A master's items on a spread whose panel picks another master than it opened with (the walk's book). */
  masterItemsOf?: (index: number, master: string) => readonly MasterItemData[]
  /** What the top bar reads: the book's title, size and pages. */
  bar: { title: string; size: string; pages: number }
  /** A placed photo's click on another spread: its place, and this spread as it is left. */
  onGo: (to: PhotoPlace, left: Left) => void
  /** The pager's arrows (D21): the spread before or after, past the ends the endpapers. */
  onPage: (by: 1 | -1, left: Left) => void
  /** The bar's Back and `Arrange` in the demo's walk; without it they do what they do on the kit's pages. */
  onLeave?: (to: "book" | "arrange", left: Left) => void
}

/** The status line over a ruler with no button down (demo-behaviour 3.4); its own id, so it comes in afresh. */
const RULER_HINT: TableStatus = { text: "Drag from a ruler to make a guide", id: -1 }

/** Design on one spread (see `DesignDemo`). */
function SpreadDemo({
  start,
  memo,
  shown,
  setShown,
  run,
  kept,
  setKept,
  spreadOf,
  panelKept,
  onPanel,
  masterItemsOf,
  bar,
  onGo,
  onPage,
  onLeave,
}: SpreadDemoProps) {
  const [views, setViews] = useViews(start, memo)
  const [tool, setTool] = useState<DesignTool>(start.tool ?? "select")
  const base = start.arranged === true ? startSpread(start) : spreadOf(start.spread)
  // under rd-masters' items (`MasterItemContext`, the masters pages) the slot with none of these frames selected is
  // theirs: their Spread panel with `Changed on this spread`, or an overridden item's panel (rd-masters Spec 4.5)
  const mastersOwnSlot = useContext(MasterItemContext) !== null
  // nothing selected, the inspector shows the Spread panel (D12, Spec 4.7); once its master or grid is set (or the
  // scenario starts it), the spread is drawn with them: `None` takes the master's items away
  // the panel's part of the start (GS03: a spread with no master) rides on the scenario's `InspectorStart`
  const panelAt = (start as InspectorStart).panel
  // a panel Design kept for the spread opens again as it was left, on the master the book now gives it (Masters may
  // have changed it since)
  const [panel, setPanelNow] = useState<SpreadPanelState>(() =>
    panelKept ? withMaster(panelKept, base.master) : panelStart(base, panelAt),
  )
  const [panelSet, setPanelSet] = useState(panelAt !== undefined || panelKept !== undefined)
  const setPanel = (f: (p: SpreadPanelState) => SpreadPanelState) => {
    const next = f(panel)
    setPanelNow(next)
    setPanelSet(true)
    onPanel(base.index, next)
  }
  const spread: DesignSpread = panelSet
    ? {
        ...base,
        master: panel.master === null ? null : masterItemsOf ? panel.master : base.master,
        items:
          panel.master === null
            ? []
            : panel.master !== base.master && masterItemsOf
              ? masterItemsOf(base.index, panel.master)
              : base.items,
        grid: gridShown(panel),
      }
    : base
  // the chosen background is the paper's colour (`--page`, which `.pk-spread` paints); White leaves the kit's paper
  const paperColour = panel.background > 0 ? BACKGROUNDS[panel.background]?.color : undefined
  // its type follows the cover's tone rule: light on a dark paper, ink on a light one (`paperTone.ts`)
  const paperStyle = {
    display: "contents",
    ...(paperColour ? { "--page": paperColour } : {}),
    ...paperTypeVars(paperColour),
  } as CSSProperties
  const book = { ...SAMPLE_BOOK, ...bar }
  // each frame's style (the inspector's Frame section), kept while the frame is not selected
  const [styles, setStyles] = useState<Styles>(() => ({ ...start.frameStyles }))
  const history = useHistory(book.title)
  const sel = useSelection(start, spread, history.push)
  const view = viewsFrom(views)
  // a guide pulled out of a ruler with Guides off turns them on at the first move (demo-behaviour 3.4)
  const guides = useGuides(start, spread, history.push, () => {
    setViews((s) => (s.has("guides") ? s : new Set(s).add("guides")))
  })
  // the pointer over a ruler with no button down: the status line says what a ruler is for (last in its chain)
  const [overRuler, setOverRuler] = useState(false)
  if (overRuler && !view.has("rulers")) setOverRuler(false)
  const lock = useLock(start, sel.selected, sel.setFrames, sel.frames, history.push)
  /** An id for a frame Design makes (`frame-N`, `text-N`): N past the highest of the spread's frames, so a drawn
   *  frame never takes the id of the walk's frames (`frame-1` …, `demo/book.ts` `frameIds`) and joins them as the
   *  next slot (rd-demo-1 4.7); it holds after a remount and an Undo, as it reads the frames shown. */
  const freeId = (kind: "frame" | "text") => {
    const ns = sel.frames.map((f) => (f.id.startsWith(`${kind}-`) ? Number(f.id.slice(kind.length + 1)) : 0))
    const n = Math.max(0, ...ns.filter(Number.isInteger)) + 1
    return `${kind}-${String(n)}`
  }
  /** New frames join the spread on top, selected, as one step of Undo (`name`); its undo takes them away and lets
   *  go of the selection. */
  const add = (name: string, added: readonly DesignFrame[]) => {
    const ids = added.map((f) => f.id)
    const put = () => {
      sel.setFrames((fs) => [...fs.filter((f) => !ids.includes(f.id)), ...added])
    }
    const take = () => {
      sel.setFrames((fs) => fs.filter((f) => !ids.includes(f.id)))
      sel.press(null, false)
    }
    put()
    ids.forEach((id, i) => {
      sel.press(id, i > 0)
    })
    history.push(name, { undo: take, redo: put })
  }
  const drag = useDrag({
    start,
    spread,
    views: view,
    frames: sel.frames,
    setFrames: sel.setFrames,
    selected: sel.selected,
    guides: guides.guides,
    locked: lock.locked,
    onLocked: lock.stopped,
    onSelect: sel.setSelected,
    push: history.push,
    onCopied: (copies) => {
      // a copy keeps its frame's turn (the hook of the turn comes after this one: it reads the handle set held here)
      turn.setAngles((a) => {
        const next = { ...a }
        for (const c of copies) {
          const deg = a[c.from]
          if (deg !== undefined) next[c.copy.id] = deg
        }
        return next
      })
      add(
        "Copy frame",
        copies.map((c) => c.copy),
      )
    },
  })
  const draw = useDraw({
    start,
    spread,
    views: view,
    frames: sel.frames,
    guides: guides.guides,
    onDrawn: (box) => {
      if (tool === "text") addText(box)
      else add("New frame", [{ id: freeId("frame"), kind: "empty", ...box }])
      setTool("select")
    },
    onClick: (at) => {
      if (tool !== "text") return
      addText(clickedTextBox(at))
      setTool("select")
    },
  })
  const typing = useTyping({
    start,
    frames: sel.frames,
    setFrames: sel.setFrames,
    selected: sel.selected,
    locked: lock.locked,
    held: drag.held !== null,
  })
  /** A text frame the Text tool makes (D16): Body, selected, the caret in it. */
  const addText = (box: Frame) => {
    const id = freeId("text")
    add("New text frame", [{ id, kind: "text", textStyle: "body", lines: [], ...box }])
    typing.setTyping({ id, caret: 0 })
  }

  // V, F, T pick the tool when the spread has the keys (the bar's tooltips)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || !onSpread(e.target)) return
      const t = TOOL_KEYS[e.key.toLowerCase()]
      if (t) setTool(t)
    }
    window.addEventListener("keydown", key)
    return () => {
      window.removeEventListener("keydown", key)
    }
  }, [])
  const turn = useTurn({
    start,
    frames: sel.frames,
    selected: sel.selected,
    locked: lock.locked,
    held: drag.held,
    onClick: sel.press,
    push: history.push,
  })
  // the spread's stack (D14): the frame menu's order rows and the photo inspector's Order buttons move it
  const [stackHeld, setStack] = useState(() => start.stack ?? startStack(spread, sel.frames))
  const stack = stackOf(stackHeld, sel.frames)
  /** This spread as it is left; in the walk its frames in the stack's order (the paper's layers). */
  const left = (): Left => ({
    index: spread.index,
    frames: onLeave ? stacked(sel.frames, stack) : sel.frames,
    angles: turn.angles,
    styles,
    crops: crop.crops,
  })
  const order = (ids: readonly string[], move: StackMove) => {
    setStack((s) => moved(stackOf(s, sel.frames), ids, move))
  }
  const menu = useMenu(start, sel.selected, sel.setSelected)
  const crop = useCrop({ start, frames: sel.frames, selected: sel.selected })
  // the Photo and Caption sections' Fill / Fit and captions, on the page (rd-design 4.7)
  const [looks, setLooks] = useState<PhotoLooks>(() => (start.fits ? { ...NO_LOOKS, fits: start.fits } : NO_LOOKS))
  /** Copies (Paste, Duplicate: D15) join the spread with their turn, selected, as one step. */
  const addCopies = (name: string, copies: readonly CopiedFrame[]) => {
    turn.setAngles((a) => {
      const next = { ...a }
      for (const c of copies) if (c.angle !== 0) next[c.frame.id] = c.angle
      return next
    })
    add(
      name,
      copies.map((c) => c.frame),
    )
  }
  /** Frames taken away (Cut, Del: D15) as one step; its undo puts them back in their places in the list and the
   *  stack, selected. */
  const remove = (name: string, ids: readonly string[]) => {
    const before = sel.frames
    const gone = before.filter((f) => ids.includes(f.id))
    const stackBefore = stack
    const take = () => {
      sel.setFrames((fs) => fs.filter((f) => !ids.includes(f.id)))
      sel.press(null, false)
    }
    const put = () => {
      sel.setFrames((fs) => {
        const next = fs.filter((f) => !ids.includes(f.id))
        for (const f of gone) next.splice(Math.min(before.indexOf(f), next.length), 0, f)
        return next
      })
      setStack((s) => restacked(s, stackBefore, ids))
      sel.setSelected(ids)
    }
    take()
    return history.push(name, { undo: put, redo: take })
  }
  const clip = useClipboard({
    start,
    spread: spread.index,
    frames: sel.frames,
    selected: sel.selected,
    locked: lock.locked,
    angles: turn.angles,
    typing: typing.typing !== null,
    add: addCopies,
    remove,
    takeBack: history.takeBack,
  })
  usePhotoTrouble(clip.queue)
  const toastAt = { "--pk-toast-bottom": `${String(useTrayHeight("design") + ABOVE_TRAY.spread)}px` } as CSSProperties
  const rulers = view.has("rulers")
  const one = sel.selected.length === 1 ? sel.frames.find((f) => f.id === sel.selected[0]) : undefined
  const several = sel.selected.length > 1 ? sel.frames.filter((f) => sel.selected.includes(f.id)) : []
  // the Frame section of the one selected frame, a photo, an empty or a text frame (M213), as the state holds it
  const oneSection = (id: string): Omit<OneFrameProps, "frame"> => ({
    stack,
    onOrder: (move) => {
      order([id], move)
    },
    angle: angleOf(turn.angles, id),
    onAngle: (v) => {
      turn.setAngles((a) => ({ ...a, [id]: v }))
    },
    onMm: (k, v) => {
      sel.setFrames((fs) => fs.map((f) => (f.id === id ? withMm(f, k, v) : f)))
    },
    style: styles[id] ?? NONE,
    onStyle: (next) => {
      setStyles((s) => ({ ...s, [id]: next }))
    },
    locked: lock.locked.has(id),
    onLocked: (on) => {
      lock.setLocked((l) => {
        const next = new Set(l)
        if (on) next.add(id)
        else next.delete(id)
        return next
      })
    },
  })
  const allLocked = sel.selected.length > 0 && sel.selected.every((id) => lock.locked.has(id))
  const menuKind: FrameMenuKind | null = several.length > 1
    ? "several"
    : one
      ? one.kind === "photo" && allLocked
        ? "locked"
        : one.kind
      : null
  const act = (c: FrameMenuCommand) => {
    if (c === "front" || c === "forward" || c === "backward" || c === "back") order(sel.selected, c)
    else if (c === "lock") lock.setLocked((l) => lockToggled(l, sel.selected))
    else if (c === "edit" && one && typing.edit(one.id)) sel.setSelected([one.id])
    else if (c === "cut" || c === "copy" || c === "paste" || c === "duplicate" || c === "delete") clip.run(c)
    else if (c === "place" || c === "replace") pick.begin()
    // the photo's own rows (rd-design 4.4 "every row acts"): as the Photo section's `Remove from frame` and `Fit`
    else if (c === "remove" && one) removePhoto(one)
    else if (c === "fit" && one) setLooks((l) => ({ ...l, fits: { ...l.fits, [one.id]: "fit" } }))
    else if (c === "crop" && one) startCrop(one.id)
  }
  /** `Remove photo`, `Remove from frame`: the frame left empty on the page, as one step of Undo. */
  const removePhoto = (frame: DesignFrame) => {
    const { id, photo } = frame
    const take = () => {
      sel.setFrames((fs) => withPhoto(fs, id, undefined))
    }
    take()
    history.push("Remove from frame", {
      undo: () => {
        sel.setFrames((fs) => withPhoto(fs, id, photo))
      },
      redo: take,
    })
  }
  /** `Crop`: the frame in crop as its double click starts it (`useCrop`, which keeps the crop's own state). */
  const startCrop = (id: string) => {
    document
      .querySelector(`.pk-design-table .pk-design-over [data-frame="${CSS.escape(id)}"]`)
      ?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }))
  }
  const pick = usePicking({
    start,
    frames: sel.frames,
    setFrames: sel.setFrames,
    one,
    shown,
    setShown,
    push: history.push,
  })
  // the tray (D18): the book's photos with this spread's frames as they stand
  const bookFrames: KeptFrames = { ...kept, [spread.index]: sel.frames }
  const photos = designTray(bookFrames)
  const filling = useFill({
    start,
    spread: spread.index,
    setFrames: sel.setFrames,
    book: bookFrames,
    setKept,
    tray: photos,
    queue: clip.queue,
    push: history.push,
    takeBack: history.takeBack,
  })
  const lay = useLayoutKeys({
    start,
    spread: spread.index,
    frames: sel.frames,
    setFrames: sel.setFrames,
    setSelected: sel.setSelected,
    push: history.push,
    typing: typing.typing !== null,
  })
  const goTo = (id: string) => {
    const to = placeOf(id, bookFrames)
    if (!to) return
    if (to.spread === spread.index) sel.setSelected([to.frame])
    else onGo(to, left())
  }
  const tray = (
    <>
      {shown ? (
        <Tray
          photos={photos}
          folder={book.folder}
          onHide={() => {
            setShown(false)
          }}
          tipOf={(id) => {
            const to = placeOf(id, bookFrames)
            return to ? placeWords(to) : null
          }}
          tipped={start.tipped}
          onGo={goTo}
          onChoose={pick.picking ? pick.choose : undefined}
          fill={{ off: filling.off, onFill: filling.run, tipped: start.fillTip }}
        />
      ) : (
        <TrayLine
          photos={photos}
          onShow={() => {
            setShown(true)
          }}
        />
      )}
      {run ? <span className="pk-tray-run" data-run={run} aria-hidden /> : null}
    </>
  )
  return (
    <EditorFrame
      mode="design"
      view="spread"
      bar={
        <BarStartContext.Provider
          value={{ saving: history.bar.version ? "unsaved" : "saved", history: history.bar.history }}
        >
          <TopBar
            key={history.bar.version}
            view="spread"
            mode="design"
            title={book.title}
            size={book.size}
            pages={book.pages}
            onBack={
              onLeave
                ? () => {
                    onLeave("book", left())
                  }
                : undefined
            }
            onMode={
              onLeave
                ? (m) => {
                    if (m === "arrange") onLeave("arrange", left())
                  }
                : undefined
            }
          />
        </BarStartContext.Provider>
      }
      table={
        <DesignTable
          pages={spread.pages}
          onPress={typing.typing ? typing.press : sel.press}
          onGrab={typing.typing ? sizeOnly(drag.grab) : drag.grab}
          typing={typing.typing?.id ?? null}
          onText={typing.click}
          onGuide={guides.grab}
          hand={guides.hand}
          turn={tool === "select" && !typing.typing ? turn : undefined}
          tool={tool}
          onDraw={draw.press}
          onEdit={(id) => {
            if (typing.edit(id)) sel.setSelected([id])
          }}
          onMenu={typing.typing ? undefined : menu.openOn}
        >
          <Table
            insets={rulers ? RULER_INSETS : DESIGN_INSETS}
            statusTop={rulers ? 34 : 12}
            status={
              pick.status ??
              crop.status ??
              draw.status ??
              turn.status ??
              lay.status ??
              clip.status ??
              lock.status ??
              guides.status ??
              (overRuler ? RULER_HINT : null)
            }
            bars={
              <>
                {rulers ? (
                  <div
                    style={{ display: "contents" }}
                    onPointerMove={(e) => {
                      setOverRuler(e.buttons === 0 && e.target instanceof Element && !!e.target.closest("[data-ruler]"))
                    }}
                    onPointerLeave={() => {
                      setOverRuler(false)
                    }}
                    onPointerDown={() => {
                      setOverRuler(false)
                    }}
                  >
                    <Rulers spreadW={DESIGN_SIZE.w} />
                  </div>
                ) : null}
                {/* the bar's Tools group follows the tool here (the bar keeps no tool of its own); its view switches
                    keep their own keys, which win over these */}
                <ToggleButtonGroupContext.Provider
                  value={{
                    selectedKeys: [tool],
                    onSelectionChange: (keys) => {
                      const [k] = keys
                      if (keys.size === 1 && isTool(k)) setTool(k)
                    },
                  }}
                >
                  <SpreadBar
                    mode="design"
                    pager={pagerLabel(spread.pages, book.pages)}
                    onPrevious={() => {
                      onPage(-1, left())
                    }}
                    onNext={() => {
                      onPage(1, left())
                    }}
                    zoom={<ZoomItem />}
                    views={views}
                    onViews={setViews}
                  />
                </ToggleButtonGroupContext.Provider>
              </>
            }
          >
            {start.zoom ? <StartCamera to={start.zoom} /> : null}
            <div style={paperStyle}>
            <DesignSurface
              spread={spread}
              view={view}
              frames={stacked(sel.frames, stack)}
              selected={sel.selected}
              hover={
                tool !== "select" ||
                drag.dragging ||
                guides.hand ||
                turn.place ||
                turn.turning ||
                typing.picking
                  ? null
                  : sel.hover
              }
              onHover={sel.setHover}
              snap={draw.drawn ? { lines: draw.drawn.lines, gaps: null } : drag.snap}
              handles={drag.held}
              guides={guides.guides}
              locked={lock.locked}
              angles={turn.angles}
              pointers={turn.pointers}
              drawn={draw.drawn ? { box: draw.drawn.box, id: NEW_FRAME_ID } : null}
              carried={drag.carried}
              marquee={drag.marquee}
              typing={typing.typing}
              crop={crop}
              looks={looks}
              styles={styles}
              moving={lay.moving}
            />
            </div>
            {menu.at && menuKind ? (
              <FrameMenu
                kind={menuKind}
                at={menu.at}
                count={sel.selected.length}
                locked={allLocked}
                copied={clip.copied}
                atBack={atBack(stack, sel.selected)}
                atFront={atFront(stack, sel.selected)}
                onAction={act}
                onClose={menu.close}
              />
            ) : null}
            {/* the window's toasts (a landmark in its own layer, as Arrange's) */}
            <ToastRegion queue={clip.queue} style={toastAt} />
          </Table>
        </DesignTable>
      }
      tray={tray}
      inspector={
        one?.kind === "photo" || one?.kind === "empty" ? (
          <FramePanel
            onPlace={pick.begin}
            spread={spread}
            frame={one}
            {...oneSection(one.id)}
            crop={crop}
            looks={looks}
            setLooks={setLooks}
            onRemove={() => {
              removePhoto(one)
            }}
          />
        ) : one?.kind === "text" ? (
          <TextPanel spread={spread} sel={sel} typing={typing} start={start} frameSection={oneSection(one.id)} />
        ) : several.length > 1 ? (
          <SeveralPanel
            frames={several}
            locked={lock.locked}
            layers={layersWord(stack, sel.selected)}
            atBack={atBack(stack, sel.selected)}
            atFront={atFront(stack, sel.selected)}
            onAlign={(move) => {
              sel.setFrames((fs) => aligned(fs, sel.selected, lock.locked, move))
            }}
            onDistribute={(across) => {
              sel.setFrames((fs) => distributed(fs, sel.selected, lock.locked, across))
            }}
            onOrder={(move) => {
              order(sel.selected, move)
            }}
            onLocked={(on) => {
              lock.setLocked((l) => {
                const next = new Set(l)
                for (const id of sel.selected) {
                  if (on) next.add(id)
                  else next.delete(id)
                }
                return next
              })
            }}
          />
        ) : sel.selected.length === 0 && !mastersOwnSlot ? (
          <SpreadPanel spread={{ ...spread, frames: sel.frames }} panel={panel} setPanel={setPanel} />
        ) : null
      }
    />
  )
}
