import type { ReactNode } from "react"
import { Button } from "react-aria-components"
import { Icon, type IconName } from "../../ui/Icon/Icon"
import { NumRange } from "../../ui/NumRange/NumRange"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import "./Inspector.css"

/* The inspector's panel (Designer spec rd-design 3 rows Inspector, InspectorHeader, InspRow; 4.7, 4.10 "Narrow and
   short", 4.11; Studio kit.css `.k-insp`, `.k-insp-h`, `.k-r`, `.k-iseg`). It stands in rd-frame's inspector slot
   (`EditorFrame`'s `aside aria-label="Inspector"`, 300 wide, `--surface`, the hairline at its left, 12.5 px): the
   header stays, the sections under it scroll inside when they are taller than the slot. */

export interface InspectorProps {
  /** `InspectorHeader`. */
  header: ReactNode
  /** The sections (`Section`), three at most. */
  children?: ReactNode
}

export function Inspector({ header, children }: InspectorProps) {
  return (
    <div className="pk-insp">
      {header}
      <div className="pk-insp-body">{children}</div>
    </div>
  )
}

export interface InspectorHeaderProps {
  /** The mark of what is selected (16 px, `--ink-2`): `image` a photo frame, `frame` an empty one. */
  icon: IconName
  /** What is selected (`h2`, 600 15 / 1.2): `Photo`. */
  title: string
  /** Where it is (mono 11.5 `--ink-2`, 5 px under): `Page 7`. */
  sub: string
}

/** 65.9 tall: padding 15 16 13, the mark 2 px down, the name, the second line. */
export function InspectorHeader({ icon, title, sub }: InspectorHeaderProps) {
  return (
    <div className="pk-insp-h">
      <Icon name={icon} className="pk-insp-i" />
      <div>
        <h2 className="pk-insp-title">{title}</h2>
        {/* rd-design M215: `Pages 7–8, 1 empty frame` with the wide digit dash (every header, masters' too) */}
        <span className="pk-insp-sub">
          <NumRange>{sub}</NumRange>
        </span>
      </div>
    </div>
  )
}

export interface InspRowProps {
  /** The row's word, 76 wide `--ink-2` (`--ink-3` when off). Its id names the control (`aria-labelledby`). */
  label: string
  labelId?: string
  /** The word takes the room and the control stands at the right end (`.k-r.is-wide`). */
  wide?: boolean
  /** The row cannot act now: its word goes `--ink-3`. */
  off?: boolean
  children?: ReactNode
}

/** A row of a section (`.k-r`): at least 28 tall, 8 apart; the control from x 100, 184 wide. Rows of a field
 *  (`NumberField`, `Select`) take the field's own label beside it instead, at the same 76. */
export function InspRow({ label, labelId, wide, off, children }: InspRowProps) {
  return (
    <div className="pk-insp-r" data-wide={wide ? "" : undefined} data-off={off ? "" : undefined}>
      <span className="pk-insp-label" id={labelId}>
        {label}
      </span>
      {children}
    </div>
  )
}

/** One command of an `IconGroup`: its icon, its word (`aria-label` and tooltip), off at the end of its way. */
export interface IconCommand {
  id: string
  icon: IconName
  label: string
  isDisabled?: boolean
}

export interface IconGroupProps {
  commands: readonly IconCommand[]
  onCommand?: (id: string) => void
  "aria-label"?: string
  "aria-labelledby"?: string
}

/** Icon buttons side by side in one box (Studio `.k-iseg`, the "OrderButtons look"): 30 tall, each 26 tall with
 *  its 15 px icon, the kit's tooltip on each. */
export function IconGroup({ commands, onCommand, ...aria }: IconGroupProps) {
  return (
    <div className="pk-insp-iseg" role="group" {...aria}>
      {commands.map((c) => (
        <TooltipTrigger key={c.id}>
          <Button
            className="pk-insp-iseg-btn"
            aria-label={c.label}
            isDisabled={c.isDisabled ?? false}
            onPress={() => onCommand?.(c.id)}
          >
            <Icon name={c.icon} />
          </Button>
          <Tooltip label={c.label} />
        </TooltipTrigger>
      ))}
    </div>
  )
}
