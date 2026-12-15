import { type KeyboardEvent, type ReactNode, useLayoutEffect, useRef, useState } from "react"
import { DialogTrigger, ToggleButton } from "react-aria-components"
import { Pager, ToolbarRule } from "../../ui/Toolbar/Toolbar"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import { CoverFaceView } from "../CoverFace/CoverFaceView"
import { lostFont } from "../designs"
import { FontButton } from "../FontButton/FontButton"
import { FONT_LIST_CLEAR, FONT_LIST_W, FontList, type FontListProps } from "../FontList/FontList"
import type { AddedFont, Cover, CoverDesign, CoverFont, FontFoot, FontReader } from "../types"
import "../../ui/Toolbar/Toolbar.css"
import "./CoverBar.css"

/** A group of the bar that may be off (rd-prod-w5 §2: until the product builds it, the group is not drawn). */
export type CoverBarGroup = "design" | "colour"

export interface CoverBarViewProps {
  cover: Cover
  onDesign: (design: CoverDesign) => void
  onColour: (colour: string) => void
  onFont: (font: string) => void
  /** The spine's note: the font list keeps 12 px clear of it. */
  note: HTMLElement | null
  /** The designs the `Design` group offers, in its order, with their names (tooltips). */
  designs: readonly { id: CoverDesign; name: string }[]
  /** The `Colour` group's swatches, in its order. */
  colours: readonly string[]
  /** The built-in title faces: the font list's rows and the design thumbnails' faces. */
  faces: readonly CoverFont[]
  /** The title's font, as its name (the one picked, else the design's own). */
  font: string
  /** The cover photo's tone: the design thumbnails' ground while the photo loads. */
  tone?: string
  /** The book's fonts added from files (C16): the list's last rows; one that did not load marks the button. */
  added?: readonly AddedFont[]
  /** The words for a font that did not load (`fontWords` with the caller's fallback). */
  words: FontListProps["words"]
  /** The reader of font files (C17), held by the caller so a read goes on while the list is closed. */
  reader?: FontReader
  /** The font list open at the start (scenario CV02). */
  defaultFontsOpen?: boolean
  /** The font list opened or closed (the reader routes a refusal to the foot or a toast by it). */
  onFontsOpenChange?: (open: boolean) => void
  /** The pager's forward arrow: the front endpaper (spec 4.5). The back arrow is off: the Cover comes first. */
  onNext?: () => void
  /** What the list says at its foot (CV26). */
  foot?: FontFoot
  /** Groups not drawn, nor the rule before them. */
  off?: readonly CoverBarGroup[]
  /** The font list's `Add a font file…` and its rule are drawn (default). */
  canAdd?: boolean
}

const NO_FONTS: readonly AddedFont[] = []
const NONE_OFF: readonly CoverBarGroup[] = []

interface PickProps<T extends string> {
  label: string
  items: readonly T[]
  current: T
  onPick: (item: T) => void
  /** The button's name and tooltip. */
  name: (item: T) => string
  className: string
  draw: (item: T) => ReactNode
}

/** A labelled group of toggle buttons (Studio `.k-bgroup.is-pick`): one Tab stop, ← → move inside (spec 4.8),
 *  Space or Enter picks; the current one carries the double ring. */
function Pick<T extends string>({ label, items, current, onPick, name, className, draw }: PickProps<T>) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const [stop, setStop] = useState<number | null>(null)
  const tab = stop ?? Math.max(0, items.indexOf(current))
  const move = (e: KeyboardEvent) => {
    const to =
      e.key === "ArrowRight"
        ? tab + 1
        : e.key === "ArrowLeft"
          ? tab - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? items.length - 1
              : null
    if (to === null) return
    e.preventDefault()
    const i = Math.min(items.length - 1, Math.max(0, to))
    setStop(i)
    buttons.current[i]?.focus()
  }
  return (
    <div className="pk-coverbar-group" role="group" aria-label={label} onKeyDown={move}>
      <span className="pk-coverbar-label" aria-hidden="true">
        {label}
      </span>
      {items.map((item, i) => (
        <TooltipTrigger key={item}>
          <ToggleButton
            ref={(el) => {
              buttons.current[i] = el
            }}
            className={className}
            aria-label={name(item)}
            isSelected={item === current}
            excludeFromTabOrder={i !== tab}
            onFocus={() => {
              setStop(i)
            }}
            onChange={() => {
              onPick(item)
            }}
          >
            {draw(item)}
          </ToggleButton>
          <Tooltip label={name(item)} />
        </TooltipTrigger>
      ))}
    </div>
  )
}

