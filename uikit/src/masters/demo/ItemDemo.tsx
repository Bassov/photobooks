import { type ComponentType, type CSSProperties, type PointerEvent as Press, type ReactNode, useCallback, useEffect } from "react"
import { useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import type { Frame } from "../../book/demo/layouts"
import { FOCUS } from "../../book/demo/book"
import type { BookStart } from "../../book/demo/BookDemo"
import { DesignDemo } from "../../design/demo/DesignDemo"
import { DRAG_START_PX } from "../../design/demo/drag"
import { guideAt, guideWords } from "../../design/demo/guides"
import {
  type DesignFrame,
  GRID_A,
  gridOf,
  type MasterItemData,
  SPREAD_MM,
  spreadAt,
} from "../../design/demo/spreads"
import { fromPhotos } from "../../design/demo/inspector"
import { panelStart } from "../../design/demo/spreadPanel"
import { DEFAULT_VIEWS, type DesignStart } from "../../design/demo/state"
import { linesOf, textOf } from "../../design/demo/typing"
import { GuideLine } from "../../design/GuideLine/GuideLine"
import { type MasterItemLive, MasterItemContext } from "../../design/MasterItem/live"
import { MasterItem } from "../../design/MasterItem/MasterItem"
import { ABOVE_TRAY, useTrayHeight } from "../../frame/Tray/TrayFrameDemo"
import { StatusLine } from "../../ui/StatusLine/StatusLine"
import { ToastQueue, ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { usePhotoTrouble } from "../../ui/Picture/usePhotoTrouble"
import { FrameMenu } from "../../design/FrameMenu/FrameMenu"
import type { FrameMenuCommand } from "../../design/FrameMenu/rows"
import { ItemMenu, type ItemMenuCommand } from "../ItemMenu/ItemMenu"
import { ChangedPanel, type ChangedText } from "./ChangedPanel"
import {
  changesOf,
  followSentence,
  guideHiddenSentence,
  hiddenSentence,
  MASTER_GUIDE,
  hide,
  idsOf,
  masterItemOf,
  override,
  reset,
  rowsOf,
  type SpreadChanges,
  type TextOfMaster,
  thingOf,
  type ThingKind,
} from "./changes"
import { MasterText } from "./MasterText"
import { useMasterToast } from "./masterToast"
import { openFromSpread, type SpreadHostProps } from "./OpenFromSpread"
import { sceneMasterOf as masterOf } from "./heads"
import { textsOf } from "./masters"
import { itemsOfMaster } from "./spreadItems"
import { panelOnMaster, SpreadPanel } from "./SpreadPanel"
import { keptSentence } from "./TagDemo"

/* A master's items on pages 7–8 in Design (rd-masters M12, M13; Spec 4.5, hand-off 4.5, Studio `06`, `06d`, `06e`,
   `49`): rd-design's whole Design demo as it is, its master items made live through `MasterItemContext`. The line
   under the pointer, a click's sentence, the item's menu at the pointer, Override (the menu or Ctrl Shift click)
   and Hide with the toast's `Undo`. Overridden, the item is the spread's own and selected (M13): its 2 px line and
   handles, its tag spelled out, its panel in the inspector's slot (which rd-design's demo leaves empty while none
   of its frames is selected) and its menu (`Edit text`, `Reset to master`, `Hide on this spread`); Del hides it,
   Enter and a double click type in its panel's field, Esc or a press elsewhere on the table lets it go.
   The list (M14; Spec 4.5, hand-off 4.5 "The list", `06`, `49`): in its scenarios, with nothing selected, the
   inspector holds the Spread panel and its `Changed on this spread` (`changeWord.ts`); a row under the pointer or
   with focus shows its item's 1 px line, its button puts that item back saying nothing, `Reset to master` puts all
   back with the toast's `Undo`, the select takes another master as the tag's menu does (TG06). Kit only: the
   product keeps its own. */

/** How long a click's sentence stands (hand-off 4.5). */
export const SAID_MS = 2500

/** The camera's Ctrl + wheel gain per pixel (rd-frame `useCamera`, the product's numbers). */
const WHEEL_GAIN = Math.log(1.1) / 100

export interface ItemDemoStart {
  /** The item drawn under the pointer as the scenario opens (MI02). */
  under?: string
  /** The item clicked as the scenario opens: its sentence stands (MI03). */
  said?: string
  /** The item whose menu is open as the scenario opens, at its middle (MI04, MI06). */
  menu?: string
  /** The item hidden as the scenario opens, its toast standing (MI08). */
  hide?: string
  /** The item overridden as the scenario opens, selected, its sentence standing (MI05, MI06). */
  own?: string
  /** With `own`: let go again, the changed item at rest (MI07). */
  rest?: boolean
  /** The zoom the scenario opens at (the bar's per cent), the `own` item's left top at `at` (window px): `06e`. */
  zoom?: { percent: number; at: { x: number; y: number } }
  /** The list's scenarios (M14, MI09–MI12): the spread's changes as the sample has them (`06`: the left head moved,
   *  the right page number hidden), and the Spread panel in the inspector while nothing is selected. */
  changes?: SpreadChanges
  /** With `changes`: the row drawn under the pointer as the scenario opens (MI09). */
  row?: string
  /** With `changes`: this item's row reset as the scenario opens (MI10). */
  reset?: string
  /** With `changes`: `Reset to master` under the list pressed as the scenario opens, its toast standing (MI11). */
  resetAll?: boolean
  /** With `changes`: the inspector's select set to this master as the scenario opens, its toast standing (MI12). */
  master?: string | null
  /** The master's guide drawn on the spread (M15, MI13; `MASTER_GUIDE`). `menu`: its menu open as the scenario
   *  opens; `at`: with `changes` naming it `changed`, the spread's own guide stands there (mm from the spread's top). */
  guide?: { menu?: boolean; at?: number }
  /** With `changes`: the spread's master open as the scenario opens, as from the Spread panel's `Edit master`
   *  (MI17, M236): `Done` and Esc come back to this spread, `Whole book` goes to the whole book. */
  opened?: string
  /** The spread's frames as the scenario opens (R2, a scenario's named edit: `heads.ts` `FRAMES_05_AS_06`); else
   *  the book's own. */
  frames?: readonly DesignFrame[]
}

const SPREAD = spreadAt(FOCUS)
/** Where the scenarios' left running head stands on pages 7–8 (R2, the scenario's edit; Studio `06`): moved to the
 *  left page's column 3 of the spread's grid (inside 21). */
const HEAD_X = gridOf({ ...GRID_A, margins: { ...GRID_A.margins, inside: 21 } }).colX(0, 2)
/** The master's items of pages 7–8 in its order: the spread's own (its page numbers), and the running heads the
 *  scenarios type on master A (`heads.ts`, the left one moved to column 3), drawn here. */
const ITEMS: readonly MasterItemData[] = ["head-l", "head-r", "number-l", "number-r"].flatMap((id) => {
  const item = SPREAD.items.find((i) => i.id === id) ?? masterItemOf(id, SPREAD.pages)
  if (!item) return []
  return [item.id === "head-l" ? { ...item, x: HEAD_X } : item]
})
const EXTRA = ITEMS.filter((i) => !SPREAD.items.includes(i))
/** The same items as their master gives them (the left head at the master's place, not the sample's column 3). */
const FROM_MASTER: readonly MasterItemData[] = ITEMS.map((i) => masterItemOf(i.id, SPREAD.pages) ?? i)
const DESIGN: DesignStart = { spread: FOCUS, views: DEFAULT_VIEWS }
const itemOf = (id: string | null | undefined) => ITEMS.find((i) => i.id === id)
/** An item on the page: drawn by the item layer, or as a text once the spread made it its own (M249). */
const itemEl = (id: string) =>
  document.querySelector(`.pk-master-item[data-item="${id}"], .pk-master-text[data-item="${id}"]`)

/** The record without `id`'s entry (the same record when it has none). */
function without<T>(r: Readonly<Record<string, T>>, id: string): Readonly<Record<string, T>> {
  if (!(id in r)) return r
  const { [id]: _gone, ...rest } = r
  return rest
}

/** A master's text's panel words (M247): the page it stands on, its words, type and alignment. */
const ownOf = (f: DesignFrame): ChangedText => ({
  side: f.x >= 0.5 ? "r" : "l",
  text: textOf(f.lines),
  style: f.textStyle ?? "title",
  align: f.align ?? "left",
  from: f.from,
})

/** The spread's photo frames, as a text frame's `From photo` names them (rd-design 4.6): a kept frame's (M252). */
const PHOTOS = fromPhotos(SPREAD.pages, SPREAD.frames)

/** How many frames were kept this kit session: each kept frame's id is its own (M251). */
let keptCount = 0
/** A kept frame's id: the spread's own frame stands for no master's item, so it never takes the item's id (M251). */
const keptIdOf = (id: string) => `${id}-kept-${String(++keptCount)}`

/** The kinds of thing whose Override sentence was said this kit session: it is said once a kind (Spec 4.5). */
const told = new Set<ThingKind | "guide">()

/** What a master's text is to the list and the sentences (M245): a running head or a page number drawn as a text is
 *  still one (M249); anything else is `Text` (Designer decision). */
const textKind = (f: DesignFrame): TextOfMaster["kind"] => ITEMS.find((i) => i.id === f.id)?.kind ?? "text"

/** A master's item as a text of the spread's own (M249: moved, sized and typed in as B's title is, M247), standing
 *  where it is drawn now (`at`, its box on the page): its words as its master typed them (`of`, the master's texts:
 *  a running head's live part `Title` stays one, M222; a page number, which the master has no text for, its page's
 *  words), the running head's type (a page number's: `body`, drawn in the number's type) and the side it is set from. */
const textOfItem = (item: MasterItemData, at: Frame, of: readonly DesignFrame[]): DesignFrame => ({
  id: item.id,
  kind: "text",
  textStyle: item.kind === "number" ? "body" : "caption",
  align: item.side === "r" ? "right" : "left",
  lines: of.find((f) => f.id === item.id)?.lines ?? [item.text],
  ...at,
})

/** The master's guide (M15). */
const GUIDE = MASTER_GUIDE.id

/** A press or a right click the Select tool answers (as a master's item does). */
const selecting = (el: Element) => !el.closest(".pk-design-table[data-tool], .pk-table-view[data-hand]")

/** What the status line says of the spread's own guide in hand (rd-frame's sentence, as rd-design's guides). */
const guideSentence = (at: number) => {
  const w = guideWords({ axis: MASTER_GUIDE.axis, at })
  return (
    <>
      {w.lead}
      <b>{w.mm}</b>
      {w.tail}
    </>
  )
}

const clickSentence = (master: string) => (
  <>
    Right-click to change this on the spread. It comes from <b>master {master}</b>
  </>
)
const ownSentence = (item: { kind: ThingKind }, master: string) => (
  <>
    This {thingOf(item).toLowerCase()} is the spread’s own now. <b>Master {master}</b> no longer changes it
  </>
)

/** A key the page answers is left to what has focus when that is a field or a control. */
const typedIn = (target: EventTarget | null) =>
  target instanceof Element &&
  target.closest("input, textarea, select, [contenteditable=''], [contenteditable='true'], button, [role='menu']") !==
    null

/** The Esc this demo sends itself; its own key handler lets it pass. */
const sent = new WeakSet<Event>()

/** One selection on the spread: a changed item selected lets go of rd-design's frames, by the Esc that does it
 *  there (rd-design 4.1; the demo keeps its selection to itself). */
function letGoOfFrames() {
  const table = document.querySelector(".pk-design-table")
  if (!table || !document.querySelector("[data-frame][data-selected]")) return
  const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })
  sent.add(esc)
  table.dispatchEvent(esc)
}

