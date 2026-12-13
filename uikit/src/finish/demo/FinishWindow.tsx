import type { ReactNode } from "react"
import "./FinishWindow.css"

/** The frame's window of a scenario (Designer spec rd-finish 5: FS03–FS05), as rd-frame's `Window 1024`: the live
 *  frame at `width` × `height`, centred on the table's ground of the kit's page, so the sheet's rules (spec 4.1)
 *  read that box and not the page's. */
export function FinishWindow({ width, height, children }: { width: number; height: number; children: ReactNode }) {
  return (
    <div className="pk-finish-stage">
      <div className="pk-finish-win" style={{ width, height }} data-window={`${width}x${height}`}>
        {children}
      </div>
    </div>
  )
}