/** The Cover's bar under the cover (Studio `_cover.js` `coverBar`, kit.css `.k-bar`, `.k-bgroup.is-pick`,
 *  `.cv-design`, `.cv-swatch`): the pager `Cover`, then `Title font` (the button and its list), `Design` (the
 *  designs drawn small in the cover's colour) and `Colour` (the swatches), parted by rules. It stands where the bar
 *  under a spread stands (bottom centre, 16 px up). `SpreadBar` has no slot for these groups, so the bar is built
 *  of the same foundation parts. Every value by props (rd-prod-w5 KC3): `off` leaves a group out, `canAdd={false}`
 *  the list's add row. */
export function CoverBarView({
  cover,
  onDesign,
  onColour,
  onFont,
  note,
  designs,
  colours,
  faces,
  font,
  tone,
  added = NO_FONTS,
  words,
  reader,
  defaultFontsOpen = false,
  onFontsOpenChange,
  onNext,
  foot,
  off = NONE_OFF,
  canAdd = true,
}: CoverBarViewProps) {
  const bar = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(defaultFontsOpen)
  const [cross, setCross] = useState(0)
  // the list's left edge: the button's, moved left until its right edge is 12 px before the spine's note
  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      const b = bar.current?.getBoundingClientRect()
      const f = button.current?.getBoundingClientRect()
      if (!b || !f) return
      const clear = note ? note.getBoundingClientRect().left - FONT_LIST_CLEAR - FONT_LIST_W : f.left
      setCross(Math.round(Math.min(f.left, clear)) - b.left)
    }
    place()
    // the note's width changes when its face has loaded, its place when the window does
    const watch = new ResizeObserver(place)
    if (note) watch.observe(note)
    window.addEventListener("resize", place)
    return () => {
      watch.disconnect()
      window.removeEventListener("resize", place)
    }
  }, [open, note])
  const designName = (id: CoverDesign) => designs.find((d) => d.id === id)?.name ?? id
  return (
    <div className="pk-coverbar">
      <div ref={bar} className="pk-bar" role="toolbar" aria-label="Cover">
        <Pager label="Cover" isFirst {...(onNext !== undefined && { onNext })} />
        <ToolbarRule />
        <div className="pk-coverbar-group" role="group" aria-label="Title font">
          <span className="pk-coverbar-label" aria-hidden="true">
            Title font
          </span>
          <DialogTrigger
            isOpen={open}
            onOpenChange={(next) => {
              setOpen(next)
              onFontsOpenChange?.(next)
            }}
          >
            <FontButton ref={button} font={font} wrong={lostFont(added, font) !== undefined} />
            <FontList
              font={font}
              onFont={onFont}
              triggerRef={bar}
              crossOffset={cross}
              reader={reader}
              foot={foot}
              faces={faces}
              added={added}
              words={words}
              canAdd={canAdd}
            />
          </DialogTrigger>
        </div>
        {off.includes("design") ? null : (
          <>
            <ToolbarRule />
            <Pick
              label="Design"
              items={designs.map((d) => d.id)}
              current={cover.design}
              onPick={onDesign}
              name={designName}
              className="pk-coverbar-design"
              draw={(id) => (
                <CoverFaceView
                  cover={{ ...cover, design: id }}
                  face="front"
                  mark={false}
                  faces={faces}
                  tone={tone}
                />
              )}
            />
          </>
        )}
        {off.includes("colour") ? null : (
          <>
            <ToolbarRule />
            <Pick
              label="Colour"
              items={colours}
              current={cover.colour}
              onPick={onColour}
              name={(c) => c}
              className="pk-coverbar-swatch"
              draw={(c) => <i style={{ background: c }} />}
            />
          </>
        )}
      </div>
    </div>
  )
}
