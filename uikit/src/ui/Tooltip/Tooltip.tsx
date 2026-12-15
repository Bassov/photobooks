import { useEffect, type ReactNode } from "react"
import {
  Tooltip as AriaTooltip,
  TooltipTrigger as AriaTooltipTrigger,
  type TooltipProps as AriaTooltipProps,
  type TooltipTriggerComponentProps,
} from "react-aria-components"
import "./Tooltip.css"
import { loadKeyFace } from "./keyFace"

/** Opens 300 ms after the pointer comes in: the product's timing (`src/ui/Tooltip.tsx`), spec 3. The keys' face loads
 *  when the first trigger stands, so a keyed tooltip opens at its final width and place. */
export function TooltipTrigger({ delay = 300, ...props }: TooltipTriggerComponentProps) {
  useEffect(() => {
    loadKeyFace()
  }, [])
  return <AriaTooltipTrigger delay={delay} {...props} />
}

export interface TooltipBodyProps {
  /** The word (an icon button's `aria-label`). */
  label: ReactNode
  /** The key, as one string ("Shift S"). */
  keys?: string | undefined
}

function Body({ label, keys }: TooltipBodyProps) {
  return (
    <>
      <span>{label}</span>
      {keys ? <kbd className="pk-tip-key">{keys}</kbd> : null}
    </>
  )
}

/** The floating tooltip, portalled to `body`: 16 px above its trigger as the Studio drew it. */
export function Tooltip({
  label,
  keys,
  offset = 16,
  placement = "top",
  ...props
}: TooltipBodyProps & Omit<AriaTooltipProps, "children" | "className">) {
  return (
    <AriaTooltip {...props} offset={offset} placement={placement} className="pk-tip" data-plain={keys ? undefined : ""}>
      <Body label={label} keys={keys} />
    </AriaTooltip>
  )
}

/** The same tooltip standing on the page (a components-page specimen). */
export function TooltipSpecimen({ label, keys }: TooltipBodyProps) {
  return (
    <span className="pk-tip" data-static="" data-plain={keys ? undefined : ""}>
      <Body label={label} keys={keys} />
    </span>
  )
}
