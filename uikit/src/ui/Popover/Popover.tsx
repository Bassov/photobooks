import type { ReactNode } from "react"
import {
  Dialog as AriaDialog,
  Popover as AriaPopover,
  type PopoverProps as AriaPopoverProps,
} from "react-aria-components"
import "./Popover.css"

/** What floats (rd-foundation-1 section 3): under its trigger, 4 px away, left edges in line, flip
 *  allowed; never taller than the window less 8 px above and below (React Aria's `maxHeight` with
 *  `containerPadding` 8); it scrolls inside. Portalled to `body`. */
export function FloatingPopover({
  offset = 4,
  placement = "bottom start",
  containerPadding = 8,
  className,
  ...props
}: Omit<AriaPopoverProps, "className"> & { className: string }) {
  return (
    <AriaPopover
      {...props}
      offset={offset}
      placement={placement}
      containerPadding={containerPadding}
      className={`pk-float ${className}`}
    />
  )
}

export interface PopoverBodyProps {
  /** The popover with words (264 wide): `title` in 13.5 / 600, the children as the line under it. */
  info?: boolean | undefined
  title?: string | undefined
  children?: ReactNode | undefined
}

function Body({ info, title, children }: PopoverBodyProps) {
  return info ? (
    <>
      <b className="pk-pop-title">{title}</b>
      <p className="pk-pop-text">{children}</p>
    </>
  ) : (
    children
  )
}

/** A popover: the menu's material holding words or a small form. Use inside React Aria's
 *  `DialogTrigger`; Esc closes it and focus goes back to the trigger. */
export function Popover({
  info,
  title,
  children,
  ...props
}: PopoverBodyProps & Omit<AriaPopoverProps, "children" | "className">) {
  return (
    <FloatingPopover {...props} className="pk-pop" data-info={info ? "" : undefined}>
      <AriaDialog className="pk-pop-dialog" {...(title !== undefined && { "aria-label": title })}>
        <Body info={info} title={title}>
          {children}
        </Body>
      </AriaDialog>
    </FloatingPopover>
  )
}

/** The same popover standing on the page (a components-page specimen). */
export function PopoverSpecimen({ info, title, children }: PopoverBodyProps) {
  return (
    <div className="pk-pop" data-static="" data-info={info ? "" : undefined}>
      <Body info={info} title={title}>
        {children}
      </Body>
    </div>
  )
}
