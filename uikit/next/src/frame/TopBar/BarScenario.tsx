import { FrameDemo } from "../demo/FrameDemo"
import type { BarStart, FrameStart } from "../demo/state"
import { BarStartContext } from "./barDemo"

/** A scenario of the top bar's states (A04–A09): the live frame from `frame`, its bar from `bar`. */
export function BarScenario({ frame, bar }: { frame: FrameStart; bar: BarStart }) {
  return (
    <BarStartContext.Provider value={bar}>
      <FrameDemo start={frame} />
    </BarStartContext.Provider>
  )
}
