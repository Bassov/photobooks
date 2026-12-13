import { type ReactNode, useEffect, useState } from "react"
import "../../frame/TopBar/WindowScenario.css"
import "./DesignWindow.css"

/* Design's window (Designer spec rd-design 4.10): the inspector hidden with `I` and a narrow or short window.
   `EditorFrame` keeps its slot in Design, so the slot is closed here, around the frame: the table takes its width
   (its camera fits the spread again), the bar and the status line stay centred on the table. */

/** A window of the scenario's size on the stage (DV04, DV05, IN13), as rd-frame's narrow scenarios. */
export interface DesignWindowSize {
  width: number
  height: number
}

export interface DesignWindowProps {
  /** The inspector's slot open (`I` closes and opens it). */
  inspector: boolean
  window?: DesignWindowSize
  children: ReactNode
}

export function DesignWindow({ inspector, window: win, children }: DesignWindowProps) {
  const off = inspector ? undefined : ""
  if (!win) {
    return (
      <div className="pk-design-window" data-insp-off={off}>
        {children}
      </div>
    )
  }
  return (
    <div className="pk-frame-stage">
      <div
        className="pk-frame-win pk-design-window"
        style={{ width: win.width, height: win.height }}
        data-width={win.width}
        data-insp-off={off}
      >
        {children}
      </div>
    </div>
  )
}

/** Whether a key goes to something typed in (a field, a text frame being typed in). */
function typedIn(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || target.closest("input, textarea, select, [role=dialog]") !== null
}

/** `I` (hand-off rd-design 4.10 _The inspector hidden with `I`_): closes and opens the inspector's slot at once. No
 *  button brings it back; the row `I` in Shortcuts tells the key. Kept while the demo lives, across its spreads and
 *  the Cover. A text frame typed in takes its keys first (`useTyping` prevents them). */
export function useInspectorKey(hidden: boolean) {
  const [shown, setShown] = useState(!hidden)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
      if (e.key.toLowerCase() !== "i" || typedIn(e.target)) return
      e.preventDefault()
      setShown((s) => !s)
    }
    window.addEventListener("keydown", key)
    return () => {
      window.removeEventListener("keydown", key)
    }
  }, [])
  return shown
}
