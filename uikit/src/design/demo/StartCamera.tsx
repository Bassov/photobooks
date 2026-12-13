import { useEffect, useRef } from "react"
import { useTableCamera } from "../../frame/Table/Table"
import type { StartZoom } from "./state"

/** The point a zoom of `k` times must stand at for an edge at `from` to go to `to` (`useCamera`'s `zoomTo`:
 *  x' = p − (p − x) k). */
export const zoomPoint = (from: number, to: number, k: number) => (to - from * k) / (1 - k)

/** A scenario's camera at the start (M213: `07`, `07b` stand at 160 %): on the first frame after the table fitted
 *  the spread, one zoom about the point that puts the paper's top left corner where the scenario says. It stands
 *  under the camera (a child of the table's content) and draws nothing; Ctrl 0 fits again. */
export function StartCamera({ to }: { to: StartZoom }) {
  const cam = useTableCamera()
  const mark = useRef<HTMLSpanElement>(null)
  const zoomBy = useRef(cam?.zoomBy)
  zoomBy.current = cam?.zoomBy
  useEffect(() => {
    // two frames: the table's ResizeObserver answers its first observation (a fit) in the first
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(zoomIn)
    })
    const zoomIn = () => {
      const view = mark.current?.closest(".pk-table-view")
      const paper = mark.current?.closest(".pk-table-content")?.querySelector<HTMLElement>(".pk-design-paper")
      if (!view || !paper || paper.offsetWidth === 0) return
      const t = view.getBoundingClientRect()
      const p = paper.getBoundingClientRect()
      // the zoom the table stands at: the paper's width on screen over its own
      const k = to.zoom / (p.width / paper.offsetWidth)
      if (Math.abs(k - 1) < 1e-6) return
      zoomBy.current?.(k, { x: zoomPoint(p.left - t.left, to.x, k), y: zoomPoint(p.top - t.top, to.y, k) })
    }
    return () => {
      cancelAnimationFrame(raf)
    }
  }, [to])
  return <span ref={mark} hidden />
}
