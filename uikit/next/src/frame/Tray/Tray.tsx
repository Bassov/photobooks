import { type CSSProperties, type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react"
import {
  GridListSection,
  type Key,
  type Selection,
  ToggleButton,
  type TooltipTriggerState,
  TooltipTriggerStateContext,
} from "react-aria-components"
import { Button } from "../../ui/Button/Button"
import { ChipTrigger } from "../../ui/Chip/Chip"
import { Icon } from "../../ui/Icon/Icon"
import "../../ui/Link/Link.css"
import { Menu, MenuItem, MenuTrigger } from "../../ui/Menu/Menu"
import { PhotoTile, PhotoTiles } from "../../ui/PhotoTile/PhotoTile"
import { Switch } from "../../ui/Switch/Switch"
import { Tooltip } from "../../ui/Tooltip/Tooltip"
import {
  clampTile,
  defaultTile,
  sortLabel,
  TILE_MAX,
  TILE_MIN,
  TILE_STEP,
  TRAY_SORTS,
  trayCounts,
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
}

export interface TrayProps extends TrayStart {
  photos: readonly TrayPhoto[]
  /** The book's photo folder: the folder button's word. */
  folder: string
  /** On the cover the tray has no `Fill empty frames` (accepted, Studio `11`). */
  cover?: boolean
}

const TIP_DELAY = 300

/** The photo tray at rest (Studio editor.css `.tray`, `.tray-head`, `.tray-strip`, `.tile`, `.tray-gap`; kit.css
 *  `.tray`, `.k-l1`, `.k-l2`, `.k-swl`, `.k-qlink`, `.k-picked`, `.k-traynone`, `.k-folderbtn`): the head of two
 *  lines (the counts and the low-res link; Unplaced and the sort), the strip of tiles, `Fill empty frames`, the
 *  folder button and its menu. Picking is React Aria's `replace` behaviour (the product's filmstrip): a click
 *  picks one, Shift a run, Ctrl one more, Esc lets go; the strip is one Tab stop. The top hairline is the
 *  handle for the tray's height. Goes into `EditorFrame`'s `tray` slot. */
export function Tray({ photos, folder, cover, ...start }: TrayProps) {
  const [unplacedOnly, setUnplacedOnly] = useState(start.unplacedOnly ?? false)
  const [lowResOnly, setLowResOnly] = useState(start.lowResOnly ?? false)
  const [sort, setSort] = useState<TraySort>(start.sort ?? "added")
  const [picked, setPicked] = useState<Selection>(new Set<Key>(start.picked ?? []))
  const [tileH, setTileH] = useState<number | null>(null)
  const counts = trayCounts(photos)
  const strip = trayStrip(photos, { unplacedOnly, lowResOnly, sort })
  const pickedN = picked === "all" ? strip.unplaced.length + strip.placed.length : picked.size
  const nothingLeft = unplacedOnly && counts.unplaced === 0
  const root = useRef<HTMLDivElement>(null)
  const fade = useFade(root, `${sort} ${String(unplacedOnly)} ${String(lowResOnly)} ${String(tileH)}`)
  const tip = useTileTip(root, [...strip.unplaced, ...strip.placed], !nothingLeft)
  const style = tileH === null ? undefined : ({ "--pk-tile-h": `${String(tileH)}px` } as CSSProperties)

  return (
    <div className="pk-tray" ref={root} style={style} data-fade={fade || undefined}>
      <TrayHandle value={tileH} onChange={setTileH} />
      <div className="pk-tray-head">
        <div className="pk-tray-l1">
          <b>Photos</b>
          <span className="pk-tray-mono">
            {counts.placed} of {counts.all} placed
          </span>
          {/* two or more picked: the count stands where the link was (Studio `31` row 5) */}
          {pickedN >= 2 ? <span className="pk-tray-picked">{pickedN} selected</span> : null}
          {counts.lowRes > 0 && (pickedN < 2 || lowResOnly) ? (
            <ToggleButton
              className="pk-link pk-tray-mono pk-tray-qlink"
              data-quiet=""
              isSelected={lowResOnly}
              onChange={setLowResOnly}
            >
              {counts.lowRes} low-res
            </ToggleButton>
          ) : null}
        </div>
        <div className="pk-tray-l2">
          <Switch className="pk-tray-switch" isSelected={unplacedOnly} onChange={setUnplacedOnly}>
            Unplaced
          </Switch>
          <MenuTrigger defaultOpen={start.sortOpen}>
            <ChipTrigger aria-label={`Sort: ${sortLabel(sort)}`}>{sortLabel(sort)}</ChipTrigger>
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
        </div>
      </div>
      {nothingLeft ? (
        <p className="pk-tray-none">
          <b>Every photo is in the book.</b>
          <span>Switch Unplaced off to see all {counts.all}.</span>
        </p>
      ) : (
        <PhotoTiles
          aria-label="Photo strip"
          className="pk-tray-strip"
          selectionMode="multiple"
          selectionBehavior="replace"
          selectedKeys={picked}
          onSelectionChange={setPicked}
        >
          {[strip.unplaced, strip.placed]
            .filter((part) => part.length > 0)
            .map((part) => (
              <GridListSection
                key={part === strip.placed ? "placed" : "unplaced"}
                id={part === strip.placed ? "placed" : "unplaced"}
                aria-label={part === strip.placed ? "Placed" : "Unplaced"}
                className="pk-tray-sec"
              >
                {part.map((p) => (
                  <PhotoTile
                    key={p.id}
                    id={p.id}
                    src={p.src}
                    ratio={p.ratio}
                    alt={p.alt}
                    placed={p.placed}
                  />
                ))}
              </GridListSection>
            ))}
        </PhotoTiles>
      )}
      {cover ? null : (
        <Button className="pk-tray-fill" isDisabled={counts.unplaced === 0}>
          Fill empty frames
        </Button>
      )}
      <MenuTrigger>
        <Button form="field" className="pk-tray-folder">
          <Icon name="folder" className="pk-tray-folder-icon" />
          <span>{folder}</span>
        </Button>
        <Menu placement="top end" width={216}>
          <MenuItem id="check" mark="reset">
            Check for new photos
          </MenuItem>
          <MenuItem id="change" mark="folder">
            Change photo folder…
          </MenuItem>
        </Menu>
      </MenuTrigger>
      {tip.open ? (
        // React Aria's tooltip reads its trigger's state from context even when opened by hand
        <TooltipTriggerStateContext.Provider value={tip.state}>
          <Tooltip label={tip.open.file} triggerRef={tip.open.ref} isOpen placement="top" />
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

/** The tile's tooltip, the file name: 300 ms after the pointer comes onto a tile, gone when it leaves. The
 *  strip's rows stand in the order of `shown`. */
function useTileTip(root: React.RefObject<HTMLDivElement | null>, shown: readonly TrayPhoto[], mounted: boolean) {
  const [open, setOpen] = useState<{ file: string; ref: React.RefObject<Element | null> } | null>(null)
  const files = useRef(shown)
  useEffect(() => {
    files.current = shown
  })
  useEffect(() => {
    const el = root.current?.querySelector<HTMLElement>(".pk-tray-strip")
    if (!el) return
    let timer: number | undefined
    let over: Element | null = null
    const onOver = (e: Event) => {
      const row = e.target instanceof Element ? e.target.closest('[role="row"]') : null
      if (row === over) return
      over = row
      window.clearTimeout(timer)
      setOpen(null)
      if (!row) return
      const file = files.current[[...el.querySelectorAll('[role="row"]')].indexOf(row)]?.file
      if (file === undefined) return
      timer = window.setTimeout(() => {
        setOpen({ file, ref: { current: row } })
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

/** The tray's top hairline as the handle for its height (spec 4.2): a 6 px strip on the line, `ns-resize`;
 *  drag, or ↑ ↓ by 8 px, inside 56–104 px of tile; a double click returns to the default. */
function TrayHandle({ value, onChange }: { value: number | null; onChange: (px: number | null) => void }) {
  const drag = useRef<{ y: number; h: number } | null>(null)
  const [held, setHeld] = useState(false)
  const now = value ?? defaultTile(window.innerHeight)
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
