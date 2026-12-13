import { type KeyboardEvent, type ReactNode, useLayoutEffect, useRef, useState } from "react"
import { DialogTrigger, ToggleButton } from "react-aria-components"
import { Pager, ToolbarRule } from "../../ui/Toolbar/Toolbar"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import { CoverFace } from "../CoverFace/CoverFace"
import { COLOURS, type Cover, type CoverDesign, DESIGNS, fontOf } from "../demo/cover"
import { type AddedFont, type FontAnswer, type FontFoot, useFontReader } from "../demo/fonts"
import { FontButton } from "../FontButton/FontButton"
import { FONT_LIST_CLEAR, FONT_LIST_W, FontList } from "../FontList/FontList"
import "../../ui/Toolbar/Toolbar.css"
import "./CoverBar.css"

export interface CoverBarProps {
  cover: Cover
  onDesign: (design: CoverDesign) => void
  onColour: (colour: string) => void
  onFont: (font: string) => void
  /** The spine's note: the font list keeps 12 px clear of it. */
  note: HTMLElement | null
  /** The font list open at the start (scenario CV02). */
  defaultFontsOpen?: boolean
  /** The pager's forward arrow: the front endpaper (spec 4.5). The back arrow is off: the Cover comes first. */
  onNext?: () => void
  /** Where a font read from a file lands (C17); without it the list's last row reads nothing. */
  onAddFont?: FontAnswer
  /** A scenario's read that does not end (CV22, CV23). */
  adding?: string
  /** What the list says at its foot (CV26). */
  foot?: FontFoot
  /** A refused file's words standing in the open list at the start (C18: CV27–CV29). */
  refused?: FontFoot
  /** Where a file refused after the list closed is said: a plain toast with the triangle (C18: CV30). */
  onToast?: (text: string) => void
}

const NO_ANSWER: FontAnswer = () => undefined
const NO_FONTS: readonly AddedFont[] = []
const NO_TOAST = () => undefined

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

const DESIGN_IDS = DESIGNS.map((d) => d.id)
const designName = (id: CoverDesign) => DESIGNS.find((d) => d.id === id)?.name ?? id

/** The Cover's bar under the cover (Studio `_cover.js` `coverBar`, kit.css `.k-bar`, `.k-bgroup.is-pick`,
 *  `.cv-design`, `.cv-swatch`): the pager `Cover`, then `Title font` (the button and its list), `Design` (the four
 *  designs drawn small in the cover's colour) and `Colour` (six swatches), parted by rules. It stands where the bar
 *  under a spread stands (bottom centre, 16 px up). `SpreadBar` has no slot for these groups, so the bar is built of
 *  the same foundation parts. */
export function CoverBar({
  cover,
  onDesign,
  onColour,
  onFont,
  note,
  defaultFontsOpen = false,
  onNext,
  onAddFont = NO_ANSWER,
  adding,
  foot,
  refused,
  onToast = NO_TOAST,
}: CoverBarProps) {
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
  const font = fontOf(cover)
  // a font file's read lives here, not in the list: it goes on while the list is closed (rd-cover-1 4.9.4)
  const reader = useFontReader(font, cover.fonts ?? NO_FONTS, onAddFont, adding, { open, onToast, refused })
  return (
    <div className="pk-coverbar">
      <div ref={bar} className="pk-bar" role="toolbar" aria-label="Cover">
        <Pager label="Cover" isFirst onNext={onNext} />
        <ToolbarRule />
        <div className="pk-coverbar-group" role="group" aria-label="Title font">
          <span className="pk-coverbar-label" aria-hidden="true">
            Title font
          </span>
          <DialogTrigger isOpen={open} onOpenChange={setOpen}>
            <FontButton ref={button} font={font} />
            <FontList
              font={font}
              onFont={onFont}
              triggerRef={bar}
              crossOffset={cross}
              reader={reader}
              foot={foot}
            />
          </DialogTrigger>
        </div>
        <ToolbarRule />
        <Pick
          label="Design"
          items={DESIGN_IDS}
          current={cover.design}
          onPick={onDesign}
          name={designName}
          className="pk-coverbar-design"
          draw={(id) => <CoverFace cover={{ ...cover, design: id }} face="front" mark={false} />}
        />
        <ToolbarRule />
        <Pick
          label="Colour"
          items={COLOURS}
          current={cover.colour as (typeof COLOURS)[number]}
          onPick={onColour}
          name={(c) => c}
          className="pk-coverbar-swatch"
          draw={(c) => <i style={{ background: c }} />}
        />
      </div>
    </div>
  )
}
