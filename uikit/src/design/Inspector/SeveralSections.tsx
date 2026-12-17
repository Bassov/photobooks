import { useId } from "react"
import { NumRange } from "../../ui/NumRange/NumRange"
import { Section } from "../../ui/Section/Section"
import { Switch } from "../../ui/Switch/Switch"
import { IconGroup } from "./Inspector"
import type { AlignMove, OrderMove } from "./values"

/* The sections for several frames (Designer spec rd-design 3 rows AlignSection, DistributeSection, OrderSection;
   hand-off 4.3; Studio `_design.js` `severalSecs`, kit.css `.k-iseg.is-two`, `.k-order`, `.k-val.is-quiet`; `08`,
   `08c`). Align: six in 268 × 30, 79 tall; Distribute: two in 96 × 30, 79 tall; Order: four in 136 × 30 with
   `layers 3–5 of 6` 10 px after, then Lock, 115 tall. */

export interface AlignSectionProps {
  onAlign: (move: AlignMove) => void
  /** Fewer than two frames can move. */
  isDisabled?: boolean
}

export function AlignSection({ onAlign, isDisabled = false }: AlignSectionProps) {
  const cmd = (id: AlignMove, icon: "alL" | "alC" | "alR" | "alT" | "alM" | "alB", label: string) => ({
    id,
    icon,
    label,
    isDisabled,
  })
  return (
    <Section title="Align">
      <IconGroup
        aria-label="Align"
        commands={[
          cmd("left", "alL", "Align left"),
          cmd("centre", "alC", "Align centre"),
          cmd("right", "alR", "Align right"),
          cmd("top", "alT", "Align top"),
          cmd("middle", "alM", "Align middle"),
          cmd("bottom", "alB", "Align bottom"),
        ]}
        onCommand={(id) => {
          onAlign(id as AlignMove)
        }}
      />
    </Section>
  )
}

export interface DistributeSectionProps {
  /** `true` across (horizontally), `false` down. */
  onDistribute: (across: boolean) => void
  /** Fewer than three frames. */
  isDisabled?: boolean
}

export function DistributeSection({ onDistribute, isDisabled = false }: DistributeSectionProps) {
  return (
    <Section title="Distribute">
      <div className="pk-insp-two">
        <IconGroup
          aria-label="Distribute"
          commands={[
            { id: "h", icon: "diH", label: "Distribute horizontally", isDisabled },
            { id: "v", icon: "diV", label: "Distribute vertically", isDisabled },
          ]}
          onCommand={(id) => {
            onDistribute(id === "h")
          }}
        />
      </div>
    </Section>
  )
}

export interface OrderSectionProps {
  /** `layers 3–5 of 6`. */
  layers: string
  atBack: boolean
  atFront: boolean
  onOrder: (move: OrderMove) => void
  /** On only when every frame is locked. */
  allLocked: boolean
  /** `1 of 3 locked` when some are; `null` otherwise. */
  count: string | null
  onLocked: (locked: boolean) => void
}

export function OrderSection({ layers, atBack, atFront, onOrder, allLocked, count, onLocked }: OrderSectionProps) {
  const lockId = useId()
  const countId = useId()
  return (
    <Section title="Order">
      <div className="pk-insp-order">
        <IconGroup
          aria-label="Order"
          commands={[
            { id: "front", icon: "toFront", label: "Bring to front", isDisabled: atFront },
            { id: "forward", icon: "forward", label: "Bring forward", isDisabled: atFront },
            { id: "backward", icon: "backward", label: "Send backward", isDisabled: atBack },
            { id: "back", icon: "toBack", label: "Send to back", isDisabled: atBack },
          ]}
          onCommand={(id) => {
            onOrder(id as OrderMove)
          }}
        />
        {/* rd-design M215: `layers 3–5 of 6` with the wide digit dash */}
        <span className="pk-insp-layers">
          <NumRange>{layers}</NumRange>
        </span>
      </div>
      {/* the row: `Lock` takes the room, the count ends 8 px before the switch (`.k-val.is-quiet + .k-sw`) */}
      <div className="pk-insp-r" data-wide="">
        <span className="pk-insp-label" id={lockId}>
          Lock
        </span>
        {count === null ? null : (
          <span className="pk-insp-count" id={countId}>
            {count}
          </span>
        )}
        <Switch
          className="pk-insp-lock"
          aria-labelledby={lockId}
          {...(count === null ? {} : { "aria-describedby": countId })}
          isSelected={allLocked}
          onChange={onLocked}
        />
      </div>
    </Section>
  )
}
