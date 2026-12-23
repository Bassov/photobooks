import {
  type ComponentType,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import { createPortal } from "react-dom"
import {
  Button as AriaButton,
  DialogTrigger,
  GridListSection,
  type Key,
  type Selection,
  ToggleButton,
  type TooltipTriggerState,
  TooltipTriggerStateContext,
} from "react-aria-components"
import { winBox } from "../../core/win"
import { Button } from "../../ui/Button/Button"
import { ChipTrigger } from "../../ui/Chip/Chip"
import { Icon } from "../../ui/Icon/Icon"
import "../../ui/Link/Link.css"
import { Menu, MenuItem, MenuTrigger } from "../../ui/Menu/Menu"
import { TrayFolder } from "./TrayFolder"
import { NumRange } from "../../ui/NumRange/NumRange"
import { PhotoTile, PhotoTiles } from "../../ui/PhotoTile/PhotoTile"
import { ProgressRow } from "../../ui/ProgressRow/ProgressRow"
import { Switch } from "../../ui/Switch/Switch"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import { LeftOutLink } from "../LeftOutLink/LeftOutLink"
import { LeftOutPopover } from "../LeftOutPopover/LeftOutPopover"
import "../TrayLine/TrayLine.css"
import {
  clampTile,
  defaultTile,
  type LeftOutFile,
  readCount,
  readingStrip,
  runLabel,
  sortLabel,
  TILE_MAX,
  TILE_MIN,
  TILE_STEP,
  TRAY_SORTS,
  trayCounts,
  type TrayRun,
  trayStrip,
  type TrayPhoto,
  type TraySort,
} from "./trayModel"
import "./Tray.css"

/** A tray's state when it opens (a scenario's start). */
export interface TrayStart {
  unplacedOnly?: boolean
  lowResOnly?: boolean
  sort?: TraySort
  /** The photos picked, by id. */
  picked?: readonly string[]
  /** The sort's menu open. */
  sortOpen?: boolean
  /** A tile drawn under the pointer, its cross and the cross's tooltip shown (rd-book `33` row 2), until the
   *  pointer comes onto the strip. */
  hovered?: string
}

/** The cross of the tile under the pointer (rd-book `TileCross`): the tray places it, the book's stage draws it. */
export type TileCrossComponent = ComponentType<{ onRemove: () => void; tipOpen?: boolean }>

export interface TrayProps extends TrayStart {
  photos: readonly TrayPhoto[]
  /** The book's photo folder: the folder button's word. */
  folder: string
  /** The box the tray's default height follows; without it the window (`#/demo`'s product window, or the
   *  viewport). */
  bounds?: () => DOMRect
  /** On the cover the tray has no `Fill empty frames` (accepted, Studio `11`). */
  cover?: boolean
  /** The folder being read or checked: the progress row stands in line 2 (spec 4.2). */
  run?: TrayRun | null
  /** The folder's files that were not added: the link `<k> not added` and its list. */
  leftOut?: readonly LeftOutFile[]
  /** The list open (the link's popover). */
  leftOutOpen?: boolean
  onLeftOutOpen?: (open: boolean) => void
  /** The list changed: a file taken off, or cleared (`[]`). */
  onLeftOut?: (files: readonly LeftOutFile[]) => void
  /** The folder menu's `Check for new photos`; without it the tray notes `No new photos in <folder>` itself. */
  onCheck?: () => void
  /** The folder menu's `Change photo folder…`; without it the tray asks and takes the other sample folder. */
  onChangeFolder?: () => void
  /** Replace is on (rd-book hand-off 4.5): a click on a tile, placed or not, chooses it instead of picking it;
   *  the tiles show no cross meanwhile (`data-choose`). */
  onChoose?: (id: string) => void
  /** A press on a tile that may become a carry (rd-book hand-off 4.3): the tile's photo, or all the photos picked
   *  when it is one of two or more picked (the pressed one first). Not while Replace is on or the folder is read. */
  onCarry?: (e: PointerEvent<HTMLElement>, ids: readonly string[], tile: HTMLElement) => void
  /** The photos in the pointer's hand: their tiles keep their places at 20 % (`pk-tray-source`). */
  sources?: readonly string[]
  /** Removing photos from the book (rd-book hand-off 4.9): the cross of the tile under the pointer removes it, Del
   *  removes the tiles picked (or the focused one). The tray reports the ids; what happens is the caller's. */
  onRemove?: (ids: readonly string[]) => void
  /** The cross drawn on the tile under the pointer while `onRemove` is set. */
  cross?: TileCrossComponent
  /** Photos leaving the book: their tiles close up in 240 ms; the caller drops them from `photos` after. */
  leaving?: readonly string[]
  /** The book's photo folder withheld (rd-book hand-off 4.10, `TrayNotice`): `notice` stands in the strip's place,
   *  `action` in `Fill empty frames`'s; Unplaced and the sort are off, the counts stay. */
  withheld?: { notice: ReactNode; action: ReactNode }
  /** The review of missing files the link `N missing` opens (rd-book `MissingReview`, hand-off 4.8); without it
   *  the link opens nothing. */
  missingReview?: ReactNode
  /** The review open. */
  missingOpen?: boolean
  onMissingOpen?: (open: boolean) => void
  /** The book being laid out (rd-book hand-off 4.1, `02f`): the count runs with the photos `landed` in their frames;
   *  a placed tile stands at 22 % until its photo lands, then at 70 % with the tick; the unplaced tiles are places of
   *  the table's colour until `unplacedIn`. `Fill empty frames` is off meanwhile. */
  placing?: { landed: readonly string[]; unplacedIn: boolean } | null
  /** Design (rd-design hand-off 4.8): the tray's last button, `Hide photos` with the chevron down (the one-line
   *  tray's own button, 16 px after the folder button), folds it back to one line. */
  onHide?: () => void
  /** Design: a tile's tooltip names its place (`On pages 7–8`); `null` keeps the file name. */
  tipOf?: (id: string) => string | null
  /** Design: a tile's tooltip shown from the start (PD04), until the pointer comes onto the strip. */
  tipped?: string
  /** Design: a plain click on a placed tile goes to its place (the spread with its frame selected). Not while
   *  Replace is on. */
  onGo?: (id: string) => void
  /** Design (rd-design hand-off 4.8, D19): `Fill empty frames` acts (`onFill`); `off` names why it does nothing
   *  (`No empty frames in the book`, `Every photo is placed`): the button is off, still focusable, and that is its
   *  tooltip, shown from the start with `tipped` (PD08). Without it the button is as rd-frame's. */
  fill?: { off: string | null; onFill: () => void; tipped?: boolean }
}

/** Movement before a press on a picked tile is a carry, not a click (rd-book spec 4.3). */
const CLICK_SLOP = 4

const NO_FILES: readonly LeftOutFile[] = []
const NONE: Selection = new Set<Key>()

const TIP_DELAY = 300

/** The photo tray at rest (Studio editor.css `.tray`, `.tray-head`, `.tray-strip`, `.tile`, `.tray-gap`; kit.css
 *  `.tray`, `.k-l1`, `.k-l2`, `.k-swl`, `.k-qlink`, `.k-picked`, `.k-traynone`, `.k-folderbtn`): the head of two
 *  lines (the counts and the low-res link; Unplaced and the sort), the strip of tiles, `Fill empty frames`, the
 *  folder button and its menu. Picking is React Aria's `replace` behaviour (the product's filmstrip): a click
 *  picks one, Shift a run, Ctrl one more, Esc lets go; the strip is one Tab stop. The top hairline is the
 *  handle for the tray's height. Goes into `EditorFrame`'s `tray` slot. */
export function Tray({
  photos,
  folder,
  bounds,
  cover,
  run = null,
  leftOut = NO_FILES,
  leftOutOpen = false,
  onLeftOutOpen,
  onLeftOut,
  onCheck,
  onChangeFolder,
  onChoose,
  onCarry,
  sources,
  onRemove,
  cross: Cross,
  leaving,
  withheld,
  placing = null,
  missingReview,
  missingOpen = false,
  onMissingOpen,
  onHide,
  tipOf,
  tipped,
  onGo,
  fill,
  ...start
}: TrayProps) {
  const [unplacedOnly, setUnplacedOnly] = useState(start.unplacedOnly ?? false)
  const [lowResOnly, setLowResOnly] = useState(start.lowResOnly ?? false)
  const [sort, setSort] = useState<TraySort>(start.sort ?? "added")
  const [picked, setPicked] = useState<Selection>(new Set<Key>(start.picked ?? []))
  const [tileH, setTileH] = useState<number | null>(null)
  const counts = trayCounts(photos)
  const missing = photos.filter((p) => p.missing).length
  // the first read: the photos read so far and the places still to come, in one part; else the parts at rest
  const reading = run?.kind === "read" ? readingStrip(photos, run) : null
  const strip = reading
    ? { unplaced: reading.read, placed: [] }
    : trayStrip(photos, { unplacedOnly, lowResOnly, sort })
  const places = Array.from({ length: reading?.places ?? 0 }, (_, i) => `place-${String(i)}`)
  // the photos there when the tray opened come in still; those read later pop in (spec 4.2)
  const [initial] = useState(() => new Set(strip.unplaced.map((p) => p.id)))
  // a photo that left the book is no longer picked; else the selection stays React Aria's own object, which keeps
  // the anchor of a Shift run
  const inTray = (k: Key) => photos.some((p) => p.id === k)
  const live: Selection =
    picked === "all" || [...picked].every(inTray) ? picked : new Set([...picked].filter(inTray))
  const pickedN = live === "all" ? strip.unplaced.length + strip.placed.length : live.size
  const nothingLeft = !run && unplacedOnly && counts.unplaced === 0
  // the strip stands unless a line takes its place
  const stripOn = !nothingLeft && !withheld
  const root = useRef<HTMLDivElement>(null)
  const fade = useFade(
    root,
    `${sort} ${String(unplacedOnly)} ${String(lowResOnly)} ${String(tileH)} ${String(run?.done)}`,
  )
  const tip = useTileTip(root, [...strip.unplaced, ...strip.placed], stripOn, tipOf, tipped)
  const style = tileH === null ? undefined : ({ "--pk-tile-h": `${String(tileH)}px` } as CSSProperties)
  const setList = (files: readonly LeftOutFile[]) => {
    onLeftOut?.(files)
    if (files.length > 0) return
    // the last file is off, or the list cleared: the list and its link leave; focus goes to the strip
    onLeftOutOpen?.(false)
    root.current?.querySelector<HTMLElement>('.pk-tray-strip [role="row"]')?.focus()
  }
  // React Aria gives focus back to what had it when the list first rendered: a list opened without its link
  // (the toast's Show, a scenario's start) would give it back to nothing. So the link takes focus first, and
  // the list stands one layout pass later (before paint)
  const link = useRef<HTMLButtonElement>(null)
  const missLink = useRef<HTMLButtonElement>(null)
  const [armed, setArmed] = useState(false)
  // a press on a tile may carry it; on one of several picked the press is the carry's, and a click without
  // movement picks that tile alone (what React Aria would have done on the press)
  const shown = [...strip.unplaced, ...strip.placed]
  // removing (rd-book hand-off 4.9): the cross on the tile under the pointer, Del on the strip; never while Replace
  // is on, the folder is read or a photo is in the pointer's hand
  const removing = onRemove && !onChoose && !reading && !sources?.length ? onRemove : undefined
  const hover = useHoverTile(root, shown, stripOn, start.hovered)
  const gone = (id: string) => leaving?.includes(id) ?? false
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!removing || (e.key !== "Delete" && e.key !== "Backspace") || !(e.target instanceof Element)) return
    const row = e.target.closest('.pk-tray-strip [role="row"]')
    const p = row ? shown[[...(root.current?.querySelectorAll('.pk-tray-strip [role="row"]') ?? [])].indexOf(row)] : null
    if (!p || gone(p.id)) return
    e.preventDefault()
    const isPicked = (id: string) => live === "all" || live.has(id)
    removing(isPicked(p.id) ? shown.filter((x) => isPicked(x.id) && !gone(x.id)).map((x) => x.id) : [p.id])
  }
  const onPress = (e: PointerEvent<HTMLDivElement>) => {
    const row = e.target instanceof Element ? e.target.closest<HTMLElement>('.pk-tray-strip [role="row"]') : null
    // the cross's press is its own (it sits inside the tile)
    if (e.target instanceof Element && e.target.closest(".pk-tilex")) return
    // Design: the tile a plain press starts on (the click may land on the strip: the tile scrolls into view)
    goFrom.current =
      onGo && !onChoose && row && e.button === 0 && !e.shiftKey && !e.ctrlKey && !e.metaKey
        ? (shown[[...(root.current?.querySelectorAll('.pk-tray-strip [role="row"]') ?? [])].indexOf(row)] ?? null)
        : null
    if (!onCarry || onChoose || reading || !row || e.button !== 0) return
    const p = shown[[...(root.current?.querySelectorAll('.pk-tray-strip [role="row"]') ?? [])].indexOf(row)]
    if (!p || p.missing) return
    const all = live === "all" ? new Set<Key>(shown.map((x) => x.id)) : live
    const several = all.has(p.id) && all.size >= 2 && !e.shiftKey && !e.ctrlKey && !e.metaKey
    const ids = several ? [p.id, ...shown.filter((x) => x.id !== p.id && all.has(x.id)).map((x) => x.id)] : [p.id]
    onCarry(e, ids, row)
    if (!several) return
    e.stopPropagation()
    e.preventDefault()
    const up = (u: globalThis.PointerEvent) => {
      if (u.pointerId !== e.pointerId) return
      window.removeEventListener("pointerup", up, true)
      if (Math.hypot(u.clientX - e.clientX, u.clientY - e.clientY) < CLICK_SLOP) setPicked(new Set<Key>([p.id]))
    }
    window.addEventListener("pointerup", up, true)
  }
  // Design: a plain click on a placed tile goes to its place (a Shift or Ctrl click keeps picking)
  const goFrom = useRef<TrayPhoto | null>(null)
  const onClick = () => {
    const p = goFrom.current
    goFrom.current = null
    if (onGo && !onChoose && p?.placed && !p.missing) onGo(p.id)
  }
  useLayoutEffect(() => {
    // the list open is the files not added, or the review of the missing ones; its link takes focus first
    const to = leftOutOpen ? link.current : missingOpen ? missLink.current : null
    if (!leftOutOpen && !missingOpen) {
      setArmed(false)
      return
    }
    if (document.activeElement !== to) to?.focus()
    setArmed(true)
  }, [leftOutOpen, missingOpen])

  return (
    <div
      className="pk-tray"
      ref={root}
      style={style}
      data-fade={fade || undefined}
      data-choose={onChoose ? "" : undefined}
      data-placing={placing ? "" : undefined}
      onPointerDownCapture={onPress}
      // React Aria's press stops the tile's click from bubbling
      onClickCapture={onClick}
      onKeyDown={onKey}
    >
      <TrayHandle value={tileH} onChange={setTileH} bounds={bounds} />
      <div className="pk-tray-head">
        <div className="pk-tray-l1">
          <b>Photos</b>
          {reading ? null : (
            <span
              className="pk-tray-mono"
              // while the count runs it keeps the width of its widest words, so the strip stands still
              data-widest={placing ? `${String(counts.all)} of ${String(counts.all)} placed` : undefined}
            >
              {placing ? placing.landed.length : counts.placed} of {counts.all} placed
            </span>
          )}
          {/* two or more picked: the count stands where the link was (Studio `31` row 5) */}
          {pickedN >= 2 ? <span className="pk-tray-picked">{pickedN} selected</span> : null}
          {!reading && counts.lowRes > 0 && (pickedN < 2 || lowResOnly) ? (
            <ToggleButton
              className="pk-link pk-tray-mono pk-tray-qlink"
              data-quiet=""
              isSelected={lowResOnly}
              onChange={setLowResOnly}
            >
              {counts.lowRes} low-res
            </ToggleButton>
          ) : null}
          {leftOut.length > 0 ? (
            <DialogTrigger isOpen={leftOutOpen && armed} {...(onLeftOutOpen ? { onOpenChange: onLeftOutOpen } : {})}>
              <LeftOutLink ref={link}>{`${String(leftOut.length)} not added`}</LeftOutLink>
              <LeftOutPopover
                folder={folder}
                files={leftOut}
                inTray={readCount(photos, leftOut)}
                onTakeOff={(file) => {
                  setList(leftOut.filter((f) => f.file !== file))
                }}
                onClear={() => {
                  setList(NO_FILES)
                }}
              />
            </DialogTrigger>
          ) : null}
          {/* what it opens, the review of missing files, is stage rd-book's (hand-off 9, `MissingReview`) */}
          {missing > 0 && missingReview ? (
            <DialogTrigger isOpen={missingOpen && armed} {...(onMissingOpen ? { onOpenChange: onMissingOpen } : {})}>
              <LeftOutLink ref={missLink}>{`${String(missing)} missing`}</LeftOutLink>
              {missingReview}
            </DialogTrigger>
          ) : missing > 0 ? (
            <LeftOutLink aria-haspopup="dialog">{`${String(missing)} missing`}</LeftOutLink>
          ) : null}
        </div>
        <div className="pk-tray-l2">
          {run ? (
            <ProgressRow
              label={runLabel(run.kind)}
              value={Math.round((run.done / run.all) * 100)}
              count={`${String(run.done)} of ${String(run.all)}`}
              {...(photos[run.done] ? { file: photos[run.done]?.file ?? "" } : {})}
            />
          ) : (
            // the filter and the sort are not in the DOM while the row stands
            <>
              <Switch
                className="pk-tray-switch"
                isSelected={unplacedOnly}
                onChange={setUnplacedOnly}
                isDisabled={withheld !== undefined}
              >
                Unplaced
              </Switch>
              <MenuTrigger {...(start.sortOpen === undefined ? {} : { defaultOpen: start.sortOpen })}>
                <ChipTrigger aria-label={`Sort: ${sortLabel(sort)}`} isDisabled={withheld !== undefined}>
                  {sortLabel(sort)}
                </ChipTrigger>
                <Menu
                  placement="top start"
                  selectionMode="single"
                  disallowEmptySelection
                  selectedKeys={[sort]}
                  onSelectionChange={(keys) => {
                    const next = keys === "all" ? undefined : keys.values().next().value
                    if (next !== undefined) setSort(next as TraySort)
                  }}
                >
                  {TRAY_SORTS.map((s) => (
                    <MenuItem key={s.id} id={s.id}>
                      {s.label}
                    </MenuItem>
                  ))}
                </Menu>
              </MenuTrigger>
            </>
          )}
        </div>
      </div>
      {withheld ? (
        withheld.notice
      ) : nothingLeft ? (
        <p className="pk-tray-none">
          <b>Every photo is in the book.</b>
          <span>Switch Unplaced off to see all {counts.all}.</span>
        </p>
      ) : (
        <PhotoTiles
          aria-label="Photo strip"
          className="pk-tray-strip"
          // choosing is a selection that never stands: it is taken as the press starts, before the strip scrolls
          // a tile half in view into view (an action, taken on release, would be lost to that scroll)
          selectionMode={onChoose ? "single" : "multiple"}
          selectionBehavior="replace"
          selectedKeys={onChoose ? NONE : live}
          onSelectionChange={(keys) => {
            if (!onChoose) {
              setPicked(keys)
              return
            }
            const key = keys === "all" ? undefined : keys.values().next().value
            if (key !== undefined) onChoose(String(key))
          }}
          disabledKeys={places}
        >
          {[strip.unplaced, strip.placed]
            .filter((part) => part.length > 0 || (part === strip.unplaced && places.length > 0))
            .map((part) => (
              <GridListSection
                key={part === strip.placed ? "placed" : "unplaced"}
                id={part === strip.placed ? "placed" : "unplaced"}
                aria-label={reading ? "Read" : part === strip.placed ? "Placed" : "Unplaced"}
                className="pk-tray-sec"
              >
                {part.map((p) => (
                  <PhotoTile
                    key={p.id}
                    id={p.id}
                    src={p.src}
                    ratio={p.ratio}
                    alt={p.alt}
                    {...(p.tone === undefined ? {} : { tone: p.tone })}
                    status={
                      p.missing ? "missing" : placing && !placing.unplacedIn && !p.placed ? "arriving" : "ready"
                    }
                    // a missing tile keeps its place among the placed: no tick, full opacity (Studio `31` row 6)
                    placed={p.placed && !p.missing}
                    data-photo={p.id}
                    {...classOf(
                      reading && !initial.has(p.id)
                        ? "pk-tray-arrive"
                        : sources?.includes(p.id)
                          ? "pk-tray-source"
                          : gone(p.id)
                            ? "pk-tray-leave"
                            : placing?.landed.includes(p.id)
                              ? "pk-tray-landed"
                              : undefined,
                    )}
                    {...(hover.forced && hover.id === p.id ? { "data-force": "hover" } : {})}
                  />
                ))}
                {part === strip.unplaced
                  ? places.map((id) => <PhotoTile key={id} id={id} ratio={1.5} alt="Still to come" status="arriving" />)
                  : null}
              </GridListSection>
            ))}
        </PhotoTiles>
      )}
      {withheld ? (
        withheld.action
      ) : cover ? null : fill ? (
        <TooltipTrigger isDisabled={fill.off === null} defaultOpen={fill.off !== null && fill.tipped === true}>
          <Button
            className="pk-tray-fill"
            isDisabled={run !== null || placing !== null}
            {...(fill.off === null ? { onPress: fill.onFill } : { "aria-disabled": "true" as const })}
          >
            Fill empty frames
          </Button>
          <Tooltip label={fill.off} />
        </TooltipTrigger>
      ) : (
        <Button className="pk-tray-fill" isDisabled={counts.unplaced === 0 || run !== null || placing !== null}>
          Fill empty frames
        </Button>
      )}
      <TrayFolder
        folder={folder}
        busy={run !== null}
        {...(onCheck ? { onCheck } : {})}
        {...(onChangeFolder ? { onChangeFolder } : {})}
      />
      {onHide ? (
        <AriaButton className="pk-trayline-show pk-tray-hide" onPress={onHide}>
          <span>Hide photos</span>
          <Icon name="down" />
        </AriaButton>
      ) : null}
      {removing && Cross && hover.cell && hover.id !== null && !gone(hover.id)
        ? createPortal(
            <Cross
              key={hover.id}
              tipOpen={hover.forced}
              onRemove={() => {
                if (hover.id !== null) removing([hover.id])
              }}
            />,
            hover.cell,
          )
        : null}
      {tip.open ? (
        // React Aria's tooltip reads its trigger's state from context even when opened by hand
        <TooltipTriggerStateContext.Provider value={tip.state}>
          {/* rd-design M215: Design's `On pages 7–8` with the wide digit dash (a file name has no range) */}
          <Tooltip label={<NumRange>{tip.open.label}</NumRange>} triggerRef={tip.open.ref} isOpen placement="top" />
        </TooltipTriggerStateContext.Provider>
      ) : null}
    </div>
  )
}

