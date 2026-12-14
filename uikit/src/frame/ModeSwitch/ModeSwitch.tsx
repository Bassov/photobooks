import { Segmented, type SegmentedItem } from "../../ui/Segmented/Segmented"
import type { FrameMode } from "../types"
import "./ModeSwitch.css"

export interface ModeSwitchProps {
  mode: FrameMode
  onChange?: ((mode: FrameMode) => void) | undefined
  /** While the book is made both sides are off (item R2). */
  isDisabled?: boolean | undefined
  /** Sides drawn off whatever `isDisabled` says (a place the holder has not built yet: Designer Spec rd-prod-w2
   *  §2, `Design` until P22). */
  off?: readonly FrameMode[] | undefined
}

const NONE_OFF: readonly FrameMode[] = []

const isMode = (k: unknown): k is FrameMode => k === "arrange" || k === "design"

const side = (id: FrameMode, label: string, isDisabled: boolean | undefined): SegmentedItem => ({
  id,
  label,
  ...(isDisabled !== undefined && { isDisabled }),
})

/** Arrange | Design in the middle of the top bar (Studio kit.css `.k-mode.k-seg`): one Tab stop, arrows move. */
export function ModeSwitch({ mode, onChange, isDisabled, off = NONE_OFF }: ModeSwitchProps) {
  const disabled = (id: FrameMode) => (off.includes(id) ? true : isDisabled)
  return (
    <div className="pk-mode">
      <Segmented
        aria-label="Mode"
        items={[side("arrange", "Arrange", disabled("arrange")), side("design", "Design", disabled("design"))]}
        selectedKey={mode}
        onSelectionChange={(k) => {
          if (isMode(k)) onChange?.(k)
        }}
      />
    </div>
  )
}
