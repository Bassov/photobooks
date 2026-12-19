import { useLayoutEffect, useRef, useState } from "react"
import { useTableCamera } from "../../frame/Table/Table"
import { DEFAULT_SPREAD_MM, RULER_PX, type SpreadMm, ticks } from "../types"
import "./Rulers.css"

export interface RulersProps {
  /** The spread's width at 100 % (DesignSurface's `DESIGN_SIZE.w`): with the camera's zoom it gives px a mm. */
  spreadW: number
  /** The spread's size in millimetres (the kit's 560 × 210 when not given). */
  spreadMm?: SpreadMm
  /** Where the top ruler's nought stands, in millimetres from the spread's left edge (0 when not given): a single
   *  first page stands in the right half of the pair's box, so its rulers count from the page's own edge, one page
   *  in (M333). The spine's mark stays in the middle of the spread. */
  originMm?: number
}

const R = RULER_PX

/** The rulers over the Design table (Studio kit.css `.k-ruler`, `.k-ruler-c`, kit.js `rulers`; Designer spec
 *  rd-design 3): 22 px along the top and the left, `#f7f8f6`, a hairline on the inner side, the corner `mm`;
 *  millimetres of the spread from its top left corner, a tick every 5 mm and a figure every 50, the spine's mark on
 *  the top ruler. They follow the table's camera. A press on one pulls a guide out (`data-ruler`: the left ruler's
 *  guides stand upright, the top ruler's lie across). */
export function Rulers({ spreadW, spreadMm = DEFAULT_SPREAD_MM, originMm = 0 }: RulersProps) {
  const cam = useTableCamera()
  const root = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })

  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const zoom = cam?.zoom ?? 1
  const px = (spreadW * zoom) / spreadMm.w
  const left = (cam?.x ?? 0) - R
  const top = (cam?.y ?? 0) - R
  const wc = Math.max(0, size.w - R)
  const hc = Math.max(0, size.h - R)
  const spine = left + (spreadMm.w / 2) * px
  const nought = left + originMm * px

  return (
    <div ref={root} className="pk-rulers">
      <div className="pk-ruler" data-ruler="h" aria-hidden="true">
        <svg width={wc} height={R}>
          {ticks(wc, nought, px).map((t) => (
            <g key={t.p}>
              <line x1={t.p.toFixed(1)} y1={t.from} x2={t.p.toFixed(1)} y2={R} />
              {t.figure === undefined ? null : (
                <text x={(t.p + 3).toFixed(1)} y={12}>
                  {t.figure}
                </text>
              )}
            </g>
          ))}
          <path className="pk-ruler-spine" d={`M${String(spine - 4)} ${String(R)}l4-6 4 6z`} />
        </svg>
      </div>
      <div className="pk-ruler" data-ruler="v" aria-hidden="true">
        <svg width={R} height={hc}>
          {ticks(hc, top, px).map((t) => (
            <g key={t.p}>
              <line x1={t.from} y1={t.p.toFixed(1)} x2={R} y2={t.p.toFixed(1)} />
              {t.figure === undefined ? null : (
                <text transform={`translate(12 ${(t.p - 3).toFixed(1)}) rotate(-90)`}>{t.figure}</text>
              )}
            </g>
          ))}
        </svg>
      </div>
      <div className="pk-ruler-corner" aria-hidden="true">
        mm
      </div>
    </div>
  )
}