/** Which end of the strip has more to scroll to: "l", "r", "l r" or "" (the 36 px fade, spec 3). */
function useFade(root: React.RefObject<HTMLDivElement | null>, contentKey: string) {
  const [fade, setFade] = useState("")
  useEffect(() => {
    const el = root.current?.querySelector<HTMLElement>(".pk-tray-strip")
    if (!el) {
      setFade("")
      return
    }
    const update = () => {
      const l = el.scrollLeft > 0.5
      const r = el.scrollLeft + el.clientWidth < el.scrollWidth - 0.5
      setFade([l ? "l" : "", r ? "r" : ""].filter(Boolean).join(" "))
    }
    update()
    el.addEventListener("scroll", update, { passive: true })
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => {
      el.removeEventListener("scroll", update)
      ro.disconnect()
    }
  }, [root, contentKey])
  return fade
}

/** The tile's tooltip, the file name (or `tipOf`'s words): 300 ms after the pointer comes onto a tile, gone when
 *  it leaves. `initial` shows one from the start until the pointer comes onto the strip. The strip's rows stand in
 *  the order of `shown`. */
function useTileTip(
  root: React.RefObject<HTMLDivElement | null>,
  shown: readonly TrayPhoto[],
  mounted: boolean,
  tipOf?: (id: string) => string | null,
  initial?: string,
) {
  const [open, setOpen] = useState<{ label: string; ref: React.RefObject<Element | null> } | null>(null)
  const files = useRef(shown)
  const words = useRef(tipOf)
  useEffect(() => {
    files.current = shown
    words.current = tipOf
  })
  const labelOf = (p: TrayPhoto) => words.current?.(p.id) ?? p.file
  // the tooltip a scenario starts with: on its row once React Aria has drawn the rows (one render after the list's)
  const pending = useRef(initial)
  const [, retry] = useState(0)
  useLayoutEffect(() => {
    const el = root.current?.querySelector<HTMLElement>(".pk-tray-strip")
    if (!el || pending.current === undefined) return
    const i = files.current.findIndex((p) => p.id === pending.current)
    const row = el.querySelectorAll('[role="row"]')[i]
    const p = files.current[i]
    if (!row || !p) {
      // the rows are not drawn yet: look again next frame
      const f = requestAnimationFrame(() => {
        retry((n) => n + 1)
      })
      return () => {
        cancelAnimationFrame(f)
      }
    }
    pending.current = undefined
    setOpen({ label: labelOf(p), ref: { current: row } })
  })
  useEffect(() => {
    const el = root.current?.querySelector<HTMLElement>(".pk-tray-strip")
    if (!el) return
    let timer: number | undefined
    let over: Element | null = null
    const onOver = (e: Event) => {
      // on a tile's cross its own tooltip stands instead
      const row =
        e.target instanceof Element && !e.target.closest(".pk-tilex") ? e.target.closest('[role="row"]') : null
      if (row === over) return
      over = row
      window.clearTimeout(timer)
      setOpen(null)
      if (!row) return
      const p = files.current[[...el.querySelectorAll('[role="row"]')].indexOf(row)]
      if (p === undefined) return
      const label = labelOf(p)
      timer = window.setTimeout(() => {
        setOpen({ label, ref: { current: row } })
      }, TIP_DELAY)
    }
    const onLeave = () => {
      over = null
      window.clearTimeout(timer)
      setOpen(null)
    }
    el.addEventListener("pointerover", onOver)
    el.addEventListener("pointerleave", onLeave)
    return () => {
      window.clearTimeout(timer)
      el.removeEventListener("pointerover", onOver)
      el.removeEventListener("pointerleave", onLeave)
    }
  }, [root, mounted])
  const state: TooltipTriggerState = {
    isOpen: open !== null,
    shouldSkipAnimation: false,
    open: () => undefined,
    close: () => {
      setOpen(null)
    },
  }
  return { open, state }
}

