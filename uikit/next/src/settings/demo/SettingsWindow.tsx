import type { ReactNode } from "react"
import "./SettingsWindow.css"

/** The frame's window of a scenario (Designer spec rd-settings 5: ST10–ST12), as rd-frame's `Window 1024`: the
 *  Settings page at `width` × `height`, centred on the table's ground of the kit's page, so its forms (spec 4.1,
 *  `data-form` from the box) read that box and not the page's. */
export function SettingsWindow({ width, height, children }: { width: number; height: number; children: ReactNode }) {
  return (
    <div className="pk-set-stage">
      <div className="pk-set-win" style={{ width, height }} data-window={`${String(width)}x${String(height)}`}>
        {children}
      </div>
    </div>
  )
}
