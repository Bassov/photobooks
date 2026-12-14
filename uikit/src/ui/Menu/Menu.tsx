import type { ReactNode, Ref } from "react"
import {
  Header as AriaHeader,
  Menu as AriaMenu,
  MenuItem as AriaMenuItem,
  MenuSection as AriaMenuSection,
  MenuTrigger as AriaMenuTrigger,
  Separator as AriaSeparator,
  type MenuItemProps as AriaMenuItemProps,
  type MenuProps as AriaMenuProps,
  type MenuSectionProps as AriaMenuSectionProps,
  type MenuTriggerProps,
  type PopoverProps,
} from "react-aria-components"
import { Icon, type IconName } from "../Icon/Icon"
import { NumRange } from "../NumRange/NumRange"
import { FloatingPopover } from "../Popover/Popover"
import "./Menu.css"

/** A label `NumRange` draws a wide dash in (an en dash between two digits). */
const HAS_RANGE = /\d–\d/

/** The trigger and its menu: arrows, Home / End, type-ahead; Esc closes and focus goes back to
 *  the trigger (spec 3). Children: a pressable (a `Button`) and a `Menu`. */
export function MenuTrigger(props: MenuTriggerProps) {
  return <AriaMenuTrigger {...props} />
}

export interface MenuProps<T> extends Omit<AriaMenuProps<T>, "className" | "style"> {
  /** Default 248 (spec 4); a specimen on the page may be drawn narrower. */
  width?: number
  /** Standing on the page (a components-page specimen), not floating. */
  standing?: boolean
  /** Where it floats: under its trigger, left edges in line (flip allowed). */
  placement?: PopoverProps["placement"]
}

/** Brings the row in focus wholly into view inside the menu's 6 px padding. */
function reveal(menu: HTMLElement) {
  const row = document.activeElement
  if (!row || row === menu || !menu.contains(row)) return
  const m = menu.getBoundingClientRect()
  const r = row.getBoundingClientRect()
  const pad = 6
  if (r.top < m.top + pad) menu.scrollTop -= m.top + pad - r.top
  else if (r.bottom > m.bottom - pad) menu.scrollTop += r.bottom - (m.bottom - pad)
}

/** The row in focus stays in view (rd-foundation-1 section 3). React Aria scrolls to it, but with
 *  keys pressed fast (arrows, End, then Home) a smooth scroll still running from an earlier key
 *  carries the list on past it: so once more in the next frame, and when that scroll ends. */
function keepInView(e: FocusEvent) {
  const menu = e.currentTarget
  if (!(menu instanceof HTMLElement)) return
  requestAnimationFrame(() => {
    reveal(menu)
  })
}

/** When each menu last had a key pressed in it: only a scroll that ends soon after a key is the
 *  keys' scroll (a wheel scroll is the reader's own and is left where it stops). */
const lastKey = new WeakMap<EventTarget, number>()

function noteKey(e: Event) {
  if (e.currentTarget) lastKey.set(e.currentTarget, performance.now())
}

function settle(e: Event) {
  const menu = e.currentTarget
  if (!(menu instanceof HTMLElement)) return
  if (performance.now() - (lastKey.get(menu) ?? -Infinity) < 1000) reveal(menu)
}

/** A stable callback ref: listens for focus moving between the menu's rows, keys and scrolls. */
function watchFocus(menu: HTMLDivElement | null) {
  if (!menu) return
  menu.addEventListener("focusin", keepInView)
  menu.addEventListener("keydown", noteKey)
  menu.addEventListener("scrollend", settle)
  return () => {
    menu.removeEventListener("focusin", keepInView)
    menu.removeEventListener("keydown", noteKey)
    menu.removeEventListener("scrollend", settle)
  }
}

/** A menu: Studio kit.css .k-menu. Floating, it opens under its trigger 4 px away and never runs
 *  past the window less 8 px; longer, it scrolls inside with its 6 px padding kept, headings
 *  scrolling with the rows; on opening the ticked row is in view (rd-foundation-1 section 3). */
export function Menu<T extends object>({ width, standing, placement, ...props }: MenuProps<T>) {
  const list = (
    <AriaMenu
      {...props}
      ref={watchFocus}
      className="pk-menu"
      data-static={standing ? "" : undefined}
      {...(width !== undefined && { style: { width } })}
    />
  )
  return standing ? (
    list
  ) : (
    <FloatingPopover className="pk-menu-pop" {...(placement !== undefined && { placement })}>
      {list}
    </FloatingPopover>
  )
}

export interface MenuItemProps<T> extends Omit<AriaMenuItemProps<T>, "children" | "className" | "style"> {
  children: ReactNode
  /** A 16 px mark at the left, `--ink-2`. */
  mark?: IconName
  /** The keys at the right, mono 11.5 `--ink-2` ("Ctrl X"). */
  keys?: string
  /** The 13 px tick at the right: the current one of several, or the current page of a link row.
   *  In a menu with `selectionMode` the tick follows the selection; `checked` forces it. */
  checked?: boolean
  /** A tick box at the left in place of the tick: one of several that may be on at once. */
  tickBox?: boolean
  /** A specimen's forced state: `hover`, `focus`. */
  "data-force"?: string
}

/** One row: 28 tall. With `href` it is a link (`<a>`); a row that loses something stands last,
 *  after a `MenuRule`, in ink (no red). */
export function MenuItem<T extends object>({ children, mark, keys, checked, tickBox, ...props }: MenuItemProps<T>) {
  const textValue = props.textValue ?? (typeof children === "string" ? children : undefined)
  // the wide dash is an inline-block, which splits the name from content ("Pages 60 – 61"): name it by the string
  const ariaLabel = props["aria-label"] ?? (typeof children === "string" && HAS_RANGE.test(children) ? children : undefined)
  return (
    <AriaMenuItem
      {...props}
      {...(textValue !== undefined && { textValue })}
      {...(ariaLabel !== undefined && { "aria-label": ariaLabel })}
      className="pk-mi"
    >
      {({ isSelected }) => {
        const on = checked ?? isSelected
        return (
          <>
            {mark ? <Icon name={mark} className="pk-mi-mark" /> : null}
            {tickBox ? (
              <span className="pk-mi-box" data-on={on ? "" : undefined}>
                <Icon name="tick" />
              </span>
            ) : null}
            <span className="pk-mi-label">
              {typeof children === "string" ? <NumRange>{children}</NumRange> : children}
            </span>
            {keys ? <kbd className="pk-mi-keys">{keys}</kbd> : null}
            {!tickBox && on ? (
              <span className="pk-mi-tick" data-checked="">
                <Icon name="tick" />
              </span>
            ) : null}
          </>
        )
      }}
    </AriaMenuItem>
  )
}

/** A group of rows under a `MenuHeading`. */
export function MenuSection<T extends object>(props: Omit<AriaMenuSectionProps<T>, "className" | "style">) {
  return <AriaMenuSection {...props} className="pk-msec" />
}

/** A heading over a group of rows (26 tall, 11.5 / 500 `--ink-3`); it scrolls with the rows. */
export function MenuHeading({ children }: { children: ReactNode }) {
  // a <div>, not React Aria's <header>: the page's one header is the kit's bar
  return (
    <AriaHeader className="pk-mh" render={({ ref, ...props }) => <div {...props} ref={ref as Ref<HTMLDivElement>} />}>
      {typeof children === "string" ? <NumRange>{children}</NumRange> : children}
    </AriaHeader>
  )
}

/** The rule between groups of rows (1 px hairline, 5 px above and below, 4 px in). */
export function MenuRule() {
  return <AriaSeparator className="pk-msep" />
}
