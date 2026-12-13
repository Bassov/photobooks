import { FrameDemo } from "../demo/FrameDemo"
import type { FrameStart } from "../demo/state"
import "./WindowScenario.css"

/** A scenario in a narrow window (A10, A11; Studio `03b`, `.screen.is-win`): the live frame `width` × 768,
 *  centred on the stage, so its width rules (container queries on its own root) apply inside the 1440 × 900 page. */
export function WindowScenario({ width, frame }: { width: 1024 | 880; frame: FrameStart }) {
  return (
    <div className="pk-frame-stage">
      <div className="pk-frame-win" style={{ width }} data-width={width}>
        <FrameDemo start={frame} />
      </div>
    </div>
  )
}