/** The item's box as fractions of the spread (its panel's X, Y, W, H). */
function boxOf(id: string): Frame | null {
  const el = itemEl(id)
  const paper = el?.closest(".pk-design-paper")
  if (!el || !paper) return null
  const r = el.getBoundingClientRect()
  const p = paper.getBoundingClientRect()
  return { x: (r.left - p.left) / p.width, y: (r.top - p.top) / p.height, w: r.width / p.width, h: r.height / p.height }
}

/** Zooms the table to `percent` with the item's left top at `at`: one Ctrl + wheel step at the point that stays
 *  (the camera zooms at the pointer: `p + (h − p)·k = at` for the item's left top `h`). */
function zoomTo(id: string, percent: number, at: { x: number; y: number }) {
  const view = document.querySelector(".pk-table-view")
  const stage = document.querySelector<HTMLElement>(".pk-design-stage")
  const r = itemEl(id)?.getBoundingClientRect()
  const zoom = parseFloat(stage?.style.getPropertyValue("--pk-zoom") ?? "")
  if (!view || !r || !(zoom > 0)) return
  const k = percent / 100 / zoom
  if (Math.abs(k - 1) < 1e-6) return
  // a mouse event's client point is whole pixels: rounded, the left top lands within |1 − k| / 2 px of `at`
  const px = Math.round((at.x - k * r.left) / (1 - k))
  const py = Math.round((at.y - k * r.top) / (1 - k))
  view.dispatchEvent(
    new WheelEvent("wheel", { ctrlKey: true, deltaY: -Math.log(k) / WHEEL_GAIN, clientX: px, clientY: py, cancelable: true }),
  )
}