/** The tile under the pointer and its cell, where the cross stands (rd-book hand-off 4.9). `initial` draws one
 *  there from the start (`forced`) until the pointer comes onto the strip. The strip's rows stand in the order of
 *  `shown`. */
function useHoverTile(
  root: React.RefObject<HTMLDivElement | null>,
  shown: readonly TrayPhoto[],
  mounted: boolean,
  initial: string | undefined,
) {
  const [id, setId] = useState<string | null>(initial ?? null)
  const [forced, setForced] = useState(initial !== undefined)
  const [cell, setCell] = useState<Element | null>(null)
  const ids = useRef(shown)
  useLayoutEffect(() => {
    ids.current = shown
  })
  // React Aria's rows stand one render after the list's, so the cell is looked up after every render (a cell
  // that did not change leaves the state as it was)
  useLayoutEffect(() => {
    const rows = root.current?.querySelectorAll('.pk-tray-strip [role="row"]')
    const i = id === null ? -1 : ids.current.findIndex((p) => p.id === id)
    setCell(rows?.[i]?.querySelector('[role="gridcell"]') ?? null)
  })
  useEffect(() => {
    const el = root.current?.querySelector<HTMLElement>(".pk-tray-strip")
    if (!el) return
    const onOver = (e: Event) => {
      const row = e.target instanceof Element ? e.target.closest('[role="row"]') : null
      setForced(false)
      setId(row ? (ids.current[[...el.querySelectorAll('[role="row"]')].indexOf(row)]?.id ?? null) : null)
    }
    const onLeave = () => {
      setForced(false)
      setId(null)
    }
    el.addEventListener("pointerover", onOver)
    el.addEventListener("pointerleave", onLeave)
    return () => {
      el.removeEventListener("pointerover", onOver)
      el.removeEventListener("pointerleave", onLeave)
    }
  }, [root, mounted])
  return { id, forced, cell }
}

