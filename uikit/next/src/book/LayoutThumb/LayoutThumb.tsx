import { useState } from "react"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import { LayoutThumb as Thumb } from "../../ui/Toolbar/Toolbar"
import type { Layout } from "../demo/layouts"
import "./LayoutThumb.css"

export interface LayoutThumbProps {
  layout: Layout
  /** Drawn under the pointer as a scenario opens (lifted, its name shown) until the pointer moves elsewhere. */
  forced?: boolean
  /** The pointer came onto the thumb (`true`) or left it. */
  onHover: (id: string, on: boolean) => void
}

/** A layout in the bar under the spread, live (Designer spec rd-book §3 `LayoutThumb`, Studio `.k-bar .lay`): the
 *  foundation's thumb, inside the bar's `LayoutPicker`; under the pointer it lifts 2 px, its outline goes to
 *  `--edge-hover` and a plain tooltip 14 px above names it. */
export function LayoutThumb({ layout, forced = false, onHover }: LayoutThumbProps) {
  const [open, setOpen] = useState(false)
  return (
    <TooltipTrigger isOpen={forced || open} onOpenChange={setOpen}>
      <Thumb
        id={layout.id}
        label={layout.name}
        slots={layout.frames}
        data-layout-thumb={layout.id}
        data-force={forced ? "hover" : undefined}
        onHoverChange={(on) => onHover(layout.id, on)}
      />
      <Tooltip label={layout.name} offset={14} />
    </TooltipTrigger>
  )
}