/** A scenario's demo: the Design demo of pages 7–8 with its master's items live. */
export function itemDemo(start: ItemDemoStart = {}): ComponentType<{
  start: BookStart
}> {
  const { under, said: saidAt, menu: menuAt, hide: hideAt, own: ownAt, rest, zoom } = start
  const { changes: sample, row: rowAt, reset: resetAt, resetAll: resetAllAt, master: masterAt, guide, opened } = start
  const design: DesignStart = start.frames ? { ...DESIGN, frames: start.frames } : DESIGN
  return openFromSpread(function ItemDemo({ masters, onMaster, onEdit }: SpreadHostProps) {
    // the spread's master; `null` for None (the list's select, MI12)
    const [letter, setLetter] = useState<string | null>(SPREAD.master ?? "A")
    const master = letter ?? "A"
    // the book takes the spread's pick too, so a master opened from here counts its spreads (M238)
    useEffect(() => {
      onMaster(letter)
    }, [letter, onMaster])
    const [changes, setChanges] = useState<SpreadChanges>(() => {
      const c = sample ?? changesOf(SPREAD.items)
      const r = resetAt ? reset(c, resetAt) : c
      return ownAt ? override(r, ownAt) : r
    })
    // the changed items kept as the spread's own frames when it took another master (Spec 4.2, MI12): the ids of
    // those frames, each its own (M251: a kept frame stands for no master's item; the master's guide kept is its id)
    const [kept, setKept] = useState<ReadonlySet<string>>(() => new Set())
    // the master's guide kept as the spread's own (M255): under an id of its own, where it stood (a fraction of the
    // spread's height); it stands for no master's guide, so the master the spread takes draws its own beside it
    const [keptGuides, setKeptGuides] = useState<Readonly<Record<string, number>>>({})
    // the Spread panel's grid and background (pages 7–8: Custom, inside 21): kept here, not in the panel, so the
    // panel taken away by a pick and back, and a master change's `Undo`, give them back as they were (M257)
    const [panel, setPanel] = useState(() => panelStart(SPREAD))
    // the item whose row is under the pointer or has focus: its line on the page
    const [lined, setLined] = useState<string | null>(null)
    const [paper, setPaper] = useState<Element | null>(null)
    const [selected, setSelected] = useState<string | null>(ownAt && !rest ? ownAt : null)
    // the menu at the pointer: a master's item's, a master's text's (`text`, M245), or (`item` null) the guide's
    const [menu, setMenu] = useState<{ item: MasterItemData | null; text?: DesignFrame; x: number; y: number } | null>(
      null,
    )
    // what an overridden item or text was as the master gave it then: the spread's own keeps those words (M246)
    const [frozen, setFrozen] = useState<Readonly<Record<string, MasterItemData>>>({})
    const [ownTexts, setOwnTexts] = useState<Readonly<Record<string, DesignFrame>>>({})
    // a master's item made a text of the spread's own (M249): as it stood then, what its row's word is told from
    const [bases, setBases] = useState<Readonly<Record<string, DesignFrame>>>({})
    // the master's guide's place once it is the spread's own (a fraction of the spread's height); its layer
    const [guidePos, setGuidePos] = useState(() => (guide?.at === undefined ? MASTER_GUIDE.at : guide.at / SPREAD_MM.h))
    const [over, setOver] = useState<Element | null>(null)
    // the guides are shown (the bar's `Guides`, Ctrl ;): rd-design draws the spread's own then
    const [guidesOn, setGuidesOn] = useState(true)
    const [queue] = useState(() => new ToastQueue())
    usePhotoTrouble(queue)
    const masterToast = useMasterToast(queue)
    // the status line stands where the Design table's own does (Table's `pk-table-status`: the table's top centre)
    const [said, setSaid] = useState<{ text: ReactNode; id: number; host: Element } | null>(null)
    // the inspector's slot (EditorFrame's `pk-frame-insp`) and the selected item's box, read once it is drawn
    const [insp, setInsp] = useState<Element | null>(null)
    const [box, setBox] = useState<Frame | null>(null)
    const trayH = useTrayHeight("design")
    const own = useMemo(() => new Set([...idsOf(changes, "changed"), ...kept]), [changes, kept])
    // the master's texts the spread made its own (M247; a running head drawn as a text among them, M248): drawn
    // and selected as texts, never also by the item layer
    const ownText = useMemo(() => new Set(Object.keys(ownTexts).filter((id) => own.has(id))), [ownTexts, own])
    // the items of the master the spread takes, as the book holds it now (M243): its numbers off, a head it lacks,
    // a head moved there, its other texts. The list's scenarios only: elsewhere neither the master nor the spread's
    // pick of it changes, and the sample's moved head is drawn as the sample has it.
    const taken = useMemo(
      () => (sample && letter !== null ? masters.find((m) => m.letter === letter) : undefined),
      [masters, letter],
    )
    const ofMaster = useMemo(() => (taken ? itemsOfMaster(FROM_MASTER, taken, SPREAD.pages) : null), [taken])
    // the texts of the master the spread takes, as typed there: what an item made the spread's own holds (M249)
    const typed = useMemo(() => textsOf(taken ?? masterOf(master)), [taken, master])
    // with no master no master's item is drawn (the kept frames are texts of the spread's own); else its hidden ones
    // and the ones its master no longer shows go (the spread's own stay)
    const gone = useMemo(() => {
      if (letter === null) return new Set(ITEMS.map((i) => i.id))
      const hidden = idsOf(changes, "hidden")
      const off = [...(ofMaster?.off ?? [])].filter((id) => !own.has(id))
      return off.length === 0 && ownText.size === 0 ? hidden : new Set([...hidden, ...off, ...ownText])
    }, [changes, letter, ofMaster, own, ownText])
    // the master's texts on the spread (M245): as the master has them, and the ones the spread made its own as it
    // keeps them
    const texts = useMemo<readonly TextOfMaster[]>(() => {
      const of = ofMaster?.texts ?? []
      const mine = Object.values(ownTexts).filter((f) => own.has(f.id))
      const ids = [...new Set([...of, ...mine].map((f) => f.id))]
      return ids.flatMap((id) => {
        const master = of.find((f) => f.id === id)
        const kept = mine.find((f) => f.id === id)
        const f = kept ?? master
        return f ? [{ id, kind: textKind(f), master, own: kept, from: bases[id] }] : []
      })
    }, [ofMaster, ownTexts, own, bases])
    // a change to an item its master no longer shows is kept but not listed: it comes back with the item
    const rows = useMemo(() => {
      if (!sample) return []
      const listed = ITEMS.filter((i) => own.has(i.id) || !ofMaster?.off.has(i.id))
      return rowsOf(listed, changes, SPREAD.pages, guidePos, texts)
    }, [changes, guidePos, ofMaster, own, texts])
    // the master's guide: gone as a hidden item is, the spread's own (it moves) as a changed one
    const guideOwn = own.has(GUIDE)
    const guideGone = letter === null || gone.has(GUIDE)
    // the sample's changed items that follow the master again, drawn as the master has them
    // and the master's items where the master has them now (M243), the spread's own staying where it put them
    const drawn = useMemo(() => {
      const back = Object.keys(sample ?? {}).filter((id) => !(id in changes))
      const fixed = Object.fromEntries(back.flatMap((id) => {
        const m = masterItemOf(id, SPREAD.pages)
        return m ? [[id, m]] : []
      }))
      const placed = Object.entries(ofMaster?.at ?? {}).filter(([id]) => !own.has(id))
      // an item overridden keeps the words and place its master gave it then (M246)
      const mine = Object.entries(frozen).filter(([id]) => own.has(id))
      return { ...fixed, ...Object.fromEntries(placed), ...Object.fromEntries(mine) }
    }, [changes, ofMaster, own, frozen])
    const picked =
      selected !== null && own.has(selected) && !ownText.has(selected) ? (frozen[selected] ?? itemOf(selected)) : undefined
    // a master's text the spread made its own, selected (M247)
    const pickedText = selected !== null && ownText.has(selected) ? ownTexts[selected] : undefined

    useEffect(() => {
      if (!said) return
      const t = setTimeout(() => setSaid(null), SAID_MS)
      return () => clearTimeout(t)
    }, [said])

    useEffect(() => {
      setInsp(document.querySelector(".pk-frame-insp"))
    }, [])

    useEffect(() => {
      setBox(picked ? boxOf(picked.id) : null)
    }, [picked])

    /** The status line's sentence; `still`: a line standing takes the new words in place (a guide in hand). */
    const say = useCallback((text: ReactNode, still = false) => {
      const host = document.querySelector(".pk-table")
      if (host) setSaid((s) => (still && s ? { ...s, text } : { text, id: (s?.id ?? 0) + 1, host }))
    }, [])

    /** Override's sentence, once a kind of thing a kit session. */
    const tell = useCallback(
      (item: { kind: ThingKind }) => {
        if (told.has(item.kind)) return
        told.add(item.kind)
        say(ownSentence(item, master))
      },
      [master, say],
    )

    /** A master's running head or page number the spread has as its own, made a text of the spread's own where it
     *  is drawn (M249): from now on moved, sized and typed in on the page as B's title is (M247). Nothing when it
     *  already is one or is not drawn. */
    const itemToText = useCallback(
      (item: MasterItemData) => {
        if (item.id in ownTexts) return
        const at = boxOf(item.id)
        if (!at) return
        const f = textOfItem(drawn[item.id] ?? item, at, typed)
        setOwnTexts((t) => ({ ...t, [item.id]: f }))
        setBases((b) => ({ ...b, [item.id]: f }))
      },
      [drawn, ownTexts, typed],
    )

    const toOwn = useCallback(
      (item: MasterItemData) => {
        letGoOfFrames()
        // the spread's own keeps what its master gave it at this moment (M246), as a text of its own (M249)
        const now = drawn[item.id]
        if (now) setFrozen((f) => ({ ...f, [item.id]: now }))
        const at = boxOf(item.id)
        const f = at ? textOfItem(now ?? item, at, typed) : undefined
        setOwnTexts((t) => (f ? { ...t, [item.id]: f } : without(t, item.id)))
        if (f) setBases((b) => ({ ...b, [item.id]: f }))
        setChanges((c) => override(c, item.id))
        setSelected(item.id)
        tell(item)
      },
      [tell, drawn, typed],
    )

    /** A master's text overridden (M245, M247): the spread's own where it stands, as its master has it now, and
     *  selected, as an overridden item is. */
    const textToOwn = useCallback(
      (f: DesignFrame) => {
        letGoOfFrames()
        setOwnTexts((t) => ({ ...t, [f.id]: f }))
        setChanges((c) => override(c, f.id))
        setSelected(f.id)
        tell({ kind: textKind(f) })
      },
      [tell],
    )

    /** The spread's own text moved, sized or typed in (M247). */
    const placeText = useCallback((id: string, to: Partial<DesignFrame>) => {
      setOwnTexts((t) => {
        const f = t[id]
        return f ? { ...t, [id]: { ...f, ...to } } : t
      })
    }, [])

    /** A master's text hidden on this spread (M245): the toast with `Undo`. */
    const textToHidden = useCallback(
      (f: DesignFrame) => {
        const was = changes
        setChanges(hide(was, f.id))
        setSelected((s) => (s === f.id ? null : s))
        queue.add({
          text: hiddenSentence({ kind: textKind(f) }, SPREAD.pages),
          action: { label: "Undo", onAction: () => setChanges(was) },
        })
      },
      [changes, queue],
    )

    const toHidden = useCallback(
      (item: MasterItemData) => {
        const was = changes
        setChanges(hide(was, item.id))
        setSelected((s) => (s === item.id ? null : s))
        queue.add({
          text: hiddenSentence(item, SPREAD.pages),
          action: { label: "Undo", onAction: () => setChanges(was) },
        })
      },
      [changes, queue],
    )

    /** Reset to master: the master's item back, the selection let go, nothing said (Spec 4.5). */
    const toMaster = useCallback((item: Pick<MasterItemData, "id">) => {
      setChanges((c) => reset(c, item.id))
      // a master's text made the spread's own forgets where the spread put it and what it typed (M247)
      setOwnTexts((t) => without(t, item.id))
      setBases((b) => without(b, item.id))
      setSelected(null)
    }, [])

    /** A kept item's Del or `Delete frame` (M250): the spread's own frame removed, as a text frame of rd-design is;
     *  gone, unless its master has it, then the master's comes back. */
    const removeKept = useCallback((id: string) => {
      setKept((k) => {
        const next = new Set(k)
        next.delete(id)
        return next
      })
      setChanges((c) => reset(c, id))
      setOwnTexts((t) => without(t, id))
      setBases((b) => without(b, id))
      setSelected(null)
    }, [])

    /** `Reset to master` under the list: all back, the toast with `Undo` (hand-off 4.5). */
    const allToMaster = useCallback(() => {
      const was = changes
      setChanges({})
      queue.add({
        text: followSentence(SPREAD.pages, master),
        action: { label: "Undo", onAction: () => setChanges(was) },
      })
    }, [changes, master, queue])

    /** The inspector's select (Spec 4.5: as the tag's menu, 4.2, TG06): the spread takes another master or None;
     *  its changed items stay as its own frames, what was hidden is forgotten; the toast counts the kept ones with
     *  `Undo`, and says nothing when nothing changed stays. */
    const toLetter = useCallback(
      (next: string | null) => {
        if (next === letter) return
        const was = { changes, kept, keptGuides, letter, ownTexts, bases, panel }
        const stay = idsOf(changes, "changed")
        // each changed item or text stays as a text frame of the spread's own under an id of its own (M251): the
        // master's item of that id is drawn again with its tag beside it. Made now, from the words its master typed
        // (a running head's live part `Title` stays one, M252) and where it is drawn.
        const frames: Record<string, DesignFrame> = {}
        const froms: Record<string, DesignFrame> = {}
        for (const id of stay) {
          if (id === GUIDE) continue
          const item = itemOf(id)
          const at = item ? boxOf(id) : null
          const f = ownTexts[id] ?? (item && at ? textOfItem(drawn[id] ?? item, at, typed) : undefined)
          if (!f) continue
          const k = keptIdOf(id)
          frames[k] = { ...f, id: k }
          // a running head or a page number keeps its item's type and grows with its words (M249)
          const base = bases[id] ?? (item ? f : undefined)
          if (base) froms[k] = { ...base, id: k }
        }
        const rest = <T,>(r: Readonly<Record<string, T>>) => Object.fromEntries(Object.entries(r).filter(([id]) => !stay.has(id)))
        setOwnTexts({ ...rest(ownTexts), ...frames })
        setBases({ ...rest(bases), ...froms })
        // the master's guide moved stays where it was as a guide of the spread's own (M255), as a kept frame does
        const guides = stay.has(GUIDE) ? { [keptIdOf(GUIDE)]: guidePos } : {}
        setKeptGuides({ ...keptGuides, ...guides })
        setKept(new Set([...kept, ...Object.keys(frames), ...Object.keys(guides)]))
        setChanges({})
        setLetter(next)
        setPanel(panelOnMaster(panel, next))
        setSelected(null)
        // the master toast standing is no longer true: the next master change takes it away at once (M253)
        const undo = () => {
          setChanges(was.changes)
          setKept(was.kept)
          setKeptGuides(was.keptGuides)
          setLetter(was.letter)
          setOwnTexts(was.ownTexts)
          setBases(was.bases)
          setPanel(was.panel)
        }
        masterToast(
          SPREAD.pages,
          stay.size > 0 ? { text: keptSentence(SPREAD.pages, next, stay.size), onUndo: undo } : null,
        )
      },
      [changes, kept, keptGuides, guidePos, letter, ownTexts, bases, panel, drawn, typed, masterToast],
    )
    // the select as it stands now, for a scenario's master change made once the type is in (M256)
    const toLetterNow = useRef(toLetter)
    useEffect(() => {
      toLetterNow.current = toLetter
    }, [toLetter])

    /** The guide's Override (M15): the spread's own where it stands, nothing selected; its sentence once. */
    const guideToOwn = useCallback(() => {
      setChanges((c) => override(c, GUIDE))
      setGuidePos(MASTER_GUIDE.at)
      if (told.has("guide")) return
      told.add("guide")
      say(
        <>
          This guide is the spread’s own now. <b>Master {master}</b> no longer changes it
        </>,
      )
    }, [master, say])

    /** The guide's Hide: gone, the toast with `Undo` (as an item's). */
    const guideToHidden = useCallback(() => {
      const was = changes
      setChanges(hide(was, GUIDE))
      queue.add({
        text: guideHiddenSentence(SPREAD.pages),
        action: { label: "Undo", onAction: () => setChanges(was) },
      })
    }, [changes, queue])

    /** A press on the guide's strip with the Select tool: the master's stays and a drag past 3 px says `Guide
     *  locked` (rd-frame, as rd-design's master guide); the spread's own moves as rd-design's guides do, its place
     *  in the status line, Esc, a lost pointer or the window's blur give it back. Nothing snaps (rd-design D5).
     *  `from`: the guide's place; `mine`: it is the spread's own; `place`: moves it (the master's guide's own place,
     *  or a kept guide's, M255). */
    const pressGuide = (from: number, mine: boolean, place: (at: number) => void) => (e: Press<HTMLDivElement>) => {
      if (e.button !== 0 || !selecting(e.currentTarget)) return
      e.stopPropagation()
      const paper = e.currentTarget.closest(".pk-design-stage")?.querySelector(".pk-design-paper")?.getBoundingClientRect()
      if (!paper) return
      // the strip keeps the pointer: its resize cursor stays while the guide is in hand
      e.currentTarget.setPointerCapture(e.pointerId)
      const { axis } = MASTER_GUIDE
      const x0 = e.clientX
      const y0 = e.clientY
      let started = false
      const ac = new AbortController()
      const giveBack = () => {
        if (started && mine) place(from)
        ac.abort()
      }
      const move = (m: PointerEvent) => {
        if (!started) {
          if (Math.hypot(m.clientX - x0, m.clientY - y0) < DRAG_START_PX) return
          started = true
          if (!mine) {
            ac.abort()
            say("Guide locked")
            return
          }
        }
        const at = from + guideAt(axis, m.clientX, m.clientY, paper) - guideAt(axis, x0, y0, paper)
        place(at)
        say(guideSentence(at), true)
      }
      const key = (k: KeyboardEvent) => {
        if (k.key !== "Escape") return
        k.preventDefault()
        k.stopPropagation()
        giveBack()
      }
      const opts = { signal: ac.signal }
      window.addEventListener("pointermove", move, opts)
      window.addEventListener("pointerup", () => ac.abort(), opts)
      window.addEventListener("pointercancel", giveBack, opts)
      window.addEventListener("blur", giveBack, opts)
      window.addEventListener("keydown", key, { ...opts, capture: true })
    }

    // the paper, where the master's texts are drawn (an item made the spread's own among them, M249) and, in the
    // list's scenarios, the items the sample leaves out once they follow the master
    useEffect(() => {
      setPaper(document.querySelector(".pk-design-paper"))
    }, [])

    // the master's guide's layer (DesignSurface's `pk-design-over`, where rd-design draws the spread's guides) and
    // whether guides are shown: the spread's own guides of pages 7–8 are drawn there only then
    useEffect(() => {
      if (!guide) return
      const host = document.querySelector(".pk-design-stage .pk-design-over")
      setOver(host)
      if (!host) return
      // the spread's guides rd-design draws: not the master's, not a kept one (M255)
      const read = () => setGuidesOn(host.querySelector(`.pk-guide:not([data-guide^="${GUIDE}"])`) !== null)
      read()
      const mo = new MutationObserver(read)
      mo.observe(host, { childList: true })
      return () => mo.disconnect()
    }, [])

    // rd-design's frames selected: their panel takes the inspector, the Spread panel steps aside
    const [framesPicked, setFramesPicked] = useState(false)
    useEffect(() => {
      if (!paper) return
      const read = () => setFramesPicked(paper.querySelector("[data-frame][data-selected]") !== null)
      read()
      const mo = new MutationObserver(read)
      mo.observe(paper, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-selected"] })
      return () => mo.disconnect()
    }, [paper])

    /** Typed in: the panel's field takes the keys (the page types in rd-design's frames only). */
    const edit = useCallback(() => {
      requestAnimationFrame(() => {
        document.querySelector<HTMLElement>(".pk-frame-insp [role='textbox']")?.focus()
      })
    }, [])

    // a scenario's state, once the surface is laid out (StrictMode runs effects twice)
    const done = useRef(false)
    useEffect(() => {
      if (done.current) return
      done.current = true
      const hidden = itemOf(hideAt)
      if (hidden) toHidden(hidden)
      if (resetAllAt) allToMaster()
      let raf = requestAnimationFrame(() => {
        raf = requestAnimationFrame(() => {
          // another master as the scenario opens, once the type is in: a kept head is made where its item is drawn
          // in its own type, as one kept live (M256; measured in the fallback type it came out 6.5 px wider)
          if (masterAt !== undefined)
            void document.fonts.ready.then(() => {
              toLetterNow.current(masterAt)
            })
          if (saidAt) say(clickSentence(master))
          const owned = itemOf(ownAt)
          if (owned && !rest) tell(owned)
          // overridden as the scenario opens: a text of the spread's own once its type is in (M249)
          if (owned && !rest)
            void document.fonts.ready.then(() => {
              itemToText(owned)
            })
          // the head's left edge hangs on its type's width (it is set from its right end): zoom once it is in
          if (owned && zoom)
            void document.fonts.ready.then(() => {
              zoomTo(owned.id, zoom.percent, zoom.at)
            })
          const item = itemOf(menuAt)
          const at = itemEl(menuAt ?? "")?.getBoundingClientRect()
          if (item && at) setMenu({ item, x: at.left + at.width / 2, y: at.top + at.height / 2 })
          // the guide's menu: at its line, a quarter of the spread in (over the left page, clear of the items)
          const strip = document.querySelector(`.pk-guide[data-guide="${GUIDE}"]`)?.getBoundingClientRect()
          const sheet = document.querySelector(".pk-design-paper")?.getBoundingClientRect()
          if (guide?.menu && strip && sheet)
            setMenu({ item: null, x: Math.round(sheet.left + sheet.width / 4), y: Math.round(strip.top + strip.height / 2) })
        })
      })
      return () => cancelAnimationFrame(raf)
    }, [master, say, tell, toHidden, allToMaster, toLetter, itemToText])

    // the selected changed item or text (M247): Del hides it (a kept one is removed, M250), Enter types in, Esc or a
    // press elsewhere on the table lets it go
    const pickedId = picked?.id ?? pickedText?.id
    const hidePicked = useCallback(() => {
      if (picked) toHidden(picked)
      else if (pickedText && kept.has(pickedText.id)) removeKept(pickedText.id)
      else if (pickedText) textToHidden(pickedText)
    }, [picked, pickedText, kept, toHidden, textToHidden, removeKept])
    useEffect(() => {
      if (pickedId === undefined) return
      const key = (e: KeyboardEvent) => {
        if (sent.has(e) || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || menu || typedIn(e.target)) return
        if (e.key === "Delete" || e.key === "Backspace") hidePicked()
        else if (e.key === "Enter") edit()
        else if (e.key === "Escape") setSelected(null)
        else return
        e.preventDefault()
      }
      const press = (e: PointerEvent) => {
        const t = e.target
        if (!(t instanceof Element) || !t.closest(".pk-frame-table")) return
        if (t.closest(`[data-item="${pickedId}"], [data-sel-item="${pickedId}"], .pk-spreadbar, .pk-toast`)) return
        setSelected(null)
      }
      window.addEventListener("keydown", key)
      window.addEventListener("pointerdown", press, { capture: true })
      return () => {
        window.removeEventListener("keydown", key)
        window.removeEventListener("pointerdown", press, { capture: true })
      }
    }, [pickedId, menu, hidePicked, edit])

    const live = useMemo<MasterItemLive>(
      () => ({
        hidden: gone,
        own,
        lined,
        drawn,
        // the list's scenarios: the tag reads the spread's master (a kept frame is a text of the spread's own, M251)
        tagOf: sample ? (item) => item.tag.replace(/A$/, master) : undefined,
        under,
        onSay: () => say(clickSentence(master)),
        onMenu: (item, x, y) => setMenu({ item, x, y }),
        onOverride: toOwn,
        master,
        selected,
        // a press on it: selected as a text of the spread's own, moved, sized and typed in from now on (M249)
        onSelect: (item) => {
          letGoOfFrames()
          itemToText(item)
          setSelected(item.id)
        },
        onEdit: edit,
      }),
      [gone, own, lined, drawn, master, say, toOwn, itemToText, selected, edit],
    )

    const act = (command: ItemMenuCommand) => {
      if (!menu) return
      const { item, text } = menu
      if (text) {
        // a master's text's menu has the two rows only (M245); the spread's own text's has an item's three (M247)
        if (command === "override") textToOwn(text)
        else if (command === "reset") toMaster(text)
        else if (command === "edit") edit()
        else textToHidden(text)
      } else if (item === null) {
        // a master's guide's menu has the two rows only
        if (command === "override") guideToOwn()
        else if (command === "hide") guideToHidden()
      } else if (command === "override") toOwn(item)
      else if (command === "reset") toMaster(item)
      else if (command === "edit") edit()
      else toHidden(item)
    }

    // a kept item's menu is a text frame's (M250): what it can do here is typed in and deleted; it stays under the
    // spread's frames, so it is at their back
    const keptMenu = menu ? (menu.text?.id ?? menu.item?.id) : undefined
    const actKept = (id: string, command: FrameMenuCommand) => {
      if (command === "edit") edit()
      else if (command === "delete") removeKept(id)
    }

    const region = { "--pk-toast-bottom": `${String(trayH + ABOVE_TRAY.spread)}px` } as CSSProperties
    return (
      <MasterItemContext.Provider value={live}>
        <DesignDemo start={design} />
        {menu && keptMenu !== undefined && kept.has(keptMenu) ? (
          <FrameMenu
            kind="text"
            at={menu}
            atBack
            onAction={(command) => {
              actKept(keptMenu, command)
            }}
            onClose={() => setMenu(null)}
          />
        ) : menu ? (
          <ItemMenu
            kind={(menu.text ? ownText.has(menu.text.id) : menu.item && own.has(menu.item.id)) ? "changed" : "master"}
            at={menu}
            onAction={act}
            onClose={() => setMenu(null)}
          />
        ) : null}
        {picked && box && insp
          ? createPortal(
              <ChangedPanel
                key={picked.id}
                item={picked}
                box={box}
                pages={SPREAD.pages}
                master={master}
                host={insp}
                onReset={() => toMaster(picked)}
                onHide={() => toHidden(picked)}
              />,
              insp,
            )
          : null}
        {pickedText && insp
          ? createPortal(
              <ChangedPanel
                key={pickedText.id}
                item={{
                  id: pickedText.id,
                  kind: itemOf(pickedText.id)?.kind ?? "head",
                  side: ownOf(pickedText).side,
                  text: textOf(pickedText.lines),
                }}
                own={ownOf(pickedText)}
                kept={kept.has(pickedText.id)}
                photos={kept.has(pickedText.id) ? PHOTOS : undefined}
                onFrom={(from) => placeText(pickedText.id, { from })}
                box={pickedText}
                pages={SPREAD.pages}
                master={master}
                host={insp}
                onReset={() => toMaster(pickedText)}
                onHide={() => textToHidden(pickedText)}
                onText={(t) => placeText(pickedText.id, { lines: linesOf(t) })}
                onBox={(b) => placeText(pickedText.id, { x: b.x, y: b.y, w: b.w, h: b.h })}
              />,
              insp,
            )
          : null}
        {sample && !picked && !pickedText && !framesPicked && insp
          ? createPortal(
              <SpreadPanel
                spread={SPREAD}
                masters={masters}
                master={letter}
                onMaster={toLetter}
                rows={rows}
                onReset={(id) => {
                  const item = itemOf(id)
                  toMaster(item ?? { id })
                }}
                onResetAll={allToMaster}
                onEdit={() => {
                  if (letter !== null) onEdit(letter)
                }}
                under={rowAt}
                onShow={setLined}
                panel={panel}
                onPanel={setPanel}
              />,
              insp,
            )
          : null}
        {paper
          ? EXTRA.filter((item) => !gone.has(item.id)).map((item) =>
              createPortal(<MasterItem key={item.id} item={item} />, paper, item.id),
            )
          : null}
        {paper
          ? texts.flatMap((t) => {
              const f = t.own ?? t.master
              // hidden, or a running head the spread keeps as its own item
              if (!f || changes[t.id] === "hidden" || (!t.own && own.has(t.id))) return []
              const textLive = {
                onSay: () => say(clickSentence(master)),
                onMenu: (x: number, y: number) => setMenu({ item: null, text: f, x, y }),
                onOverride: () => textToOwn(f),
              }
              // the spread's own (M247): selected, moved, sized and typed in as an overridden item is; a master's
              // item made a text of its own (M249) stays in its item's type and grows with its words
              const base = t.own ? t.from : undefined
              const mine = t.own
                ? {
                    picked: selected === t.id,
                    master,
                    onSelect: () => {
                      letGoOfFrames()
                      setSelected(t.id)
                    },
                    onEdit: edit,
                    onMenu: (x: number, y: number) => setMenu({ item: null, text: f, x, y }),
                    onPlace: (b: Frame) => placeText(t.id, { x: b.x, y: b.y, w: b.w, h: b.h }),
                    kept: kept.has(t.id),
                    fit: base !== undefined,
                  }
                : undefined
              return [
                createPortal(
                  <MasterText
                    frame={f}
                    tag={kept.has(t.id) ? null : master}
                    pages={SPREAD.pages}
                    live={mine ? undefined : textLive}
                    lined={lined === t.id}
                    mine={mine}
                    item={base ? { side: base.align === "right" ? "r" : "l", number: base.textStyle === "body" } : undefined}
                  />,
                  paper,
                  `master-text-${t.id}`,
                ),
              ]
            })
          : null}
        {over && guidesOn && !guideGone
          ? createPortal(
              <GuideLine
                id={GUIDE}
                axis={MASTER_GUIDE.axis}
                at={guideOwn ? guidePos : MASTER_GUIDE.at}
                locked={!guideOwn}
                onPress={pressGuide(guidePos, guideOwn, setGuidePos)}
                // the spread's own guide has no menu (as rd-design's); the browser's does not open either
                onMenu={(x, y) => {
                  if (!guideOwn && over.closest(".pk-design-table:not([data-tool])")) setMenu({ item: null, x, y })
                }}
              />,
              over,
              GUIDE,
            )
          : null}
        {/* a kept guide (M255): the spread's own on any master or none, moved as rd-design's; no menu, no row */}
        {over && guidesOn
          ? Object.entries(keptGuides)
              .filter(([id]) => kept.has(id))
              .map(([id, at]) =>
                createPortal(
                  <GuideLine
                    id={id}
                    axis={MASTER_GUIDE.axis}
                    at={at}
                    locked={false}
                    onPress={pressGuide(at, true, (to) => setKeptGuides((g) => ({ ...g, [id]: to })))}
                    onMenu={() => undefined}
                  />,
                  over,
                  id,
                ),
              )
          : null}
        <ToastRegion queue={queue} style={region} />
        {said
          ? createPortal(
              <StatusLine key={said.id} className="pk-table-status">
                {said.text}
              </StatusLine>,
              said.host,
            )
          : null}
      </MasterItemContext.Provider>
    )
  }, opened)
}