/** A tile's class as a prop, or none (the product's `exactOptionalPropertyTypes` takes no `undefined`). */
function classOf(className: string | undefined): { className?: string } {
  return className === undefined ? {} : { className }
}

/** The tray's top hairline as the handle for its height (spec 4.2): a 6 px strip on the line, `ns-resize`;
 *  drag, or ↑ ↓ by 8 px, inside 56–104 px of tile; a double click returns to the default. */
function TrayHandle({
  value,
  onChange,
  bounds,
}: {
  value: number | null
  onChange: (px: number | null) => void
  bounds: (() => DOMRect) | undefined
}) {
  const drag = useRef<{ y: number; h: number } | null>(null)
  const [held, setHeld] = useState(false)
  // the default follows the page's `bounds`, else the product's window on `#/demo`, the viewport elsewhere
  // (Designer spec rd-demo 4.3)
  const handle = useRef<HTMLDivElement>(null)
  const [winH, setWinH] = useState(() => window.innerHeight)
  useLayoutEffect(() => {
    setWinH(bounds ? bounds().height : winBox(handle.current).height)
  })
  const now = value ?? defaultTile(winH)
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return
    e.preventDefault()
    onChange(clampTile(now + (e.key === "ArrowUp" ? TILE_STEP : -TILE_STEP)))
  }
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { y: e.clientY, h: now }
    setHeld(true)
  }
  const onMove = (e: PointerEvent) => {
    if (!drag.current) return
    onChange(clampTile(drag.current.h - (e.clientY - drag.current.y)))
  }
  const onUp = () => {
    drag.current = null
    setHeld(false)
  }
  return (
    <div
      ref={handle}
      className="pk-tray-handle"
      role="separator"
      aria-orientation="horizontal"
      aria-label="Tray height"
      aria-valuemin={TILE_MIN}
      aria-valuemax={TILE_MAX}
      aria-valuenow={Math.round(now)}
      tabIndex={0}
      data-held={held ? "" : undefined}
      onKeyDown={onKey}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onDoubleClick={() => {
        onChange(null)
      }}
    />
  )
}
