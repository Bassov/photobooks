import { Segmented } from "../../ui/Segmented/Segmented"
import type { FrameMode } from "../demo/state"
import "./ModeSwitch.css"

export interface ModeSwitchProps {
  mode: FrameMode
  onChange?: (mode: FrameMode) => void
  /** While the book is made both sides are off (item R2). */
  isDisabled?: boolean
}

const isMode = (k: unknown): k is FrameMode => k === "arrange" || k === "design"

/** Arrange | Design in the middle of the top bar (Studio kit.css `.k-mode.k-seg`): one Tab stop, arrows move. */
export function ModeSwitch({ mode, onChange, isDisabled }: ModeSwitchProps) {
  return (
    <div className="pk-mode">
      <Segmented
        aria-label="Mode"
        items={[
          { id: "arrange", label: "Arrange", isDisabled },
          { id: "design", label: "Design", isDisabled },
        ]}
        selectedKey={mode}
        onSelectionChange={(k) => {
          if (isMode(k)) onChange?.(k)
        }}
      />
    </div>
  )
}
