import { createContext, type CSSProperties, type PointerEvent, type ReactNode, useContext, useRef } from "react"
import { StatusLine } from "../../ui/StatusLine/StatusLine"
import { type Camera, type Insets, useCamera } from "./useCamera"
import "./Table.css"

export type { Camera, Insets } from "./useCamera"

const CameraContext = createContext<Camera | null>(null)

/** The table's camera, for what floats over it (the zoom item); null off a table or with the camera off. */
export function useTableCamera(): Camera | null {
  return useContext(CameraContext)
}

/** A sentence on the status line; `out` while it fades after the gesture ended. */
export interface TableStatus {
  text: ReactNode
  out?: boolean
  /** A new id is a new line (it comes in afresh); the same id takes new words at once. */
  id?: number
}

export interface TableProps {
  /** What stands on the table, under the camera (at its own size at 100 %). */
  children: ReactNode
  /** Room the fit keeps clear: top, right, bottom, left. */
  insets: Insets
  /** false: the content stands still and fills the table (the whole book until rd-book); no keys, no wheel. */
  camera?: boolean
  /** The bars that float over the table and do not move with the view (the bar under the spread). */
  bars?: ReactNode
  /** The status line, top centre; null: none. */
  status?: TableStatus | null
  /** The status line's top: 12, 34 with rulers on, 52 under the "Editing master" band (spec rd-frame 4.1). */
  statusTop?: number
  /** A drag over the table without the hand: `move` while a button is held, `end` when it is let go. */
  onDrag?: (phase: "move" | "end") => void
  /** What stands on the table (a spread's id): a new one brings the camera back to fit and lets go of the hand, as a
   *  table mounted anew, without mounting the table and its bars again. */
  turn?: unknown
}

/** The table (Studio editor.css `.table`; spec rd-frame 3, 4.1, 4.8): the content under the camera, the bars over
 *  it, the status line at the top centre. A drag with the hand pans; the cursor is the open hand, then the closed. */
export function Table({ children, insets, camera = true, bars, status, statusTop = 12, onDrag, turn }: TableProps) {
  const table = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const cam = useCamera(table, content, insets, camera, turn)
  const pressed = useRef(false)
  const down = (e: PointerEvent<HTMLDivElement>) => {
    cam.onPointerDown(e)
    pressed.current = cam.hand === null && e.button === 0 && onDrag !== undefined
    if (pressed.current) e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    cam.onPointerMove(e)
    if (pressed.current && e.buttons & 1) onDrag?.("move")
  }
  const up = (e: PointerEvent<HTMLDivElement>) => {
    cam.onPointerUp(e)
    if (!pressed.current) return
    pressed.current = false
    onDrag?.("end")
  }
  const place = camera
    ? { transform: `translate(${String(cam.x)}px, ${String(cam.y)}px) scale(${String(cam.zoom)})` }
    : undefined
  return (
    <CameraContext.Provider value={camera ? cam : null}>
      <div className="pk-table" style={{ "--pk-status-top": `${String(statusTop)}px` } as CSSProperties}>
        <div
          ref={table}
          className="pk-table-view"
          data-camera={camera ? "" : undefined}
          data-hand={camera ? (cam.hand ?? undefined) : undefined}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        >
          <div ref={content} className="pk-table-content" style={place}>
            {children}
          </div>
        </div>
        {bars}
        {status ? (
          <StatusLine key={status.id} className={status.out ? "pk-table-status is-out" : "pk-table-status"}>
            {status.text}
          </StatusLine>
        ) : null}
      </div>
    </CameraContext.Provider>
  )
}
